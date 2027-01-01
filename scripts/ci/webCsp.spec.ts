import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildWebCsp, captchaCspOrigins, captchaFrameSrc, supabaseOrigin } from '../../lib/webCsp';

// Shared with scripts/injectWebCsp.mjs: the same extraction the shipped page uses.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildPolicyFromSource, readCspLiterals } = require('./webCspPolicy.cjs') as {
  buildPolicyFromSource: (
    source: string,
    values: { origin: string; captcha: string; frameSrc: string },
  ) => string;
  readCspLiterals: (source: string) => {
    supabaseWildcard: string;
    captchaOrigins: string;
    captchaFrameSrc: string;
  };
};

// #48: the web session lives in localStorage, so the web page ships a
// Content-Security-Policy that limits scripts, network calls and plugins.
const root = join(__dirname, '..', '..');
const html = readFileSync(join(root, 'lib', 'webCsp.ts'), 'utf8');
const entry = readFileSync(join(root, 'app', '_layout.tsx'), 'utf8');

const ORIGIN = 'https://projectref.supabase.co';
const CAPTCHA = ' https://challenges.cloudflare.com';

/** The policy as the app builds it, for a given captcha state. */
const policyFor = (captcha: string) => buildWebCsp(ORIGIN, captcha);

describe('web Content-Security-Policy (#48)', () => {
  const csp = policyFor('');

  it('is set on the web page', () => {
    expect(csp).not.toBe('');
  });

  it('is exactly what the injector writes, with captcha off and on (#49 review)', () => {
    for (const captcha of ['', CAPTCHA]) {
      const injected = buildPolicyFromSource(html, {
        origin: ORIGIN,
        captcha,
        frameSrc: captchaFrameSrc(captcha),
      });
      expect(injected).toBe(policyFor(captcha));
    }
  });

  it("substitutes the app's own literals instead of copies (#49 review follow-up)", () => {
    const literals = readCspLiterals(html);
    expect(literals.captchaOrigins).toBe(captchaCspOrigins(true));
    expect(literals.captchaFrameSrc).toBe(captchaFrameSrc(captchaCspOrigins(true)));
    expect(literals.supabaseWildcard).toBe(supabaseOrigin(undefined));
  });

  it('carries the Turnstile origins when captcha is configured', () => {
    const withCaptcha = policyFor(CAPTCHA);
    expect(withCaptcha).toContain(`script-src 'self' ${CAPTCHA.trim()}`);
    expect(withCaptcha).toContain('frame-src https://challenges.cloudflare.com');
    expect(withCaptcha).toContain(`connect-src 'self' ${ORIGIN}${CAPTCHA}`);
  });

  it('is imported first in the root layout as a fallback', () => {
    const cspImport = entry.indexOf("import '../lib/webCsp'");
    expect(cspImport).toBeGreaterThanOrEqual(0);
    const imports = [...entry.matchAll(/^import /gm)].map((m) => m.index ?? 0);
    expect(cspImport).toBe(Math.min(...imports));
    expect(html).toMatch(/applyWebCsp\(\);/);
  });

  it('allows scripts only from this site, with no inline or eval scripts', () => {
    expect(csp).toMatch(/script-src 'self'(;|$)/);
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
  });

  it('allows network calls only to this site and this app Supabase project', () => {
    expect(csp).toContain(`connect-src 'self' ${ORIGIN};`);
    expect(html).toMatch(/new URL\(url\)\.origin/);
  });

  it('blocks plugins and base-tag overrides', () => {
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'none'");
  });
});

describe('exported HTML carries the CSP (#48)', () => {
  const ci = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
  const inject = readFileSync(join(root, 'scripts', 'injectWebCsp.mjs'), 'utf8');

  it('injects the policy into dist/index.html after the web export in CI', () => {
    expect(ci.indexOf('node scripts/injectWebCsp.mjs')).toBeGreaterThan(ci.indexOf('expo export --platform web'));
  });

  it('puts the policy first in head and reads it from lib/webCsp.ts', () => {
    expect(inject).toMatch(/<head/);
    expect(inject).toMatch(/lib', 'webCsp\.ts'/);
  });

  it('reads those literals from lib/webCsp.ts rather than keeping its own copies', () => {
    expect(inject).toMatch(/readCspLiterals/);
    expect(inject).not.toContain('challenges.cloudflare.com');
    expect(inject).not.toContain('*.supabase.co');
  });

  it('limits images to this site and Google profile photos, and blocks base and forms', () => {
    expect(html).toContain("img-src 'self' data: blob: https://*.googleusercontent.com");
    expect(html).toContain("base-uri 'none'");
    expect(html).toContain("form-action 'none'");
    expect(html).not.toContain('wss:');
  });
});

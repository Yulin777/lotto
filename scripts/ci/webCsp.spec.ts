import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #48: the web session lives in localStorage, so the web page ships a
// Content-Security-Policy that limits scripts, network calls and plugins.
const root = join(__dirname, '..', '..');
const html = readFileSync(join(root, 'lib', 'webCsp.ts'), 'utf8');
const entry = readFileSync(join(root, 'app', '_layout.tsx'), 'utf8');

describe('web Content-Security-Policy (#48)', () => {
  // The policy is built by buildWebCsp(); join its string pieces.
  const tpl = /export function buildWebCsp[\s\S]*?return \(([\s\S]*?)\);\n}/.exec(html)?.[1] ?? '';
  const csp = [...tpl.matchAll(/"([^"]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2]).join('');

  it('is set on the web page', () => {
    expect(csp).not.toBe('');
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
    // `${captcha}` is empty unless a Turnstile site key is configured (#49).
    expect(csp).toMatch(/connect-src 'self' \$\{origin\}\$\{captcha\}(;|$)/);
    expect(html).toMatch(/new URL\(url\)\.origin/);
  });

  it('adds the Turnstile origins only when a site key is configured (#49)', () => {
    expect(html).toContain("enabled ? ' https://challenges.cloudflare.com' : ''");
    expect(html).toContain('frame-src https://challenges.cloudflare.com');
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

  it('limits images to this site and Google profile photos, and blocks base and forms', () => {
    expect(html).toContain("img-src 'self' data: blob: https://*.googleusercontent.com");
    expect(html).toContain("base-uri 'none'");
    expect(html).toContain("form-action 'none'");
    expect(html).not.toContain('wss:');
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #48: the web session lives in localStorage, so the web page ships a
// Content-Security-Policy that limits scripts, network calls and plugins.
const root = join(__dirname, '..', '..');
const html = readFileSync(join(root, 'lib', 'webCsp.ts'), 'utf8');
const entry = readFileSync(join(root, 'app', '_layout.tsx'), 'utf8');

describe('web Content-Security-Policy (#48)', () => {
  const csp = /export const WEB_CSP =\s*"([^"]+)"/.exec(html)?.[1] ?? '';

  it('is set on the web page', () => {
    expect(csp).not.toBe('');
  });

  it('is applied first thing in the root layout', () => {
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

  it('allows network calls only to this site and Supabase', () => {
    expect(csp).toMatch(/connect-src 'self' https:\/\/\*\.supabase\.co wss:\/\/\*\.supabase\.co(;|$)/);
  });

  it('blocks plugins and base-tag overrides', () => {
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
  });
});

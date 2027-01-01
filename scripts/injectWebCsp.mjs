// Writes the web Content-Security-Policy (#48) into the exported dist/index.html
// as the first tag in <head>, so the policy applies to the whole document.
// The policy text is read from lib/webCsp.ts so there is one source of truth.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const htmlPath = path.join(root, process.argv[2] || 'dist', 'index.html');
const src = fs.readFileSync(path.join(root, 'lib', 'webCsp.ts'), 'utf8');

const { buildPolicyFromSource, readCspLiterals } = require('./ci/webCspPolicy.cjs');

// The substituted values come from lib/webCsp.ts too, not copies of it: see
// readCspLiterals(). Copying them was the same drift the template extraction
// prevents, one level down.
const literals = readCspLiterals(src);

function envUrl() {
  if (process.env.EXPO_PUBLIC_SUPABASE_URL) return process.env.EXPO_PUBLIC_SUPABASE_URL;
  const envFile = path.join(root, '.env');
  if (!fs.existsSync(envFile)) return undefined;
  const m = /^EXPO_PUBLIC_SUPABASE_URL=(.*)$/m.exec(fs.readFileSync(envFile, 'utf8'));
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : undefined;
}

let origin = literals.supabaseWildcard;
try {
  const u = envUrl();
  if (u) origin = new URL(u).origin;
} catch {}

// Captcha origins are added only when a site key is configured, matching
// captchaCspOrigins() in lib/webCsp.ts (#49).
const captcha = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ? literals.captchaOrigins : '';
const frameSrc = captcha ? literals.captchaFrameSrc : '';

const csp = buildPolicyFromSource(src, { origin, captcha, frameSrc });
if (!csp.includes("script-src 'self'")) throw new Error('injectWebCsp: unexpected policy');

let html = fs.readFileSync(htmlPath, 'utf8');
if (/http-equiv="Content-Security-Policy"/i.test(html)) {
  console.log('injectWebCsp: policy already present');
} else {
  const tag = `<meta http-equiv="Content-Security-Policy" content="${csp}">`;
  if (!/<head[^>]*>/.test(html)) throw new Error('injectWebCsp: no <head> in ' + htmlPath);
  html = html.replace(/<head[^>]*>/, (h) => h + tag);
  fs.writeFileSync(htmlPath, html);
  console.log('injectWebCsp: policy added to ' + htmlPath);
}

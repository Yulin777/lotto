// Writes the web Content-Security-Policy (#48) into the exported dist/index.html
// as the first tag in <head>, so the policy applies to the whole document.
// The policy text is read from lib/webCsp.ts so there is one source of truth.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const htmlPath = path.join(root, process.argv[2] || 'dist', 'index.html');
const src = fs.readFileSync(path.join(root, 'lib', 'webCsp.ts'), 'utf8');

function envUrl() {
  if (process.env.EXPO_PUBLIC_SUPABASE_URL) return process.env.EXPO_PUBLIC_SUPABASE_URL;
  const envFile = path.join(root, '.env');
  if (!fs.existsSync(envFile)) return undefined;
  const m = /^EXPO_PUBLIC_SUPABASE_URL=(.*)$/m.exec(fs.readFileSync(envFile, 'utf8'));
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : undefined;
}

let origin = 'https://*.supabase.co';
try {
  const u = envUrl();
  if (u) origin = new URL(u).origin;
} catch {}

const tpl = /export function buildWebCsp[\s\S]*?return \(([\s\S]*?)\);\n}/.exec(src);
if (!tpl) throw new Error('injectWebCsp: could not read the policy from lib/webCsp.ts');
// Captcha origins are added only when a site key is configured, matching
// captchaCspOrigins() in lib/webCsp.ts (#49).
const captcha = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ? ' https://challenges.cloudflare.com' : '';
const parts = [...tpl[1].matchAll(/"([^"]*)"|`([^`]*)`/g)].map((m) =>
  (m[1] ?? m[2]).replace('${origin}', origin).replace('${captcha}', captcha),
);
const csp = parts.join('');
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

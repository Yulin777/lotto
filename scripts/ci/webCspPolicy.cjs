// Reads the Content-Security-Policy out of lib/webCsp.ts so the exported HTML
// (scripts/injectWebCsp.mjs) and the app (lib/webCsp.ts) cannot drift apart.
//
// The builder is a single template literal with `${origin}`, `${captcha}` and
// `${frameSrc}` placeholders. Anything expressed as variable concatenation is
// invisible to this extractor and would silently vanish from the shipped page,
// which is exactly what happened with the Turnstile origins (#49 review).
// scripts/ci/webCsp.spec.ts asserts this extractor's output equals the builder's
// for both states, so a future refactor cannot reintroduce that.

const BUILDER = /export function buildWebCsp[\s\S]*?return `([^`]*)`;/;

function readPolicyTemplate(source) {
  const match = BUILDER.exec(source);
  if (!match) throw new Error('webCspPolicy: could not find the buildWebCsp template literal');
  return match[1];
}

function substitute(template, values) {
  return template.replace(/\$\{(\w+)\}/g, (_whole, name) => {
    if (!(name in values)) {
      throw new Error(`webCspPolicy: unknown placeholder \${${name}} in the policy template`);
    }
    return values[name];
  });
}

const functionBody = (name) =>
  new RegExp(`export function ${name}\\([^)]*\\)[^{]*\\{([\\s\\S]*?)\\n\\}`);

/**
 * The literals the injector substitutes into the template, read from lib/webCsp.ts
 * instead of being copied into the injector (#49 review follow-up).
 *
 * Copying them was the same drift the template extraction prevents, one level down:
 * scripts/ci/webCsp.spec.ts fed buildPolicyFromSource its own values, so a change to
 * captchaCspOrigins(), captchaFrameSrc() or supabaseOrigin() would ship a page whose
 * policy differs from the app's while every test stayed green. Reading them here makes
 * the app's functions the only place those strings exist.
 *
 * @param {string} source contents of lib/webCsp.ts
 * @returns {{supabaseWildcard: string, captchaOrigins: string, captchaFrameSrc: string}}
 */
function readCspLiterals(source) {
  const literal = (fn, pattern, what) => {
    const body = functionBody(fn).exec(source);
    if (!body) throw new Error(`webCspPolicy: could not find ${fn}`);
    const match = pattern.exec(body[1]);
    if (!match) throw new Error(`webCspPolicy: no ${what} literal in ${fn}`);
    return match[1];
  };
  return {
    supabaseWildcard: literal('supabaseOrigin', /'(https:\/\/[^']+)'/, 'wildcard origin'),
    captchaOrigins: literal('captchaCspOrigins', /'([^']*challenges\.cloudflare\.com)'/, 'captcha origin'),
    captchaFrameSrc: literal('captchaFrameSrc', /'(frame-src[^']*)'/, 'frame-src'),
  };
}

/**
 * @param {string} source contents of lib/webCsp.ts
 * @param {{origin: string, captcha: string, frameSrc: string}} values
 */
function buildPolicyFromSource(source, values) {
  return substitute(readPolicyTemplate(source), values);
}

module.exports = { buildPolicyFromSource, readPolicyTemplate, readCspLiterals };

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

/**
 * @param {string} source contents of lib/webCsp.ts
 * @param {{origin: string, captcha: string, frameSrc: string}} values
 */
function buildPolicyFromSource(source, values) {
  return substitute(readPolicyTemplate(source), values);
}

module.exports = { buildPolicyFromSource, readPolicyTemplate };

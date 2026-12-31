// Fails when `npm audit --omit=dev` reports an advisory that is not in
// scripts/ci/auditAllowlist.json (#94).
//
// The repo carries advisories it cannot fix today, mostly inside the Expo
// build toolchain. CI pins the exact advisory ids so the set can only shrink:
// a new advisory fails, and a fixed one is printed so it can be removed.
//
// `node scripts/ci/checkAudit.cjs --update` rewrites the allowlist from the
// current audit. Every entry needs a `why` saying why it is accepted.
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..', '..');
const allowlistPath = join(__dirname, 'auditAllowlist.json');

/** Every advisory behind `npm audit --json`, as {id, package, severity}. Pure. */
function collectAdvisories(audit) {
  const found = new Map();
  for (const [packageName, entry] of Object.entries(audit.vulnerabilities ?? {})) {
    for (const via of entry.via ?? []) {
      if (typeof via !== 'object' || via === null) continue; // a string names another package
      const id = /(GHSA-[\w-]+)/.exec(via.url ?? '')?.[1] ?? String(via.source ?? via.title);
      found.set(id, { id, package: via.name ?? packageName, severity: via.severity ?? entry.severity });
    }
  }
  return [...found.values()].sort((a, b) => a.package.localeCompare(b.package) || a.id.localeCompare(b.id));
}

/** Compare the audit to the allowlist. Pure. */
function compareAllowlist(allowlist, advisories) {
  const allowed = new Map();
  for (const [packageName, entry] of Object.entries(allowlist.packages ?? {})) {
    for (const id of entry.advisories ?? []) allowed.set(id, packageName);
  }
  const unexpected = advisories.filter((a) => !allowed.has(a.id));
  const currentIds = new Set(advisories.map((a) => a.id));
  const stale = [...allowed.keys()].filter((id) => !currentIds.has(id));
  return { unexpected, stale };
}

/**
 * Allowlist entries with no reason. A regenerated allowlist carries an empty
 * `why` for every new advisory, so the gate stays red until a person explains
 * the acceptance instead of leaving a TODO behind (#94 review).
 */
function unexplainedPackages(allowlist) {
  return Object.entries(allowlist.packages ?? {})
    .filter(([, entry]) => !String(entry.why ?? '').trim() || /^todo\b/i.test(String(entry.why).trim()))
    .map(([packageName]) => packageName)
    .sort();
}

function runAudit() {
  try {
    return execFileSync('npm', ['audit', '--omit=dev', '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  } catch (error) {
    // npm exits non-zero whenever the audit finds anything; that is the normal path.
    if (typeof error.stdout === 'string' && error.stdout.trim().startsWith('{')) return error.stdout;
    throw error;
  }
}

/** npm can exit with a JSON error payload and no report; that must not pass. */
function assertUsableReport(audit) {
  if (!audit || typeof audit !== 'object' || audit.error || !audit.metadata) {
    const detail = audit && audit.error ? JSON.stringify(audit.error).slice(0, 300) : 'no metadata in the report';
    throw new Error(`npm audit did not return a report (${detail}). The gate fails closed; re-run when the registry is reachable.`);
  }
}

function main() {
  const audit = JSON.parse(runAudit());
  assertUsableReport(audit);
  const advisories = collectAdvisories(audit);
  const allowlist = JSON.parse(readFileSync(allowlistPath, 'utf8'));

  if (process.argv.includes('--update')) {
    const rank = { low: 1, moderate: 2, high: 3, critical: 4 };
    const packages = {};
    for (const { id, package: packageName, severity } of advisories) {
      const existing = allowlist.packages?.[packageName];
      packages[packageName] = packages[packageName] ?? {
        severity: existing?.severity || severity,
        // No placeholder: an entry without a reason fails the check below, so a
        // regenerated allowlist cannot pass until someone says why (#94 review).
        why: existing?.why ?? '',
        advisories: existing?.advisories?.filter((known) => advisories.some((a) => a.id === known)) ?? [],
      };
      const entry = packages[packageName];
      if ((rank[severity] ?? 0) > (rank[entry.severity] ?? 0)) entry.severity = severity;
      if (!entry.advisories.includes(id)) entry.advisories.push(id);
    }
    for (const [packageName, entry] of Object.entries(packages)) entry.advisories.sort();
    writeFileSync(
      allowlistPath,
      `${JSON.stringify({ note: 'Known `npm audit --omit=dev` advisories (#94). CI fails on anything not listed here. Regenerate with node scripts/ci/checkAudit.cjs --update.', packages }, null, 2)}\n`,
    );
    console.log(`Allowlist updated: ${advisories.length} advisories in ${Object.keys(packages).length} packages.`);
    return;
  }

  const unexplained = unexplainedPackages(allowlist);
  if (unexplained.length > 0) {
    console.error('These allowlist entries do not say why the advisory is accepted:');
    for (const packageName of unexplained) console.error(`  ${packageName}`);
    console.error('Write the reason in scripts/ci/auditAllowlist.json; a placeholder is not enough.');
    process.exit(1);
  }

  const { unexpected, stale } = compareAllowlist(allowlist, advisories);

  for (const id of stale) {
    console.log(`fixed: ${id} is no longer reported; remove it from scripts/ci/auditAllowlist.json`);
  }

  if (unexpected.length > 0) {
    console.error('npm audit --omit=dev reports advisories that are not in scripts/ci/auditAllowlist.json:');
    for (const { id, package: packageName, severity } of unexpected) {
      console.error(`  ${severity.padEnd(8)} ${packageName} ${id} https://github.com/advisories/${id}`);
    }
    console.error('Fix or upgrade the package, or add the advisory to the allowlist with a reason.');
    process.exit(1);
  }

  console.log(`npm audit --omit=dev within the allowlist: ${advisories.length} known advisories.`);
}

if (require.main === module) main();

module.exports = { assertUsableReport, collectAdvisories, compareAllowlist, unexplainedPackages };

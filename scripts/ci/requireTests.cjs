// Fails when non-test source under app/, features/, lib/, components/, supabase/ or design-system/
// changed but no test or snapshot file changed, unless every such commit message
// contains "[no-test]" followed by a reason.
const { execSync } = require('node:child_process');

const base = process.env.BASE_SHA;
const head = process.env.HEAD_SHA || 'HEAD';
const run = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();

if (!base || /^0+$/.test(base)) {
  console.log('No base commit to compare; skipping.');
  process.exit(0);
}

let range;
try {
  run(`git cat-file -e ${base}^{commit}`);
  range = `${base}...${head}`;
} catch {
  range = `${base}..${head}`;
}
let files;
try {
  files = run(`git diff --name-only ${range}`).split('\n').filter(Boolean);
} catch {
  files = run(`git diff --name-only ${base} ${head}`).split('\n').filter(Boolean);
}

const isTest = (f) => /\.(spec|test)\.[jt]sx?$/.test(f) || /(^|\/)__snapshots__\//.test(f) || /^e2e\/.*\.(png|ts)$/.test(f) || /\.snap$/.test(f);
const isSource = (f) => /^(app|features|lib|components|supabase|design-system)\//.test(f) && !isTest(f) && !/\.(md|png|jpg)$/.test(f);

const sourceChanged = files.filter(isSource);
const testsChanged = files.filter(isTest);
console.log(`Changed source files: ${sourceChanged.length}; changed test/snapshot files: ${testsChanged.length}`);

if (sourceChanged.length === 0 || testsChanged.length > 0) {
  console.log('Test requirement satisfied.');
  process.exit(0);
}

const messages = run(`git log --format=%B%x00 ${base}..${head}`).split('\0').map((m) => m.trim()).filter(Boolean);
const excused = messages.length > 0 && messages.every((m) => /\[no-test\]\s*\S+/.test(m));
if (excused) {
  console.log('No test changed, but every commit message has [no-test] with a reason.');
  process.exit(0);
}
console.error('These source files changed without any test or snapshot change:');
for (const f of sourceChanged) console.error(`  ${f}`);
console.error('Add a test that locks the change, or add "[no-test] <reason>" to the commit message.');
process.exit(1);

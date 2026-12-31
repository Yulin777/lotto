// Pull-request check for changelog and decision fragments.
// Fails if the PR:
//  a) edits CHANGELOG.md or docs/decisions.md directly, unless the PR title or a commit has [release];
//  b) changes app-facing code (app/, features/, components/, lib/, locales/, supabase/) but adds no
//     changelog/unreleased/*.md fragment, unless the PR title or a commit has [no-changelog].
const { execSync } = require('node:child_process');

const isTest = (f) => /\.(spec|test)\.[jt]sx?$/.test(f) || /(^|\/)__snapshots__\//.test(f);
const isAppFacing = (f) =>
  /^(app|features|components|lib|locales|supabase)\//.test(f) && !isTest(f) && !/\.md$/.test(f);
const isFragment = (f) => /^changelog\/unreleased\/.+\.md$/.test(f);
const isSharedDoc = (f) => f === 'CHANGELOG.md' || f === 'docs/decisions.md';

// changes: [{ status: 'A'|'M'|'D'|..., path }], messages: commit messages, prTitle
function evaluate({ changes, messages = [], prTitle = '' }) {
  const text = [prTitle, ...messages].join('\n');
  const errors = [];

  const shared = changes.filter((c) => isSharedDoc(c.path)).map((c) => c.path);
  if (shared.length > 0 && !/\[release\]/.test(text)) {
    errors.push(
      'This PR edits ' + shared.join(' and ') + ' directly.\n' +
        'Do not edit these files by hand: add changelog/unreleased/<slug>.md or docs/decisions/<date>-<slug>.md instead (see changelog/README.md).\n' +
        'Only the release commit that runs "npm run release-notes" may change them, with [release] in its message or the PR title.',
    );
  }

  const app = changes.filter((c) => isAppFacing(c.path)).map((c) => c.path);
  const fragment = changes.some((c) => c.status !== 'D' && isFragment(c.path));
  if (app.length > 0 && !fragment && !/\[no-changelog\]/.test(text)) {
    errors.push(
      'This PR changes app-facing code but adds no changelog fragment:\n' +
        app.map((f) => '  ' + f).join('\n') +
        '\nAdd changelog/unreleased/<pr-or-slug>.md with a category and one or two plain-language lines for users (see changelog/README.md).\n' +
        'If users notice nothing (refactor, internal fix), add [no-changelog] to a commit message or the PR title.',
    );
  }
  return { ok: errors.length === 0, errors };
}

function main() {
  const base = process.env.BASE_SHA;
  const head = process.env.HEAD_SHA || 'HEAD';
  const prTitle = process.env.PR_TITLE || '';
  const run = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();
  if (!base || /^0+$/.test(base)) {
    console.log('No base commit to compare; skipping.');
    return 0;
  }
  let range = base + '...' + head;
  try {
    run('git merge-base ' + base + ' ' + head);
  } catch {
    range = base + ' ' + head;
  }
  const changes = run('git diff --name-status ' + range)
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      const [status, ...paths] = l.split('\t');
      // Renames list old and new path; use the new path.
      return { status: status[0], path: paths[paths.length - 1] };
    });
  const messages = run('git log --format=%B%x00 ' + base + '..' + head).split('\0').map((m) => m.trim()).filter(Boolean);
  const result = evaluate({ changes, messages, prTitle });
  if (result.ok) {
    console.log('Changelog check passed.');
    return 0;
  }
  for (const e of result.errors) console.error('\n' + e + '\n');
  return 1;
}

if (require.main === module) process.exit(main());

module.exports = { evaluate };

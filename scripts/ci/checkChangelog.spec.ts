import { execSync } from 'child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const { evaluate } = require('./checkChangelog.cjs');

const app = [{ status: 'M', path: 'features/results/Results.tsx' }];

describe('changelog CI check logic', () => {
  it('fails an app change without a fragment, and says what to do', () => {
    const r = evaluate({ changes: app, messages: ['fix results'] });
    expect(r.ok).toBe(false);
    expect(r.errors.join('\n')).toMatch(/changelog\/unreleased\/<pr-or-slug>\.md/);
    expect(r.errors.join('\n')).toMatch(/\[no-changelog\]/);
  });

  it('passes an app change with a new fragment', () => {
    expect(evaluate({ changes: [...app, { status: 'A', path: 'changelog/unreleased/74-retry.md' }] }).ok).toBe(true);
  });

  it('does not count a deleted fragment', () => {
    expect(evaluate({ changes: [...app, { status: 'D', path: 'changelog/unreleased/old.md' }] }).ok).toBe(false);
  });

  it('passes with [no-changelog] in a commit or the PR title', () => {
    expect(evaluate({ changes: app, messages: ['refactor [no-changelog]'] }).ok).toBe(true);
    expect(evaluate({ changes: app, prTitle: 'Split file [no-changelog]' }).ok).toBe(true);
  });

  it('ignores tests, docs and non-app folders', () => {
    const changes = [
      { status: 'M', path: 'lib/a.spec.ts' },
      { status: 'M', path: 'features/sets/README.md' },
      { status: 'M', path: 'scripts/x.cjs' },
    ];
    expect(evaluate({ changes }).ok).toBe(true);
  });

  it('fails a direct edit of CHANGELOG.md or docs/decisions.md unless [release]', () => {
    for (const path of ['CHANGELOG.md', 'docs/decisions.md']) {
      const r = evaluate({ changes: [{ status: 'M', path }] });
      expect(r.ok).toBe(false);
      expect(r.errors.join('\n')).toMatch(/docs\/decisions\/<date>-<slug>\.md/);
      expect(evaluate({ changes: [{ status: 'M', path }], messages: ['Release 1.1 [release]'] }).ok).toBe(true);
    }
  });

  it('allows decision fragments', () => {
    expect(evaluate({ changes: [{ status: 'A', path: 'docs/decisions/2027-01-05-x.md' }] }).ok).toBe(true);
  });
});

describe('changelog CI check on a git repo', () => {
  function repo() {
    const dir = mkdtempSync(join(tmpdir(), 'chklog-'));
    const git = (cmd: string) => execSync('git ' + cmd, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
    git('init -q -b main');
    git('config user.email t@example.com');
    git('config user.name t');
    writeFileSync(join(dir, 'README.md'), 'x');
    git('add .');
    git('commit -q -m init');
    return { dir, git };
  }
  function commit(dir: string, git: (c: string) => string, file: string, msg: string) {
    mkdirSync(join(dir, file, '..'), { recursive: true });
    writeFileSync(join(dir, file), String(Math.random()));
    git('add .');
    execSync('git commit -q -m "' + msg + '"', { cwd: dir });
    return git('rev-parse HEAD');
  }
  function run(dir: string, base: string, head: string, title = '') {
    try {
      execSync('node ' + join(__dirname, 'checkChangelog.cjs'), {
        cwd: dir,
        env: { ...process.env, BASE_SHA: base, HEAD_SHA: head, PR_TITLE: title },
        stdio: 'pipe',
      });
      return 0;
    } catch (e: any) {
      return e.status as number;
    }
  }

  it('fails without a fragment and passes with one', () => {
    const { dir, git } = repo();
    const base = git('rev-parse HEAD');
    const head = commit(dir, git, 'lib/a.ts', 'change');
    expect(run(dir, base, head)).toBe(1);
    const head2 = commit(dir, git, 'changelog/unreleased/a.md', 'note');
    expect(run(dir, base, head2)).toBe(0);
  });

  it('fails when the PR edits docs/decisions.md', () => {
    const { dir, git } = repo();
    const base = git('rev-parse HEAD');
    const head = commit(dir, git, 'docs/decisions.md', 'decision');
    expect(run(dir, base, head)).toBe(1);
  });
});

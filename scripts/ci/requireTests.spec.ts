import { execSync } from 'child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'reqtests-'));
  const git = (cmd: string) => execSync(`git ${cmd}`, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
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
  execSync(`git commit -q -m "${msg}"`, { cwd: dir });
  return git('rev-parse HEAD');
}

function check(dir: string, base: string, head: string) {
  try {
    execSync(`node ${join(__dirname, 'requireTests.cjs')}`, {
      cwd: dir,
      env: { ...process.env, BASE_SHA: base, HEAD_SHA: head },
      stdio: 'pipe',
    });
    return 0;
  } catch (e: any) {
    return e.status as number;
  }
}

describe('require-tests CI check', () => {
  it('fails when source changes without a test', () => {
    const { dir, git } = repo();
    const base = git('rev-parse HEAD');
    const head = commit(dir, git, 'features/a.ts', 'change logic');
    expect(check(dir, base, head)).toBe(1);
  });

  it('passes when a test changes with the source', () => {
    const { dir, git } = repo();
    const base = git('rev-parse HEAD');
    commit(dir, git, 'lib/a.ts', 'change');
    const head = commit(dir, git, 'lib/a.spec.ts', 'test');
    expect(check(dir, base, head)).toBe(0);
  });

  it('passes with [no-test] and a reason', () => {
    const { dir, git } = repo();
    const base = git('rev-parse HEAD');
    const head = commit(dir, git, 'app/a.tsx', 'rename [no-test] comment only');
    expect(check(dir, base, head)).toBe(0);
  });

  it('fails with [no-test] and no reason', () => {
    const { dir, git } = repo();
    const base = git('rev-parse HEAD');
    const head = commit(dir, git, 'supabase/functions/x/index.ts', 'change [no-test]');
    expect(check(dir, base, head)).toBe(1);
  });

  it('ignores changes outside the source folders', () => {
    const { dir, git } = repo();
    const base = git('rev-parse HEAD');
    const head = commit(dir, git, 'docs/readme.md', 'docs');
    expect(check(dir, base, head)).toBe(0);
  });
});

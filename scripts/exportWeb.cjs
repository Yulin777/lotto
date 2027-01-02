#!/usr/bin/env node
/**
 * Web export with the build stamp baked in (What's new / About show
 * version · commit · build date).
 *
 * The stamp must not lie: a dirty tree, an env commit disagreeing with git
 * HEAD, a stale/impossible env date, or a git error all fail the export
 * (pass --allow-dirty to override deliberately, e.g. exporting a
 * reconstructed tree with no .git). Hosting must run `npm run export:web`
 * as its build command or the deployed stamp stays `dev · dev`.
 */
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const SHA = /^[0-9a-f]{7,40}$/i;

function isRealDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return (
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(m) - 1 &&
    date.getUTCDate() === Number(d)
  );
}

/**
 * Pure: decide the stamp env or throw with the reason.
 * input: { envCommit, envDate, head, dirty, gitError, allowDirty, today }
 * head/dirty are null when there is no .git (reconstructed tree).
 */
function resolveStampEnv({ envCommit, envDate, head, dirty, gitError, allowDirty, today }) {
  if (gitError && !allowDirty) {
    throw new Error(
      `git failed (${gitError}); cannot prove the tree is clean or which commit ` +
        'this is. Fix git (e.g. safe.directory) or pass --allow-dirty deliberately.',
    );
  }
  const commit = (envCommit || head || '').trim();
  if (commit && !SHA.test(commit)) {
    throw new Error(`EXPO_PUBLIC_BUILD_COMMIT is not a commit SHA: ${commit}`);
  }
  if (envCommit && head && envCommit.trim().toLowerCase() !== head.trim().toLowerCase()) {
    throw new Error(
      `EXPO_PUBLIC_BUILD_COMMIT (${envCommit}) disagrees with git HEAD (${head}); ` +
        'the stamp would name the wrong build. Unset it or fix it.',
    );
  }
  if (dirty && !allowDirty) {
    throw new Error(
      'Working tree is dirty: the bundle would contain uncommitted code under a ' +
        'committed stamp. Commit/stash first, or pass --allow-dirty deliberately.',
    );
  }
  const date = (envDate || today).trim();
  if (!isRealDate(date)) {
    throw new Error(`EXPO_PUBLIC_BUILD_DATE is not a real YYYY-MM-DD date: ${date}`);
  }
  if (date !== today) {
    throw new Error(
      `EXPO_PUBLIC_BUILD_DATE (${date}) is not today (${today}); a stale env var ` +
        'would stamp the wrong build date. Unset it.',
    );
  }
  return { commit, date };
}

function gitState(cwd) {
  if (!fs.existsSync(path.join(cwd, '.git'))) return { head: null, dirty: null, gitError: null };
  try {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
    const dirty =
      execFileSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' }).trim() !== '';
    return { head, dirty, gitError: null };
  } catch (error) {
    return { head: null, dirty: null, gitError: String(error.message || error).split('\n')[0] };
  }
}

function main(argv, deps = {}) {
  const {
    env = process.env,
    cwd = path.join(__dirname, '..'),
    today = new Date().toISOString().slice(0, 10),
    state = gitState(cwd),
    spawn = spawnSync,
    exit = (code) => process.exit(code),
    log = console.log,
    warn = console.warn,
    errorLog = console.error,
  } = deps;
  const allowDirty = argv.includes('--allow-dirty');
  const args = argv.filter((a) => a !== '--allow-dirty');
  let stamp;
  try {
    stamp = resolveStampEnv({
      envCommit: env.EXPO_PUBLIC_BUILD_COMMIT,
      envDate: env.EXPO_PUBLIC_BUILD_DATE,
      head: state.head,
      dirty: state.dirty,
      gitError: state.gitError,
      allowDirty,
      today,
    });
  } catch (error) {
    errorLog(`export:web: ${error.message}`);
    return exit(1);
  }
  if (!stamp.commit) warn('export:web: no commit available, stamp will say dev');
  log(`export:web: commit=${stamp.commit || 'dev'} date=${stamp.date}`);
  // Spawn Expo's JS entry with this Node: cross-platform, no shell, no npx
  // fetch, pinned local toolchain. (.cmd shims throw EINVAL without a shell
  // on modern Node.)
  const expoCli = path.join(cwd, 'node_modules', 'expo', 'bin', 'cli');
  const result = spawn(process.execPath, [expoCli, 'export', '--platform', 'web', ...args], {
    cwd,
    env: {
      ...env,
      EXPO_PUBLIC_BUILD_COMMIT: stamp.commit,
      EXPO_PUBLIC_BUILD_DATE: stamp.date,
    },
    stdio: 'inherit',
  });
  if (result.error) {
    errorLog(`export:web: failed to run expo: ${result.error.message}`);
    return exit(1);
  }
  return exit(result.status ?? 1);
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { resolveStampEnv, main };

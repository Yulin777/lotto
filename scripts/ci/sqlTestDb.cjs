// Local/behavioral SQL tests: runs migration SQL against a throwaway Postgres.
// Uses LOTTO_SQL_TEST_URL if set; otherwise starts a temporary cluster with the
// local PostgreSQL binaries (installed on the box). Returns null when neither is
// available (e.g. GitHub CI), and callers skip with a clear message.
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

let started = null;

/**
 * Where the local PostgreSQL server binaries live, newest first. The box that
 * runs these tests may have 14, 16 or 17 installed; hardcoding one version made
 * every SQL test skip silently on the others (#127).
 */
function postgresBinDirs(root = '/usr/lib/postgresql') {
  try {
    return fs
      .readdirSync(root)
      .filter((name) => /^\d+$/.test(name))
      .sort((a, b) => Number(b) - Number(a))
      .map((name) => path.join(root, name, 'bin'))
      .filter((dir) => fs.existsSync(path.join(dir, 'initdb')));
  } catch {
    return [];
  }
}

function has(cmd) {
  return spawnSync('sh', ['-c', `command -v ${cmd}`], { stdio: 'ignore' }).status === 0;
}

function startTempCluster() {
  const BIN = postgresBinDirs()[0];
  if (!BIN) return null;
  const dir = fs.mkdtempSync('/tmp/lotto-pg-');
  const port = 55000 + Math.floor(Math.random() * 900);
  execFileSync(path.join(BIN, 'initdb'), ['-D', dir, '-U', 'postgres', '-A', 'trust'], { stdio: 'ignore' });
  execFileSync(path.join(BIN, 'pg_ctl'), ['-D', dir, '-o', `-p ${port} -k /tmp -c listen_addresses=''`, '-l', path.join(dir, 'log'), '-w', 'start'], { stdio: 'ignore' });
  started = dir;
  return { host: '/tmp', port: String(port) };
}

function connect() {
  if (!has('psql')) return null;
  if (process.env.LOTTO_SQL_TEST_URL) return { url: process.env.LOTTO_SQL_TEST_URL };
  return startTempCluster();
}

function stop() {
  const BIN = postgresBinDirs()[0];
  if (started && BIN) {
    spawnSync(path.join(BIN, 'pg_ctl'), ['-D', started, '-m', 'immediate', 'stop'], { stdio: 'ignore' });
    fs.rmSync(started, { recursive: true, force: true });
    started = null;
  }
}

/**
 * One database per suite. The behavioral SQL specs each create the same tables
 * (`subscriptions`, `sets`, ...) and Jest runs suites in parallel workers, so a shared
 * database makes them collide with "already exists" errors that have nothing to do with
 * the code under test (#127). The connecting role therefore needs CREATEDB: in CI it is
 * `postgres`, but a local Postgres whose user lacks the privilege throws here instead of
 * skipping.
 */
const isolated = [];

function swapDatabase(url, name) {
  const parsed = new URL(url);
  parsed.pathname = '/' + name;
  return parsed.toString();
}

function isolatedDatabase(conn, prefix = 'lotto_test') {
  const name = `${prefix}_${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
  psql(conn, `create database ${name}`);
  const child = conn.url ? { url: swapDatabase(conn.url, name) } : { ...conn, db: name };
  isolated.push({ conn, name });
  return child;
}

/** Drop every database this process created. Call from afterAll. */
function dropIsolated() {
  for (const { conn, name } of isolated.splice(0)) {
    try {
      psql(conn, `drop database if exists ${name} with (force)`);
    } catch {
      // A leftover test database is not worth failing a green run over, but say
      // so: otherwise a local run leaves lotto_test_* databases behind silently.
      console.warn(`could not drop the isolated test database ${name}`);
    }
  }
}

function psql(conn, sql, db = conn.db || 'postgres') {
  // A URL already names its database; passing -d beside it makes psql read the
  // URL as a role name.
  const args = conn.url
    ? [conn.url]
    : ['-h', conn.host, '-p', conn.port, '-U', 'postgres', '-d', db];
  const r = spawnSync('psql', [...args, '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-A', '-t'], { input: sql, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`psql failed: ${r.stderr}\n${r.stdout}`);
  return r.stdout.trim();
}

/**
 * A connection the tests may use, or a loud failure when this run requires one.
 *
 * Locally a missing server means the behavioral SQL tests skip, which is fine.
 * In CI it is not: a skipped test is a green check for code nobody ran, which is
 * exactly the hole #127 describes. `LOTTO_SQL_REQUIRED=1` asks for the same
 * strictness locally.
 */
function requireConnection(env = process.env, connectFn = connect) {
  const conn = connectFn();
  if (conn) return conn;
  if (env.CI || env.LOTTO_SQL_REQUIRED === '1') {
    throw new Error(
      '[sqlTestDb] no Postgres available, but this run requires one. Set LOTTO_SQL_TEST_URL, ' +
        'or install PostgreSQL server binaries so a temporary cluster can start.',
    );
  }
  return null;
}

module.exports = { connect, requireConnection, postgresBinDirs, stop, psql, isolatedDatabase, dropIsolated };

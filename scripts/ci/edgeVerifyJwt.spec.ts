// The JWT setting of every Edge Function has to be written down.
//
// `supabase functions deploy <name>` takes verify_jwt from supabase/config.toml and
// defaults to true, which is wrong for every function pg_cron or the relay script
// calls: they authenticate with a random secret, not a Supabase JWT. Before this
// file existed the setting lived nowhere but the deployed project, so one redeploy
// would have broken the draw pipeline. This spec is the lock: a function
// without a setting, or with the wrong one, fails the suite.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const CONFIG = path.join(ROOT, 'supabase/config.toml');
const FUNCTIONS_DIR = path.join(ROOT, 'supabase/functions');

/** verify_jwt per function, as the file records it. */
function readVerifyJwt(toml: string): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  let current: string | null = null;
  for (const raw of toml.split('\n')) {
    const line = raw.trim();
    const header = /^\[functions\.([A-Za-z0-9_]+)\]$/.exec(line);
    if (header) {
      current = header[1];
      continue;
    }
    if (line.startsWith('[')) {
      current = null;
      continue;
    }
    const setting = /^verify_jwt\s*=\s*(true|false)$/.exec(line);
    if (setting && current) out[current] = setting[1] === 'true';
  }
  return out;
}

describe('supabase/config.toml', () => {
  const toml = fs.readFileSync(CONFIG, 'utf8');
  const settings = readVerifyJwt(toml);

  const functions = fs
    .readdirSync(FUNCTIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== '_shared')
    .map((entry) => entry.name)
    .sort();

  it('lists every deployed function', () => {
    expect(functions.length).toBeGreaterThan(0);
    expect(Object.keys(settings).sort()).toEqual(functions);
  });

  it('keeps the gateway check off where a cron or the relay script calls the function', () => {
    // These callers send CRON_SECRET or the random Vault secret, which is not a JWT.
    for (const name of [
      'fetchDrawResults',
      'precomputeAnalytics',
      'sendNotifications',
      'computeMatches',
      'seedHistoricalDraws',
      'ingestDrawPrizes',
    ]) {
      expect({ name, verify_jwt: settings[name] }).toEqual({ name, verify_jwt: false });
    }
  });

  it('keeps the gateway check on for the functions the app calls with a user JWT', () => {
    for (const name of ['deleteAccount', 'validateIap']) {
      expect({ name, verify_jwt: settings[name] }).toEqual({ name, verify_jwt: true });
    }
  });
});

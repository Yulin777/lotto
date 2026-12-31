// Draw-night pipeline health: the freshness check only notices "no new draw arrived".
// This one verifies the *outcome* of the whole chain for the latest stored draw:
// results stored, matches computed, notifications sent, analytics recomputed.
// Runs against the public REST API with the anon key, like checkDrawFreshness.cjs.
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const GRACE_HOURS = Number(process.env.GRACE_HOURS || 6);

const headers = () => ({ apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` });

async function rest(path, extraHeaders = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { ...headers(), ...extraHeaders } });
  if (!res.ok) throw new Error(`Supabase REST ${path} returned HTTP ${res.status}`);
  return res;
}

/**
 * Pure evaluation of the checks, so the workflow's decision is testable without
 * a database. `input` is what the REST reads returned.
 */
function evaluatePipelineHealth(input) {
  const { latestDraw, matchCount, analyticsComputedAt, notificationRuns, httpFailures, now } = input;
  const problems = [];

  if (!latestDraw) {
    return { ok: false, problems: ['no draw is stored'], summary: 'No draw stored at all.' };
  }

  const closedAt = latestDraw.closedAt ? new Date(latestDraw.closedAt) : null;
  const hoursSinceClose = closedAt ? (now.getTime() - closedAt.getTime()) / 3600_000 : null;
  const pastGrace = hoursSinceClose !== null && hoursSinceClose > GRACE_HOURS;

  if (pastGrace && matchCount === null) {
    problems.push(`draw ${latestDraw.drawNumber}: matches could not be counted (lotto_matches_count is unavailable)`);
  } else if (pastGrace && !matchCount) {
    problems.push(`draw ${latestDraw.drawNumber}: no matches computed ${hoursSinceClose.toFixed(1)}h after the close`);
  }

  if (pastGrace && analyticsComputedAt) {
    const computed = new Date(analyticsComputedAt);
    if (computed.getTime() < closedAt.getTime()) {
      problems.push(`draw ${latestDraw.drawNumber}: analytics were last computed before the close (${analyticsComputedAt})`);
    }
  }

  // Only checked when the notification log exists (migration 017); older projects skip it.
  if (pastGrace && notificationRuns !== null && notificationRuns === 0) {
    problems.push(`draw ${latestDraw.drawNumber}: no notification run recorded`);
  }

  // pg_net sends are fire-and-forget, so a 401 or a timeout on the analytics or
  // notification call only shows up here (#99). `null` means the response log is
  // not readable on this project, which is "cannot tell", not a failure.
  if (pastGrace && httpFailures !== null && httpFailures !== undefined && httpFailures > 0) {
    problems.push(`draw ${latestDraw.drawNumber}: ${httpFailures} pg_net send(s) failed since the close`);
  }

  return {
    ok: problems.length === 0,
    problems,
    summary:
      problems.length === 0
        ? `Draw ${latestDraw.drawNumber}: ${matchCount} matches, analytics computed ${analyticsComputedAt ?? 'never'}, ${
            httpFailures === null || httpFailures === undefined ? 'pg_net responses unreadable' : `${httpFailures} failed pg_net sends`
          }.`
        : problems.join('; '),
  };
}


/**
 * Matches for a draw, counted on the server by `lotto_matches_count`, because
 * the anon role cannot read other users' rows from `matches` (RLS, #153).
 * Returns null when the RPC is not available yet, so the check reports
 * "unknown" instead of failing every night.
 */
async function matchCountFor(drawNumber) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/lotto_matches_count`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_draw_number: drawNumber }),
  });
  if (!res.ok) return null;
  const value = await res.json();
  return typeof value === 'number' ? value : null;
}

/**
 * Finished notification runs for a draw, counted on the server. Returns null when
 * the RPC is unavailable, which the evaluation treats as "cannot tell" rather
 * than "nothing ran".
 */
async function notificationRunsFor(drawNumber) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/lotto_notification_runs`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_draw_number: drawNumber }),
  });
  if (!res.ok) return null;
  const value = await res.json();
  return typeof value === 'number' ? value : null;
}

/**
 * Failed pg_net responses since the close, counted on the server by
 * `lotto_http_failures` (migration 026). Returns null when the RPC is unavailable,
 * so a project without pg_net reports "unknown" rather than a false alarm.
 */
async function httpFailuresSince(since) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/lotto_http_failures`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_since: since }),
  });
  if (!res.ok) return null;
  const value = await res.json();
  return typeof value === 'number' ? value : null;
}

async function readInput(now) {
  const draws = await (await rest('draws?select=draw_number,date&max_number=eq.37&order=draw_number.desc&limit=1')).json();
  const latest = draws[0] ?? null;
  if (!latest) {
    return { latestDraw: null, matchCount: 0, analyticsComputedAt: null, notificationRuns: null, httpFailures: null, now };
  }

  // `matches` is row-level secured per user, so an anon count is always 0 and
  // would raise a false alarm every night. The count comes from the definer
  // function that runs the same check on the server (#153).
  const matchCount = await matchCountFor(latest.draw_number);

  const analytics = await (
    await rest('analytics_cache?select=computed_at&order=computed_at.desc&limit=1')
  ).json();

  // `notification_runs` is service-role only, so an anon read is refused and the
  // check would never activate. The count comes from the definer function, which
  // returns null while the log does not exist (#153).
  const notificationRuns = await notificationRunsFor(latest.draw_number);

  // The close of the draw date, 22:45 Israel time; the draw itself follows a few minutes later.
  const closedAt = `${latest.date}T20:45:00.000Z`;
  const httpFailures = await httpFailuresSince(closedAt);

  return {
    latestDraw: { drawNumber: latest.draw_number, date: latest.date, closedAt },
    matchCount,
    analyticsComputedAt: analytics[0]?.computed_at ?? null,
    notificationRuns,
    httpFailures,
    now,
  };
}

async function main() {
  if (!SUPABASE_URL || !ANON_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY');
    process.exit(1);
  }
  const now = process.env.NOW ? new Date(process.env.NOW) : new Date();
  const result = evaluatePipelineHealth(await readInput(now));
  console.log(result.summary);
  if (!result.ok) {
    console.error('Draw-night pipeline is incomplete; see the problems above.');
    process.exit(1);
  }
}

if (process.argv[1] && process.argv[1].endsWith('checkPipelineHealth.cjs')) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}

module.exports = { evaluatePipelineHealth };

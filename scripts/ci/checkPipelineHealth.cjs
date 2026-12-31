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
  const { latestDraw, matchCount, analyticsComputedAt, notificationRuns, httpReport, liveFailures, now } = input;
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

  // A cache that has never computed is a problem too, not a pass: the SQL checker
  // flags null, and this one used to skip it (#199 review, pre-existing).
  if (pastGrace) {
    if (!analyticsComputedAt) {
      problems.push(`draw ${latestDraw.drawNumber}: analytics have never been computed`);
    } else if (new Date(analyticsComputedAt).getTime() < closedAt.getTime()) {
      problems.push(`draw ${latestDraw.drawNumber}: analytics were last computed before the close (${analyticsComputedAt})`);
    }
  }

  // Only checked when the notification log exists (migration 017); older projects skip it.
  if (pastGrace && notificationRuns !== null && notificationRuns === 0) {
    problems.push(`draw ${latestDraw.drawNumber}: no notification run recorded`);
  }

  // pg_net sends are fire-and-forget, so a 401 or a timeout on the analytics or
  // notification call only shows up here (#99).
  //
  // Two things are kept apart on purpose (#199 review): a failed send inside the
  // draw-night window means the chain broke and is a problem; a failed send after
  // it is a warning, because a transient 500 that the next hourly sync retried is
  // not worth an issue. And a report we could not read is a problem, not a pass -
  // that is how the wrong column shipped green in the first place.
  const warnings = [];
  if (pastGrace) {
    if (httpReport === null || httpReport === undefined) {
      problems.push(
        `draw ${latestDraw.drawNumber}: the pg_net failure history could not be read (is migration 027 applied?)`,
      );
    } else if (httpReport.snapshots === 0) {
      if (liveFailures === null || liveFailures === undefined) {
        problems.push(
          `draw ${latestDraw.drawNumber}: no pg_net snapshot covers the window, and the live response log is unreadable`,
        );
      } else if (liveFailures > 0) {
        problems.push(
          `draw ${latestDraw.drawNumber}: ${liveFailures} pg_net send(s) failed since the close (live log, no snapshot yet)`,
        );
      } else {
        warnings.push('no pg_net snapshot covers this window yet; the live log had no failures');
      }
    } else {
      if (httpReport.inWindow > 0) {
        problems.push(
          `draw ${latestDraw.drawNumber}: ${httpReport.inWindow} pg_net send(s) failed during the draw-night window`,
        );
      }
      if (httpReport.afterWindow > 0) {
        warnings.push(`${httpReport.afterWindow} pg_net send(s) failed after the draw-night window (retried since)`);
      }
    }
  }

  const httpSummary =
    httpReport && httpReport.snapshots > 0
      ? `${httpReport.inWindow} failed pg_net sends in the draw-night window, ${httpReport.afterWindow} after it`
      : 'no pg_net snapshot covers this window yet';

  return {
    ok: problems.length === 0,
    problems,
    warnings,
    summary:
      problems.length === 0
        ? `Draw ${latestDraw.drawNumber}: ${matchCount} matches, analytics computed ${analyticsComputedAt ?? 'never'}, ${httpSummary}.${
            warnings.length > 0 ? ` Warning: ${warnings.join('; ')}.` : ''
          }`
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
 * The pg_net failure history, counted on the server by `lotto_http_failures_report`
 * (migration 027). It reads snapshots taken every half hour, because pg_net itself
 * keeps responses for six hours and the draw-night sends are long gone by the time
 * this check runs.
 *
 * Returns:
 * - `{ snapshots, inWindow, afterWindow }` when the RPC answered;
 * - `null` when it did not. That is a problem, not a pass: a 404 (migration not
 *   applied) or a 500 must not look like "nothing to report" (#199 review).
 */
async function httpFailuresReport(from, to) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/lotto_http_failures_report`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_from: from, p_to: to }),
  });
  if (!res.ok) return null;
  const value = await res.json();
  if (!value || typeof value !== 'object') return null;
  return {
    snapshots: Number(value.snapshots ?? 0),
    inWindow: Number(value.inWindow ?? 0),
    afterWindow: Number(value.afterWindow ?? 0),
  };
}

/**
 * The live count, used only until the first snapshot covers the window (the day
 * migration 027 is applied). Null means pg_net is not installed or unreadable.
 */
async function liveHttpFailures(since) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/lotto_http_failures`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_since: since }),
  });
  if (!res.ok) return null;
  const value = await res.json();
  return typeof value === 'number' ? value : null;
}

/**
 * 22:45 on the draw date, in Israel, as an instant. The old code hardcoded
 * `T20:45:00.000Z`, which is 22:45 only in winter; in summer the first hour of
 * draw-night sends fell outside the window (#199 review).
 */
function israelClose(dateStr) {
  const wallClock = Date.parse(`${dateStr}T22:45:00Z`);
  let guess = wallClock;
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  for (let i = 0; i < 2; i += 1) {
    const parts = format.formatToParts(new Date(guess));
    const get = (type) => parts.find((part) => part.type === type)?.value;
    const asIfUtc = Date.parse(`${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}Z`);
    if (Number.isNaN(asIfUtc)) break;
    guess += wallClock - asIfUtc;
  }
  return new Date(guess).toISOString();
}

async function readInput(now) {
  const draws = await (await rest('draws?select=draw_number,date&max_number=eq.37&order=draw_number.desc&limit=1')).json();
  const latest = draws[0] ?? null;
  if (!latest) {
    return { latestDraw: null, matchCount: 0, analyticsComputedAt: null, notificationRuns: null, httpReport: null, liveFailures: null, now };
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
  const closedAt = israelClose(latest.date);
  const windowEnd = new Date(Date.parse(closedAt) + 3 * 3600_000).toISOString();
  const httpReport = await httpFailuresReport(closedAt, windowEnd);
  // Only needed until the first snapshot covers the window.
  const liveFailures = httpReport && httpReport.snapshots > 0 ? null : await liveHttpFailures(closedAt);

  return {
    latestDraw: { drawNumber: latest.draw_number, date: latest.date, closedAt },
    matchCount,
    analyticsComputedAt: analytics[0]?.computed_at ?? null,
    notificationRuns,
    httpReport,
    liveFailures,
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
  if (result.warnings && result.warnings.length > 0) {
    for (const warning of result.warnings) console.log(`warning: ${warning}`);
  }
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

module.exports = { evaluatePipelineHealth, israelClose };

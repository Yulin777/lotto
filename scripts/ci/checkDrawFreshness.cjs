// Fails when the latest stored draw is older than the most recent scheduled draw
// (Tuesday or Saturday, 22:45 Asia/Jerusalem) and that draw closed more than
// GRACE_HOURS ago. Uses the public REST API with the anon key.
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const GRACE_HOURS = Number(process.env.GRACE_HOURS || 6);
const TZ = 'Asia/Jerusalem';


function israelParts(d) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short',
    hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value ?? '';
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[get('weekday')];
  return { date: `${get('year')}-${get('month')}-${get('day')}`, wd, minutes: +get('hour') * 60 + +get('minute') };
}
function shift(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
function weekday(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
// UTC instant of 22:45 Israel time on a calendar date.
function closeInstant(date) {
  for (const offset of [2, 3]) {
    const guess = new Date(`${date}T22:45:00Z`);
    const candidate = new Date(guess.getTime() - offset * 3600_000);
    const p = israelParts(candidate);
    if (p.date === date && p.minutes === 22 * 60 + 45) return candidate;
  }
  throw new Error(`cannot resolve close time for ${date}`);
}
function mostRecentScheduledDraw(now) {
  const il = israelParts(now);
  if ((il.wd === 2 || il.wd === 6) && il.minutes >= 22 * 60 + 45) return il.date;
  for (let back = 1; back <= 7; back++) {
    const c = shift(il.date, -back);
    const wd = weekday(c);
    if (wd === 2 || wd === 6) return c;
  }
  throw new Error('no draw day');
}

function evaluateFreshness(latestDate, now, graceHours = GRACE_HOURS) {
  const scheduled = mostRecentScheduledDraw(now);
  const closedAt = closeInstant(scheduled);
  const hoursSinceClose = (now.getTime() - closedAt.getTime()) / 3600_000;
  const stale = !latestDate || latestDate.slice(0, 10) < scheduled;
  return { scheduled, hoursSinceClose, stale, fail: stale && hoursSinceClose > graceHours };
}

if (process.argv[1] && process.argv[1].endsWith('checkDrawFreshness.cjs')) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
async function main() {
  if (!SUPABASE_URL || !ANON_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY');
    process.exit(1);
  }
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/draws?select=draw_number,date&max_number=eq.37&order=draw_number.desc&limit=1`,
    { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } },
  );
  if (!res.ok) {
    console.error(`Supabase REST returned HTTP ${res.status}`);
    process.exit(1);
  }
  const rows = await res.json();
  const latest = rows[0] ?? null;
  const now = process.env.NOW ? new Date(process.env.NOW) : new Date();
  const r = evaluateFreshness(latest?.date ?? null, now);
  console.log(
    `Latest stored draw: ${latest ? `${latest.draw_number} (${latest.date})` : 'none'}; ` +
      `most recent scheduled draw: ${r.scheduled}; ${r.hoursSinceClose.toFixed(1)}h since it closed.`,
  );
  if (r.fail) {
    console.error(`Draw results are stale: no stored draw for ${r.scheduled} more than ${GRACE_HOURS}h after it closed.`);
    process.exit(1);
  }
  console.log(r.stale ? 'Within the grace period; not failing yet.' : 'Draw results are fresh.');
}
module.exports = { evaluateFreshness, mostRecentScheduledDraw };

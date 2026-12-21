import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';

const TIME_RANGES = ['all_time', 'last_year', 'last_6_months', 'last_30_days'] as const;
type TimeRange = (typeof TIME_RANGES)[number];

const STAT_TYPES = ['frequency', 'overdue', 'odd_even', 'sum_distribution'] as const;
type StatType = (typeof STAT_TYPES)[number];

interface DrawRow {
  draw_number: number;
  date: string;
  numbers: number[];
  strong_number: number;
}

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------

function getCutoffDate(range: TimeRange): Date | null {
  if (range === 'all_time') return null;
  const now = new Date();
  switch (range) {
    case 'last_year':
      return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    case 'last_6_months':
      return new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
    case 'last_30_days':
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
}

function filterDraws(draws: DrawRow[], range: TimeRange): DrawRow[] {
  const cutoff = getCutoffDate(range);
  if (!cutoff) return draws;
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  return draws.filter((d) => d.date >= cutoffStr);
}

// ---------------------------------------------------------------------------
// Stat computation
// ---------------------------------------------------------------------------

function computeFrequency(draws: DrawRow[]) {
  const frequencies: Record<number, number> = {};
  for (let n = 1; n <= 37; n++) frequencies[n] = 0;

  for (const draw of draws) {
    for (const num of draw.numbers) {
      frequencies[num] = (frequencies[num] ?? 0) + 1;
    }
  }

  return { frequencies, totalDraws: draws.length };
}

function computeOverdue(draws: DrawRow[]) {
  // draws are ordered by draw_number DESC (newest first)
  const lastSeen: Record<number, { drawNumber: number; date: string }> = {};

  for (const draw of draws) {
    for (const num of draw.numbers) {
      if (!lastSeen[num]) {
        lastSeen[num] = { drawNumber: draw.draw_number, date: draw.date };
      }
    }
  }

  const latestDrawNumber = draws.length > 0 ? draws[0].draw_number : 0;
  const result: Array<{ number: number; drawsSince: number; lastDate: string | null }> = [];

  for (let n = 1; n <= 37; n++) {
    if (lastSeen[n]) {
      result.push({
        number: n,
        drawsSince: latestDrawNumber - lastSeen[n].drawNumber,
        lastDate: lastSeen[n].date,
      });
    } else {
      result.push({ number: n, drawsSince: draws.length, lastDate: null });
    }
  }

  result.sort((a, b) => b.drawsSince - a.drawsSince);
  return result;
}

function computeOddEven(draws: DrawRow[]) {
  if (draws.length === 0) {
    return { oddPercent: 0, evenPercent: 0, totalDraws: 0 };
  }

  let totalOdd = 0;
  for (const draw of draws) {
    for (const num of draw.numbers) {
      if (num % 2 !== 0) totalOdd++;
    }
  }

  const totalNumbers = draws.length * 6;
  const oddPercent = (totalOdd / totalNumbers) * 100;
  return {
    oddPercent: Math.round(oddPercent * 100) / 100,
    evenPercent: Math.round((100 - oddPercent) * 100) / 100,
    totalDraws: draws.length,
  };
}

function computeSumDistribution(draws: DrawRow[]) {
  const buckets = [
    { label: '21-80', min: 21, max: 80, count: 0 },
    { label: '81-100', min: 81, max: 100, count: 0 },
    { label: '101-120', min: 101, max: 120, count: 0 },
    { label: '121-140', min: 121, max: 140, count: 0 },
    { label: '141-160', min: 141, max: 160, count: 0 },
    { label: '161-180', min: 161, max: 180, count: 0 },
    { label: '181-200', min: 181, max: 200, count: 0 },
    { label: '201-222', min: 201, max: 222, count: 0 },
  ];

  for (const draw of draws) {
    const sum = draw.numbers.reduce((a, b) => a + b, 0);
    for (const bucket of buckets) {
      if (sum >= bucket.min && sum <= bucket.max) {
        bucket.count++;
        break;
      }
    }
  }

  return buckets;
}

function computeStat(statType: StatType, draws: DrawRow[]): unknown {
  switch (statType) {
    case 'frequency':
      return computeFrequency(draws);
    case 'overdue':
      return computeOverdue(draws);
    case 'odd_even':
      return computeOddEven(draws);
    case 'sum_distribution':
      return computeSumDistribution(draws);
  }
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

Deno.serve(async (req) => {
  try {
    // Auth: service role or CRON_SECRET
    const authHeader = req.headers.get('Authorization');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const cronSecret = Deno.env.get('CRON_SECRET');
    const isServiceRole = Boolean(serviceRoleKey) && authHeader === `Bearer ${serviceRoleKey}`;
    const isCron = Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;
    if (!isServiceRole && !isCron) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    // Fetch all draws ordered by draw_number DESC
    const { data: drawRows, error: drawsError } = await supabaseAdmin
      .from('draws')
      .select('draw_number, date, numbers, strong_number')
      .order('draw_number', { ascending: false });

    if (drawsError) {
      const reason = `Failed to fetch draws: ${drawsError.message}`;
      console.error('[precomputeAnalytics]', reason);
      return jsonResponse({ error: true, reason });
    }

    const draws = (drawRows ?? []) as DrawRow[];

    if (draws.length === 0) {
      console.log('[precomputeAnalytics] No draws found, nothing to compute');
      return jsonResponse({ computed: 0, statTypes: [], timeRanges: [] });
    }

    // Compute all (statType, timeRange) combinations and upsert
    let computed = 0;

    for (const timeRange of TIME_RANGES) {
      const filtered = filterDraws(draws, timeRange);

      for (const statType of STAT_TYPES) {
        const data = computeStat(statType, filtered);

        const { error: upsertError } = await supabaseAdmin
          .from('analytics_cache')
          .upsert(
            {
              stat_type: statType,
              time_range: timeRange,
              data,
              computed_at: new Date().toISOString(),
            },
            { onConflict: 'stat_type,time_range' }
          );

        if (upsertError) {
          console.error(
            `[precomputeAnalytics] Upsert failed for ${statType}/${timeRange}:`,
            upsertError.message
          );
          continue;
        }

        computed++;
      }
    }

    console.log(
      `[precomputeAnalytics] Computed ${computed} analytics entries ` +
        `(${STAT_TYPES.length} stat types × ${TIME_RANGES.length} time ranges) ` +
        `from ${draws.length} draws`
    );

    return jsonResponse({
      computed,
      statTypes: [...STAT_TYPES],
      timeRanges: [...TIME_RANGES],
    });
  } catch (error) {
    console.error('[precomputeAnalytics] Unexpected error:', error);
    return jsonResponse({ error: true, reason: String(error) }, 500);
  }
});

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

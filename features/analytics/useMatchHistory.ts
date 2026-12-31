import { useQuery } from '@tanstack/react-query';
import type { Match } from '@/lib/types';
import { fetchRevealedMatches } from './matchHistoryRepository';

export interface MatchHistoryPoint {
  drawNumber: number;
  matchCount: number; // best match for that draw across all sets
  date: string;
}

export function useMatchHistory() {
  const { data, isLoading, isError, refetch } = useQuery<Match[]>({
    queryKey: ['matches', 'history'],
    queryFn: () => fetchRevealedMatches(),
    staleTime: 1000 * 60 * 5, // 5 min
  });

  // Group by drawNumber, take best match per draw
  const points: MatchHistoryPoint[] = [];
  if (data && data.length > 0) {
    const byDraw = new Map<number, Match[]>();
    for (const m of data) {
      const existing = byDraw.get(m.drawNumber) ?? [];
      existing.push(m);
      byDraw.set(m.drawNumber, existing);
    }
    for (const [drawNumber, matches] of byDraw) {
      const best = Math.max(...matches.map((m) => m.bestMatchCount));
      points.push({
        drawNumber,
        matchCount: best,
        date: matches[0].createdAt,
      });
    }
    points.sort((a, b) => a.drawNumber - b.drawNumber);
  }

  // isError lets Analytics say the chart failed instead of silently hiding it (#41).
  return { points, hasMatches: points.length > 0, isLoading, isError: isError && !data, refetch };
}

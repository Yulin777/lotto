import { useQuery } from '@tanstack/react-query';
import { fetchDrawPrizes, fetchPrizeStats } from './prizeTiersRepository';
import { buildPrizeTierViews } from './prizeTiers';
import type { PrizeTierView } from './prizeTiers';

/**
 * The Results prize table for one draw (#166): that draw's actual payouts plus the
 * median per tier over recent draws.
 *
 * A finished draw's prize table never changes, so the data is fetched once and kept
 * for the session; the medians move by one draw every few days, which the same
 * staleness covers. Nothing is fetched until there is a draw to ask about.
 */
export function useDrawPrizes(drawNumber: number | null) {
  const query = useQuery({
    queryKey: ['draw-prizes', drawNumber],
    queryFn: async () => {
      const [rows, stats] = await Promise.all([
        fetchDrawPrizes(drawNumber as number),
        fetchPrizeStats(),
      ]);
      return buildPrizeTierViews(rows, stats);
    },
    enabled: drawNumber !== null,
    staleTime: 60 * 60 * 1000,
  });

  const views: PrizeTierView[] = query.data ?? [];

  return {
    views,
    // True only when there is something to show: a draw with no stored prizes yet
    // is an empty table, not a loading state.
    isLoading: query.isLoading && drawNumber !== null,
    isError: query.isError,
    // Whether this draw has any stored payout at all. The relay fills it within the
    // hour after a draw, so an empty table is normal for a short while.
    hasDrawPrizes: views.some((view) => view.lastDraw !== null || view.winners !== null),
  };
}

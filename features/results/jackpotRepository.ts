import { supabase } from '@/lib/supabase';

export interface NextJackpotRow {
  jackpot: number | null;
  doubleJackpot: number | null;
  drawNumber: number | null;
  salesClose: string | null;
  /**
   * Exact announced close instant as the ISO string the database returned (#90).
   * Persisted query data goes through JSON, so a `Date` here would come back as a
   * string after a restart while its type still claimed otherwise.
   */
  announcedCloseIso: string | null;
}

/**
 * Upcoming draw's announced jackpot, from the public `next_draw` table (#57).
 * The table is filled every 30 minutes by the Pais relay through the
 * fetchDrawResults Edge Function (Pais blocks direct calls from browsers'
 * cross-origin requests and from Supabase's own network).
 */
export async function fetchNextJackpot(): Promise<NextJackpotRow> {
  const { data, error } = await supabase
    .from('next_draw')
    .select('draw_number, jackpot, double_jackpot, sales_close, sales_close_at')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw error;

  return {
    jackpot: data?.jackpot != null ? Number(data.jackpot) : null,
    doubleJackpot: data?.double_jackpot != null ? Number(data.double_jackpot) : null,
    drawNumber: data?.draw_number != null ? Number(data.draw_number) : null,
    salesClose: (data?.sales_close as string | null) ?? null,
    announcedCloseIso: (data?.sales_close_at as string | null) ?? null,
  };
}

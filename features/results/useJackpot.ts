import { useQuery } from '@tanstack/react-query';
import { getStaleTime } from '@/lib/drawSchedule';

const JACKPOT_URL =
  'https://www.pais.co.il/include/getNextLotteryDate.ashx?type=1';

interface JackpotResponse {
  firstPrize: string;
  LotteryNumber: string;
  nextLottoryDate: string;
  displayDate: string;
  displayTime: string;
}

export function useJackpot() {
  const query = useQuery({
    queryKey: ['jackpot'],
    queryFn: async () => {
      const response = await fetch(JACKPOT_URL, {
        headers: { 'User-Agent': 'LottoApp/1.0' },
      });
      if (!response.ok) throw new Error(`Jackpot fetch failed: ${response.status}`);
      const json: JackpotResponse = await response.json();
      const amount = parseInt(json.firstPrize?.replace(/[^\d]/g, '') ?? '0', 10);
      return {
        jackpot: isNaN(amount) ? null : amount,
        drawNumber: json.LotteryNumber ?? null,
        displayDate: json.displayDate ?? null,
      };
    },
    staleTime: getStaleTime(),
  });

  return {
    jackpot: query.data?.jackpot ?? null,
    drawNumber: query.data?.drawNumber ?? null,
    displayDate: query.data?.displayDate ?? null,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}

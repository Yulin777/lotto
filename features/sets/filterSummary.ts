import type { FilterConfig } from './types';
import type { TranslateFn } from '@/lib/i18n';

/**
 * Human-readable list of the Expert Pick filters that are active in a config,
 * in the same order as the Expert Pick screen. Uses the existing filter names.
 */
export function describeActiveFilters(
  config: FilterConfig | null | undefined,
  t: TranslateFn,
): string[] {
  if (!config) return [];
  const items: string[] = [];
  const withValue = (name: string, value: string | number) => `${name} · \u2068${value}\u2069`;

  if (config.frequencyBias?.enabled) {
    const v = config.frequencyBias.value;
    items.push(v > 0 ? withValue(t('guru.hotCold'), t('guru.hot')) : v < 0 ? withValue(t('guru.hotCold'), t('guru.cold')) : t('guru.hotCold'));
  }
  if (config.overduePriority?.enabled) items.push(t('guru.overdue'));
  if (config.pairSynergy) items.push(t('guru.commonPairs'));
  if (config.oddEvenRatio !== null && config.oddEvenRatio !== undefined) {
    items.push(withValue(t('guru.oddEven'), config.oddEvenRatio === 'auto' ? t('guru.auto') : config.oddEvenRatio));
  }
  if (config.highLowBalance !== null && config.highLowBalance !== undefined) {
    items.push(withValue(t('guru.highLow'), config.highLowBalance === 'auto' ? t('guru.auto') : config.highLowBalance));
  }
  if (config.sumRange?.enabled) {
    items.push(withValue(t('guru.sumRange'), `${config.sumRange.min}–${config.sumRange.max}`));
  }
  if (config.primeBias) items.push(t('guru.primeBias'));
  if ((config.whitelist?.length ?? 0) > 0) {
    items.push(withValue(t('guru.mustHave'), [...config.whitelist].sort((a, b) => a - b).join(', ')));
  }
  if ((config.blacklist?.length ?? 0) > 0) {
    items.push(withValue(t('guru.mustNotHave'), [...config.blacklist].sort((a, b) => a - b).join(', ')));
  }
  if (config.maxConsecutive !== null && config.maxConsecutive !== undefined) {
    items.push(
      withValue(
        t('guru.sequential'),
        config.maxConsecutive === 2 ? t('guru.max2') : config.maxConsecutive === 3 ? t('guru.max3') : config.maxConsecutive,
      ),
    );
  }
  if (config.avoidPastWinners) items.push(t('guru.avoidPastWinners'));
  return items;
}

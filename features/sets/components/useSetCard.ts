import { useMemo, useState } from 'react';
import * as Haptics from 'expo-haptics';
import type { LottoSet } from '../../../lib/types';
import { getActiveFilterCount } from '../types';
import { describeActiveFilters } from '../filterSummary';
import { useFilterDetails } from './filterDetails';
import { useTranslation } from '@/lib/i18n';

/**
 * What a saved-set card decides, kept out of its markup (#319).
 *
 * Moved out of setCard.tsx unchanged: the source flags, the badge text, the filter-details
 * state and the long-press menu with its pin and delete actions. The card keeps the two
 * reveal-card branches and the markup, and calls this.
 */
export function useSetCard({
  set,
  onTogglePin,
  onDelete,
}: {
  set: LottoSet;
  onTogglePin?: (id: string) => void;
  onDelete?: (id: string) => void;
}) {
  const { t } = useTranslation();
  const isQuickPick = set.source === 'quick_pick';
  const isGuruPick = set.source === 'smart_pick';
  const guruFilterCount = isGuruPick && set.filterConfig ? getActiveFilterCount(set.filterConfig) : 0;
  const [menuVisible, setMenuVisible] = useState(false);
  const appliedFilters = useMemo(
    () => (isGuruPick ? describeActiveFilters(set.filterConfig, t) : []),
    [isGuruPick, set.filterConfig, t],
  );
  const canShowFilters = appliedFilters.length > 0;
  const { showFilters, counterProps, cardTouchStartProps, closeFilters } = useFilterDetails();

  const handleLongPress = () => {
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {}); } catch {}
    closeFilters();
    setMenuVisible(true);
  };

  const handlePin = () => {
    setMenuVisible(false);
    onTogglePin?.(set.id);
  };

  const handleDelete = () => {
    setMenuVisible(false);
    onDelete?.(set.id);
  };

  const sourceLabel = isQuickPick ? t('common.quickPick') : isGuruPick ? t('common.guruPick') : t('common.manual');
  const badgeText = isGuruPick && guruFilterCount > 0 ? `${sourceLabel} · ${guruFilterCount}` : sourceLabel;

  return {
    isGuruPick,
    menuVisible,
    setMenuVisible,
    appliedFilters,
    canShowFilters,
    showFilters,
    counterProps,
    cardTouchStartProps,
    handleLongPress,
    handlePin,
    handleDelete,
    badgeText,
  };
}

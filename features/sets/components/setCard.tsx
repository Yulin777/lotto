import { useMemo, useState } from 'react';
import { View, Text, Pressable, Modal } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Pin, Trash2, Sparkles } from 'lucide-react-native';
import type { LottoSet, Match } from '../../../lib/types';
import { getActiveFilterCount } from '../types';
import { describeActiveFilters } from '../filterSummary';
import { AppliedFiltersList, useFilterDetails } from './filterDetails';
import { PreRevealCard } from '../../reveal/components/preRevealCard';
import { PostRevealCard } from '../../reveal/components/postRevealCard';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

function formatDate(iso: string, locale: string = 'en-US'): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso));
}

interface SetCardProps {
  set: LottoSet;
  latestMatch?: Match | null;
  onTogglePin?: (id: string) => void;
  onDelete?: (id: string) => void;
  onReveal?: (setId: string, match: Match) => void;
}

export function SetCard({ set, latestMatch, onTogglePin, onDelete, onReveal }: SetCardProps) {
  const { colors } = useTheme();
  const { t, language } = useTranslation();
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


  if (latestMatch && !latestMatch.revealed && onReveal) {
    return <PreRevealCard set={set} match={latestMatch} onReveal={onReveal} />;
  }

  if (latestMatch && latestMatch.revealed) {
    return <PostRevealCard set={set} match={latestMatch} />;
  }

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

  return (
    <>
      <ThemedPressable
        onLongPress={handleLongPress}
        delayLongPress={400}
        accessibilityHint={t('mySets.longPressHint')}
        
      >
        <View
          {...cardTouchStartProps}
          style={{
            borderRadius: 16,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: set.isPinned ? colors.borderStrong : colors.border,
            padding: 16,
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {canShowFilters ? (
                <Pressable
                  {...counterProps}
                  testID="set-card-filter-badge"
                  accessibilityRole="button"
                  accessibilityLabel={badgeText}
                  accessibilityState={{ expanded: showFilters }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  // Long-pressing the badge still opens the pin/delete menu.
                  onLongPress={handleLongPress}
                  delayLongPress={400}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    backgroundColor: isGuruPick ? colors.accentSubtle : colors.surfaceSecondary,
                    borderRadius: 6,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                  }}
                >
                  {isGuruPick && <Sparkles size={11} color={colors.accent} />}
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '600',
                      color: showFilters ? colors.text : colors.accent,
                    }}
                  >
                    {badgeText}
                  </Text>
                </Pressable>
              ) : (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: isGuruPick ? colors.accentSubtle : colors.surfaceSecondary,
                  borderRadius: 6,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                }}
              >
                {isGuruPick && <Sparkles size={11} color={colors.accent} />}
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '600',
                    color: isGuruPick ? colors.accent : colors.textSecondary,
                  }}
                >
                  {badgeText}
                </Text>
              </View>
              )}
              {set.isPinned && <Pin size={13} color={colors.strong} />}
            </View>
            <Text
              style={{
                fontSize: 12,
                color: colors.textMuted,
                fontVariant: ['tabular-nums'],
              }}
            >
              {formatDate(set.createdAt, language === 'he' ? 'he-IL' : 'en-US')}
            </Text>
          </View>

          {showFilters && canShowFilters && (
            <AppliedFiltersList labels={appliedFilters} testID="set-card-filters" style={{ marginBottom: 12 }} />
          )}

          {/* Numbers row */}
          <View style={{ flexDirection: 'row', direction: 'ltr', alignItems: 'center', flexWrap: 'wrap', gap: 7 }}>
            {set.numbers.map((n) => (
              <View
                key={n}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceSecondary,
                }}
              >
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '600',
                    fontVariant: ['tabular-nums'],
                    color: colors.text,
                  }}
                >
                  {n}
                </Text>
              </View>
            ))}

            {/* Divider dot */}
            <View
              style={{
                width: 3,
                height: 3,
                borderRadius: 1.5,
                backgroundColor: colors.textMuted,
                marginHorizontal: 2,
              }}
            />

            {/* Strong number */}
            <View
              accessible
              accessibilityLabel={t('common.strongNumberA11y', { number: set.strongNumber })}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.strong,
              }}
            >
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '700',
                  fontVariant: ['tabular-nums'],
                  color: colors.strongText,
                }}
              >
                {set.strongNumber}
              </Text>
            </View>
          </View>
        </View>
      </ThemedPressable>

      {/* Context menu */}
      <Modal transparent visible={menuVisible} animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', alignItems: 'center' }}
          onPress={() => setMenuVisible(false)}
        >
          <Pressable
            style={{
              backgroundColor: colors.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 6,
              minWidth: 200,
            }}
            onPress={() => {}}
          >
            <ThemedPressable
              accessibilityRole="button"
              onPress={handlePin}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderRadius: 10,
                backgroundColor: 'transparent',
                minHeight: 44,
              }}
            >
              <Pin size={17} color={colors.text} style={{ marginEnd: 12 }} />
              <Text style={{ fontSize: 15, fontWeight: '500', color: colors.text }}>
                {set.isPinned ? t('mySets.unpin') : t('mySets.pinToTop')}
              </Text>
            </ThemedPressable>
            <View style={{ height: 1, backgroundColor: colors.border, marginHorizontal: 10 }} />
            <ThemedPressable
              accessibilityRole="button"
              onPress={handleDelete}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderRadius: 10,
                backgroundColor: 'transparent',
                minHeight: 44,
              }}
            >
              <Trash2 size={17} color={colors.danger} style={{ marginEnd: 12 }} />
              <Text style={{ fontSize: 15, fontWeight: '500', color: colors.danger }}>
                {t('common.delete')}
              </Text>
            </ThemedPressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

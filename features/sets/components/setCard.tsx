import { useState } from 'react';
import { View, Text, Pressable, Modal, useColorScheme } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Zap, Trash2 } from 'lucide-react-native';
import type { LottoSet, Match } from '../../../lib/types';
import { getActiveFilterCount } from '../types';
import { PreRevealCard } from '../../reveal/components/preRevealCard';
import { PostRevealCard } from '../../reveal/components/postRevealCard';

const C = {
  strong: '#F59E0B',
  strongDark: '#FBBF24',
  primary: '#DC2626',
  textMuted: '#9CA3AF',
};

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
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
  const isDark = useColorScheme() === 'dark';
  const isQuickPick = set.source === 'quick_pick';
  const isGuruPick = set.source === 'smart_pick';
  const stripeColor = isGuruPick ? '#7C3AED' : isQuickPick ? C.primary : C.textMuted;
  const guruStarCount = isGuruPick && set.filterConfig ? getActiveFilterCount(set.filterConfig) : 0;
  const [menuVisible, setMenuVisible] = useState(false);

  // Pre-reveal state: unrevealed match with reveal handler
  if (latestMatch && !latestMatch.revealed && onReveal) {
    return <PreRevealCard set={set} match={latestMatch} onReveal={onReveal} />;
  }

  // Post-reveal state: revealed match
  if (latestMatch && latestMatch.revealed) {
    return <PostRevealCard set={set} match={latestMatch} />;
  }

  const handleLongPress = () => {
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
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

  return (
    <>
      <Pressable
        onLongPress={handleLongPress}
        delayLongPress={400}
        accessibilityHint="Long press for options"
      >
        <View
          className={`flex-row overflow-hidden rounded-2xl ${
            isDark
              ? 'bg-surface-dark border border-border-dark'
              : 'bg-surface'
          }`}
          style={!isDark ? { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 } : undefined}
        >
          {/* Left accent stripe */}
          <View style={{ width: isGuruPick ? 3 : 4, backgroundColor: stripeColor }} />

          {/* Card content */}
          <View className="flex-1 p-4">
            {/* Header: source badge + date + pin */}
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center gap-2">
                <Text
                  className={`text-caption font-semibold ${
                    isQuickPick
                      ? 'text-primary dark:text-primary-dark'
                      : 'text-textSecondary dark:text-textSecondary-dark'
                  }`}
                  style={isGuruPick ? { color: '#7C3AED' } : undefined}
                >
                  {isQuickPick ? 'Quick Pick' : isGuruPick ? 'Guru Pick' : 'Manual'}
                </Text>
                {isGuruPick && (
                  <View style={{ backgroundColor: '#7C3AED', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }}>
                    <Text style={{ color: 'white', fontSize: 10, fontWeight: '600' }}>
                      {guruStarCount > 0 ? `Guru \u26A1${guruStarCount}` : 'Guru'}
                    </Text>
                  </View>
                )}
                {set.isPinned && (
                  <Zap
                    size={14}
                    color={isDark ? C.strongDark : C.strong}
                    fill={isDark ? C.strongDark : C.strong}
                  />
                )}
              </View>
              <Text className="text-caption text-textSecondary dark:text-textSecondary-dark">
                {formatDate(set.createdAt)}
              </Text>
            </View>

            {/* Numbers row */}
            <View className="flex-row items-center flex-wrap gap-2">
              {set.numbers.map((n) => (
                <View
                  key={n}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: isDark ? '#3A3A4A' : '#D1D5DB',
                  }}
                >
                  <Text
                    style={{
                      fontVariant: ['tabular-nums'],
                      fontWeight: '600',
                      fontSize: 12,
                      color: isDark ? '#F0F0F5' : '#1A1A2E',
                    }}
                  >
                    {n}
                  </Text>
                </View>
              ))}

              {/* Strong number — gold */}
              <View
                className="items-center justify-center rounded-full ms-2"
                style={{
                  width: 28,
                  height: 28,
                  backgroundColor: isDark ? C.strongDark : C.strong,
                }}
              >
                <Text
                  style={{ fontVariant: ['tabular-nums'], fontWeight: '600', fontSize: 12, color: 'white' }}
                >
                  {set.strongNumber}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </Pressable>

      {/* Context menu */}
      <Modal transparent visible={menuVisible} animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <Pressable className="flex-1" style={{ backgroundColor: 'rgba(0,0,0,0.3)' }} onPress={() => setMenuVisible(false)}>
          <View className="flex-1 justify-center items-center">
            <Pressable
              className="bg-surface dark:bg-surface-dark rounded-2xl p-2"
              style={{ minWidth: 180, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}
              onPress={() => {}}
            >
              <Pressable
                accessibilityRole="button"
                onPress={handlePin}
                className="flex-row items-center px-4 py-3"
                style={{ minHeight: 44 }}
              >
                <Zap size={18} color={isDark ? C.strongDark : C.strong} style={{ marginEnd: 12 }} />
                <Text className="text-body text-text dark:text-text-dark">
                  {set.isPinned ? 'Unpin' : 'Pin'}
                </Text>
              </Pressable>
              <View className="h-px bg-border dark:bg-border-dark mx-2" />
              <Pressable
                accessibilityRole="button"
                onPress={handleDelete}
                className="flex-row items-center px-4 py-3"
                style={{ minHeight: 44 }}
              >
                <Trash2 size={18} color={C.primary} style={{ marginEnd: 12 }} />
                <Text className="text-body" style={{ color: C.primary }}>
                  Delete
                </Text>
              </Pressable>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

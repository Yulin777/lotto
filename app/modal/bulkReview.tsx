import { useState, useCallback } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { icons } from '@/design-system';
import { useBulkStore } from '@/features/sets/bulkStore';
import { useSetStore } from '@/features/sets/setStore';
import { useEntitlements } from '@/lib/entitlements';
import { SwipeCard } from '@/features/sets/components/swipeCard';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

export default function BulkReviewScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const sets = useBulkStore((s) => s.sets);
  const filterConfig = useBulkStore((s) => s.filterConfig);
  const clearBulk = useBulkStore((s) => s.clear);
  const addSet = useSetStore((s) => s.addSet);

  const { canSaveSet, setCount, setLimit } = useEntitlements();
  const [savedCount, setSavedCount] = useState(0);
  const [reviewedIndices, setReviewedIndices] = useState<Set<number>>(new Set());

  const remaining = sets.length - reviewedIndices.size;

  const handleSave = useCallback(
    (index: number) => {
      const set = sets[index];
      if (!set || !canSaveSet) return;
      addSet({
        userId: '',
        numbers: set.numbers,
        strongNumber: set.strongNumber,
        setSize: set.numbers.length as 6 | 8 | 10 | 12,
        isDoubleLotto: false,
        isPinned: false,
        source: 'smart_pick',
        filterConfig,
      });
      setSavedCount((c) => c + 1);
      setReviewedIndices((prev) => new Set(prev).add(index));
    },
    [sets, filterConfig, addSet, canSaveSet],
  );

  const handleDismiss = useCallback((index: number) => {
    setReviewedIndices((prev) => new Set(prev).add(index));
  }, []);

  const allReviewed = reviewedIndices.size >= sets.length;

  const handleDone = useCallback(() => {
    clearBulk();
    if (router.canDismiss()) {
      router.dismissAll();
    } else {
      router.back();
    }
  }, [clearBulk]);

  if (sets.length === 0) {
    return (
      <SafeAreaView
        style={{
          backgroundColor: colors.bg,
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: colors.textSecondary, fontSize: 15 }}>{t('bulk.noSets')}</Text>
        <Pressable
          accessibilityLabel={t('bulk.goBack')}
          onPress={() => router.back()}
          accessibilityRole="button"
          style={{ marginTop: 16, minHeight: 44, justifyContent: 'center' }}
        >
          <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 15 }}>{t('bulk.goBack')}</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={{ backgroundColor: colors.bg, flex: 1 }}>
        {/* Header */}
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600', letterSpacing: -0.2 }}>
                {t('bulk.title')}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12.5, marginTop: 2 }}>
                {t('bulk.hint')}
              </Text>
            </View>
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: colors.surfaceSecondary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <icons.X size={17} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        {!canSaveSet && (
          <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
            <Text style={{ color: colors.strong, fontSize: 13, textAlign: 'center' }}>
              {t('bulk.limitReached', { count: setCount, limit: setLimit })}
            </Text>
          </View>
        )}

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40 }}
        >
          {allReviewed ? (
            <View style={{ alignItems: 'center', paddingVertical: 48 }}>
              <Text style={{ color: colors.text, fontSize: 19, fontWeight: '600', marginBottom: 8 }}>
                {t('bulk.complete')}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                {savedCount === 1 ? t('bulk.savedOne', { count: savedCount }) : t('bulk.savedMany', { count: savedCount })}
              </Text>
            </View>
          ) : (
            sets.map((set, index) => {
              if (reviewedIndices.has(index)) return null;
              return (
                <SwipeCard
                  key={`bulk-${index}-${set.numbers.join('-')}-${set.strongNumber}`}
                  set={set}
                  index={index}
                  total={sets.length}
                  canSave={canSaveSet}
                  filterConfig={filterConfig}
                  onSave={() => handleSave(index)}
                  onDismiss={() => handleDismiss(index)}
                />
              );
            })
          )}
        </ScrollView>

        {/* Bottom bar */}
        <View
          style={{
            paddingHorizontal: 16,
            paddingBottom: 16,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.surface,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ color: colors.textSecondary, fontSize: 13.5, fontVariant: ['tabular-nums'] }}>
            {t('bulk.savedLeft', { saved: savedCount, left: remaining })}
          </Text>
          <ThemedPressable
            onPress={handleDone}
            accessibilityRole="button"
            accessibilityLabel={t('bulk.doneA11y')}
            style={{
              backgroundColor: colors.primary,
              borderRadius: 10,
              paddingHorizontal: 22,
              minHeight: 42,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: colors.primaryText, fontWeight: '600', fontSize: 14.5 }}>
              {t('bulk.done')}
            </Text>
          </ThemedPressable>
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

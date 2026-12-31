import { useCallback, useState, useRef, useEffect } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { X, Sparkles } from 'lucide-react-native';
import { useFilterStore } from '@/features/sets/filterStore';
import { FilterCard } from '@/features/sets/components/filterCard';
import { Slider } from '@/features/sets/components/slider';
import { RangeSlider } from '@/features/sets/components/rangeSlider';
import { FilterToggle } from '@/features/sets/components/filterToggle';
import { FilterPreset } from '@/features/sets/components/filterPreset';
import { NumberPicker } from '@/features/sets/components/numberPicker';
import { StarCounter } from '@/features/sets/components/starCounter';
import { getActiveFilterCount } from '@/features/sets/types';
import { generateFilteredSet, generateBulk } from '@/features/sets/filterEngine';
import { useSetStore } from '@/features/sets/setStore';
import { useBulkStore } from '@/features/sets/bulkStore';
import { useEntitlements, useRecordSmartPick } from '@/lib/entitlements';
import { useFullDrawHistory } from '@/features/results/useFullDrawHistory';
import type { FilteredSet } from '@/features/sets/types';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';
import type { FilterError } from '@/features/sets/types';
import type { TranslateFn } from '@/lib/i18n';

const FREE_SET_LIMIT = 10;
const FREE_SMART_PICKS_PER_WEEK = 3;

/** Translate filter engine errors (engine messages stay English for logic/tests). */
function localizeFilterError(error: FilterError, t: TranslateFn): string {
  if (error.code === 'NO_DRAWS') return t('guru.errorNoDraws');
  const wl = error.message.match(/Whitelist has (\d+) numbers but set size is (\d+)/);
  if (wl) return t('guru.errorWhitelist', { count: Number(wl[1]), size: Number(wl[2]) });
  if (error.message.startsWith('Too many numbers blacklisted')) return t('guru.errorBlacklist');
  return t('guru.errorGeneration');
}

export default function GuruPickModal() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const config = useFilterStore((s) => s.config);
  const setFrequencyBias = useFilterStore((s) => s.setFrequencyBias);
  const setOverduePriority = useFilterStore((s) => s.setOverduePriority);
  const setPairSynergy = useFilterStore((s) => s.setPairSynergy);
  const setOddEvenRatio = useFilterStore((s) => s.setOddEvenRatio);
  const setHighLowBalance = useFilterStore((s) => s.setHighLowBalance);
  const setSumRange = useFilterStore((s) => s.setSumRange);
  const setPrimeBias = useFilterStore((s) => s.setPrimeBias);
  const setWhitelist = useFilterStore((s) => s.setWhitelist);
  const setBlacklist = useFilterStore((s) => s.setBlacklist);
  const setMaxConsecutive = useFilterStore((s) => s.setMaxConsecutive);
  const setAvoidPastWinners = useFilterStore((s) => s.setAvoidPastWinners);

  const { canSmartPick, gateReason, canSaveSet, setCount, setLimit, smartPicksUsed } = useEntitlements();
  const localizedGate = !gateReason
    ? null
    : !canSaveSet
      ? t('guru.gateSetsSaved', { count: setCount, limit: FREE_SET_LIMIT })
      : t('guru.gatePicksUsed', { used: smartPicksUsed ?? FREE_SMART_PICKS_PER_WEEK, limit: FREE_SMART_PICKS_PER_WEEK });
  const recordUsage = useRecordSmartPick();
  const activeCount = getActiveFilterCount(config);

  const [generatedSet, setGeneratedSet] = useState<FilteredSet | null>(null);
  const [displayedNumbers, setDisplayedNumbers] = useState<number[]>([]);
  const [displayedStrong, setDisplayedStrong] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const addSet = useSetStore((s) => s.addSet);
  const setBulkSets = useBulkStore((s) => s.setSets);
  const timeoutIds = useRef<ReturnType<typeof setTimeout>[]>([]);

  const { draws, isLoading: historyLoading, isError: historyError, refetch: refetchHistory } = useFullDrawHistory();
  // Draw-dependent filters cannot run without history. Say whether it is still
  // loading or failed, instead of the generic "Historical draw data required" (#65).
  const historyBlocked = draws.length === 0 && (historyLoading || historyError);

  useEffect(() => {
    return () => {
      timeoutIds.current.forEach(clearTimeout);
    };
  }, []);

  const handleGenerate = useCallback(() => {
    if (isGenerating || !canSmartPick) return;
    if (historyBlocked) return;
    setIsGenerating(true);
    setGeneratedSet(null);
    setDisplayedNumbers([]);
    setDisplayedStrong(null);

    timeoutIds.current.forEach(clearTimeout);
    timeoutIds.current = [];

    setGenerateError(null);
    const result = generateFilteredSet(config, 6, draws);
    if (!result.ok) {
      setGenerateError(localizeFilterError(result.error, t));
      setIsGenerating(false);
      return;
    }
    recordUsage();

    const set = result.data;
    setGeneratedSet(set);

    if (reduceMotion) {
      setDisplayedNumbers(set.numbers);
      setDisplayedStrong(set.strongNumber);
      setIsGenerating(false);
      return;
    }

    set.numbers.forEach((n, i) => {
      const id = setTimeout(() => {
        setDisplayedNumbers((prev) => [...prev, n]);
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {}); } catch {}
        if (i === set.numbers.length - 1) {
          const finalId = setTimeout(() => {
            setDisplayedStrong(set.strongNumber);
            setIsGenerating(false);
          }, 50);
          timeoutIds.current.push(finalId);
        }
      }, i * 50);
      timeoutIds.current.push(id);
    });
  }, [config, draws, reduceMotion, isGenerating, canSmartPick, recordUsage, historyBlocked]);

  const handleSave = useCallback(() => {
    if (!generatedSet || !canSaveSet) return;
    addSet({
      userId: '',
      numbers: generatedSet.numbers,
      strongNumber: generatedSet.strongNumber,
      setSize: generatedSet.numbers.length as 6 | 8 | 10 | 12,
      isDoubleLotto: false,
      isPinned: false,
      source: 'smart_pick',
      filterConfig: config,
    });
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)?.catch?.(() => {}); } catch {}
    router.back();
  }, [generatedSet, config, addSet, canSaveSet]);

  const handleGenerate20 = useCallback(() => {
    if (isGenerating || !canSmartPick) return;
    if (historyBlocked) return;
    setIsGenerating(true);
    setGenerateError(null);
    const result = generateBulk(config, 20, draws, 6);
    setIsGenerating(false);
    if (!result.ok) {
      setGenerateError(localizeFilterError(result.error, t));
      return;
    }
    recordUsage();
    setBulkSets(result.data, config);
    router.push('/modal/bulkReview');
  }, [config, draws, isGenerating, setBulkSets, canSmartPick, recordUsage, historyBlocked]);

  return (
    <SafeAreaView style={{ backgroundColor: colors.bg, flex: 1 }}>
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Sparkles size={16} color={colors.accent} />
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600', letterSpacing: -0.2 }}>
            {t('guru.title')}
          </Text>
        </View>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: colors.surfaceSecondary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={17} color={colors.textSecondary} />
        </Pressable>
      </View>

      {/* Active Filter Counter */}
      <StarCounter activeCount={activeCount} />

      {/* Gate UI */}
      {!canSmartPick && (
        <View
          style={{
            marginHorizontal: 16,
            marginBottom: 10,
            padding: 14,
            borderRadius: 12,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Text style={{ color: colors.text, fontSize: 13.5, textAlign: 'center' }}>
            {localizedGate ?? t('guru.unlockUnlimited')}
          </Text>
          <Pressable
            onPress={() => router.push('/modal/upgrade')}
            accessibilityRole="button"
            accessibilityLabel={t('common.upgradeToPro')}
            style={{ marginTop: 10, alignItems: 'center', minHeight: 36, justifyContent: 'center' }}
          >
            <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 14 }}>
              {t('common.upgradeToPro')}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Filter Cards */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, paddingTop: 4, gap: 10 }}
        showsVerticalScrollIndicator={false}
      >
        <FilterCard
          name={t('guru.hotCold')}
          description={t('guru.hotColdDesc')}
          isActive={!!config.frequencyBias?.enabled}
        >
          <Slider
            enabled={config.frequencyBias?.enabled ?? false}
            onToggle={(on) =>
              setFrequencyBias(on ? { enabled: true, value: config.frequencyBias?.value ?? 0 } : null)
            }
            label={t('guru.hotCold')}
            value={config.frequencyBias?.value ?? 0}
            onValueChange={(v) => setFrequencyBias({ enabled: true, value: v })}
            minimumValue={-1}
            maximumValue={1}
            step={0.1}
            minLabel={t('guru.cold')}
            maxLabel={t('guru.hot')}
          />
        </FilterCard>

        <FilterCard
          name={t('guru.overdue')}
          description={t('guru.overdueDesc')}
          isActive={!!config.overduePriority?.enabled}
        >
          <Slider
            enabled={config.overduePriority?.enabled ?? false}
            onToggle={(on) =>
              setOverduePriority(on ? { enabled: true, intensity: config.overduePriority?.intensity ?? 0.5 } : null)
            }
            label={t('guru.overdue')}
            value={config.overduePriority?.intensity ?? 0.5}
            onValueChange={(v) => setOverduePriority({ enabled: true, intensity: v })}
            minimumValue={0}
            maximumValue={1}
            step={0.1}
            minLabel={t('guru.low')}
            maxLabel={t('guru.high')}
          />
        </FilterCard>

        <FilterCard
          name={t('guru.commonPairs')}
          description={t('guru.commonPairsDesc')}
          isActive={config.pairSynergy}
        >
          <FilterToggle value={config.pairSynergy} onToggle={setPairSynergy} label={t('guru.commonPairs')} />
        </FilterCard>

        <FilterCard
          name={t('guru.oddEven')}
          description={t('guru.oddEvenDesc')}
          isActive={config.oddEvenRatio !== null}
        >
          <FilterPreset
            value={config.oddEvenRatio}
            onSelect={(v) => setOddEvenRatio(v as 'auto' | '3:3' | '4:2' | null)}
            options={[
              { value: 'auto', label: t('guru.auto') },
              { value: '3:3', label: '3:3' },
              { value: '4:2', label: '4:2' },
            ]}
            label={t('guru.oddEvenRatio')}
          />
        </FilterCard>

        <FilterCard
          name={t('guru.highLow')}
          description={t('guru.highLowDesc')}
          isActive={config.highLowBalance !== null}
        >
          <FilterPreset
            value={config.highLowBalance}
            onSelect={(v) => setHighLowBalance(v as 'auto' | '3:3' | '4:2' | null)}
            options={[
              { value: 'auto', label: t('guru.auto') },
              { value: '3:3', label: '3:3' },
              { value: '4:2', label: '4:2' },
            ]}
            label={t('guru.highLowBalance')}
          />
        </FilterCard>

        <FilterCard
          name={t('guru.sumRange')}
          description={t('guru.sumRangeDesc')}
          isActive={!!config.sumRange?.enabled}
        >
          <RangeSlider
            enabled={config.sumRange?.enabled ?? false}
            onToggle={(on) =>
              setSumRange(on ? { enabled: true, min: config.sumRange?.min ?? 100, max: config.sumRange?.max ?? 130 } : null)
            }
            label={t('guru.sumRange')}
            minValue={config.sumRange?.min ?? 100}
            maxValue={config.sumRange?.max ?? 130}
            onMinChange={(v) =>
              setSumRange({ enabled: true, min: v, max: Math.max(v, config.sumRange?.max ?? 130) })
            }
            onMaxChange={(v) =>
              setSumRange({ enabled: true, min: Math.min(v, config.sumRange?.min ?? 100), max: v })
            }
            min={50}
            max={200}
          />
        </FilterCard>

        <FilterCard
          name={t('guru.primeBias')}
          description={t('guru.primeBiasDesc')}
          isActive={config.primeBias}
        >
          <FilterToggle value={config.primeBias} onToggle={setPrimeBias} label={t('guru.primeBias')} />
        </FilterCard>

        <FilterCard
          name={t('guru.mustHave')}
          description={t('guru.mustHaveDesc')}
          isActive={(config.whitelist?.length ?? 0) > 0}
        >
          <NumberPicker
            selected={config.whitelist ?? []}
            onChange={setWhitelist}
            disabled={config.blacklist ?? []}
            maxSelectable={5}
          />
        </FilterCard>

        <FilterCard
          name={t('guru.mustNotHave')}
          description={t('guru.mustNotHaveDesc')}
          isActive={(config.blacklist?.length ?? 0) > 0}
        >
          <NumberPicker
            selected={config.blacklist ?? []}
            onChange={setBlacklist}
            disabled={config.whitelist ?? []}
          />
        </FilterCard>

        <FilterCard
          name={t('guru.sequential')}
          description={t('guru.sequentialDesc')}
          isActive={config.maxConsecutive !== null && config.maxConsecutive !== undefined}
        >
          <FilterPreset
            value={config.maxConsecutive !== null && config.maxConsecutive !== undefined ? String(config.maxConsecutive) : null}
            onSelect={(v) => setMaxConsecutive(v ? Number(v) : null)}
            options={[
              { value: '2', label: t('guru.max2') },
              { value: '3', label: t('guru.max3') },
            ]}
            label={t('guru.maxConsecutive')}
          />
        </FilterCard>

        <FilterCard
          name={t('guru.avoidPastWinners')}
          description={t('guru.avoidPastWinnersDesc')}
          isActive={config.avoidPastWinners}
        >
          <FilterToggle value={config.avoidPastWinners} onToggle={setAvoidPastWinners} label={t('guru.avoidPastWinners')} />
        </FilterCard>
      </ScrollView>

      {/* Draw history still loading or failed */}
      {draws.length === 0 && historyLoading && (
        <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
            {t('guru.historyLoading')}
          </Text>
        </View>
      )}
      {draws.length === 0 && historyError && !historyLoading && (
        <View style={{ paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', gap: 6 }}>
          <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13, textAlign: 'center' }}>
            {t('guru.historyFailed')}
          </Text>
          <ThemedPressable
            onPress={() => {
              void refetchHistory();
            }}
            accessibilityRole="button"
            accessibilityLabel={t('guru.retry')}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 }}
          >
            <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>{t('guru.retry')}</Text>
          </ThemedPressable>
        </View>
      )}

      {/* Error Message */}
      {generateError && (
        <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: colors.danger, fontSize: 13, textAlign: 'center' }}>
            {generateError}
          </Text>
        </View>
      )}

      {/* Bottom Bar */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingBottom: 16,
          paddingTop: 12,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        {generatedSet && (
          <View
            style={{
              flexDirection: 'row',
              direction: 'ltr',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 6,
              marginBottom: 12,
              flexWrap: 'wrap',
            }}
          >
            {generatedSet.numbers.map((n) => {
              const revealed = displayedNumbers.includes(n);
              return (
                <View
                  key={`num-${n}`}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: revealed ? colors.primary : colors.surfaceSecondary,
                    borderWidth: 1,
                    borderColor: revealed ? colors.primary : colors.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      color: revealed ? colors.primaryText : 'transparent',
                      fontWeight: '600',
                      fontSize: 14,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {n}
                  </Text>
                </View>
              );
            })}
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: displayedStrong !== null ? colors.strong : colors.surfaceSecondary,
                borderWidth: 1,
                borderColor: displayedStrong !== null ? colors.strong : colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                marginStart: 4,
              }}
            >
              <Text
                style={{
                  color: displayedStrong !== null ? colors.strongText : 'transparent',
                  fontWeight: '700',
                  fontSize: 14,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {displayedStrong ?? ''}
              </Text>
            </View>
          </View>
        )}

        {generatedSet && !isGenerating && !canSaveSet && (
          <Pressable
            onPress={() => router.push('/modal/upgrade')}
            accessibilityRole="button"
            accessibilityLabel={t('guru.setLimitReachedA11y')}
            style={{ marginBottom: 8, alignItems: 'center' }}
          >
            <Text style={{ color: colors.strong, fontSize: 12.5, textAlign: 'center' }}>
              {t('guru.setLimitReachedUpgrade', { count: setCount, limit: setLimit })}
            </Text>
          </Pressable>
        )}

        {generatedSet && !isGenerating ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <ThemedPressable
              onPress={handleGenerate}
              disabled={activeCount === 0 || isGenerating || !canSmartPick || historyBlocked}
              accessibilityRole="button"
              accessibilityLabel={t('guru.regenerateA11y')}
              style={{
                flex: 1,
                minHeight: 46,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.borderStrong,
                backgroundColor: colors.surfaceSecondary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: activeCount === 0 || !canSmartPick ? 0.4 : 1,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>
                {t('guru.regenerate')}
              </Text>
            </ThemedPressable>
            <ThemedPressable
              onPress={handleSave}
              disabled={!canSaveSet}
              accessibilityRole="button"
              accessibilityLabel={t('guru.saveGeneratedA11y')}
              style={{
                flex: 1,
                minHeight: 46,
                borderRadius: 12,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: !canSaveSet ? 0.4 : 1,
              }}
            >
              <Text style={{ color: colors.primaryText, fontWeight: '600', fontSize: 15 }}>
                {t('common.saveSet')}
              </Text>
            </ThemedPressable>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <ThemedPressable
              onPress={handleGenerate}
              disabled={activeCount === 0 || isGenerating || !canSmartPick || historyBlocked}
              accessibilityRole="button"
              accessibilityLabel={t('guru.generateA11y')}
              style={{
                flex: 1,
                minHeight: 46,
                borderRadius: 12,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: activeCount === 0 || !canSmartPick ? 0.4 : 1,
              }}
            >
              <Text style={{ color: colors.primaryText, fontWeight: '600', fontSize: 15 }}>
                {t('guru.generate')}
              </Text>
            </ThemedPressable>
            <ThemedPressable
              onPress={handleGenerate20}
              disabled={activeCount === 0 || isGenerating || !canSmartPick || historyBlocked}
              accessibilityRole="button"
              accessibilityLabel={t('guru.generate20A11y')}
              style={{
                flex: 1,
                minHeight: 46,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.borderStrong,
                backgroundColor: colors.surfaceSecondary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: activeCount === 0 || !canSmartPick ? 0.4 : 1,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>
                {t('guru.generate20')}
              </Text>
            </ThemedPressable>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

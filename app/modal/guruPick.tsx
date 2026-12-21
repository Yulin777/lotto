import { useCallback, useState, useRef, useEffect } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { X, Sparkles } from 'lucide-react-native';
import { useFilterStore } from '@/features/sets/filterStore';
import { FilterCard } from '@/features/sets/components/filterCard';
import { FilterSlider } from '@/features/sets/components/filterSlider';
import { FilterToggle } from '@/features/sets/components/filterToggle';
import { FilterPreset } from '@/features/sets/components/filterPreset';
import { NumberPicker } from '@/features/sets/components/numberPicker';
import { StarCounter } from '@/features/sets/components/starCounter';
import { getActiveFilterCount } from '@/features/sets/types';
import { generateFilteredSet, generateBulk } from '@/features/sets/filterEngine';
import { useSetStore } from '@/features/sets/setStore';
import { useBulkStore } from '@/features/sets/bulkStore';
import { useEntitlements, useRecordSmartPick } from '@/lib/entitlements';
import { useDraws } from '@/features/results/useDraws';
import type { FilteredSet } from '@/features/sets/types';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

export default function GuruPickModal() {
  const { colors } = useTheme();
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

  const { canSmartPick, gateReason, canSaveSet, setCount, setLimit } = useEntitlements();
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

  const { latestDraw, pastDraws } = useDraws();
  const draws = latestDraw ? [latestDraw, ...pastDraws] : pastDraws;

  useEffect(() => {
    return () => {
      timeoutIds.current.forEach(clearTimeout);
    };
  }, []);

  const handleGenerate = useCallback(() => {
    if (isGenerating || !canSmartPick) return;
    setIsGenerating(true);
    setGeneratedSet(null);
    setDisplayedNumbers([]);
    setDisplayedStrong(null);

    timeoutIds.current.forEach(clearTimeout);
    timeoutIds.current = [];

    setGenerateError(null);
    const result = generateFilteredSet(config, 6, draws);
    if (!result.ok) {
      setGenerateError(result.error.message);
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
  }, [config, draws, reduceMotion, isGenerating, canSmartPick, recordUsage]);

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
    setIsGenerating(true);
    setGenerateError(null);
    const result = generateBulk(config, 20, draws, 6);
    setIsGenerating(false);
    if (!result.ok) {
      setGenerateError(result.error.message);
      return;
    }
    recordUsage();
    setBulkSets(result.data, config);
    router.push('/modal/bulkReview');
  }, [config, draws, isGenerating, setBulkSets, canSmartPick, recordUsage]);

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
            Guru Pick
          </Text>
        </View>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close"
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
            {gateReason ?? 'Upgrade to unlock unlimited Guru Picks'}
          </Text>
          <Pressable
            onPress={() => router.push('/modal/upgrade')}
            accessibilityRole="button"
            accessibilityLabel="Upgrade to Pro"
            style={{ marginTop: 10, alignItems: 'center', minHeight: 36, justifyContent: 'center' }}
          >
            <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 14 }}>
              Upgrade to Pro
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
          name="Hot / Cold Bias"
          description="Slides the generator toward frequently drawn (hot) numbers or rarely drawn (cold) numbers from the last 30-90 days. At full hot, the most-drawn numbers get 2-3x weight; at full cold, the rarest numbers get boosted instead."
          isActive={!!config.frequencyBias?.enabled}
        >
          <FilterSlider
            enabled={config.frequencyBias?.enabled ?? false}
            onToggle={(on) =>
              setFrequencyBias(on ? { enabled: true, value: config.frequencyBias?.value ?? 0 } : null)
            }
            label="Hot / Cold Bias"
            value={config.frequencyBias?.value ?? 0}
            onValueChange={(v) => setFrequencyBias({ enabled: true, value: v })}
            minimumValue={-1}
            maximumValue={1}
            step={0.1}
            minLabel="Cold"
            maxLabel="Hot"
          />
        </FilterCard>

        <FilterCard
          name="Overdue Priority"
          description="Forces the algorithm to include 1-2 'sleeping' numbers — ones that haven't appeared in the longest time. Higher intensity means overdue numbers get a stronger boost in the selection pool."
          isActive={!!config.overduePriority?.enabled}
        >
          <FilterSlider
            enabled={config.overduePriority?.enabled ?? false}
            onToggle={(on) =>
              setOverduePriority(on ? { enabled: true, intensity: config.overduePriority?.intensity ?? 0.5 } : null)
            }
            label="Overdue Priority"
            value={config.overduePriority?.intensity ?? 0.5}
            onValueChange={(v) => setOverduePriority({ enabled: true, intensity: v })}
            minimumValue={0}
            maximumValue={1}
            step={0.1}
            minLabel="Low"
            maxLabel="High"
          />
        </FilterCard>

        <FilterCard
          name="Common Pairs"
          description="When the generator picks a number, it checks historical data for its most frequent partners and heavily weights them for the next pick."
          isActive={config.pairSynergy}
        >
          <FilterToggle value={config.pairSynergy} onToggle={setPairSynergy} label="Common Pairs" />
        </FilterCard>

        <FilterCard
          name="Odd / Even Ratio"
          description="Prevents lopsided tickets like 6-odd / 0-even. Lock to 3:3 for an even split, or 4:2 for a slight lean. 'Auto' applies a soft statistical preference."
          isActive={config.oddEvenRatio !== null}
        >
          <FilterPreset
            value={config.oddEvenRatio}
            onSelect={(v) => setOddEvenRatio(v as 'auto' | '3:3' | '4:2' | null)}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: '3:3', label: '3:3' },
              { value: '4:2', label: '4:2' },
            ]}
            label="Odd/Even ratio"
          />
        </FilterCard>

        <FilterCard
          name="High / Low Balance"
          description="Divides the board into low (1-18) and high (19-37) halves to keep picks balanced across the range."
          isActive={config.highLowBalance !== null}
        >
          <FilterPreset
            value={config.highLowBalance}
            onSelect={(v) => setHighLowBalance(v as 'auto' | '3:3' | '4:2' | null)}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: '3:3', label: '3:3' },
              { value: '4:2', label: '4:2' },
            ]}
            label="High/Low balance"
          />
        </FilterCard>

        <FilterCard
          name="Sum Range"
          description="Checks that the sum of your 6 numbers falls within the target range (typically 100-130)."
          isActive={!!config.sumRange?.enabled}
        >
          <FilterSlider
            enabled={config.sumRange?.enabled ?? false}
            onToggle={(on) =>
              setSumRange(on ? { enabled: true, min: config.sumRange?.min ?? 100, max: config.sumRange?.max ?? 130 } : null)
            }
            label="Sum Range"
            isDual
            minValue={config.sumRange?.min ?? 100}
            maxValue={config.sumRange?.max ?? 130}
            onMinChange={(v) =>
              setSumRange({ enabled: true, min: v, max: Math.max(v, config.sumRange?.max ?? 130) })
            }
            onMaxChange={(v) =>
              setSumRange({ enabled: true, min: Math.min(v, config.sumRange?.min ?? 100), max: v })
            }
            dualMin={50}
            dualMax={200}
          />
        </FilterCard>

        <FilterCard
          name="Prime Bias"
          description="Doubles the selection weight of prime numbers (2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37)."
          isActive={config.primeBias}
        >
          <FilterToggle value={config.primeBias} onToggle={setPrimeBias} label="Prime Bias" />
        </FilterCard>

        <FilterCard
          name="Must Have"
          description="Lock in up to 5 numbers that always appear in every generated set."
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
          name="Must Not Have"
          description="Exclude specific numbers from the 1-37 pool before generation."
          isActive={(config.blacklist?.length ?? 0) > 0}
        >
          <NumberPicker
            selected={config.blacklist ?? []}
            onChange={setBlacklist}
            disabled={config.whitelist ?? []}
          />
        </FilterCard>

        <FilterCard
          name="Sequential Limiter"
          description="Limits consecutive number runs per ticket (e.g. Max 2 allows 14-15 but rejects 3+ in a row)."
          isActive={config.maxConsecutive !== null && config.maxConsecutive !== undefined}
        >
          <FilterPreset
            value={config.maxConsecutive !== null && config.maxConsecutive !== undefined ? String(config.maxConsecutive) : null}
            onSelect={(v) => setMaxConsecutive(v ? Number(v) : null)}
            options={[
              { value: '2', label: 'Max 2' },
              { value: '3', label: 'Max 3' },
            ]}
            label="Max consecutive"
          />
        </FilterCard>

        <FilterCard
          name="Avoid Past Winners"
          description="Discards any generated 6-number combination that has already won a historical jackpot."
          isActive={config.avoidPastWinners}
        >
          <FilterToggle value={config.avoidPastWinners} onToggle={setAvoidPastWinners} label="Avoid Past Winners" />
        </FilterCard>
      </ScrollView>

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
            accessibilityLabel="Set limit reached, upgrade to Pro"
            style={{ marginBottom: 8, alignItems: 'center' }}
          >
            <Text style={{ color: colors.strong, fontSize: 12.5, textAlign: 'center' }}>
              Set limit reached ({setCount}/{setLimit}) — Upgrade to Pro
            </Text>
          </Pressable>
        )}

        {generatedSet && !isGenerating ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <ThemedPressable
              onPress={handleGenerate}
              disabled={activeCount === 0 || isGenerating || !canSmartPick}
              accessibilityRole="button"
              accessibilityLabel="Re-generate set"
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
                Re-generate
              </Text>
            </ThemedPressable>
            <ThemedPressable
              onPress={handleSave}
              disabled={!canSaveSet}
              accessibilityRole="button"
              accessibilityLabel="Save generated set"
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
                Save Set
              </Text>
            </ThemedPressable>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <ThemedPressable
              onPress={handleGenerate}
              disabled={activeCount === 0 || isGenerating || !canSmartPick}
              accessibilityRole="button"
              accessibilityLabel="Generate set with filters"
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
                Generate
              </Text>
            </ThemedPressable>
            <ThemedPressable
              onPress={handleGenerate20}
              disabled={activeCount === 0 || isGenerating || !canSmartPick}
              accessibilityRole="button"
              accessibilityLabel="Generate 20 sets"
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
                Generate 20
              </Text>
            </ThemedPressable>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

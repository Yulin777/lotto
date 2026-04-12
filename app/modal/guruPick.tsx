import { useCallback, useState, useRef, useEffect } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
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

export default function GuruPickModal() {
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

  const { canSmartPick, smartPicksRemaining, gateReason, canSaveSet } = useEntitlements();
  const recordUsage = useRecordSmartPick();
  const activeCount = getActiveFilterCount(config);

  const [generatedSet, setGeneratedSet] = useState<FilteredSet | null>(null);
  const [displayedNumbers, setDisplayedNumbers] = useState<number[]>([]);
  const [displayedStrong, setDisplayedStrong] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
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

    // Clear any in-flight timeouts from previous generation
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

    // Staggered reveal
    set.numbers.forEach((n, i) => {
      const id = setTimeout(() => {
        setDisplayedNumbers((prev) => [...prev, n]);
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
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
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    router.back();
  }, [generatedSet, config, addSet, canSaveSet]);

  const [generateError, setGenerateError] = useState<string | null>(null);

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
    <SafeAreaView style={{ backgroundColor: '#08080E', flex: 1 }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 }}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
        >
          <X size={20} color="#6B7280" />
        </Pressable>
        <Text style={{ color: '#A78BFA', fontSize: 15, fontWeight: '600', marginStart: 6, letterSpacing: 0.2 }}>
          Guru Pick
        </Text>
      </View>

      {/* Star Counter */}
      <StarCounter activeCount={activeCount} />

      {/* Gate UI */}
      {!canSmartPick && (
        <View style={{ marginHorizontal: 16, marginTop: 12, padding: 16, borderRadius: 12, backgroundColor: '#1C1C24', borderWidth: 1, borderColor: '#2D2D3A' }}>
          <Text style={{ color: '#F0F0F5', fontSize: 14, textAlign: 'center' }}>
            {gateReason ?? 'Upgrade to unlock unlimited Guru Picks'}
          </Text>
          <Pressable
            onPress={() => router.push('/modal/upgrade')}
            accessibilityRole="button"
            accessibilityLabel="Upgrade to Pro"
            style={{ marginTop: 12, alignItems: 'center', minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 14 }}>
              Upgrade to Pro
            </Text>
          </Pressable>
        </View>
      )}

      {/* Filter Cards */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 8 }}>
        {/* Frequency Bias */}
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

        {/* Overdue Priority */}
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

        {/* Pair Synergy */}
        <FilterCard
          name="Common Pairs"
          description="When the generator picks a number, it checks historical data for its most frequent partners and heavily weights them for the next pick. Example: if 7 is selected and historically pairs with 23, then 23 gets a big boost."
          isActive={config.pairSynergy}
        >
          <FilterToggle value={config.pairSynergy} onToggle={setPairSynergy} label="Common Pairs" />
        </FilterCard>

        {/* Balance: Odd/Even */}
        <FilterCard
          name="Odd / Even Ratio"
          description="Prevents lopsided tickets like 6-odd / 0-even (which rarely win). Lock to 3:3 for an even split, or 4:2 for a slight lean. 'Auto' applies a soft statistical preference without a hard constraint."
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

        {/* Balance: High/Low */}
        <FilterCard
          name="High / Low Balance"
          description="Divides the board into low (1-18) and high (19-37) halves. Ensures the generator picks evenly from both, preventing tickets clustered entirely in one range. Same options as Odd/Even."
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

        {/* Sum Zone */}
        <FilterCard
          name="Sum Range"
          description="Adds up your 6 numbers and checks that the total falls in the 'Golden Zone' (typically 100-130). If it doesn't, the generator discards the set and tries again. Based on the bell-curve distribution of winning tickets."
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

        {/* Prime Bias */}
        <FilterCard
          name="Prime Bias"
          description="Doubles the selection weight of prime numbers (2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37). Primes make up 12 of the 37 numbers — this filter makes them twice as likely to appear."
          isActive={config.primeBias}
        >
          <FilterToggle value={config.primeBias} onToggle={setPrimeBias} label="Prime Bias" />
        </FilterCard>

        {/* Whitelist */}
        <FilterCard
          name="Must Have"
          description="Lock in your lucky numbers. These will always appear in every generated set — the algorithm only randomizes the remaining spots. Max 5 numbers."
          isActive={(config.whitelist?.length ?? 0) > 0}
        >
          <NumberPicker
            selected={config.whitelist ?? []}
            onChange={setWhitelist}
            disabled={config.blacklist ?? []}
            maxSelectable={5}
          />
        </FilterCard>

        {/* Blacklist */}
        <FilterCard
          name="Must Not Have"
          description="Ban specific numbers from ever appearing. They're completely removed from the 1-37 pool before generation begins — the algorithm can't pick them."
          isActive={(config.blacklist?.length ?? 0) > 0}
        >
          <NumberPicker
            selected={config.blacklist ?? []}
            onChange={setBlacklist}
            disabled={config.whitelist ?? []}
          />
        </FilterCard>

        {/* Sequential Limiter */}
        <FilterCard
          name="Sequential Limiter"
          description="Prevents the generator from producing patterns like 1, 2, 3, 4, 5, 6. Set the maximum number of consecutive numbers allowed per ticket. For example, '2' allows pairs like 14-15 but rejects runs of 3+."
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

        {/* Avoid Past Winners */}
        <FilterCard
          name="Avoid Past Winners"
          description="Cross-checks every generated set against the full history of Israeli Lotto results. If the exact 6-number combination has already won a jackpot, it's discarded and a new one is generated."
          isActive={config.avoidPastWinners}
        >
          <FilterToggle value={config.avoidPastWinners} onToggle={setAvoidPastWinners} label="Avoid Past Winners" />
        </FilterCard>
      </ScrollView>

      {/* Error Message */}
      {generateError && (
        <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: '#DC2626', fontSize: 13, textAlign: 'center' }}>
            {generateError}
          </Text>
        </View>
      )}

      {/* Bottom Bar */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 16, paddingTop: 8 }}>
        {/* Number Preview */}
        {generatedSet && (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
            {generatedSet.numbers.map((n) => (
              <View
                key={`num-${n}`}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: displayedNumbers.includes(n) ? '#7C3AED' : '#2D2D3A',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {displayedNumbers.includes(n) && (
                  <Text style={{ color: 'white', fontVariant: ['tabular-nums'], fontWeight: '600', fontSize: 14 }}>
                    {n}
                  </Text>
                )}
              </View>
            ))}
            {/* Strong Number */}
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: displayedStrong !== null ? '#F59E0B' : '#2D2D3A',
                alignItems: 'center',
                justifyContent: 'center',
                marginStart: 8,
              }}
            >
              {displayedStrong !== null && (
                <Text style={{ color: 'white', fontVariant: ['tabular-nums'], fontWeight: '600', fontSize: 14 }}>
                  {displayedStrong}
                </Text>
              )}
            </View>
          </View>
        )}

        {/* Action Buttons */}
        {generatedSet ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={handleGenerate}
              accessibilityRole="button"
              accessibilityLabel="Regenerate set"
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 9999,
                borderWidth: 1.5,
                borderColor: '#7C3AED',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 16 }}>
                Regenerate
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              accessibilityRole="button"
              accessibilityLabel="Save generated set"
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 9999,
                backgroundColor: '#7C3AED',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: 'white', fontWeight: '600', fontSize: 16 }}>
                Save
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={handleGenerate}
              disabled={activeCount === 0 || isGenerating || !canSmartPick}
              accessibilityRole="button"
              accessibilityLabel="Generate set with filters"
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 9999,
                backgroundColor: '#7C3AED',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: activeCount === 0 || !canSmartPick ? 0.5 : 1,
              }}
            >
              <Text style={{ color: 'white', fontWeight: '600', fontSize: 16 }}>
                Generate
              </Text>
            </Pressable>
            <Pressable
              onPress={handleGenerate20}
              disabled={activeCount === 0 || isGenerating || !canSmartPick}
              accessibilityRole="button"
              accessibilityLabel="Generate 20 sets"
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 9999,
                backgroundColor: '#7C3AED',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: activeCount === 0 || !canSmartPick ? 0.5 : 1,
              }}
            >
              <Text style={{ color: 'white', fontWeight: '600', fontSize: 16 }}>
                Generate 20
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

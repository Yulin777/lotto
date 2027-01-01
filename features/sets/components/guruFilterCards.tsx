import { View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { RangeSlider, Slider, Toggle } from '@/design-system';
import { useFilterStore } from '../filterStore';
import { FilterCard } from './filterCard';
import { FilterPreset } from './filterPreset';
import { NumberPicker } from './numberPicker';
import { useTranslation } from '@/lib/i18n';

/**
 * The ten Expert Pick filter cards, in display order (#96).
 *
 * They live here rather than in the modal so the modal renders a screen, not a
 * filter catalogue. One subscription to the store's `config` replaces the twelve
 * the modal used to hold; the actions are stable, so they come from `getState()`.
 */
export function GuruFilterCards() {
  const { t } = useTranslation();
  // The DS Toggle/Slider own no haptics (expo-haptics is outside the
  // DS boundary, DS-8); the adopted filter toggle fired a selection
  // haptic on every flip, so the app wraps onToggle to keep it.
  const withHaptic =
    (onToggle: (on: boolean) => void) =>
    (on: boolean): void => {
      Haptics.selectionAsync().catch(() => {});
      onToggle(on);
    };
  // Localized slider accessible names (the DS owns no i18n): the
  // formatted value is interpolated live during a drag.
  const sliderA11y = (label: string) => (value: string) =>
    t('guru.sliderA11y', { label, value });
  const sliderValueA11y = (label: string) => (value: string) =>
    t('guru.sliderValueA11y', { label, value });
  const config = useFilterStore((s) => s.config);
  const {
    setFrequencyBias,
    setOverduePriority,
    setPairSynergy,
    setOddEvenRatio,
    setHighLowBalance,
    setSumRange,
    setPrimeBias,
    setWhitelist,
    setBlacklist,
    setMaxConsecutive,
    setAvoidPastWinners,
  } = useFilterStore.getState();

  return (
    <View style={{ gap: 10 }}>
  <FilterCard
    name={t('guru.hotCold')}
    description={t('guru.hotColdDesc')}
    isActive={!!config.frequencyBias?.enabled}
  >
    <Slider
      enabled={config.frequencyBias?.enabled ?? false}
      onToggle={withHaptic((on) =>
        setFrequencyBias(on ? { enabled: true, value: config.frequencyBias?.value ?? 0 } : null),
      )}
      label={t('guru.hotCold')}
      accessibilityLabel={sliderA11y(t('guru.hotCold'))}
      valueAccessibilityLabel={sliderValueA11y(t('guru.hotCold'))}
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
      onToggle={withHaptic((on) =>
        setOverduePriority(on ? { enabled: true, intensity: config.overduePriority?.intensity ?? 0.5 } : null),
      )}
      label={t('guru.overdue')}
      accessibilityLabel={sliderA11y(t('guru.overdue'))}
      valueAccessibilityLabel={sliderValueA11y(t('guru.overdue'))}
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
    <Toggle value={config.pairSynergy} onToggle={withHaptic(setPairSynergy)} label={t('guru.commonPairs')} />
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
      onToggle={withHaptic((on) =>
        setSumRange(on ? { enabled: true, min: config.sumRange?.min ?? 100, max: config.sumRange?.max ?? 130 } : null),
      )}
      label={t('guru.sumRange')}
      minLabel={t('guru.min')}
      maxLabel={t('guru.max')}
      minAccessibilityLabel={sliderA11y(t('guru.minimumA11y', { label: t('guru.sumRange') }))}
      maxAccessibilityLabel={sliderA11y(t('guru.maximumA11y', { label: t('guru.sumRange') }))}
      minValueAccessibilityLabel={sliderValueA11y(t('guru.minimumA11y', { label: t('guru.sumRange') }))}
      maxValueAccessibilityLabel={sliderValueA11y(t('guru.maximumA11y', { label: t('guru.sumRange') }))}
      minValue={config.sumRange?.min ?? 100}
      maxValue={config.sumRange?.max ?? 130}
      // RangeSlider clamps each thumb against the other, so the pair cannot cross.
      onMinChange={(v) => setSumRange({ enabled: true, min: v, max: config.sumRange?.max ?? 130 })}
      onMaxChange={(v) => setSumRange({ enabled: true, min: config.sumRange?.min ?? 100, max: v })}
      min={50}
      max={200}
    />
  </FilterCard>

  <FilterCard
    name={t('guru.primeBias')}
    description={t('guru.primeBiasDesc')}
    isActive={config.primeBias}
  >
    <Toggle value={config.primeBias} onToggle={withHaptic(setPrimeBias)} label={t('guru.primeBias')} />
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
    <Toggle value={config.avoidPastWinners} onToggle={withHaptic(setAvoidPastWinners)} label={t('guru.avoidPastWinners')} />
  </FilterCard>
    </View>
  );
}

import { useRef, useCallback, useState } from 'react';
import { View, Text, Pressable, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { BuildHeader } from './components/buildHeader';
import { BuildActions } from './components/buildActions';
import { NumberGrid } from './components/numberGrid';
import { SumRangeHint } from './components/sumRangeHint';
import { StrongNumberRow } from './components/strongNumberRow';
import { SetSizePicker } from './components/setSizePicker';
import { CombinationBadge } from './components/combinationBadge';
import { useSetBuilder } from './hooks/useSetBuilder';
import { useQuickPickAnimation } from './hooks/useQuickPickAnimation';
import { generateQuickPick } from './quickPick';
import { useSetStore } from './setStore';
import { useUIStore } from '../ui/uiStore';
import { isDrawDay } from '@/lib/drawSchedule';
import { useEntitlements } from '@/lib/entitlements';
import type { SetSource } from '../../lib/types';
import { NotificationPrompt, useShowNotificationPrompt } from '@/features/notifications';
import { useTheme } from '@/lib/theme';
import { PrizeCard } from '@/features/drawDay/components/prizeCard';
import { useTranslation } from '@/lib/i18n';

export function BuildScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const {
    selectedNumbers,
    strongNumber,
    setSize,
    maxNumbers,
    toggleNumber,
    selectStrong,
    changeSetSize,
    applyQuickPick,
    clear,
    isComplete,
  } = useSetBuilder(6);

  const addSet = useSetStore((s) => s.addSet);
  const { canSaveSet, setCount, setLimit } = useEntitlements();

  const reduceMotion = useReducedMotion();
  const {
    isAnimating,
    start: startQuickPickAnimation,
    cancel: cancelQuickPickAnimation,
    canStart: canStartQuickPick,
  } = useQuickPickAnimation();
  const lastAction = useRef<SetSource>('manual');

  const hasSeenPrompt = useUIStore((s) => s.hasSeenQuickPickPrompt);
  const dismissPrompt = useUIStore((s) => s.dismissQuickPickPrompt);
  const hasSeenGuruNudge = useUIStore((s) => s.hasSeenGuruNudge);
  const dismissGuruNudge = useUIStore((s) => s.dismissGuruNudge);

  const [showGuruNudge, setShowGuruNudge] = useState(false);
  const showNotificationPrompt = useShowNotificationPrompt();
  const [promptDismissed, setPromptDismissed] = useState(false);

  const handleQuickPick = useCallback(() => {
    // The ref, not the state: two taps in the same tick both pass a state check,
    // and the second one would generate a set the reveal never shows (#97).
    if (!canStartQuickPick()) return;

    lastAction.current = 'quick_pick';

    if (!hasSeenPrompt) {
      dismissPrompt();
    }

    if (reduceMotion) {
      applyQuickPick();
      return;
    }

    const result = generateQuickPick(setSize);
    if (!result.ok) return;

    const { numbers, strongNumber: strong } = result.data;

    startQuickPickAnimation(numbers, {
      onStart: clear,
      onNumber: (n) => {
        toggleNumber(n);
        try {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {});
        } catch {}
      },
      onDone: () => selectStrong(strong),
    });
  }, [
    canStartQuickPick,
    setSize,
    reduceMotion,
    hasSeenPrompt,
    dismissPrompt,
    applyQuickPick,
    clear,
    toggleNumber,
    selectStrong,
    startQuickPickAnimation,
  ]);

  const handleManualToggle = useCallback(
    (n: number) => {
      cancelQuickPickAnimation();
      lastAction.current = 'manual';
      toggleNumber(n);
    },
    [cancelQuickPickAnimation, toggleNumber],
  );

  const handleManualStrong = useCallback(
    (n: number) => {
      cancelQuickPickAnimation();
      lastAction.current = 'manual';
      selectStrong(n);
    },
    [cancelQuickPickAnimation, selectStrong],
  );

  const handleChangeSetSize = useCallback(
    (newSize: 6 | 8 | 10 | 12) => {
      cancelQuickPickAnimation();
      changeSetSize(newSize);
    },
    [cancelQuickPickAnimation, changeSetSize],
  );

  const handleSave = useCallback(() => {
    if (!isComplete || strongNumber === null || isAnimating || !canSaveSet) return;

    addSet({
      userId: '',
      numbers: selectedNumbers,
      strongNumber,
      setSize,
      isDoubleLotto: false,
      isPinned: false,
      source: lastAction.current,
      filterConfig: null,
    });

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)?.catch?.(() => {});
    } catch {}

    clear();
    lastAction.current = 'manual';

    if (!hasSeenGuruNudge) {
      setShowGuruNudge(true);
    }
  }, [isComplete, strongNumber, isAnimating, selectedNumbers, setSize, addSet, clear, hasSeenGuruNudge, canSaveSet]);

  const handleClear = useCallback(() => {
    cancelQuickPickAnimation();
    clear();
    changeSetSize(6);
    lastAction.current = 'manual';
  }, [cancelQuickPickAnimation, clear, changeSetSize]);

  const handleDismissNudge = useCallback(() => {
    setShowGuruNudge(false);
    dismissGuruNudge();
  }, [dismissGuruNudge]);

  const showPrompt = !hasSeenPrompt && selectedNumbers.length === 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={[]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Upcoming prize ticket */}
        <PrizeCard />

        {/* Header + Clear + Counter */}
        <BuildHeader
          selectedCount={selectedNumbers.length}
          maxNumbers={maxNumbers}
          canClear={selectedNumbers.length > 0 || strongNumber !== null}
          onClear={handleClear}
        />

        {/* Set Size Picker */}
        <View style={{ marginBottom: 16 }}>
          <SetSizePicker value={setSize} onChange={handleChangeSetSize} />
          <CombinationBadge setSize={setSize} />
        </View>

        {/* Number Grid (1-37) */}
        <NumberGrid
          selectedNumbers={selectedNumbers}
          maxSelections={maxNumbers}
          onToggleNumber={handleManualToggle}
        />

        {/* Sum-range hint (fixed-height slot, shown once a 6-number set is full) */}
        <SumRangeHint selectedNumbers={selectedNumbers} setSize={setSize} />

        {/* Strong Number Row (1-7) */}
        <View style={{ marginTop: 20 }}>
          <StrongNumberRow
            selectedStrong={strongNumber}
            onSelectStrong={handleManualStrong}
          />
        </View>

        {/* First-visit prompt */}
        {showPrompt && (
          <View style={{ alignItems: 'center', marginTop: 14, paddingHorizontal: 16 }}>
            <Text style={{ fontSize: 12.5, color: colors.textMuted, textAlign: 'center' }}>
              {t('build.firstSetPrompt')}
            </Text>
          </View>
        )}

        {/* Quick Pick, Guru Pick, Save and the free-tier gate */}
        <BuildActions
          onQuickPick={handleQuickPick}
          quickPickDisabled={isAnimating}
          onSave={handleSave}
          saveDisabled={!isComplete || !canSaveSet}
          showLimitGate={!canSaveSet}
          isDrawDay={isDrawDay()}
          setCount={setCount}
          setLimit={setLimit}
        />

        {/* Notification Prompt */}
        {Platform.OS !== 'web' && showNotificationPrompt && !promptDismissed && (
          <NotificationPrompt onDismiss={() => setPromptDismissed(true)} />
        )}

        {/* Guru Pick Nudge */}
        {showGuruNudge && (
          <View
            style={{
              marginHorizontal: 16,
              marginTop: 16,
              padding: 14,
              borderRadius: 14,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ fontSize: 13.5, color: colors.text, flex: 1 }}>
              {t('build.guruNudge')}
            </Text>
            <Pressable
              accessibilityLabel={t('build.dismiss')}
              accessibilityRole="button"
              onPress={handleDismissNudge}
              style={{ paddingHorizontal: 10, paddingVertical: 6 }}
            >
              <Text style={{ fontSize: 12.5, color: colors.textSecondary, fontWeight: '600' }}>
                {t('build.dismiss')}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

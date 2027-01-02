import { useRef, useCallback, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSetBuilder } from './hooks/useSetBuilder';
import { useQuickPickAnimation } from './hooks/useQuickPickAnimation';
import { generateQuickPick } from './quickPick';
import { useSetStore } from './setStore';
import { useUIStore } from '../ui/uiStore';
import { useEntitlements } from '@/lib/entitlements';
import type { SetSource } from '../../lib/types';
import { useShowNotificationPrompt } from '@/features/notifications';
import { useTranslation } from '@/lib/i18n';

/**
 * What the Build screen decides, kept out of its layout (#319).
 *
 * Moved out of buildScreen.tsx unchanged: the set builder, the quick-pick animation and its
 * cancel path, the save and clear actions, the set-size and strong-number handlers, and the
 * two first-run prompts. The screen keeps its theme and strings and renders.
 */
export function useBuildScreen() {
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

  return {
    selectedNumbers,
    strongNumber,
    setSize,
    maxNumbers,
    isComplete,
    isAnimating,
    canSaveSet,
    setCount,
    setLimit,
    showNotificationPrompt,
    promptDismissed,
    showGuruNudge,
    showPrompt,
    handleQuickPick,
    handleManualToggle,
    handleManualStrong,
    handleChangeSetSize,
    handleSave,
    handleClear,
    handleDismissNudge,
  };
}

import { useRef, useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { NumberGrid } from './components/numberGrid';
import { StrongNumberRow } from './components/strongNumberRow';
import { SetSizePicker } from './components/setSizePicker';
import { CombinationBadge } from './components/combinationBadge';
import { QuickPickButton } from './components/quickPickButton';
import { GuruPickButton } from './components/guruPickButton';
import { SaveButton } from './components/saveButton';
import { ClearButton } from './components/clearButton';
import { useSetBuilder } from './hooks/useSetBuilder';
import { generateQuickPick } from './quickPick';
import { useSetStore } from './setStore';
import { useUIStore } from '../ui/uiStore';
import { isDrawDay } from '@/lib/drawSchedule';
import { useEntitlements } from '@/lib/entitlements';
import { router } from 'expo-router';
import type { SetSource } from '../../lib/types';
import { NotificationPrompt, useShowNotificationPrompt } from '@/features/notifications';

export function BuildScreen() {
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
  const { canSaveSet, gateReason, setCount, setLimit } = useEntitlements();

  const reduceMotion = useReducedMotion();
  const isAnimating = useRef(false);
  const timeoutIds = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastAction = useRef<SetSource>('manual');

  const hasSeenPrompt = useUIStore((s) => s.hasSeenQuickPickPrompt);
  const dismissPrompt = useUIStore((s) => s.dismissQuickPickPrompt);
  const hasSeenGuruNudge = useUIStore((s) => s.hasSeenGuruNudge);
  const dismissGuruNudge = useUIStore((s) => s.dismissGuruNudge);

  const [showGuruNudge, setShowGuruNudge] = useState(false);
  const showNotificationPrompt = useShowNotificationPrompt();
  const [promptDismissed, setPromptDismissed] = useState(false);

  // Cleanup pending timeouts on unmount
  useEffect(() => {
    return () => {
      timeoutIds.current.forEach(clearTimeout);
    };
  }, []);

  const handleQuickPick = useCallback(() => {
    if (isAnimating.current) return;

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

    isAnimating.current = true;
    timeoutIds.current = [];
    clear();

    numbers.forEach((n, i) => {
      const id = setTimeout(() => {
        toggleNumber(n);
        try {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch {}
        if (i === numbers.length - 1) {
          const finalId = setTimeout(() => {
            selectStrong(strong);
            isAnimating.current = false;
          }, 50);
          timeoutIds.current.push(finalId);
        }
      }, i * 50);
      timeoutIds.current.push(id);
    });
  }, [setSize, reduceMotion, hasSeenPrompt, dismissPrompt, applyQuickPick, clear, toggleNumber, selectStrong]);

  const handleManualToggle = useCallback(
    (n: number) => {
      lastAction.current = 'manual';
      toggleNumber(n);
    },
    [toggleNumber],
  );

  const handleManualStrong = useCallback(
    (n: number) => {
      lastAction.current = 'manual';
      selectStrong(n);
    },
    [selectStrong],
  );

  const handleSave = useCallback(() => {
    if (!isComplete || strongNumber === null || isAnimating.current || !canSaveSet) return;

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
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}

    clear();
    lastAction.current = 'manual';

    if (!hasSeenGuruNudge) {
      setShowGuruNudge(true);
    }
  }, [isComplete, strongNumber, selectedNumbers, setSize, addSet, clear, hasSeenGuruNudge, canSaveSet]);

  const handleClear = useCallback(() => {
    if (isAnimating.current) {
      timeoutIds.current.forEach(clearTimeout);
      timeoutIds.current = [];
      isAnimating.current = false;
    }
    clear();
    changeSetSize(6);
    lastAction.current = 'manual';
  }, [clear, changeSetSize]);

  const handleDismissNudge = useCallback(() => {
    setShowGuruNudge(false);
    dismissGuruNudge();
  }, [dismissGuruNudge]);

  const showPrompt = !hasSeenPrompt && selectedNumbers.length === 0;

  return (
    <SafeAreaView className="flex-1 bg-bg dark:bg-bg-dark" edges={['top']}>
      {/* Header + Clear + Counter */}
      <View className="flex-row items-center justify-between px-screenPadding mt-2 mb-sectionGap">
        <Text className="text-heading text-text dark:text-text-dark">
          Build Your Set
        </Text>
        <View className="flex-row items-center gap-3">
          <ClearButton
            onClear={handleClear}
            disabled={selectedNumbers.length === 0 && strongNumber === null}
          />
          <Text className="text-subheading text-textSecondary dark:text-textSecondary-dark">
            {selectedNumbers.length}/{maxNumbers}
          </Text>
        </View>
      </View>

      {/* Set Size Picker */}
      <View className="mb-sectionGap">
        <SetSizePicker value={setSize} onChange={changeSetSize} />
        <CombinationBadge setSize={setSize} />
      </View>

      {/* Number Grid (1-37) */}
      <NumberGrid
        selectedNumbers={selectedNumbers}
        maxSelections={maxNumbers}
        onToggleNumber={handleManualToggle}
      />

      {/* Strong Number Row (1-7) */}
      <View className="mt-sectionGap">
        <StrongNumberRow
          selectedStrong={strongNumber}
          onSelectStrong={handleManualStrong}
        />
      </View>

      {/* First-visit prompt */}
      {showPrompt && (
        <View className="items-center mt-4 px-screenPadding">
          <Text className="text-caption text-textSecondary dark:text-textSecondary-dark text-center">
            Tap Quick Pick to generate your first set
          </Text>
          <Text className="text-body text-textSecondary dark:text-textSecondary-dark mt-1">
            ↓
          </Text>
        </View>
      )}

      {/* Quick Pick + Guru Pick — side by side */}
      <View className="flex-row mt-sectionGap px-screenPadding gap-3">
        <View className="flex-1">
          <QuickPickButton onQuickPick={handleQuickPick} disabled={isAnimating.current} />
        </View>
        <View className="flex-1">
          <GuruPickButton />
        </View>
      </View>

      {/* Save Button + Set Limit Gate */}
      <View className="mt-3">
        <SaveButton onSave={handleSave} disabled={!isComplete || !canSaveSet} isDrawDay={isDrawDay()} />
        {!canSaveSet && (
          <View className="mx-screenPadding mt-2 items-center">
            <Text className="text-caption text-textSecondary dark:text-textSecondary-dark text-center">
              {setCount}/{setLimit} sets saved
            </Text>
            <Pressable
              onPress={() => router.push('/modal/upgrade')}
              accessibilityRole="button"
              accessibilityLabel="Upgrade to Pro"
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 14 }}>
                Upgrade for unlimited
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Notification Prompt */}
      {showNotificationPrompt && !promptDismissed && (
        <NotificationPrompt onDismiss={() => setPromptDismissed(true)} />
      )}

      {/* Guru Pick Nudge */}
      {showGuruNudge && (
        <View className="mx-screenPadding mt-4 p-4 rounded-2xl bg-surface dark:bg-surface-dark border border-border dark:border-border-dark">
          <Text className="text-body text-text dark:text-text-dark text-center">
            Want a smarter set? Try Guru Pick
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={handleDismissNudge}
            className="mt-2 items-center"
            style={{ minHeight: 44 }}
          >
            <Text className="text-caption text-primary dark:text-primary-dark font-semibold">
              Dismiss
            </Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

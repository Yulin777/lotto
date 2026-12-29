import { useRef, useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { NumberGrid } from './components/numberGrid';
import { SumRangeHint } from './components/sumRangeHint';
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
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {});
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

  const cancelQuickPickAnimation = useCallback(() => {
    if (isAnimating.current) {
      timeoutIds.current.forEach(clearTimeout);
      timeoutIds.current = [];
      isAnimating.current = false;
    }
  }, []);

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
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)?.catch?.(() => {});
    } catch {}

    clear();
    lastAction.current = 'manual';

    if (!hasSeenGuruNudge) {
      setShowGuruNudge(true);
    }
  }, [isComplete, strongNumber, selectedNumbers, setSize, addSet, clear, hasSeenGuruNudge, canSaveSet]);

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
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingTop: 12,
            marginBottom: 16,
          }}
        >
          <Text
            style={{
              fontSize: 26,
              fontWeight: '600',
              letterSpacing: -0.5,
              color: colors.text,
            }}
          >
            {t('build.title')}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <ClearButton
              onClear={handleClear}
              disabled={selectedNumbers.length === 0 && strongNumber === null}
            />
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 8,
                backgroundColor: colors.surfaceSecondary,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  fontVariant: ['tabular-nums'],
                  color: selectedNumbers.length === maxNumbers ? colors.text : colors.textSecondary,
                }}
              >
                {selectedNumbers.length}/{maxNumbers}
              </Text>
            </View>
          </View>
        </View>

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

        {/* Quick Pick + Guru Pick */}
        <View style={{ flexDirection: 'row', marginTop: 22, paddingHorizontal: 16, gap: 10 }}>
          <View style={{ flex: 1 }}>
            <QuickPickButton onQuickPick={handleQuickPick} disabled={isAnimating.current} />
          </View>
          <View style={{ flex: 1 }}>
            <GuruPickButton />
          </View>
        </View>

        {/* Save Button + Set Limit Gate */}
        <View style={{ marginTop: 10 }}>
          <SaveButton onSave={handleSave} disabled={!isComplete || !canSaveSet} isDrawDay={isDrawDay()} />
          {!canSaveSet && (
            <View style={{ marginHorizontal: 16, marginTop: 10, alignItems: 'center' }}>
              <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center' }}>
                {t('build.setsSaved', { count: setCount, limit: setLimit })}
              </Text>
              <Pressable
                onPress={() => router.push('/modal/upgrade')}
                accessibilityRole="button"
                accessibilityLabel={t('common.upgradeToPro')}
                style={{ minHeight: 40, justifyContent: 'center' }}
              >
                <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13.5 }}>
                  {t('build.upgradeUnlimited')}
                </Text>
              </Pressable>
            </View>
          )}
        </View>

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

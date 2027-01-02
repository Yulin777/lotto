import { View, Text, Pressable, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BuildHeader } from './components/buildHeader';
import { BuildActions } from './components/buildActions';
import { NumberGrid } from './components/numberGrid';
import { SumRangeHint } from './components/sumRangeHint';
import { StrongNumberRow } from './components/strongNumberRow';
import { SetSizePicker } from './components/setSizePicker';
import { CombinationBadge } from './components/combinationBadge';
import { isDrawDay } from '@/lib/drawSchedule';
import { NotificationPrompt } from '@/features/notifications';
import { useTheme } from '@/lib/theme';
import { PrizeCard } from '@/features/drawDay/components/prizeCard';
import { useTranslation } from '@/lib/i18n';
import { useBuildScreen } from './useBuildScreen';

export function BuildScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const {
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
    setPromptDismissed,
    showGuruNudge,
    showPrompt,
    handleQuickPick,
    handleManualToggle,
    handleManualStrong,
    handleChangeSetSize,
    handleSave,
    handleClear,
    handleDismissNudge,
  } = useBuildScreen();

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

import { View, Text, Pressable } from 'react-native';
import { router } from 'expo-router';
import { QuickPickButton } from './quickPickButton';
import { GuruPickButton } from './guruPickButton';
import { SaveButton } from './saveButton';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';

interface BuildActionsProps {
  onQuickPick: () => void;
  quickPickDisabled: boolean;
  onSave: () => void;
  /** The save button is disabled until the set is complete and allowed. */
  saveDisabled: boolean;
  /** The free-tier gate is shown only when the set limit is reached. */
  showLimitGate: boolean;
  isDrawDay: boolean;
  setCount: number;
  setLimit: number;
}

/** Quick Pick, Guru Pick and Save with the free-tier gate (#96). */
export function BuildActions({
  onQuickPick,
  quickPickDisabled,
  onSave,
  saveDisabled,
  showLimitGate,
  isDrawDay,
  setCount,
  setLimit,
}: BuildActionsProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <>
      <View style={{ flexDirection: 'row', marginTop: 22, paddingHorizontal: 16, gap: 10 }}>
        <View style={{ flex: 1 }}>
          <QuickPickButton onQuickPick={onQuickPick} disabled={quickPickDisabled} />
        </View>
        <View style={{ flex: 1 }}>
          <GuruPickButton />
        </View>
      </View>

      <View style={{ marginTop: 10 }}>
        <SaveButton onSave={onSave} disabled={saveDisabled} isDrawDay={isDrawDay} />
        {showLimitGate && (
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
    </>
  );
}

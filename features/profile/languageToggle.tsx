import { useState } from 'react';
import { Text, Modal, Pressable } from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/lib/theme';
import { useTranslation, SUPPORTED_LANGUAGES, type AppLanguage } from '@/lib/i18n';
import { ThemedPressable } from '@/components/themedPressable';

/** Each language is always named in itself, never translated (#72). */
export const LANGUAGE_NAMES: Record<AppLanguage, string> = {
  he: 'עברית',
  en: 'English',
  ru: 'Русский',
  ar: 'العربية',
};

const OPTIONS = SUPPORTED_LANGUAGES.map((value) => ({ value, label: LANGUAGE_NAMES[value] }));

/**
 * Language select (#72). Four languages do not fit a two-way toggle, so the
 * current one is a button that opens a short list.
 */
export function LanguageToggle() {
  const { colors } = useTheme();
  const { language, setLanguage, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const current = LANGUAGE_NAMES[language];

  const choose = (value: AppLanguage) => {
    Haptics.selectionAsync().catch(() => {});
    setLanguage(value);
    setOpen(false);
  };

  return (
    <>
      <ThemedPressable
        testID="language-select"
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('language.selectorA11y')}
        accessibilityValue={{ text: current }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          minHeight: 44,
          paddingHorizontal: 12,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surfaceSecondary,
        }}
      >
        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>{current}</Text>
        <ChevronDown size={16} color={colors.textSecondary} strokeWidth={1.8} />
      </ThemedPressable>

      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          accessible={false} // backdrop: dismiss-only
          onPress={() => setOpen(false)}
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: 'center',
            paddingHorizontal: 32,
          }}
        >
          <Pressable
            accessible={false} // inner sheet: taps must not reach the backdrop
            onPress={() => {}}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('language.selectorA11y')}
            style={{
              borderRadius: 16,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 6,
            }}
          >
            {OPTIONS.map((option) => {
              const selected = option.value === language;
              return (
                <ThemedPressable
                  key={option.value}
                  testID={`language-option-${option.value}`}
                  onPress={() => choose(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={option.label}
                  style={{
                    minHeight: 44,
                    justifyContent: 'center',
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    backgroundColor: selected ? colors.surfaceSecondary : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: selected ? '700' : '500',
                      color: selected ? colors.text : colors.textSecondary,
                      textAlign: 'left',
                    }}
                  >
                    {option.label}
                  </Text>
                </ThemedPressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

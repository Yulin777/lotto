import { Link, Stack } from 'expo-router';
import { View, Text } from 'react-native';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';

export default function NotFoundScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('notFound.title') }} />
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          backgroundColor: colors.bg,
        }}
      >
        <Text style={{ fontSize: 20, fontWeight: '600', color: colors.text }}>
          {t('notFound.message')}
        </Text>

        <Link href="/" style={{ marginTop: 16, paddingVertical: 12 }}>
          <Text style={{ fontSize: 15, fontWeight: '500', color: colors.accent }}>
            {t('notFound.goHome')}
          </Text>
        </Link>
      </View>
    </>
  );
}

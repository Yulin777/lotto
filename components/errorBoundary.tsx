import React, { Component, type ReactNode } from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { ThemedPressable } from '@/components/themedPressable';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

function ErrorFallback({ onReset }: { onReset: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.bg,
        padding: 24,
      }}
    >
      <Text
        style={{
          fontSize: 18,
          fontWeight: '600',
          color: colors.text,
          marginBottom: 16,
          textAlign: 'center',
        }}
      >
        {t('error.title')}
      </Text>
      <ThemedPressable
        onPress={onReset}
        accessibilityRole="button"
        accessibilityLabel={t('error.tryAgainA11y')}
        style={{
          backgroundColor: colors.primary,
          paddingHorizontal: 24,
          paddingVertical: 12,
          borderRadius: 12,
        }}
      >
        <Text style={{ color: colors.primaryText, fontSize: 15, fontWeight: '600' }}>
          {t('error.tryAgain')}
        </Text>
      </ThemedPressable>
    </View>
  );
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  resetError = () => this.setState({ hasError: false });

  render() {
    if (this.state.hasError) {
      return <ErrorFallback onReset={this.resetError} />;
    }
    return this.props.children;
  }
}

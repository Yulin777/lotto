import React, { Component, type ReactNode } from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/design-system';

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
      {/* The DS button owns the fill, radius, padding and label tone; this screen
          had a second copy of all four (#322, finding 6). */}
      <Button
        variant="primary"
        onPress={onReset}
        accessibilityLabel={t('error.tryAgainA11y')}
      >
        {t('error.tryAgain')}
      </Button>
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

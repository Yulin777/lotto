import React, { Component, type ReactNode } from 'react';
import { View, Text, Pressable } from 'react-native';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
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
      return (
        <View className="flex-1 items-center justify-center bg-bg dark:bg-bg-dark p-screenPadding">
          <Text className="text-subheading text-text dark:text-text-dark mb-4">
            Something went wrong
          </Text>
          <Pressable
            onPress={this.resetError}
            className="bg-primary dark:bg-primary-dark px-6 py-3 rounded-md"
            accessibilityRole="button"
            accessibilityLabel="Try again"
          >
            <Text className="text-white text-body font-semibold">Try Again</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

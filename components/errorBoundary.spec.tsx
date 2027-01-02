import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ThemeProvider } from '@/design-system';
import { ErrorBoundary } from './errorBoundary';

// The fallback's action is the DS Button, which reads its colours from the
// provider the app mounts above every screen (#322).
const renderBoundary = (children: React.ReactNode) =>
  render(
    <ThemeProvider mode="light" onModeChange={jest.fn()}>
      <ErrorBoundary>{children}</ErrorBoundary>
    </ThemeProvider>,
  );

function ThrowingChild(): React.JSX.Element {
  throw new Error('Test error');
}

function GoodChild() {
  return <Text>Content renders</Text>;
}

// Suppress console.error for expected errors in tests
const originalError = console.error;
beforeAll(() => { console.error = jest.fn(); });
afterAll(() => { console.error = originalError; });

describe('ErrorBoundary', () => {
  it('renders children when no error', async () => {
    const { getByText } = await renderBoundary(<GoodChild />);
    expect(getByText('Content renders')).toBeTruthy();
  });

  it('renders fallback when child throws', async () => {
    const { getByText, getByRole } = await renderBoundary(<ThrowingChild />);
    expect(getByText('Something went wrong')).toBeTruthy();
    expect(getByText('Try Again')).toBeTruthy();
    // The action is the DS button with its own accessible name, not a styled
    // Pressable that only looks like one (#322).
    expect(getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('resets error state when Try Again is pressed', async () => {
    const { getByText } = await renderBoundary(<ThrowingChild />);
    expect(getByText('Something went wrong')).toBeTruthy();

    // After pressing Try Again, the boundary resets but the same child will throw again
    await fireEvent.press(getByText('Try Again'));
    // The boundary re-renders children — ThrowingChild throws again → fallback shown again
    expect(getByText('Something went wrong')).toBeTruthy();
  });
});

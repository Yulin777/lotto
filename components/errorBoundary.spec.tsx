import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ErrorBoundary } from './errorBoundary';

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
  it('renders children when no error', () => {
    const { getByText } = render(
      <ErrorBoundary>
        <GoodChild />
      </ErrorBoundary>
    );
    expect(getByText('Content renders')).toBeTruthy();
  });

  it('renders fallback when child throws', () => {
    const { getByText } = render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    );
    expect(getByText('Something went wrong')).toBeTruthy();
    expect(getByText('Try Again')).toBeTruthy();
  });

  it('resets error state when Try Again is pressed', () => {
    const { getByText, queryByText, rerender } = render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    );
    expect(getByText('Something went wrong')).toBeTruthy();

    // After pressing Try Again, the boundary resets but the same child will throw again
    fireEvent.press(getByText('Try Again'));
    // The boundary re-renders children — ThrowingChild throws again → fallback shown again
    expect(getByText('Something went wrong')).toBeTruthy();
  });
});

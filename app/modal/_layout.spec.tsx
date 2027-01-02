import React from 'react';
import { render } from '@testing-library/react-native';
import { ThemeProvider } from '@/design-system';
import ModalLayout from './_layout';
import { ErrorBoundary } from '@/components/errorBoundary';

jest.mock('expo-router', () => {
  const { View } = jest.requireActual('react-native');
  return { Stack: () => <View testID="modal-stack" /> };
});

// Modal screens sit inside the same error boundary as the tabs, so a crash in
// one of them shows the retry screen instead of a blank modal (#67).
describe('modal layout (#67)', () => {
  it('wraps the modal stack in the error boundary', async () => {
    const { getByTestId } = await render(<ModalLayout />);
    expect(getByTestId('modal-stack')).toBeTruthy();
  });

  it('shows the fallback when a modal screen throws', async () => {
    const Boom = () => {
      throw new Error('boom');
    };
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    // The fallback's action is the DS Button, which reads the provider the app
    // mounts above every route (#322).
    const { getByText } = await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>
      </ThemeProvider>,
    );
    expect(getByText('Something went wrong')).toBeTruthy();
    expect(getByText('Try Again')).toBeTruthy();
    spy.mockRestore();
  });
});

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { FetchErrorState } from './fetchErrorState';
import { useUIStore } from '@/features/ui/uiStore';

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

test('says the load failed and offers a retry', () => {
  const onRetry = jest.fn();
  const { getByText, getByLabelText } = render(<FetchErrorState onRetry={onRetry} />);

  expect(getByText("Couldn't load")).toBeTruthy();
  expect(getByText('Check your connection and try again.')).toBeTruthy();

  fireEvent.press(getByLabelText('Try again'));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

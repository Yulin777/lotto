import { renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { useUIStore } from '@/features/ui/uiStore';
import { telemetry } from './telemetry';
import { useMutationError } from './mutationError';

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
  jest.restoreAllMocks();
});

describe('useMutationError (#101)', () => {
  it('reports every failure to telemetry, with the mutation it came from', () => {
    const capture = jest.spyOn(telemetry, 'captureError');
    const { result } = renderHook(() => useMutationError());

    result.current('pin', new Error('offline'));

    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture.mock.calls[0][1]).toEqual({ tags: { mutation: 'pin' } });
  });

  it('alerts on a pin failure', () => {
    jest.spyOn(telemetry, 'captureError');
    const alert = jest.spyOn(Alert, 'alert');
    const { result } = renderHook(() => useMutationError());

    result.current('pin', new Error('nope'));

    expect(alert).toHaveBeenCalled();
  });

  it('alerts on a delete failure', () => {
    jest.spyOn(telemetry, 'captureError');
    const alert = jest.spyOn(Alert, 'alert');
    const { result } = renderHook(() => useMutationError());

    result.current('delete', new Error('nope'));

    expect(alert).toHaveBeenCalled();
  });

  it('does not interrupt the user when recording an Expert Pick fails', () => {
    // The set was generated either way; the count is bookkeeping.
    jest.spyOn(telemetry, 'captureError');
    const alert = jest.spyOn(Alert, 'alert');
    const { result } = renderHook(() => useMutationError());

    result.current('recordSmartPick', new Error('rpc failed'));

    expect(alert).not.toHaveBeenCalled();
  });

  it('still reports when the caller passes no error object', () => {
    const capture = jest.spyOn(telemetry, 'captureError');
    const { result } = renderHook(() => useMutationError());

    result.current('delete');

    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture.mock.calls[0][0]).toBeInstanceOf(Error);
  });
});

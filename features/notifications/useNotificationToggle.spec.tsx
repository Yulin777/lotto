import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { telemetry } from '@/lib/telemetry';
import { useUIStore } from '@/features/ui/uiStore';
import { useNotificationToggle } from './useNotificationToggle';

const mockRegister = jest.fn();
const mockUnregister = jest.fn();
jest.mock('./notificationService', () => ({
  registerForPushNotifications: (...args: unknown[]) => mockRegister(...args),
  unregisterPushNotifications: (...args: unknown[]) => mockUnregister(...args),
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  useUIStore.setState({ language: 'en' });
});

// The switch's state has to live in React state, not in a jest.fn argument: the bug
// this covers only shows up once the component re-renders after the optimistic move.
function useHarness(initial: boolean) {
  const [enabled, setEnabled] = React.useState(initial);
  const toggle = useNotificationToggle(enabled, setEnabled);
  return { enabled, toggle };
}

describe('useNotificationToggle (#101)', () => {
  it('turns the switch on before the permission answer arrives', async () => {
    let release: (v: { granted: boolean }) => void = () => {};
    mockRegister.mockReturnValue(new Promise((resolve) => { release = resolve; }));
    const setEnabled = jest.fn();

    const { result } = await renderHook(() => useNotificationToggle(false, setEnabled), { wrapper });
    await act(() => result.current.mutate(true));

    expect(setEnabled).toHaveBeenCalledWith(true);
    await act(async () => { release({ granted: true }); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(setEnabled).toHaveBeenLastCalledWith(true);
  });

  it('puts the switch back when the permission is refused', async () => {
    mockRegister.mockResolvedValue({ granted: false });
    const setEnabled = jest.fn();

    const { result } = await renderHook(() => useNotificationToggle(true, setEnabled), { wrapper });
    await act(() => result.current.mutate(true));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(setEnabled).toHaveBeenLastCalledWith(false);
  });

  it('restores the switch and tells the user when turning alerts off fails', async () => {
    mockUnregister.mockResolvedValue(false);
    const alert = jest.spyOn(Alert, 'alert');
    const capture = jest.spyOn(telemetry, 'captureError');

    const { result } = await renderHook(() => useHarness(true), { wrapper });
    await act(() => result.current.toggle.mutate(false));

    await waitFor(() => expect(result.current.toggle.isError).toBe(true));
    // Back where it started: a failed disable must not leave the switch off.
    expect(result.current.enabled).toBe(true);
    expect(alert).toHaveBeenCalled();
    expect(capture).toHaveBeenCalledWith(expect.any(Error), { tags: { mutation: 'notifications' } });
  });

  it('restores the switch when turning alerts on throws', async () => {
    mockRegister.mockRejectedValue(new Error('native module missing'));
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(telemetry, 'captureError').mockImplementation(() => {});

    const { result } = await renderHook(() => useHarness(false), { wrapper });
    await act(() => result.current.toggle.mutate(true));

    await waitFor(() => expect(result.current.toggle.isError).toBe(true));
    expect(result.current.enabled).toBe(false);
  });
});

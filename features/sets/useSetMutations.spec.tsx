import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { useTogglePin, useDeleteSet } from './useSetMutations';
import { useSetStore } from './setStore';
import { useUIStore } from '@/features/ui/uiStore';
import type { LottoSet } from '@/lib/types';

const mockUpdatePinRemote = jest.fn();
const mockDeleteSetRemote = jest.fn();
jest.mock('./setRepository', () => ({
  updatePinRemote: (...args: unknown[]) => mockUpdatePinRemote(...args),
  deleteSetRemote: (...args: unknown[]) => mockDeleteSetRemote(...args),
  insertSetRemote: jest.fn(),
}));

const set = (overrides: Partial<LottoSet> = {}): LottoSet => ({
  id: 'set-1',
  userId: 'user-1',
  numbers: [1, 2, 3, 4, 5, 6],
  strongNumber: 1,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: '2026-12-29T10:00:00.000Z',
  ...overrides,
});

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  useUIStore.setState({ language: 'en' });
  useSetStore.setState({ sets: [set()], pendingDeletes: [] });
});

test('pinning flips the store immediately and writes remotely', async () => {
  mockUpdatePinRemote.mockResolvedValue({ ok: true, userId: 'user-1' });
  const { result } = await renderHook(() => useTogglePin(), { wrapper });

  await act(() => result.current.mutate({ id: 'set-1', isPinned: true }));

  expect(useSetStore.getState().sets[0].isPinned).toBe(true);
  await waitFor(() => expect(mockUpdatePinRemote).toHaveBeenCalledWith('set-1', true));
});

test('a failed pin puts the store back and tells the user', async () => {
  mockUpdatePinRemote.mockResolvedValue({ ok: false, reason: 'failed', message: 'offline' });
  const alertSpy = jest.spyOn(Alert, 'alert');
  const { result } = await renderHook(() => useTogglePin(), { wrapper });

  await act(() => result.current.mutate({ id: 'set-1', isPinned: true }));

  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  expect(useSetStore.getState().sets[0].isPinned).toBe(false);
  expect(alertSpy.mock.calls[0][1]).toBe('Could not update the pin');
});

test('no session is not an error: the set stays local without an alert', async () => {
  mockUpdatePinRemote.mockResolvedValue({ ok: false, reason: 'no-session', message: 'no authenticated user' });
  const alertSpy = jest.spyOn(Alert, 'alert');
  const { result } = await renderHook(() => useTogglePin(), { wrapper });

  await act(() => result.current.mutate({ id: 'set-1', isPinned: true }));

  await waitFor(() => expect(mockUpdatePinRemote).toHaveBeenCalled());
  expect(alertSpy).not.toHaveBeenCalled();
  expect(useSetStore.getState().sets[0].isPinned).toBe(true);
});

test('deleting removes the set and its tombstone travels with it', async () => {
  mockDeleteSetRemote.mockResolvedValue({ ok: true, userId: 'user-1' });
  const { result } = await renderHook(() => useDeleteSet(), { wrapper });

  await act(() => result.current.mutate(set()));

  expect(useSetStore.getState().sets).toHaveLength(0);
  expect(useSetStore.getState().pendingDeletes).toEqual(['set-1']);
  await waitFor(() => expect(mockDeleteSetRemote).toHaveBeenCalledWith('set-1'));
});

test('a failed delete restores the set and drops the tombstone', async () => {
  mockDeleteSetRemote.mockResolvedValue({ ok: false, reason: 'failed', message: 'offline' });
  const alertSpy = jest.spyOn(Alert, 'alert');
  const { result } = await renderHook(() => useDeleteSet(), { wrapper });

  await act(() => result.current.mutate(set()));

  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  expect(useSetStore.getState().sets).toHaveLength(1);
  expect(useSetStore.getState().pendingDeletes).toEqual([]);
  expect(alertSpy.mock.calls[0][1]).toBe('Could not delete the set');
});

test('an offline pin keeps the local change instead of reverting it', async () => {
  mockUpdatePinRemote.mockResolvedValue({ ok: false, reason: 'offline', message: 'network request failed' });
  const alertSpy = jest.spyOn(Alert, 'alert');
  const { result } = await renderHook(() => useTogglePin(), { wrapper });

  await act(() => result.current.mutate({ id: 'set-1', isPinned: true }));

  await waitFor(() => expect(mockUpdatePinRemote).toHaveBeenCalled());
  expect(useSetStore.getState().sets[0].isPinned).toBe(true);
  expect(alertSpy).not.toHaveBeenCalled();
});

test('an offline delete keeps the tombstone instead of resurrecting the set', async () => {
  mockDeleteSetRemote.mockResolvedValue({ ok: false, reason: 'offline', message: 'network request failed' });
  const alertSpy = jest.spyOn(Alert, 'alert');
  const { result } = await renderHook(() => useDeleteSet(), { wrapper });

  await act(() => result.current.mutate(set()));

  await waitFor(() => expect(mockDeleteSetRemote).toHaveBeenCalledWith('set-1'));
  // The sync engine owns the write from here: the set stays gone locally and the
  // tombstone travels with it, so a delete works without a network (#101 review).
  expect(useSetStore.getState().sets).toHaveLength(0);
  expect(useSetStore.getState().pendingDeletes).toEqual(['set-1']);
  expect(alertSpy).not.toHaveBeenCalled();
});

test('two quick pins each land on the value the user asked for', async () => {
  mockUpdatePinRemote.mockResolvedValue({ ok: false, reason: 'failed', message: 'denied' });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { result } = await renderHook(() => useTogglePin(), { wrapper });

  await act(() => {
    result.current.mutate({ id: 'set-1', isPinned: true });
    result.current.mutate({ id: 'set-1', isPinned: false });
  });

  await waitFor(() => expect(mockUpdatePinRemote).toHaveBeenCalledTimes(2));
  // Each failure restores the value that call started from, so the second
  // call's rollback cannot flip the first call's result.
  expect(useSetStore.getState().sets[0].isPinned).toBe(false);
});

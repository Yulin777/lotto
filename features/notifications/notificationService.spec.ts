import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const mockGetPermissionsAsync = jest.fn();
const mockRequestPermissionsAsync = jest.fn();
const mockGetExpoPushTokenAsync = jest.fn();
const mockGetSession = jest.fn();
const mockUpsert = jest.fn();
const mockRpc = jest.fn();
const mockDeleteEq = jest.fn();

let mockDeleteResult: { data?: unknown; error: Error | null } = { data: [{ id: 'row-1' }], error: null };
let mockIsDevice = true;
let mockExecutionEnvironment = 'standalone';
let mockProjectId: string | undefined = 'proj-123';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: (...args: any[]) => mockGetPermissionsAsync(...args),
  requestPermissionsAsync: (...args: any[]) => mockRequestPermissionsAsync(...args),
  getExpoPushTokenAsync: (...args: any[]) => mockGetExpoPushTokenAsync(...args),
}));

jest.mock('expo-device', () => ({
  get isDevice() {
    return mockIsDevice;
  },
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  ExecutionEnvironment: {
    Bare: 'bare',
    Standalone: 'standalone',
    StoreClient: 'storeClient',
  },
  default: {
    get executionEnvironment() {
      return mockExecutionEnvironment;
    },
    get expoConfig() {
      return mockProjectId ? { extra: { eas: { projectId: mockProjectId } } } : {};
    },
  },
}));

const mockCaptureError = jest.fn();
jest.mock('@/lib/telemetry', () => ({
  telemetry: { captureError: (...args: unknown[]) => mockCaptureError(...args) },
}));

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
    },
    rpc: (...args: any[]) => mockRpc(...args),
    from: () => ({
      upsert: (...args: any[]) => mockUpsert(...args),
      delete: () => {
        // Records each filter and resolves like the real PostgREST builder.
        const builder = {
          eq: (...args: any[]) => {
            mockDeleteEq(...args);
            return builder;
          },
          // The real call selects the deleted rows to prove the row is gone.
          select: () => builder,
          then: (resolve: any, reject: any) => Promise.resolve(mockDeleteResult).then(resolve, reject),
        };
        return builder;
      },
    }),
  },
}));

import {
  registerForPushNotifications,
  unregisterPushNotifications,
  getNotificationPermissionStatus,
} from './notificationService';

describe('notificationService', () => {
  const originalOS = Platform.OS;

  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    mockDeleteResult = { data: [{ id: 'row-1' }], error: null };
    mockIsDevice = true;
    mockExecutionEnvironment = 'standalone';
    mockProjectId = 'proj-123';
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: 'user-1' } } } });
    mockUpsert.mockResolvedValue({ error: null });
    mockDeleteEq.mockResolvedValue({ error: null });
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
  });

  it('returns granted: false on simulators/emulators', async () => {
    mockIsDevice = false;
    const res = await registerForPushNotifications();
    expect(res).toEqual({ granted: false });
    expect(mockGetPermissionsAsync).not.toHaveBeenCalled();
  });

  it('returns granted: false when permission is denied', async () => {
    mockGetPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    mockRequestPermissionsAsync.mockResolvedValue({ status: 'denied' });

    const res = await registerForPushNotifications();
    expect(res).toEqual({ granted: false });
    expect(mockGetExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('reports a permission lookup failure, and returns granted: false (#320)', async () => {
    mockGetPermissionsAsync.mockRejectedValue(new Error('Native error'));

    await expect(registerForPushNotifications()).resolves.toEqual({ granted: false });
    // The toggle reads "off" either way, so without this event a device that cannot even
    // ask for permission looks exactly like one that declined (#320 review).
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { feature: 'notifications', step: 'permission' },
    });
  });

  it('skips remote push token fetch on Android in Expo Go (SDK 53+ guard)', async () => {
    mockExecutionEnvironment = 'storeClient';
    mockGetPermissionsAsync.mockResolvedValue({ status: 'granted' });

    const res = await registerForPushNotifications();
    expect(res).toEqual({ granted: true });
    expect(mockGetExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('fetches the Expo push token and registers it through the RPC in standalone builds', async () => {
    mockGetPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mockGetExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' });

    const res = await registerForPushNotifications();
    expect(res).toEqual({ granted: true, token: 'ExponentPushToken[abc]' });
    expect(mockGetExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'proj-123' });
    // The RPC, not a table upsert: a device token belongs to one account, and the function
    // moves it off the previous one (#49). A plain upsert fails on the unique index instead.
    expect(mockRpc).toHaveBeenCalledWith('lotto_register_push_token', {
      p_token: 'ExponentPushToken[abc]',
      p_platform: 'android',
    });
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('handles push token fetch failure gracefully, and reports it (#320)', async () => {
    mockGetPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mockGetExpoPushTokenAsync.mockRejectedValue(new Error('No Firebase config'));

    const res = await registerForPushNotifications();
    expect(res).toEqual({ granted: true });
    // The person sees a granted toggle either way, so the failure has to reach telemetry
    // or nobody learns the device is not getting notifications (#320).
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { feature: 'notifications', step: 'push-token' },
    });
  });

  it('reports a rejected token save, the path where a device silently gets no notifications (#320)', async () => {
    mockGetPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mockGetExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' });
    // supabase-js resolves with { error } instead of throwing, so this is the shape a
    // rejected save takes in production: the catch below it never runs.
    mockRpc.mockResolvedValue({ error: { message: 'rejected', code: '42501' } });

    const res = await registerForPushNotifications();

    // The person still sees a granted toggle, so this event is the only sign that the
    // device never registered and draw alerts will not arrive (#320 review).
    expect(res).toEqual({ granted: true, token: 'ExponentPushToken[abc]' });
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { feature: 'notifications', step: 'save-token', code: '42501' },
    });
    // A PostgrestError is not an Error: the report wraps it so the title says what failed
    // instead of "[object Object]" (#320 review).
    const reported = mockCaptureError.mock.calls[0][0] as Error;
    expect(reported).toBeInstanceOf(Error);
    expect(reported.message).toBe('rejected');
  });

  it("deletes only this device's push token on unregister (#107)", async () => {
    mockGetExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' });

    await expect(unregisterPushNotifications()).resolves.toBe(true);

    expect(mockDeleteEq).toHaveBeenCalledWith('user_id', 'user-1');
    expect(mockDeleteEq).toHaveBeenCalledWith('token', 'ExponentPushToken[abc]');
  });

  it('reports a failed delete with its step, and swallows transient errors', async () => {
    mockGetExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' });
    mockDeleteResult = { data: null, error: new Error('rejected by RLS') };
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(unregisterPushNotifications()).resolves.toBe(false);

    mockGetSession.mockRejectedValueOnce(new Error('Offline'));
    await expect(unregisterPushNotifications()).resolves.toBe(false);
    // Both shapes of this failure report, and both name the step (#320 review).
    expect(mockCaptureError).toHaveBeenCalledTimes(2);
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { feature: 'notifications', step: 'remove-token' },
    });
    warnSpy.mockRestore();
  });

  it('returns permission status and falls back to undetermined on error', async () => {
    mockGetPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
    expect(await getNotificationPermissionStatus()).toBe('granted');

    mockGetPermissionsAsync.mockRejectedValueOnce(new Error('Native error'));
    expect(await getNotificationPermissionStatus()).toBe('undetermined');
    // A status read stays quiet on purpose: the caller renders 'undetermined' and the
    // register path is what reports a permission failure (#320 review).
    expect(mockCaptureError).not.toHaveBeenCalled();
  });
});

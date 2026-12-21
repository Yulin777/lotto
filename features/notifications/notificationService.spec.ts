import { Platform } from 'react-native';

const mockGetPermissionsAsync = jest.fn();
const mockRequestPermissionsAsync = jest.fn();
const mockGetExpoPushTokenAsync = jest.fn();
const mockGetSession = jest.fn();
const mockUpsert = jest.fn();
const mockDeleteEq = jest.fn();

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

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
    },
    from: () => ({
      upsert: (...args: any[]) => mockUpsert(...args),
      delete: () => ({
        eq: (...args: any[]) => mockDeleteEq(...args),
      }),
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

  beforeEach(() => {
    jest.clearAllMocks();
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

  it('skips remote push token fetch on Android in Expo Go (SDK 53+ guard)', async () => {
    mockExecutionEnvironment = 'storeClient';
    mockGetPermissionsAsync.mockResolvedValue({ status: 'granted' });

    const res = await registerForPushNotifications();
    expect(res).toEqual({ granted: true });
    expect(mockGetExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('fetches Expo push token and upserts to Supabase in standalone builds', async () => {
    mockGetPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mockGetExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' });

    const res = await registerForPushNotifications();
    expect(res).toEqual({ granted: true, token: 'ExponentPushToken[abc]' });
    expect(mockGetExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'proj-123' });
    expect(mockUpsert).toHaveBeenCalledWith(
      { user_id: 'user-1', token: 'ExponentPushToken[abc]', platform: 'android' },
      { onConflict: 'user_id,token' },
    );
  });

  it('handles push token fetch failure gracefully without throwing', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockGetPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mockGetExpoPushTokenAsync.mockRejectedValue(new Error('No Firebase config'));

    const res = await registerForPushNotifications();
    expect(res).toEqual({ granted: true });
    warnSpy.mockRestore();
  });

  it('deletes user push tokens on unregister and swallows transient errors', async () => {
    await unregisterPushNotifications();
    expect(mockDeleteEq).toHaveBeenCalledWith('user_id', 'user-1');

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockGetSession.mockRejectedValueOnce(new Error('Offline'));
    await expect(unregisterPushNotifications()).resolves.toBeUndefined();
    warnSpy.mockRestore();
  });

  it('returns permission status and falls back to undetermined on error', async () => {
    mockGetPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
    expect(await getNotificationPermissionStatus()).toBe('granted');

    mockGetPermissionsAsync.mockRejectedValueOnce(new Error('Native error'));
    expect(await getNotificationPermissionStatus()).toBe('undetermined');
  });
});

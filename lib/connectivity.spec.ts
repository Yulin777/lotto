import { onlineManager } from '@tanstack/react-query';
import { isOnlineFrom, subscribeToConnectivity } from './connectivity';

const mockListeners: ((state: unknown) => void)[] = [];
const mockUnsubscribe = jest.fn();

// NetInfo's native module does not exist under jest; this stands in for it so the
// wiring can be driven state by state.
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    addEventListener: (listener: (state: unknown) => void) => {
      mockListeners.push(listener);
      return mockUnsubscribe;
    },
  },
}));

const emit = (state: Record<string, unknown>) => {
  for (const listener of [...mockListeners]) listener(state);
};

afterEach(() => {
  mockListeners.length = 0;
  mockUnsubscribe.mockClear();
  onlineManager.setOnline(true);
});

describe('isOnlineFrom (#254)', () => {
  it('is offline when the device has no connection', () => {
    expect(isOnlineFrom({ isConnected: false, isInternetReachable: false } as never)).toBe(false);
  });

  it('is offline when the connection exists but the internet does not answer', () => {
    expect(isOnlineFrom({ isConnected: true, isInternetReachable: false } as never)).toBe(false);
  });

  it('is online when the reachability probe has not answered yet', () => {
    // Unknown is not offline: a cold start would otherwise pause the fetch that answers it.
    expect(isOnlineFrom({ isConnected: true, isInternetReachable: null } as never)).toBe(true);
  });

  it('is online when the device is connected and reachable', () => {
    expect(isOnlineFrom({ isConnected: true, isInternetReachable: true } as never)).toBe(true);
  });
});

describe('subscribeToConnectivity (#254)', () => {
  it('points react-query at the device connection state', () => {
    const unsubscribe = subscribeToConnectivity();
    expect(mockListeners).toHaveLength(1);

    emit({ isConnected: false, isInternetReachable: false });
    expect(onlineManager.isOnline()).toBe(false);

    emit({ isConnected: true, isInternetReachable: true });
    expect(onlineManager.isOnline()).toBe(true);

    unsubscribe();
    expect(mockUnsubscribe).toHaveBeenCalled();
  });

  it('leaves the signal alone until NetInfo reports', () => {
    onlineManager.setOnline(true);
    const unsubscribe = subscribeToConnectivity();
    expect(onlineManager.isOnline()).toBe(true);
    unsubscribe();
  });
});

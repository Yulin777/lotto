import { isDevProOverrideDisabled } from './entitlements';

// Minimal browser globals: the jest-expo environment has no window.location.
const store = new Map<string, string>();
const fakeWindow = {
  location: { search: '' },
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
};
(globalThis as any).window = fakeWindow;
const go = (search: string) => {
  fakeWindow.location.search = search;
};

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const original = process.env.EXPO_PUBLIC_DISABLE_DEV_PRO;
afterEach(() => {
  process.env.EXPO_PUBLIC_DISABLE_DEV_PRO = original;
  store.clear();
  go('');
});

describe('dev Pro override switch', () => {
  it('keeps the override on by default', () => {
    delete process.env.EXPO_PUBLIC_DISABLE_DEV_PRO;
    expect(isDevProOverrideDisabled()).toBe(false);
  });

  it('turns the override off with EXPO_PUBLIC_DISABLE_DEV_PRO=1', () => {
    process.env.EXPO_PUBLIC_DISABLE_DEV_PRO = '1';
    expect(isDevProOverrideDisabled()).toBe(true);
  });

  it('turns the override off with ?devPro=0 and remembers it, ?devPro=1 restores it', () => {
    delete process.env.EXPO_PUBLIC_DISABLE_DEV_PRO;
    go('?devPro=0');
    expect(isDevProOverrideDisabled()).toBe(true);
    go('');
    expect(isDevProOverrideDisabled()).toBe(true);
    go('?devPro=1');
    expect(isDevProOverrideDisabled()).toBe(false);
  });
});

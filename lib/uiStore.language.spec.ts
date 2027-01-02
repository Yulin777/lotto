import AsyncStorage from '@react-native-async-storage/async-storage';
import { useUIStore } from './uiStore';

// The default language is the one a new install starts in; a saved choice wins
// because the value is persisted (#72).
describe('default language (#72)', () => {
  it('starts a new install in Hebrew', () => {
    // The initial state is what a store with nothing saved starts from, which is
    // exactly the new-install case; the jest setup overrides the live value so the
    // other specs can assert English strings.
    expect(useUIStore.getInitialState().language).toBe('he');
  });

  it('keeps a saved choice instead of the default', async () => {
    // Seed what a previous version of the app would have written, then rehydrate the
    // way a cold start does. `setState` alone would only prove that setState works
    // (#72 review).
    await AsyncStorage.setItem('ui-storage', JSON.stringify({ state: { language: 'en' }, version: 0 }));
    await useUIStore.persist.rehydrate();
    expect(useUIStore.getState().language).toBe('en');
  });

  it('starts in Hebrew when nothing was saved', async () => {
    await AsyncStorage.removeItem('ui-storage');
    // Back to a fresh store, then the cold start: nothing saved means the default.
    useUIStore.setState(useUIStore.getInitialState());
    await useUIStore.persist.rehydrate();
    expect(useUIStore.getState().language).toBe('he');
  });
});

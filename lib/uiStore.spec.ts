import { Appearance } from 'react-native';
import { useUIStore } from './uiStore';

// Reset store state between tests
beforeEach(() => {
  useUIStore.setState({
    colorScheme: 'system',
    hasSeenQuickPickPrompt: false,
    hasSeenGuruNudge: false,
    lastResultsDropDrawNumber: null,
  });
});

describe('useUIStore', () => {
  it('defaults to system color scheme', () => {
    const state = useUIStore.getState();
    expect(state.colorScheme).toBe('system');
  });

  it('setColorScheme updates colorScheme to dark', () => {
    useUIStore.getState().setColorScheme('dark');
    expect(useUIStore.getState().colorScheme).toBe('dark');
  });

  it('setColorScheme updates colorScheme to light', () => {
    useUIStore.getState().setColorScheme('light');
    expect(useUIStore.getState().colorScheme).toBe('light');
  });

  it('setColorScheme calls Appearance.setColorScheme with null for system', () => {
    const spy = jest.spyOn(Appearance, 'setColorScheme');
    useUIStore.getState().setColorScheme('system');
    expect(spy).toHaveBeenCalledWith('unspecified');
    spy.mockRestore();
  });

  it('setColorScheme calls Appearance.setColorScheme with dark', () => {
    const spy = jest.spyOn(Appearance, 'setColorScheme');
    useUIStore.getState().setColorScheme('dark');
    expect(spy).toHaveBeenCalledWith('dark');
    spy.mockRestore();
  });

  it('hasSeenQuickPickPrompt defaults to false', () => {
    expect(useUIStore.getState().hasSeenQuickPickPrompt).toBe(false);
  });

  it('dismissQuickPickPrompt sets flag to true', () => {
    useUIStore.getState().dismissQuickPickPrompt();
    expect(useUIStore.getState().hasSeenQuickPickPrompt).toBe(true);
  });

  it('hasSeenGuruNudge defaults to false', () => {
    expect(useUIStore.getState().hasSeenGuruNudge).toBe(false);
  });

  it('dismissGuruNudge sets flag to true', () => {
    useUIStore.getState().dismissGuruNudge();
    expect(useUIStore.getState().hasSeenGuruNudge).toBe(true);
  });

  it('lastResultsDropDrawNumber defaults to null', () => {
    expect(useUIStore.getState().lastResultsDropDrawNumber).toBeNull();
  });

  it('setLastResultsDropDrawNumber stores the draw number', () => {
    useUIStore.getState().setLastResultsDropDrawNumber(3900);
    expect(useUIStore.getState().lastResultsDropDrawNumber).toBe(3900);
  });

  it('setLastResultsDropDrawNumber updates to new draw', () => {
    useUIStore.getState().setLastResultsDropDrawNumber(3900);
    useUIStore.getState().setLastResultsDropDrawNumber(3901);
    expect(useUIStore.getState().lastResultsDropDrawNumber).toBe(3901);
  });

  it('persists with key ui-storage', () => {
    const persistConfig = (useUIStore as any).persist;
    expect(persistConfig.getOptions().name).toBe('ui-storage');
  });
});

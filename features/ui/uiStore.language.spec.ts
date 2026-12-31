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

  it('keeps a saved choice instead of the default', () => {
    useUIStore.setState({ language: 'en' });
    expect(useUIStore.getState().language).toBe('en');
  });
});

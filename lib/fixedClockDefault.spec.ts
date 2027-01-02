import { renderHook } from '@testing-library/react-native';
import { useNow } from './useNow';
import { isDrawDay } from './drawSchedule';

/**
 * The suite-wide fixed clock (#299): jest.setupAfterEnv.js mocks useNow to a
 * fixed non-draw Wednesday so a spec asserting time-dependent copy gets a
 * stable result whatever day CI runs. This spec deliberately does not
 * override the mock — it pins the default, so deleting the setup mock fails
 * here instead of silently unpinning every other spec. The real hook is
 * exercised in useNow.spec.ts, which unmocks it.
 */
describe('fixed clock default (#299)', () => {
  it('useNow returns the fixed Wednesday, which is not a draw day', async () => {
    const { result } = await renderHook(() => useNow());
    expect(result.current.toISOString()).toBe('2026-12-30T10:00:00.000Z');
    expect(isDrawDay(result.current)).toBe(false);
  });
});

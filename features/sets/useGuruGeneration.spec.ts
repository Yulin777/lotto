import { renderHook, act } from '@testing-library/react-native';
import { useGuruGeneration, localizeFilterError } from './useGuruGeneration';
import { DEFAULT_FILTER_CONFIG } from './types';
import { en } from '@/locales/en';
import type { TranslateFn } from '@/lib/i18n';
import type { DrawResult } from '@/lib/types';

// Expert Pick now draws from the CSPRNG like Quick Pick (#88); a stub that returns
// zeros would make every generated set identical and defeat the distinctness check.
jest.mock('expo-crypto', () => ({
  randomUUID: () => 'mock-uuid-' + Math.random().toString(36).slice(2),
  getRandomValues: <T extends ArrayBufferView | null>(array: T) => globalThis.crypto.getRandomValues(array as never) as T,
}));

const t: TranslateFn = ((key: string, vars?: Record<string, unknown>) =>
  String(vars?.count ?? vars?.size ?? key)) as TranslateFn;

const draws: DrawResult[] = [
  { drawNumber: 1, date: '2026-12-26', numbers: [1, 2, 3, 4, 5, 6], strongNumber: 1 } as DrawResult,
  { drawNumber: 2, date: '2026-12-29', numbers: [7, 8, 9, 10, 11, 12], strongNumber: 2 } as DrawResult,
];

const activeConfig = { ...DEFAULT_FILTER_CONFIG, primeBias: true };

async function setup(overrides: Partial<Parameters<typeof useGuruGeneration>[0]> = {}) {
  const recordUsage = jest.fn();
  const onSave = jest.fn();
  const onBulkReady = jest.fn();
  const hook = await renderHook(() =>
    useGuruGeneration({
      config: activeConfig,
      draws,
      reduceMotion: true,
      canGenerate: true,
      recordUsage,
      onSave,
      onBulkReady,
      ...overrides,
    }),
  );
  return { ...hook, recordUsage, onSave, onBulkReady };
}

describe('localizeFilterError', () => {
  test('maps the no-draws error to its translation key', () => {
    expect(localizeFilterError({ code: 'NO_DRAWS', message: 'no draws' }, t)).toBe('guru.errorNoDraws');
  });

  test('passes the whitelist sizes through to the message', () => {
    const key = localizeFilterError(
      { code: 'GENERATION_FAILED', message: 'Whitelist has 8 numbers but set size is 6' },
      ((k: string, vars?: Record<string, unknown>) => `${k}:${vars?.count}/${vars?.size}`) as TranslateFn,
    );
    expect(key).toBe('guru.errorWhitelist:8/6');
  });

  test('falls back to the generic generation error', () => {
    expect(localizeFilterError({ code: 'GENERATION_FAILED', message: 'gave up' }, t)).toBe(
      'guru.errorGeneration',
    );
  });
});

describe('useGuruGeneration', () => {
  test('generates a set, reveals it and records the usage', async () => {
    const { result, recordUsage } = await setup();

    await act(() => result.current.generate(t));

    expect(recordUsage).toHaveBeenCalledTimes(1);
    expect(result.current.generatedSet?.numbers).toHaveLength(6);
    expect(result.current.displayedNumbers).toHaveLength(6);
    expect(result.current.displayedStrong).not.toBeNull();
    expect(result.current.isGenerating).toBe(false);
    expect(result.current.generateError).toBeNull();
  });

  test('reports an error instead of generating when there is no history', async () => {
    const { result, recordUsage } = await setup({ draws: [], config: { ...DEFAULT_FILTER_CONFIG, avoidPastWinners: true } });

    await act(() => result.current.generate(t));

    expect(result.current.generateError).toBe('guru.errorNoDraws');
    expect(result.current.generatedSet).toBeNull();
    expect(recordUsage).not.toHaveBeenCalled();
    expect(result.current.isGenerating).toBe(false);
  });

  test('does nothing while the user cannot generate', async () => {
    const { result, recordUsage } = await setup({ canGenerate: false });

    await act(() => result.current.generate(t));

    expect(result.current.generatedSet).toBeNull();
    expect(recordUsage).not.toHaveBeenCalled();
  });

  test('hands twenty sets to the bulk review', async () => {
    const { result, onBulkReady, recordUsage } = await setup();

    await act(() => result.current.generateBulkSets(t));

    expect(recordUsage).toHaveBeenCalledTimes(1);
    expect(onBulkReady).toHaveBeenCalledTimes(1);
    expect(onBulkReady.mock.calls[0][0]).toHaveLength(20);
  });

  test('saves the generated set through the caller', async () => {
    const { result, onSave } = await setup();

    await act(() => result.current.generate(t));
    await act(() => result.current.save());

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].numbers).toEqual(result.current.generatedSet?.numbers);
  });

  test('does not save before a set exists', async () => {
    const { result, onSave } = await setup();

    await act(() => result.current.save());

    expect(onSave).not.toHaveBeenCalled();
  });
});

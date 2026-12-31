import { useCallback, useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { generateFilteredSet, generateBulk } from './filterEngine';
import type { FilterConfig, FilteredSet, FilterError } from './types';
import type { DrawResult } from '@/lib/types';
import type { TranslateFn } from '@/lib/i18n';

const REVEAL_STEP_MS = 50;
const BULK_SET_COUNT = 20;

/** Translate filter engine errors (engine messages stay English for logic/tests). */
export function localizeFilterError(error: FilterError, t: TranslateFn): string {
  if (error.code === 'NO_DRAWS') return t('guru.errorNoDraws');
  const wl = error.message.match(/Whitelist has (\d+) numbers but set size is (\d+)/);
  if (wl) return t('guru.errorWhitelist', { count: Number(wl[1]), size: Number(wl[2]) });
  if (error.message.startsWith('Too many numbers blacklisted')) return t('guru.errorBlacklist');
  return t('guru.errorGeneration');
}

interface GuruGenerationOptions {
  config: FilterConfig;
  draws: DrawResult[];
  reduceMotion: boolean;
  canGenerate: boolean;
  recordUsage: () => void;
  onSave: (set: FilteredSet, config: FilterConfig) => void;
  onBulkReady: (sets: FilteredSet[], config: FilterConfig) => void;
}

/**
 * Generation state for the Expert Pick modal: one set revealed number by number,
 * or twenty handed to the bulk review. Kept out of the screen so the reveal timing
 * and the error paths are testable (#96).
 */
export function useGuruGeneration({
  config,
  draws,
  reduceMotion,
  canGenerate,
  recordUsage,
  onSave,
  onBulkReady,
}: GuruGenerationOptions) {
  const [generatedSet, setGeneratedSet] = useState<FilteredSet | null>(null);
  const [generatedConfig, setGeneratedConfig] = useState<FilterConfig | null>(null);
  const [displayedNumbers, setDisplayedNumbers] = useState<number[]>([]);
  const [displayedStrong, setDisplayedStrong] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const timeoutIds = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    return () => {
      timeoutIds.current.forEach(clearTimeout);
    };
  }, []);

  const clearTimeouts = () => {
    timeoutIds.current.forEach(clearTimeout);
    timeoutIds.current = [];
  };

  const generate = useCallback(
    (t: TranslateFn) => {
      if (isGenerating || !canGenerate) return;
      setIsGenerating(true);
      setGeneratedSet(null);
      setGeneratedConfig(null);
      setDisplayedNumbers([]);
      setDisplayedStrong(null);

      clearTimeouts();
      setGenerateError(null);

      const result = generateFilteredSet(config, 6, draws);
      if (!result.ok) {
        setGenerateError(localizeFilterError(result.error, t));
        setIsGenerating(false);
        return;
      }
      recordUsage();

      const set = result.data;
      setGeneratedSet(set);
      // Remember the config that produced this set: the user can change the
      // filters after generating, and the saved set must keep the config it was
      // generated with, not whatever is selected when they press save (#96).
      setGeneratedConfig(config);

      if (reduceMotion) {
        setDisplayedNumbers(set.numbers);
        setDisplayedStrong(set.strongNumber);
        setIsGenerating(false);
        return;
      }

      set.numbers.forEach((n, i) => {
        const id = setTimeout(() => {
          setDisplayedNumbers((prev) => [...prev, n]);
          try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {});
          } catch {}
          if (i === set.numbers.length - 1) {
            const finalId = setTimeout(() => {
              setDisplayedStrong(set.strongNumber);
              setIsGenerating(false);
            }, REVEAL_STEP_MS);
            timeoutIds.current.push(finalId);
          }
        }, i * REVEAL_STEP_MS);
        timeoutIds.current.push(id);
      });
    },
    [config, draws, reduceMotion, isGenerating, canGenerate, recordUsage],
  );

  const generateBulkSets = useCallback(
    (t: TranslateFn) => {
      if (isGenerating || !canGenerate) return;
      setIsGenerating(true);
      setGenerateError(null);
      const result = generateBulk(config, BULK_SET_COUNT, draws, 6);
      setIsGenerating(false);
      if (!result.ok) {
        setGenerateError(localizeFilterError(result.error, t));
        return;
      }
      recordUsage();
      onBulkReady(result.data, config);
    },
    [config, draws, isGenerating, canGenerate, recordUsage, onBulkReady],
  );

  const save = useCallback(() => {
    if (!generatedSet) return;
    onSave(generatedSet, generatedConfig ?? config);
  }, [generatedSet, generatedConfig, config, onSave]);

  return {
    generatedSet,
    displayedNumbers,
    displayedStrong,
    isGenerating,
    generateError,
    generate,
    generateBulkSets,
    save,
  };
}

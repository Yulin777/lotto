import { useState, useCallback, useMemo } from 'react';
import { generateQuickPick } from '../quickPick';

export type ValidSetSize = 6 | 8 | 10 | 12;
const VALID_SIZES = new Set<ValidSetSize>([6, 8, 10, 12]);

export function useSetBuilder(initialSize: ValidSetSize = 6) {
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([]);
  const [strongNumber, setStrongNumber] = useState<number | null>(null);
  const [setSize, setSetSize] = useState(initialSize);

  const toggleNumber = useCallback(
    (n: number) => {
      setSelectedNumbers((prev) => {
        if (prev.includes(n)) return prev.filter((x) => x !== n);
        if (prev.length >= setSize) return prev;
        return [...prev, n];
      });
    },
    [setSize],
  );

  const selectStrong = useCallback((n: number) => {
    setStrongNumber((prev) => (prev === n ? null : n));
  }, []);

  const changeSetSize = useCallback((newSize: ValidSetSize) => {
    if (!VALID_SIZES.has(newSize)) return;
    setSetSize(newSize);
    setSelectedNumbers((prev) => {
      if (prev.length > newSize) return prev.slice(0, newSize);
      return prev;
    });
  }, []);

  const applyQuickPick = useCallback(() => {
    const result = generateQuickPick(setSize);
    if (!result.ok) return;
    setSelectedNumbers(result.data.numbers);
    setStrongNumber(result.data.strongNumber);
  }, [setSize]);

  const clear = useCallback(() => {
    setSelectedNumbers([]);
    setStrongNumber(null);
  }, []);

  const isComplete = useMemo(
    () => selectedNumbers.length === setSize && strongNumber !== null,
    [selectedNumbers.length, setSize, strongNumber],
  );

  const atMax = selectedNumbers.length >= setSize;

  return {
    selectedNumbers,
    strongNumber,
    setSize,
    maxNumbers: setSize,
    toggleNumber,
    selectStrong,
    changeSetSize,
    applyQuickPick,
    clear,
    isComplete,
    atMax,
  };
}

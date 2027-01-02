import { View, Text, useWindowDimensions } from 'react-native';
import { NumberCell } from './numberCell';
import { getLayoutWidth } from '@/lib/webLayout';
import { LOTTO_MAX } from '@/lib/gameConstants';

const COLUMNS = 7;
const SCREEN_PADDING = 16;
const GAP = 6;
const TOTAL_NUMBERS = LOTTO_MAX;

interface NumberGridProps {
  selectedNumbers: number[];
  maxSelections: number;
  onToggleNumber: (n: number) => void;
}

export function NumberGrid({
  selectedNumbers,
  maxSelections,
  onToggleNumber,
}: NumberGridProps) {
  const { width } = useWindowDimensions();
  const cellSize = Math.floor(
    (getLayoutWidth(width) - 2 * SCREEN_PADDING - (COLUMNS - 1) * GAP) / COLUMNS,
  );
  const atMax = selectedNumbers.length >= maxSelections;

  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          direction: 'ltr',
          flexWrap: 'wrap',
          gap: GAP,
          paddingHorizontal: SCREEN_PADDING,
        }}
      >
        {Array.from({ length: TOTAL_NUMBERS }, (_, i) => i + 1).map((n) => (
          <NumberCell
            key={n}
            value={n}
            selected={selectedNumbers.includes(n)}
            disabled={atMax}
            onPress={onToggleNumber}
            size={cellSize}
          />
        ))}
      </View>
    </View>
  );
}

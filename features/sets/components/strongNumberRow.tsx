import { View, Text, useWindowDimensions } from 'react-native';
import { NumberCell } from './numberCell';

const COLUMNS = 7;
const SCREEN_PADDING = 16;
const GAP = 6;
const STRONG_MAX = 7;

interface StrongNumberRowProps {
  selectedStrong: number | null;
  onSelectStrong: (n: number) => void;
}

export function StrongNumberRow({
  selectedStrong,
  onSelectStrong,
}: StrongNumberRowProps) {
  const { width } = useWindowDimensions();
  const cellSize = Math.floor(
    (width - 2 * SCREEN_PADDING - (COLUMNS - 1) * GAP) / COLUMNS,
  );

  return (
    <View>
      <Text className="text-bodySmall font-semibold text-textSecondary dark:text-textSecondary-dark mb-2 px-screenPadding">
        Strong Number
      </Text>
      <View
        style={{
          flexDirection: 'row',
          gap: GAP,
          paddingHorizontal: SCREEN_PADDING,
        }}
      >
        {Array.from({ length: STRONG_MAX }, (_, i) => i + 1).map((n) => (
          <NumberCell
            key={n}
            value={n}
            selected={selectedStrong === n}
            onPress={onSelectStrong}
            variant="strong"
            size={cellSize}
          />
        ))}
      </View>
    </View>
  );
}

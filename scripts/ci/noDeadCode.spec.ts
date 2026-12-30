import { existsSync } from 'node:fs';
import { join } from 'node:path';

// #60: Expo template leftovers and unused hooks were deleted. Keep them out.
const root = join(__dirname, '..', '..');

const removed = [
  'components/EditScreenInfo.tsx',
  'components/StyledText.tsx',
  'components/Themed.tsx',
  'components/ExternalLink.tsx',
  'components/useClientOnlyValue.ts',
  'components/useClientOnlyValue.web.ts',
  'components/useColorScheme.ts',
  'components/useColorScheme.web.ts',
  'features/reveal/useMatches.ts',
  'features/reveal/usePendingMatches.ts',
];

describe('dead code stays removed (#60)', () => {
  it.each(removed)('%s is deleted', (file) => {
    expect(existsSync(join(root, file))).toBe(false);
  });
});

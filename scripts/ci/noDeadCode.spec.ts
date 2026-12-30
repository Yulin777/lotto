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

// #61: lib/trackEvent.ts had no callers; the app does not record usage events.
describe('unused trackEvent stub stays removed (#61)', () => {
  it('lib/trackEvent.ts is deleted', () => {
    expect(existsSync(join(root, 'lib/trackEvent.ts'))).toBe(false);
  });

  it('nothing in the app calls trackEvent', () => {
    const { execFileSync } = require('node:child_process');
    let hits = '';
    try {
      hits = execFileSync('grep', ['-rl', 'trackEvent', 'app', 'features', 'lib', 'components'], { cwd: root, encoding: 'utf8' });
    } catch {
      // grep exits 1 when there are no matches
    }
    expect(hits.trim()).toBe('');
  });
});

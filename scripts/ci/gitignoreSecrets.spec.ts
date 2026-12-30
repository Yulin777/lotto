import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

// Uses git's own ignore rules against the committed .gitignore.
const root = join(__dirname, '..', '..');
const ignored = (path: string) => {
  try {
    execFileSync('git', ['check-ignore', '-q', '--no-index', path], { cwd: root });
    return true;
  } catch {
    return false;
  }
};

describe('.gitignore keeps secrets out of commits', () => {
  it.each(['scripts/.secret', '.env', '.env.production', '.env.development', '.env.local'])(
    'ignores %s',
    (path) => {
      expect(ignored(path)).toBe(true);
    },
  );

  it('keeps .env.example tracked', () => {
    expect(ignored('.env.example')).toBe(false);
  });
});

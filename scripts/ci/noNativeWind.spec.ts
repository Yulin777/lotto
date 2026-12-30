import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// #59: NativeWind/Tailwind were wired but unused (no className in app code).
// Styling is inline style objects driven by lib/theme.ts.
const root = join(__dirname, '..', '..');
const read = (f: string) => readFileSync(join(root, f), 'utf8');

describe('NativeWind/Tailwind stay removed (#59)', () => {
  it('has no nativewind or tailwindcss dependency', () => {
    const pkg = JSON.parse(read('package.json'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    expect(Object.keys(deps).filter((d) => /nativewind|tailwind/.test(d))).toEqual([]);
  });

  it('has no Tailwind config or NativeWind type file', () => {
    expect(existsSync(join(root, 'tailwind.config.js'))).toBe(false);
    expect(existsSync(join(root, 'nativewind-env.d.ts'))).toBe(false);
  });

  it('does not reference nativewind or tailwind in build config or global css', () => {
    for (const f of ['babel.config.js', 'metro.config.js', 'global.css', 'tsconfig.json']) {
      expect(read(f)).not.toMatch(/nativewind|tailwind/i);
    }
  });

  it('keeps the zustand web resolver workaround in metro.config.js', () => {
    expect(read('metro.config.js')).toContain("moduleName === 'zustand/middleware'");
  });
});

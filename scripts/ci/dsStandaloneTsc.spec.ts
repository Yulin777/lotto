import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Standalone DS typecheck (DS-9, #217): design-system/ carries its
 * own tsconfig as extraction insurance (#93) — no app `@/` paths, no
 * ambient app/Jest types, shipped surface only (specs/stories
 * excluded). ci.yml has no step for it and the PAT cannot edit
 * workflows, so it rides the Jest step CI already runs, like
 * checkDsBoundary/checkDsStories; `npm run typecheck:ds` runs it
 * directly. The fixture proves the gate can fail: the same config
 * over a file that reaches for app code must not pass.
 */
const root = join(__dirname, '..', '..');
/**
 * Explicit binary, not `.bin/tsc` (#286): the tree carries two compilers now
 * (typescript 6 for the lint layer, typescript-7 for tsc), so npm links `.bin/tsc`
 * twice and whichever install lands last wins. This gate runs the same compiler
 * `npm run typecheck:ds` runs, so it cannot silently check the DS with the other one.
 */
const tsc = join(root, 'node_modules', 'typescript-7', 'bin', 'tsc');
const configPath = join(root, 'design-system', 'tsconfig.json');

function runTsc(projectDir: string): { status: number; output: string } {
  try {
    const output = execFileSync(tsc, ['--noEmit', '-p', projectDir], {
      cwd: root,
      encoding: 'utf8',
      timeout: 110_000,
    });
    return { status: 0, output };
  } catch (error) {
    const e = error as { status?: number; stdout?: string; stderr?: string };
    return { status: e.status ?? 1, output: `${e.stdout ?? ''}${e.stderr ?? ''}` };
  }
}

describe('standalone design-system tsc (DS-9)', () => {
  it('config is extraction-shaped: no paths, no ambient types, shipped surface only', () => {
    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    expect(config.compilerOptions.strict).toBe(true);
    expect(config.compilerOptions.paths).toEqual({});
    expect(config.compilerOptions.types).toEqual([]);
    expect(config.include).toEqual(['.']);
    expect(config.exclude).toEqual(
      expect.arrayContaining(['**/*.spec.ts', '**/*.spec.tsx', '**/*.stories.tsx', 'stories']),
    );
  });

  it(
    'passes on the real design-system tree',
    () => {
      const { status, output } = runTsc(join(root, 'design-system'));
      expect(output).toBe('');
      expect(status).toBe(0);
    },
    120_000,
  );

  it(
    'fails on a fixture reaching for app code through the alias (positive control)',
    () => {
      const tmp = mkdtempSync(join(tmpdir(), 'ds-tsc-'));
      try {
        copyFileSync(configPath, join(tmp, 'tsconfig.json'));
        writeFileSync(
          join(tmp, 'evil.ts'),
          "import { useTheme } from '@/lib/theme';\nexport const x: number = useTheme;\n",
        );
        const { status, output } = runTsc(tmp);
        expect(status).not.toBe(0);
        expect(output).toContain('@/lib/theme');
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    },
    120_000,
  );
});

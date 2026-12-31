import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { transformSync } from '@babel/core';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

// The flag alone proves nothing (#95 review): Expo wires the plugin from
// app.json, so this spec also runs the installed plugin over a fixture and
// asserts memo-cache output, which only exists when the compiler transforms.
describe('React Compiler is enabled (#95)', () => {
  it('turns the compiler on in the Expo experiments', () => {
    const app = JSON.parse(read('app.json'));
    expect(app.expo.experiments.reactCompiler).toBe(true);
  });

  it('actually transforms a component (memo cache present)', () => {
    const fixture = `
      export function Fixture({ items }) {
        const doubled = items.map((n) => n * 2);
        return <div>{doubled.length}</div>;
      }
    `;
    const result = transformSync(fixture, {
      filename: 'fixture.tsx',
      configFile: false,
      babelrc: false,
      plugins: [['babel-plugin-react-compiler', {}]],
      parserOpts: { plugins: ['jsx', 'typescript'] },
    });
    expect(result?.code).toContain('react/compiler-runtime');
    expect(result?.code).toMatch(/_c\(|useMemoCache/);
  });
});

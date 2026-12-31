import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

// The compiler was verified on this codebase (78/78 components) and Expo wires
// the Babel plugin from this flag, so the flag is what actually turns it on (#95).
describe('React Compiler is enabled (#95)', () => {
  it('turns the compiler on in the Expo experiments', () => {
    const app = JSON.parse(read('app.json'));
    expect(app.expo.experiments.reactCompiler).toBe(true);
  });

  it('keeps the compiler plugin installed so Expo can wire it', () => {
    // Expo pulls the plugin in through its Babel preset rather than as a direct
    // dependency, so what matters is that it resolves at build time.
    expect(() => require.resolve('babel-plugin-react-compiler')).not.toThrow();
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('Supabase auth uses PKCE', () => {
  it("creates the client with flowType: 'pkce'", () => {
    const src = readFileSync(join(__dirname, 'supabase.ts'), 'utf8');
    expect(src).toMatch(/flowType:\s*'pkce'/);
  });

  it.each(['features/auth/signInScreen.tsx', 'app/auth/callback.tsx'])(
    '%s never accepts implicit-flow tokens via setSession',
    (file) => {
      const src = readFileSync(join(__dirname, '..', file), 'utf8');
      expect(src).not.toMatch(/auth\.setSession\(/);
    },
  );
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('Supabase auth uses PKCE', () => {
  it("creates the client with flowType: 'pkce'", () => {
    const src = readFileSync(join(__dirname, 'supabase.ts'), 'utf8');
    expect(src).toMatch(/flowType:\s*'pkce'/);
  });

  // app/auth/callback.tsx's half of this used to be checked here too. It is now covered
  // where it actually happens: e2e/authPkce.spec.ts drives a callback carrying implicit
  // tokens and asserts they are refused and scrubbed from the URL (#321). The sign-in
  // screen keeps the read, because nothing exercises that path behaviourally.
  it('features/auth/signInScreen.tsx never accepts implicit-flow tokens via setSession', () => {
    const src = readFileSync(join(__dirname, '..', 'features/auth/signInScreen.tsx'), 'utf8');
    expect(src).not.toMatch(/auth\.setSession\(/);
  });
});

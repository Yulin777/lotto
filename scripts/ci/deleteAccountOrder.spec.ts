import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'functions', 'deleteAccount', 'index.ts'),
  'utf8',
);

// The order inside the function is the whole point of #46: the step that can leave a
// half-deleted account has to be the one that either completes or leaves it intact.
const body = source.slice(source.indexOf('Deno.serve'));

describe('deleteAccount deletes the auth user before touching the tables', () => {
  it('deletes the auth user first', () => {
    const deleteUserAt = body.indexOf('auth.admin.deleteUser');
    const firstTableDeleteAt = body.indexOf("adminClient.from(table).delete()");
    expect(deleteUserAt).toBeGreaterThan(-1);
    expect(firstTableDeleteAt).toBeGreaterThan(-1);
    expect(deleteUserAt).toBeLessThan(firstTableDeleteAt);
  });

  it('returns an error when the auth user could not be deleted', () => {
    const authBlock = body.slice(
      body.indexOf('const { error: deleteUserError }'),
      body.indexOf('let leftoverTables'),
    );
    expect(authBlock).toContain('Failed to delete account');
    expect(authBlock).toMatch(/500/);
  });

  it('treats leftover rows as a retention problem, not a failed deletion', () => {
    expect(body).toContain('leftoverTables');
    expect(body).toMatch(/deleted: true, leftoverTables/);
    expect(body).not.toContain('Failed to delete account data');
  });

  it('still deletes only the authenticated caller rows', () => {
    expect(body).toContain(".eq('user_id', user.id)");
  });
});

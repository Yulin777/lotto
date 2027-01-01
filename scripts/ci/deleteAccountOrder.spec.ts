import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #46: deletion used to remove the user's rows first and the auth user last, so a table
// delete that failed halfway left the data gone and the account alive. The auth user has
// to go first: the cascade then takes the data with it, and a failure leaves nothing
// half-deleted. This locks the order, because the failure it prevents is invisible until
// it happens to a real person.
describe('deleteAccount deletes the auth user first (#46)', () => {
  const src = readFileSync(
    join(__dirname, '..', '..', 'supabase', 'functions', 'deleteAccount', 'index.ts'),
    'utf8',
  );

  it('calls auth.admin.deleteUser before sweeping the user tables', () => {
    const deleteUser = src.indexOf('auth.admin.deleteUser');
    const sweep = src.indexOf('for (const table of USER_TABLES)');
    expect(deleteUser).toBeGreaterThan(-1);
    expect(sweep).toBeGreaterThan(-1);
    expect(deleteUser).toBeLessThan(sweep);
  });

  it('treats a retry on an already-deleted account as success', () => {
    // The first call deleted the account and the response was lost; the retry must not
    // report a failure for a deletion that already happened.
    expect(src).toMatch(/isAlreadyDeleted\(deleteUserError\)/);
    expect(src).toMatch(/status === 404/);
  });

  it('does not fail the request when the post-delete sweep leaves rows behind', () => {
    // The account is already gone at that point; leftover rows are a cleanup problem,
    // not a reason to tell the user their deletion failed.
    const sweepBlock = src.slice(src.indexOf('for (const table of USER_TABLES)'));
    expect(sweepBlock).not.toMatch(/reason: 'Failed to delete account data'/);
  });
});

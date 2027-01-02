import { bearerCandidate, isAuthorized, isAuthorizedFor } from './authorize';

const mockRpc = jest.fn();

jest.mock('./supabaseAdmin.ts', () => ({
  supabaseAdmin: { rpc: (...args: unknown[]) => mockRpc(...args) },
}));

const log = { error: jest.fn() } as unknown as Parameters<typeof isAuthorized>[0];
const CRON = 'cron-secret';

function setCronSecret(value: string | undefined) {
  (globalThis as { Deno?: unknown }).Deno = {
    env: { get: (key: string) => (key === 'CRON_SECRET' ? value : undefined) },
  };
}

beforeEach(() => {
  mockRpc.mockReset();
  (log as unknown as { error: jest.Mock }).error.mockReset();
  setCronSecret(CRON);
});

describe('bearerCandidate (#314)', () => {
  it('takes the token out of a Bearer header', () => {
    expect(bearerCandidate('Bearer abc123')).toBe('abc123');
    expect(bearerCandidate('bearer abc123')).toBe('abc123');
    expect(bearerCandidate('Bearer   abc123')).toBe('abc123');
  });

  it('returns null for anything that is not a Bearer header', () => {
    expect(bearerCandidate(null)).toBeNull();
    expect(bearerCandidate('')).toBeNull();
    expect(bearerCandidate('abc123')).toBeNull();
    expect(bearerCandidate('Bearer')).toBeNull();
    expect(bearerCandidate('Bearer ')).toBeNull();
    expect(bearerCandidate('Basic abc123')).toBeNull();
  });
});

describe('isAuthorized (#314)', () => {
  it('refuses a missing header without asking anyone', async () => {
    await expect(isAuthorized(log, null)).resolves.toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('refuses a header that does not say Bearer, instead of comparing it as the secret', async () => {
    // The looseness the #224 review found: the old code stripped a prefix that was not
    // there and passed the whole header to the Vault check as the candidate secret.
    await expect(isAuthorized(log, CRON)).resolves.toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('accepts the cron secret in a Bearer header without a Vault round trip', async () => {
    await expect(isAuthorized(log, `Bearer ${CRON}`)).resolves.toBe(true);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('asks the Vault for a Bearer token that is not the cron secret', async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    await expect(isAuthorized(log, 'Bearer scheduler-secret')).resolves.toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('lotto_check_fetch_secret', {
      candidate: 'scheduler-secret',
    });
  });

  it('refuses a token the Vault does not recognise', async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    await expect(isAuthorized(log, 'Bearer nope')).resolves.toBe(false);
  });

  it('refuses and logs when the Vault check itself fails', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'rpc exploded' } });
    await expect(isAuthorized(log, 'Bearer anything')).resolves.toBe(false);
    expect((log as unknown as { error: jest.Mock }).error).toHaveBeenCalledWith(
      'secret check failed:',
      'rpc exploded',
    );
  });

  it('never authorizes on an unset cron secret', async () => {
    setCronSecret(undefined);
    mockRpc.mockResolvedValue({ data: false, error: null });
    await expect(isAuthorized(log, 'Bearer undefined')).resolves.toBe(false);
  });
});

describe('isAuthorizedFor (#330)', () => {
  it('accepts any secret in the list it is given', async () => {
    await expect(
      isAuthorizedFor(log, 'Bearer service-key', [{ name: 'service-role', value: 'service-key' }]),
    ).resolves.toBe(true);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('still refuses a header without the Bearer prefix, even when it matches a secret', async () => {
    await expect(
      isAuthorizedFor(log, 'service-key', [{ name: 'service-role', value: 'service-key' }]),
    ).resolves.toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('falls through to the Vault for a token that matches no listed secret', async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    await expect(
      isAuthorizedFor(log, 'Bearer scheduler-secret', [{ name: 'service-role', value: 'service-key' }]),
    ).resolves.toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('lotto_check_fetch_secret', { candidate: 'scheduler-secret' });
  });
});

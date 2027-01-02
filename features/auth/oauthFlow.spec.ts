import { applyAuthCallbackParams, oauthRedirectTo, startOAuthSignIn } from './oauthFlow';

const mockExchange = jest.fn();
const mockSignInWithOAuth = jest.fn();
const mockCreateURL = jest.fn(() => 'lotto://auth/callback');

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      exchangeCodeForSession: (...args: unknown[]) => mockExchange(...args),
      signInWithOAuth: (...args: unknown[]) => mockSignInWithOAuth(...args),
    },
  },
}));

jest.mock('expo-linking', () => ({
  createURL: (...args: unknown[]) => mockCreateURL(...(args as [])),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockExchange.mockResolvedValue({ error: null });
  mockSignInWithOAuth.mockResolvedValue({ data: { url: 'https://example.test/oauth' }, error: null });
});

/**
 * The shared OAuth steps (#67), pinned once instead of through both callers:
 * PKCE exchange, implicit tokens refused, provider start shape, redirect.
 */
describe('oauthFlow (#67)', () => {
  it('exchanges a PKCE code and reports the exchange error as a message', async () => {
    await expect(applyAuthCallbackParams({ code: 'abc' }, 'refused')).resolves.toEqual({
      kind: 'exchanged',
      error: null,
    });
    expect(mockExchange).toHaveBeenCalledWith('abc');

    mockExchange.mockResolvedValue({ error: { message: 'code expired' } });
    await expect(applyAuthCallbackParams({ code: 'abc' }, 'refused')).resolves.toEqual({
      kind: 'exchanged',
      error: 'code expired',
    });
  });

  it('refuses implicit-flow tokens without exchanging anything', async () => {
    await expect(
      applyAuthCallbackParams({ access_token: 'tok', refresh_token: 'ref' }, 'refused'),
    ).resolves.toEqual({ kind: 'refused', error: 'refused' });
    expect(mockExchange).not.toHaveBeenCalled();
  });

  it('does nothing when the callback carries neither code nor tokens', async () => {
    await expect(applyAuthCallbackParams({}, 'refused')).resolves.toEqual({
      kind: 'none',
      error: null,
    });
    expect(mockExchange).not.toHaveBeenCalled();
  });

  it('starts the provider flow with skipBrowserRedirect and the given redirect', async () => {
    await startOAuthSignIn('google', 'lotto://auth/callback');
    expect(mockSignInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'lotto://auth/callback', skipBrowserRedirect: true },
    });
  });

  it('builds the native redirect through Linking', () => {
    expect(oauthRedirectTo()).toBe('lotto://auth/callback');
    expect(mockCreateURL).toHaveBeenCalledWith('auth/callback');
  });
});

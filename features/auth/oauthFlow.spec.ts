import {
  parseAuthCallbackParams,
  isIdentityAlreadyLinkedError,
  markExistingAccountFallback,
  hasExistingAccountFallback,
  clearExistingAccountFallback,
  setSignInFlowActive,
  isSignInFlowActive,
} from './oauthFlow';

// #319 (3/6): the helpers moved out of the sign-in screen are tested at their
// new home, not only through the screen's re-export.
describe('oauthFlow (#319)', () => {
  afterEach(() => {
    clearExistingAccountFallback();
    setSignInFlowActive(false);
  });

  it('collects params from query and hash, hash winning', () => {
    expect(parseAuthCallbackParams('lotto://auth/callback?code=abc&state=x#code=def')).toEqual({
      code: 'def',
      state: 'x',
    });
    expect(parseAuthCallbackParams('lotto://auth/callback')).toEqual({});
  });

  it('detects identity-already-linked errors in string and object shapes', () => {
    expect(isIdentityAlreadyLinkedError('identity_already_exists')).toBe(true);
    expect(isIdentityAlreadyLinkedError({ message: 'Identity is already linked' })).toBe(true);
    expect(isIdentityAlreadyLinkedError({ message: 'network offline' })).toBe(false);
    expect(isIdentityAlreadyLinkedError(null)).toBe(false);
  });

  it('tracks the one-retry fallback and sign-in-flow flags', () => {
    expect(hasExistingAccountFallback()).toBe(false);
    markExistingAccountFallback();
    expect(hasExistingAccountFallback()).toBe(true);
    clearExistingAccountFallback();
    expect(hasExistingAccountFallback()).toBe(false);
    expect(isSignInFlowActive()).toBe(false);
    setSignInFlowActive(true);
    expect(isSignInFlowActive()).toBe(true);
  });
});

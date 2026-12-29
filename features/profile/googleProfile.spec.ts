import type { UserIdentity } from '@supabase/supabase-js';
import { getGoogleProfile } from './googleProfile';

const identity = (provider: string, identity_data?: Record<string, unknown>) =>
  ({ provider, identity_data }) as UserIdentity;

describe('getGoogleProfile', () => {
  it('reads direct Google sign-in metadata', () => {
    expect(
      getGoogleProfile({
        user_metadata: {
          full_name: 'Ivan Yulin',
          name: 'Other Name',
          avatar_url: 'https://lh3.googleusercontent.com/avatar',
          picture: 'https://lh3.googleusercontent.com/picture',
        },
        identities: [identity('google', { full_name: 'Linked Name', picture: 'https://example.com/linked' })],
      }),
    ).toEqual({ name: 'Ivan Yulin', avatarUrl: 'https://lh3.googleusercontent.com/avatar' });
  });

  it('uses alternative metadata fields and skips blank values', () => {
    expect(
      getGoogleProfile({
        user_metadata: {
          full_name: '  ',
          name: ' איוון ',
          avatar_url: null,
          picture: 'https://lh3.googleusercontent.com/picture',
        },
      }),
    ).toEqual({ name: 'איוון', avatarUrl: 'https://lh3.googleusercontent.com/picture' });
  });

  it('falls back to the Google identity for anonymous users who linked Google', () => {
    expect(
      getGoogleProfile({
        user_metadata: {},
        identities: [
          identity('email', { full_name: 'Wrong Provider', avatar_url: 'https://example.com/wrong' }),
          identity('google', {
            full_name: 'Linked User',
            avatar_url: 'https://lh3.googleusercontent.com/linked',
          }),
        ],
      }),
    ).toEqual({ name: 'Linked User', avatarUrl: 'https://lh3.googleusercontent.com/linked' });
  });

  it('uses alternative Google identity fields and resolves each field independently', () => {
    const identities = [
      identity('google', { name: 'Google Name', picture: 'https://lh3.googleusercontent.com/g' }),
    ];
    expect(getGoogleProfile({ identities })).toEqual({
      name: 'Google Name',
      avatarUrl: 'https://lh3.googleusercontent.com/g',
    });
    expect(getGoogleProfile({ user_metadata: { full_name: 'Custom Name' }, identities })).toEqual({
      name: 'Custom Name',
      avatarUrl: 'https://lh3.googleusercontent.com/g',
    });
  });

  it('returns nulls when no usable profile details exist', () => {
    const empty = { name: null, avatarUrl: null };
    expect(getGoogleProfile(null)).toEqual(empty);
    expect(getGoogleProfile(undefined)).toEqual(empty);
    expect(getGoogleProfile({})).toEqual(empty);
    expect(
      getGoogleProfile({
        user_metadata: { full_name: 42, avatar_url: '' },
        identities: [identity('google'), identity('email', { name: 'Not Google' })],
      }),
    ).toEqual(empty);
  });
});

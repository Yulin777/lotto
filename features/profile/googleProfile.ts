import type { User } from '@supabase/supabase-js';

type ProfileUser = Partial<Pick<User, 'user_metadata' | 'identities'>>;

function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

/** Google profile details; linked anonymous users may only have them on the Google identity. */
export function getGoogleProfile(user: ProfileUser | null | undefined): {
  name: string | null;
  avatarUrl: string | null;
} {
  const metadata = user?.user_metadata;
  const google = user?.identities?.find((identity) => identity.provider === 'google')?.identity_data;
  return {
    name: firstString(metadata?.full_name, metadata?.name, google?.full_name, google?.name),
    avatarUrl: firstString(metadata?.avatar_url, metadata?.picture, google?.avatar_url, google?.picture),
  };
}

import Constants from 'expo-constants';

/**
 * Build stamp shown on What's new (and Profile > About) so a tester can tell
 * exactly which build they are looking at: app version + commit + build date.
 *
 * Commit and date are injected at export/build time, e.g.
 *   EXPO_PUBLIC_BUILD_COMMIT=$(git rev-parse HEAD) \
 *   EXPO_PUBLIC_BUILD_DATE=$(date -u +%F) \
 *   npx expo export --platform web
 * (`npm run export:web` does this for you.) Without them — local dev, Jest —
 * the stamp honestly says `dev` instead of inventing a commit.
 */
export interface BuildInfo {
  version: string;
  commit: string;
  buildDate: string;
}

const DEV = 'dev';

/** Shorten a full/short hex SHA to 7 chars; anything else is not a commit. */
export function shortCommit(raw: string | undefined | null): string {
  const value = (raw ?? '').trim().toLowerCase();
  return /^[0-9a-f]{7,40}$/.test(value) ? value.slice(0, 7) : DEV;
}

/** Keep a real YYYY-MM-DD date; anything else is not a build date. */
export function buildDateOnly(raw: string | undefined | null): string {
  const value = (raw ?? '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(value);
  if (!match) return DEV;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  const real =
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(m) - 1 &&
    date.getUTCDate() === Number(d);
  if (!real) return DEV;
  // A build cannot be dated in the future (1 day of timezone slack).
  if (date.getTime() > Date.now() + 24 * 60 * 60 * 1000) return DEV;
  return `${y}-${m}-${d}`;
}

export function formatBuildStamp(info: BuildInfo): string {
  const raw = info.version.trim();
  const version = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(raw) ? raw : DEV;
  return `${version} · ${shortCommit(info.commit)} · ${buildDateOnly(info.buildDate)}`;
}

export function getBuildInfo(): BuildInfo {
  return {
    version: Constants.expoConfig?.version ?? DEV,
    // Literal member access: Metro inlines EXPO_PUBLIC_* only in this form.
    commit: process.env.EXPO_PUBLIC_BUILD_COMMIT ?? DEV,
    buildDate: process.env.EXPO_PUBLIC_BUILD_DATE ?? DEV,
  };
}

export function buildStamp(): string {
  return formatBuildStamp(getBuildInfo());
}

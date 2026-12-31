import {
  changelogReleases,
  type ChangelogGroup,
  type ChangelogRelease,
} from '@/lib/generated/changelogData';
import type { AppLanguage } from '@/lib/i18n';

/** The newest release in CHANGELOG.md, or null when there is nothing to show. */
export function latestRelease(): ChangelogRelease | null {
  return changelogReleases[0] ?? null;
}

/**
 * Notes for one release in one language. Hebrew falls back to English, because
 * releases cut before #158 carry no Hebrew lines.
 */
export function groupsInLanguage(
  release: ChangelogRelease | null,
  language: AppLanguage,
): { category: ChangelogGroup['category']; lines: string[] }[] {
  if (!release) return [];
  return release.groups
    .map((group) => ({
      category: group.category,
      lines: group.entries
        .map((entry) => (language === 'he' && entry.he ? entry.he : entry.en))
        .filter((line) => line.length > 0),
    }))
    .filter((group) => group.lines.length > 0);
}

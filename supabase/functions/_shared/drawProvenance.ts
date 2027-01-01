/**
 * What to do when a source reports a draw we may already have (#50).
 *
 * `fetchDrawResults` used to insert with `ignoreDuplicates: true` and nothing else: the
 * first row written for a draw number won forever, whatever it said. A bad first insert -
 * a truncated parse, the wrong game, a relay page half-loaded - stayed wrong, matches were
 * computed against it, and users were notified about numbers that were never drawn.
 *
 * Every sighting is now recorded with its source, and the decision is made here rather
 * than in the middle of the sync. The rule: never overwrite on one source's word, and
 * correct only when the stored row is contradicted by agreement between sources.
 */

/**
 * The feeds a draw can come from, as one stable identity each (#50 review).
 *
 * `fetched.source` names the parse path, not the feed: 'relay-results', 'relay-archive' and
 * 'relay-showmore' are three labels for the same Pais relay. Stored as-is they would write
 * two `draw_sources` rows for one feed, those rows would "agree" with each other, and one
 * feed would be able to correct a draw on its own. Everything that reaches the database goes
 * through this mapping, and the table has a check constraint behind it.
 */
export const FEED_IDS = ['pais', 'lotto-yashir', 'seed', 'manual'] as const;
export type FeedId = (typeof FEED_IDS)[number];

export function feedIdentity(rawSource: string): FeedId {
  if (rawSource === 'pais' || rawSource.startsWith('relay-')) return 'pais';
  if (rawSource === 'lotto-yashir' || rawSource === 'lottoyashir') return 'lotto-yashir';
  if (rawSource === 'seed') return 'seed';
  if (rawSource === 'manual') return 'manual';
  // Fail closed: an unrecognised label must not become a new "feed" that can outvote the
  // real ones. The check constraint on draw_sources would reject it anyway.
  throw new Error(`Unknown feed identity: ${rawSource}`);
}

export interface DrawSighting {
  drawNumber: number;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  numbers: number[];
  strongNumber: number;
  /** Which feed produced it, from `feedIdentity`: 'pais', 'lotto-yashir', 'seed', 'manual'. */
  source: FeedId;
  /** Hash of the raw payload this sighting came from, kept for forensics. */
  rawHash: string;
}

export interface StoredDraw {
  drawNumber: number;
  date: string;
  numbers: number[];
  strongNumber: number;
}

export type ProvenanceDecision =
  /** Nothing stored for this draw: write it, with its provenance. */
  | { kind: 'insert' }
  /** The stored row says the same thing: record the sighting, change nothing. */
  | { kind: 'agree' }
  /**
   * The stored row disagrees, and this sighting is alone in saying so. Keep the stored
   * row, record the disagreement, and alert: one source is not enough to overwrite a row
   * that users have already been notified about.
   */
  | { kind: 'disagree'; differences: string[] }
  /**
   * The stored row disagrees and at least two independent sources agree on the new
   * values: correct the draw, drop its matches so they are recomputed, and alert.
   */
  | { kind: 'correct'; differences: string[] };

/** How many distinct sources must agree before a stored draw is overwritten. */
export const CORRECTION_AGREEMENT = 2;

const sameNumbers = (a: number[], b: number[]): boolean =>
  a.length === b.length && a.every((n, i) => n === b[i]);

/** Human-readable list of what differs, for the log line and the alert. */
export function describeDifferences(stored: StoredDraw, sighting: DrawSighting): string[] {
  const differences: string[] = [];
  if (!sameNumbers(stored.numbers, sighting.numbers)) {
    differences.push(`numbers ${stored.numbers.join(',')} -> ${sighting.numbers.join(',')}`);
  }
  if (stored.strongNumber !== sighting.strongNumber) {
    differences.push(`strong ${stored.strongNumber} -> ${sighting.strongNumber}`);
  }
  if (stored.date !== sighting.date) {
    differences.push(`date ${stored.date} -> ${sighting.date}`);
  }
  return differences;
}

/**
 * Decide what a sighting means.
 *
 * `agreeingSourceCount` is the number of distinct sources that report the sighting's
 * values for this draw, counting the sighting itself. It is the caller's job because only
 * the database knows which other sources have been recorded for this draw.
 */
export function decideDrawSighting(
  stored: StoredDraw | null,
  sighting: DrawSighting,
  agreeingSourceCount: number,
): ProvenanceDecision {
  if (!stored) return { kind: 'insert' };

  const differences = describeDifferences(stored, sighting);
  if (differences.length === 0) return { kind: 'agree' };

  // A single source contradicting a stored draw is a report, not a verdict: the relay page
  // can be half-loaded and a parser can be wrong, and the stored row has already been
  // computed against and announced.
  if (agreeingSourceCount < CORRECTION_AGREEMENT) return { kind: 'disagree', differences };

  return { kind: 'correct', differences };
}

/**
 * sha256 of the raw payload a sighting came from, hex encoded.
 *
 * Kept with the sighting so a wrong draw can be traced to the exact page that produced it.
 * A hash rather than the payload: the page is large, and what matters months later is
 * whether two sightings came from the same bytes.
 */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

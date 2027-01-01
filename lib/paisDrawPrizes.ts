import { ok, err } from './result.ts';
import type { Result } from './result.ts';
import type { ParseError } from './paisTypes.ts';

// Per-tier prize breakdown of a draw (#166).
//
// Two sources feed this one shape:
//   * the Pais per-draw page (`currentlotto.aspx?lotteryId=N`), which publishes the
//     table as schema.org JSON-LD. Pais drops Supabase's connections, so the relay
//     fetches it and posts the HTML here.
//   * the unofficial Pais API on Azure (`/lotto/{draw}`), which is frozen at draw
//     3744 but carries the same numbers for everything up to it.
// Everything downstream (storage, medians, the Results table) reads DrawPrizes
// only, so replacing a source is one parser, not a schema change.

/** Which Pais game a tier belongs to. */
export type PrizeGame = 'lotto' | 'double' | 'extra';

/** A prize tier. `2` exists only for EXTRA, and `+strong` only for lotto and double. */
export type PrizeTier = '6+strong' | '6' | '5+strong' | '5' | '4+strong' | '4' | '3+strong' | '3' | '2';

export interface DrawPrizeRow {
  game: PrizeGame;
  tier: PrizeTier;
  /** How many tickets won this tier. Zero is a real answer: nobody won it. */
  winners: number;
  /** What one winning ticket got, in shekels. Pais publishes 0 when nobody won. */
  prizePerWinner: number;
}

export interface DrawPrizes {
  drawNumber: number;
  rows: DrawPrizeRow[];
  /** Total the draw paid out, when the source states it. */
  totalPrizes: number | null;
}

/** Display order, highest tier first, per game. */
export const TIER_ORDER: Record<PrizeGame, PrizeTier[]> = {
  lotto: ['6+strong', '6', '5+strong', '5', '4+strong', '4', '3+strong', '3'],
  double: ['6+strong', '6', '5+strong', '5', '4+strong', '4', '3+strong', '3'],
  extra: ['6', '5', '4', '3', '2'],
};

const GAME_LABELS: Record<string, PrizeGame> = {
  'לוטו': 'lotto',
  'דאבל לוטו': 'double',
  'אקסטרא': 'extra',
};

const TIER_LABELS: Record<string, PrizeTier> = {
  '6 + חזק': '6+strong',
  '6 ניחושים': '6',
  '5 + חזק': '5+strong',
  '5 ניחושים': '5',
  '4 + חזק': '4+strong',
  '4 ניחושים': '4',
  '3 + חזק': '3+strong',
  '3 ניחושים': '3',
  '2 ניחושים': '2',
};

const TOTAL_LABEL = 'סך כל הפרסים שחולקו';

/**
 * Parse a Pais per-draw page into its prize table.
 *
 * The page emits one `PropertyValue` per tier, named `"<game>: <tier>"`
 * (`"לוטו: 6 ניחושים"`) with the value `"<winners> זוכים | <prize> ₪"`. The same
 * JSON-LD carries the upcoming draw as a second Event (`#next-event`) with prize
 * announcements but no tiers, so the node is chosen by its tier properties.
 */
export function parsePaisDrawPage(html: string): Result<DrawPrizes, ParseError> {
  if (!html || !html.trim()) {
    return err({ reason: 'Empty HTML input' });
  }

  const nodes = readJsonLdNodes(html);
  if (nodes.length === 0) {
    return err({ reason: 'No JSON-LD found in the draw page', rawSnippet: html.slice(0, 200) });
  }

  const events = nodes.filter(
    (n) => n['@type'] === 'Event' && Array.isArray(n.additionalProperty),
  );
  // The upcoming draw's node (`#next-event`) has additionalProperty too, so the
  // draw's own node is the one whose properties include prize tiers.
  let chosen: { drawNumber: number; pairs: [string, string][] } | null = null;
  for (const event of events) {
    const pairs = propertyPairs(event);
    if (!pairs.some(([name]) => /^(לוטו|דאבל לוטו|אקסטרא): /.test(name))) continue;
    const drawNumber = toInt(event.identifier);
    if (drawNumber === null) continue;
    chosen = { drawNumber, pairs };
    break;
  }
  if (!chosen) {
    return err({ reason: 'No prize table in the draw page JSON-LD' });
  }

  const { rows, totalPrizes, skipped } = collectRows(chosen.pairs);
  if (rows.length === 0) {
    return err({
      reason: `All ${chosen.pairs.length} draw properties were unusable: ${skipped.join('; ')}`,
      skippedErrors: skipped,
    });
  }
  if (!rows.some((r) => r.game === 'lotto')) {
    return err({ reason: `Draw ${chosen.drawNumber}: no lotto prize tiers` });
  }
  const incomplete = missingTiers(rows);
  if (incomplete.length > 0) {
    return err({
      reason: `Draw ${chosen.drawNumber}: incomplete prize table, missing ${incomplete.join(', ')}`,
      skippedErrors: skipped,
    });
  }
  if (skipped.length > 0) {
    console.warn(`[paisDrawPrizes] ${skipped.length} properties skipped:`, skipped);
  }

  return ok({ drawNumber: chosen.drawNumber, rows: sortRows(rows), totalPrizes });
}

/** Tier properties into rows, plus the draw total when the source states one. */
function collectRows(pairs: [string, string][]): {
  rows: DrawPrizeRow[];
  totalPrizes: number | null;
  skipped: string[];
} {
  const rows: DrawPrizeRow[] = [];
  const skipped: string[] = [];
  let totalPrizes: number | null = null;

  for (const [name, value] of pairs) {
    if (name === TOTAL_LABEL) {
      totalPrizes = toInt(value.replace(/[^\d]/g, ''));
      continue;
    }
    const match = name.match(/^(לוטו|דאבל לוטו|אקסטרא): (.+)$/);
    if (!match) continue;
    const game = GAME_LABELS[match[1]];
    const tier = TIER_LABELS[match[2].trim()];
    if (!game || !tier) {
      skipped.push(`${name}: unknown tier`);
      continue;
    }
    const cell = parseWinnersValue(value);
    if (!cell) {
      skipped.push(`${name}: unreadable value "${value}"`);
      continue;
    }
    rows.push({ game, tier, winners: cell.winners, prizePerWinner: cell.prizePerWinner });
  }

  return { rows, totalPrizes, skipped };
}

/** `"2 זוכים | 125,000 ₪"` into its two numbers. */
function parseWinnersValue(value: string): { winners: number; prizePerWinner: number } | null {
  const match = value.match(/([\d,]+)\s*זוכים\s*\|\s*([\d,]+)\s*₪/);
  if (!match) return null;
  const winners = toInt(match[1].replace(/[^\d]/g, ''));
  const prizePerWinner = toInt(match[2].replace(/[^\d]/g, ''));
  if (winners === null || prizePerWinner === null) return null;
  return { winners, prizePerWinner };
}

/** Every `@graph` node of every ld+json block on the page. */
function readJsonLdNodes(html: string): Record<string, unknown>[] {
  const blocks = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)];
  const nodes: Record<string, unknown>[] = [];
  for (const block of blocks) {
    let parsed: unknown;
    try {
      // Pais puts /* ... */ section comments inside the JSON, and raw newlines
      // inside strings. Both are invalid JSON, so both are removed first.
      parsed = JSON.parse(
        block[1]
          .replace(/\/\*[\s\S]*?\*\//g, ' ')
          .replace(/[\u0000-\u001f]+/g, ' '),
      );
    } catch {
      continue;
    }
    const graph = (parsed as { '@graph'?: unknown })?.['@graph'];
    const list = Array.isArray(graph) ? graph : [parsed];
    for (const node of list) {
      if (node && typeof node === 'object') nodes.push(node as Record<string, unknown>);
    }
  }
  return nodes;
}

/** The node's `additionalProperty` as name/value string pairs. */
function propertyPairs(node: Record<string, unknown>): [string, string][] {
  const extra = node.additionalProperty;
  if (!Array.isArray(extra)) return [];
  const pairs: [string, string][] = [];
  for (const item of extra) {
    if (!item || typeof item !== 'object') continue;
    const name = (item as Record<string, unknown>).name;
    const value = (item as Record<string, unknown>).value;
    if (typeof name === 'string' && value != null) pairs.push([name.trim(), String(value)]);
  }
  return pairs;
}

/**
 * Tiers a game has but this draw did not carry, e.g. `['double 6']`.
 *
 * A draw is stored write-once, so a table with a hole in it can never be repaired
 * without a manual fix. A game that appears at all must therefore carry every tier
 * it has; a game that does not appear at all is fine (EXTRA only exists from draw
 * 3891, Double Lotto only from its own start), which is why this checks the games
 * present, not the games possible.
 */
export function missingTiers(rows: DrawPrizeRow[]): string[] {
  const games = new Set(rows.map((row) => row.game));
  const missing: string[] = [];
  for (const game of games) {
    for (const tier of TIER_ORDER[game]) {
      if (!rows.some((row) => row.game === game && row.tier === tier)) missing.push(`${game} ${tier}`);
    }
  }
  return missing;
}

/** Highest tier first, lotto then double then extra. */
export function sortRows(rows: DrawPrizeRow[]): DrawPrizeRow[] {
  const gameOrder: PrizeGame[] = ['lotto', 'double', 'extra'];
  return [...rows].sort((a, b) => {
    const byGame = gameOrder.indexOf(a.game) - gameOrder.indexOf(b.game);
    if (byGame !== 0) return byGame;
    return TIER_ORDER[a.game].indexOf(a.tier) - TIER_ORDER[b.game].indexOf(b.tier);
  });
}

/** A whole number, or null when the value is not one. */
export function toInt(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

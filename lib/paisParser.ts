import type { DrawResult } from './types.ts';
import { ok, err } from './result.ts';
import type { Result } from './result.ts';

export interface ParseError {
  reason: string;
  rawSnippet?: string;
  skippedErrors?: string[];
}

/**
 * Parses Pais.co.il showMoreResults.aspx HTML into DrawResult[].
 * Pure TypeScript, zero external dependencies.
 */
export function parseLottoResults(html: string): Result<DrawResult[], ParseError> {
  if (!html || !html.trim()) {
    return err({ reason: 'Empty HTML input' });
  }

  // Split by top-level <li> boundaries containing result_item divs.
  // We split on the pattern that starts each draw item, then extract content.
  const items: string[] = [];
  const parts = html.split(/<li>\s*(?=<div class="result_item")/);
  for (let i = 1; i < parts.length; i++) {
    // Remove trailing </li> and anything after
    const endIdx = parts[i].lastIndexOf('</li>');
    const content = endIdx >= 0 ? parts[i].slice(0, endIdx) : parts[i];
    items.push(content);
  }

  if (items.length === 0) {
    return err({
      reason: 'No draw items found in HTML',
      rawSnippet: html.slice(0, 200),
    });
  }

  const results: DrawResult[] = [];
  const errors: string[] = [];

  for (const item of items) {
    const parsed = parseSingleDraw(item);
    if (parsed.ok) {
      results.push(parsed.data);
    } else {
      errors.push(parsed.error.reason);
    }
  }

  if (results.length === 0) {
    return err({
      reason: `All ${items.length} draws failed validation: ${errors.join('; ')}`,
      skippedErrors: errors,
    });
  }

  if (errors.length > 0) {
    console.warn(`[paisParser] ${errors.length} draws skipped:`, errors);
  }

  return ok(results);
}

function parseSingleDraw(html: string): Result<DrawResult, ParseError> {
  // Draw number
  const drawNumMatch = html.match(/<div class="draw_number">[\s\S]*?<strong>(\d+)<\/strong>/);
  if (!drawNumMatch) {
    return err({ reason: 'Missing draw number', rawSnippet: html.slice(0, 100) });
  }
  const drawNumber = parseInt(drawNumMatch[1], 10);

  // Date
  const dateMatch = html.match(/<span class="date">(\d{2})\/(\d{2})\/(\d{2})<\/span>/);
  if (!dateMatch) {
    return err({ reason: `Draw ${drawNumber}: missing date` });
  }
  const date = `20${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`;

  // Time (optional — default to empty string)
  const timeMatch = html.match(/<span class="time">([\d:]+)<\/span>/);
  const time = timeMatch ? timeMatch[1] : '';

  // Winning numbers — extract all <li> inside winning_numbers <ul>
  const numbersBlockMatch = html.match(/<div class="winning_numbers">\s*<ul>([\s\S]*?)<\/ul>/);
  if (!numbersBlockMatch) {
    return err({ reason: `Draw ${drawNumber}: missing winning numbers block` });
  }
  const numberMatches = numbersBlockMatch[1].match(/<li>(\d+)<\/li>/g);
  if (!numberMatches) {
    return err({ reason: `Draw ${drawNumber}: no numbers found in winning_numbers` });
  }
  const numbers = numberMatches
    .map((m) => parseInt(m.replace(/<\/?li>/g, ''), 10))
    .sort((a, b) => a - b);

  // Strong number
  const strongMatch = html.match(/<div class="strong_number">[\s\S]*?<strong>(\d+)<\/strong>/);
  if (!strongMatch) {
    return err({ reason: `Draw ${drawNumber}: missing strong number` });
  }
  const strongNumber = parseInt(strongMatch[1], 10);

  // Total prizes — strip non-digits
  const prizesMatch = html.match(/<div class="total_prizes">[\s\S]*?<strong>([\s\S]*?)<\/strong>/);
  if (!prizesMatch) {
    return err({ reason: `Draw ${drawNumber}: missing total prizes` });
  }
  const prizesRaw = prizesMatch[1];
  const totalPrizes = parseInt(prizesRaw.replace(/[^\d]/g, ''), 10);

  // Validation
  if (numbers.length !== 6) {
    return err({ reason: `Draw ${drawNumber}: expected 6 numbers, got ${numbers.length}` });
  }
  if (numbers.some((n) => n < 1 || n > 37)) {
    return err({ reason: `Draw ${drawNumber}: number out of range 1-37` });
  }
  if (new Set(numbers).size !== 6) {
    return err({ reason: `Draw ${drawNumber}: duplicate numbers` });
  }
  if (strongNumber < 1 || strongNumber > 7) {
    return err({ reason: `Draw ${drawNumber}: strong number ${strongNumber} out of range 1-7` });
  }
  if (isNaN(totalPrizes)) {
    return err({ reason: `Draw ${drawNumber}: could not parse total prizes from "${prizesRaw}"` });
  }

  return ok({ drawNumber, date, time, numbers, strongNumber, totalPrizes });
}

/**
 * Parses the schema.org JSON-LD embedded in the Pais Lotto archive page
 * (https://www.pais.co.il/lotto/archive.aspx) into DrawResult[].
 * Used as a fallback source: showMoreResults.aspx started returning a Pais
 * server-error page, while the archive page still lists the latest draws.
 * Returns draws newest first.
 */
export function parseArchiveJsonLd(html: string): Result<DrawResult[], ParseError> {
  if (!html || !html.trim()) {
    return err({ reason: 'Empty HTML input' });
  }

  const scripts = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)];
  const events: Record<string, unknown>[] = [];
  for (const m of scripts) {
    let parsed: unknown;
    try {
      // Pais emits raw newlines inside JSON strings, which strict JSON rejects.
      parsed = JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, ' '));
    } catch {
      continue;
    }
    const graph = (parsed as { '@graph'?: unknown })?.['@graph'];
    const nodes = Array.isArray(graph) ? graph : [parsed];
    for (const node of nodes) {
      if (node && typeof node === 'object' && (node as Record<string, unknown>)['@type'] === 'Event') {
        events.push(node as Record<string, unknown>);
      }
    }
  }

  if (events.length === 0) {
    return err({ reason: 'No draw events found in archive JSON-LD', rawSnippet: html.slice(0, 200) });
  }

  const results: DrawResult[] = [];
  const errors: string[] = [];

  for (const ev of events) {
    const drawNumber = parseInt(String(ev.identifier ?? ''), 10);
    if (!Number.isFinite(drawNumber)) {
      errors.push('Missing draw number');
      continue;
    }
    const startDate = typeof ev.startDate === 'string' ? ev.startDate : '';
    const dt = startDate.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (!dt) {
      errors.push(`Draw ${drawNumber}: missing date`);
      continue;
    }

    const props = new Map<string, string>();
    const extra = ev.additionalProperty;
    if (Array.isArray(extra)) {
      for (const p of extra) {
        if (p && typeof p === 'object') {
          const name = (p as Record<string, unknown>).name;
          const value = (p as Record<string, unknown>).value;
          if (typeof name === 'string' && value != null) props.set(name.trim(), String(value));
        }
      }
    }

    const numbersRaw = props.get('מספרים זוכים');
    const strongRaw = props.get('המספר החזק');
    if (!numbersRaw || !strongRaw) {
      errors.push(`Draw ${drawNumber}: missing winning or strong number`);
      continue;
    }
    const numbers = numbersRaw
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .sort((a, b) => a - b);
    const strongNumber = parseInt(strongRaw.trim(), 10);
    const prizesRaw = props.get('סך הכל פרסים שחולקו') ?? '';
    const prizesDigits = prizesRaw.replace(/[^\d]/g, '');
    const totalPrizes = prizesDigits ? parseInt(prizesDigits, 10) : 0;

    if (numbers.length !== 6 || numbers.some((n) => !Number.isFinite(n) || n < 1 || n > 37)) {
      errors.push(`Draw ${drawNumber}: invalid winning numbers "${numbersRaw}"`);
      continue;
    }
    if (new Set(numbers).size !== 6) {
      errors.push(`Draw ${drawNumber}: duplicate numbers`);
      continue;
    }
    if (!(strongNumber >= 1 && strongNumber <= 7)) {
      errors.push(`Draw ${drawNumber}: strong number ${strongRaw} out of range 1-7`);
      continue;
    }

    results.push({ drawNumber, date: dt[1], time: dt[2], numbers, strongNumber, totalPrizes });
  }

  if (results.length === 0) {
    return err({
      reason: `All ${events.length} archive draws failed validation: ${errors.join('; ')}`,
      skippedErrors: errors,
    });
  }
  if (errors.length > 0) {
    console.warn(`[paisParser] ${errors.length} archive draws skipped:`, errors);
  }

  results.sort((a, b) => b.drawNumber - a.drawNumber);
  return ok(results);
}

export interface NextJackpot {
  /** The upcoming draw's number. */
  drawNumber: number;
  /** Announced first prize for Lotto, in shekels. */
  jackpot: number;
  /** Announced first prize for Double Lotto ("up to"), in shekels, if published. */
  doubleJackpot: number | null;
  /** Sales-close text as published by Pais, e.g. "יום שלישי, 29/12/2026 בשעה 22:45". */
  salesClose: string | null;
}

/** Pais puts block comments inside its JSON-LD, which strict JSON rejects. */
function stripJsonComments(json: string): string {
  return json.replace(/\/\*[\s\S]*?\*\//g, ' ');
}

function parseShekelAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = parseInt(digits, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Parses the upcoming draw's announced jackpot from the schema.org JSON-LD
 * embedded in the Pais Lotto page (https://www.pais.co.il/lotto/). The page
 * describes the next draw as an Event whose additionalProperty list holds
 * "מספר הגרלה", "פרס ראשון (לוטו)" and "פרס ראשון (דאבל לוטו)".
 * (The visible prize box is filled in by JavaScript, so it is empty in the HTML.)
 */
export function parseNextJackpot(html: string): Result<NextJackpot, ParseError> {
  if (!html || !html.trim()) {
    return err({ reason: 'Empty HTML input' });
  }

  const scripts = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of scripts) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(stripJsonComments(m[1]).replace(/[\u0000-\u001f]+/g, ' '));
    } catch {
      continue;
    }
    const graph = (parsed as { '@graph'?: unknown })?.['@graph'];
    const nodes = Array.isArray(graph) ? graph : [parsed];
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue;
      const extra = (node as Record<string, unknown>).additionalProperty;
      if (!Array.isArray(extra)) continue;
      const props = new Map<string, string>();
      for (const p of extra) {
        if (p && typeof p === 'object') {
          const name = (p as Record<string, unknown>).name;
          const value = (p as Record<string, unknown>).value;
          if (typeof name === 'string' && value != null) props.set(name.trim(), String(value));
        }
      }
      const jackpot = parseShekelAmount(props.get('פרס ראשון (לוטו)'));
      if (jackpot === null) continue;
      const drawNumber = parseInt((props.get('מספר הגרלה') ?? '').replace(/[^\d]/g, ''), 10);
      if (!Number.isFinite(drawNumber) || drawNumber <= 0) {
        return err({ reason: 'Upcoming jackpot found but draw number is missing' });
      }
      return ok({
        drawNumber,
        jackpot,
        doubleJackpot: parseShekelAmount(props.get('פרס ראשון (דאבל לוטו)')),
        salesClose: props.get('סגירת מכירה')?.replace(/\s+/g, ' ').trim() ?? null,
      });
    }
  }

  return err({ reason: 'No upcoming jackpot found in Lotto page JSON-LD', rawSnippet: html.slice(0, 200) });
}

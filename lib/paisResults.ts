import type { DrawResult } from './types.ts';
import { ok, err } from './result.ts';
import type { Result } from './result.ts';
import type { ParseError } from './paisTypes.ts';

// Draws parsed out of a Pais results page (#112).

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

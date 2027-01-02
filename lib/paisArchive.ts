import type { DrawResult } from './types.ts';
import { ok, err } from './result.ts';
import type { Result } from './result.ts';
import type { ParseError } from './paisTypes.ts';
import { LOTTO_MAX, LOTTO_MIN, STRONG_MAX, STRONG_MIN } from './gameConstants.ts';

// Draws parsed out of a Pais archive page's JSON-LD (#112).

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

    if (numbers.length !== 6 || numbers.some((n) => !Number.isFinite(n) || n < LOTTO_MIN || n > LOTTO_MAX)) {
      errors.push(`Draw ${drawNumber}: invalid winning numbers "${numbersRaw}"`);
      continue;
    }
    if (new Set(numbers).size !== 6) {
      errors.push(`Draw ${drawNumber}: duplicate numbers`);
      continue;
    }
    if (!(strongNumber >= STRONG_MIN && strongNumber <= STRONG_MAX)) {
      errors.push(`Draw ${drawNumber}: strong number ${strongRaw} out of range ${STRONG_MIN}-${STRONG_MAX}`);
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

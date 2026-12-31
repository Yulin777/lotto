import { ok, err } from './result.ts';
import type { Result } from './result.ts';
import type { ParseError } from './paisTypes.ts';

// The upcoming draw's announced prizes and sales close (#112).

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

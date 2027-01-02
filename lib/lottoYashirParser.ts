import type { DrawResult } from './types.ts';
import { ok, err } from './result.ts';
import type { Result } from './result.ts';
import type { ParseError } from './paisParser.ts';
import { LOTTO_MAX, LOTTO_MIN, STRONG_MAX, STRONG_MIN } from './gameConstants.ts';

/**
 * Parser for the Lotto Yashir results page (https://www.lottoyashir.co.il/lotto/results).
 *
 * Why: Pais drops connections from Supabase's network and from GitHub Actions, but
 * Lotto Yashir serves this page to both. It is a Next.js page whose React Server
 * Components payload embeds the latest 20 draws as JSON:
 *   {"items":[{"drawNumber":3999,"date":"2026-12-29T23:15:00.000Z","numbers":[...],"strong":5,"extra":[...]}, ...]}
 * and the upcoming draw:
 *   "nextDraws":{...,"lotto":{"drawNumber":4000,"drawTime":"2027-01-02T20:45:00.000Z",...,"prizeShekels":5000000,...}}
 * The jackpot amounts are also rendered as text ("לוטו עד 5 מיליון ₪", "דאבל לוטו עד 10 מיליון ₪").
 *
 * Note: item dates carry Israel local time with a "Z" suffix (the page shows
 * 23:15 for "2026-12-29T23:15:00.000Z"), so date and time are read as written.
 * The upcoming drawTime is real UTC. EXTRA digits are not stored.
 */

export interface YashirNextDraw {
  drawNumber: number;
  /** Sales close as a UTC ISO instant. */
  salesCloseAt: string | null;
  jackpot: number;
  doubleJackpot: number | null;
  salesClose: string | null;
}

/** A parsed draw plus its EXTRA digits (null when the page has none). */
export interface YashirDraw extends DrawResult {
  extra: number[] | null;
}

export interface YashirPage {
  draws: YashirDraw[]; // newest first
  next: YashirNextDraw | null;
  nextError?: string;
}

/** Join and unescape the RSC payload chunks pushed by Next.js. */
export function decodeRscPayload(html: string): string {
  const chunks: string[] = [];
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  for (const m of html.matchAll(re)) {
    try {
      chunks.push(JSON.parse(m[1]) as string);
    } catch {
      // Ignore a malformed chunk; others may still hold the data.
    }
  }
  return chunks.join('');
}

/** Extract the JSON array that starts at `start` (which must point at '['). */
function sliceArray(text: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '[') depth++;
    else if (c === ']') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function validateDraw(raw: unknown): { draw?: YashirDraw; error?: string } {
  if (!raw || typeof raw !== 'object') return { error: 'draw is not an object' };
  const r = raw as Record<string, unknown>;
  const drawNumber = r.drawNumber;
  if (typeof drawNumber !== 'number' || !Number.isInteger(drawNumber) || drawNumber <= 0) {
    return { error: 'invalid draw number' };
  }
  const dateRaw = typeof r.date === 'string' ? r.date : '';
  const dt = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(dateRaw);
  if (!dt) return { error: `Draw ${drawNumber}: invalid date "${dateRaw}"` };
  const nums = r.numbers;
  if (!Array.isArray(nums) || nums.length !== 6 || nums.some((n) => !Number.isInteger(n) || n < LOTTO_MIN || n > LOTTO_MAX)) {
    return { error: `Draw ${drawNumber}: invalid winning numbers ${JSON.stringify(nums)}` };
  }
  if (new Set(nums).size !== 6) return { error: `Draw ${drawNumber}: duplicate numbers` };
  const strong = r.strong;
  if (typeof strong !== 'number' || !Number.isInteger(strong) || strong < STRONG_MIN || strong > STRONG_MAX) {
    return { error: `Draw ${drawNumber}: strong number ${String(strong)} out of range ${STRONG_MIN}-${STRONG_MAX}` };
  }
  const extraRaw = r.extra;
  const extra = Array.isArray(extraRaw) && extraRaw.length === 6 &&
      extraRaw.every((n) => Number.isInteger(n) && n >= 1 && n <= 7)
    ? (extraRaw as number[])
    : null;
  return {
    draw: {
      drawNumber,
      extra,
      date: dt[1],
      // Older draws carry no draw time; the page then shows midnight.
      time: dt[2] === '00:00' ? '' : dt[2],
      numbers: [...(nums as number[])].sort((a, b) => a - b),
      strongNumber: strong,
      totalPrizes: 0, // not published on this page
    },
  };
}

const UNIT: Record<string, number> = { 'מיליון': 1_000_000, 'אלף': 1_000, 'מיליארד': 1_000_000_000 };

/** Read "<label> עד <amount> <unit> ₪" from the rendered HTML. */
function jackpotFromText(html: string, label: string, excludeDouble: boolean): number | null {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const re = new RegExp(`${label} (\\d+(?:[.,]\\d+)?) (מיליון|אלף|מיליארד)`, 'g');
  for (const m of text.matchAll(re)) {
    if (excludeDouble) {
      const idx = m.index + m[0].indexOf(label);
      if (text.slice(Math.max(0, idx - 6), idx).includes('דאבל')) continue;
    }
    const value = parseFloat(m[1].replace(',', '.')) * UNIT[m[2]];
    if (Number.isFinite(value) && value > 0) return Math.round(value);
  }
  return null;
}

const HE_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

/** Format a UTC instant like the Pais announcement: "שבת, 02/01/2027 בשעה 22:45". */
export function formatSalesClose(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jerusalem',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  if (weekday < 0) return null;
  return `${HE_DAYS[weekday]}, ${get('day')}/${get('month')}/${get('year')} בשעה ${get('hour')}:${get('minute')}`;
}

function parseNext(rsc: string, html: string): { next: YashirNextDraw | null; error?: string } {
  const m = /"lotto":\{"drawNumber":(\d+),"drawTime":"([^"]+)"[^}]*?"prizeShekels":(\d+|null)/.exec(rsc);
  if (!m) return { next: null, error: 'upcoming lotto draw not found in page data' };
  const drawNumber = parseInt(m[1], 10);
  const prize = m[3] === 'null' ? null : parseInt(m[3], 10);
  const textJackpot = jackpotFromText(html, 'לוטו עד', true);
  const jackpot = prize && prize > 0 ? prize : textJackpot;
  if (!jackpot) return { next: null, error: `upcoming draw ${drawNumber} has no jackpot amount` };
  // The Double Lotto jackpot is twice the regular one; use that if the text is missing.
  const doubleJackpot = jackpotFromText(html, 'דאבל לוטו עד', false) ?? jackpot * 2;
  const at = new Date(m[2]);
  return {
    next: {
      drawNumber,
      jackpot,
      doubleJackpot,
      salesClose: formatSalesClose(m[2]),
      salesCloseAt: Number.isNaN(at.getTime()) ? null : at.toISOString(),
    },
  };
}

export function parseLottoYashir(html: string): Result<YashirPage, ParseError> {
  if (!html || !html.trim()) return err({ reason: 'Empty HTML input' });
  const rsc = decodeRscPayload(html);
  const marker = rsc.indexOf('"items":[{"drawNumber":');
  if (marker < 0) return err({ reason: 'Lotto Yashir page has no embedded draw list' });
  const arrText = sliceArray(rsc, marker + '"items":'.length);
  if (!arrText) return err({ reason: 'Lotto Yashir draw list is truncated' });
  let raw: unknown;
  try {
    raw = JSON.parse(arrText);
  } catch (e) {
    return err({ reason: `Lotto Yashir draw list is not valid JSON: ${String(e)}` });
  }
  if (!Array.isArray(raw) || raw.length === 0) return err({ reason: 'Lotto Yashir draw list is empty' });

  const draws: YashirDraw[] = [];
  const errors: string[] = [];
  for (const item of raw) {
    const v = validateDraw(item);
    if (v.draw) draws.push(v.draw);
    else errors.push(v.error ?? 'invalid draw');
  }
  if (errors.length > 0) {
    return err({ reason: `Lotto Yashir draws failed validation: ${errors.join('; ')}` });
  }
  draws.sort((a, b) => b.drawNumber - a.drawNumber);
  for (let i = 1; i < draws.length; i++) {
    if (draws[i - 1].drawNumber - draws[i].drawNumber !== 1) {
      return err({
        reason: `Lotto Yashir draw numbers are not contiguous: ${draws[i - 1].drawNumber} follows ${draws[i].drawNumber}`,
      });
    }
  }
  const next = parseNext(rsc, html);
  return ok({ draws, next: next.next, nextError: next.error });
}

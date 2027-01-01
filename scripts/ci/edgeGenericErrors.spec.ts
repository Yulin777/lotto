import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// #44: Edge Functions must not echo raw error messages / exception strings to callers.
// Details are logged with console.error instead; responses use generic reasons
// (deleteAccount is the model).
const dir = join(__dirname, '..', '..', 'supabase', 'functions');

function sources(): { file: string; src: string }[] {
  const out: { file: string; src: string }[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name, 'index.ts');
    try {
      out.push({ file: name, src: readFileSync(p, 'utf8') });
    } catch {
      // _shared has no index.ts
    }
  }
  return out;
}

describe('Edge Functions return generic error reasons (#44)', () => {
  it('never puts String(error), .message or parser/fetch reasons into a response reason', () => {
    const offenders: string[] = [];
    for (const { file, src } of sources()) {
      src.split('\n').forEach((line, i) => {
        // Internal helper results (parseRelayHtml, fetchPage) are logged, not returned.
        if (!/reason:/.test(line) || !/jsonResponse|stored: false/.test(line)) return;
        if (/String\(|\.message|\.reason\b|nextError \?\?/.test(line)) {
          offenders.push(`${file}:${i + 1}: ${line.trim()}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it('keeps the analytics failure detail out of the response body', () => {
    // #100: the recompute error is logged, the response carries a generic reason.
    const fn = sources().find((s) => s.file === 'fetchDrawResults')?.src ?? '';
    expect(fn).not.toMatch(/analyticsError:/);
    expect(fn).toMatch(/analyticsReason: 'Analytics recompute failed'/);
    expect(fn).toMatch(/Analytics recompute failed:', analytics\.error/);
  });

  it('covers every deployed function', () => {
    expect(sources().map((s) => s.file).sort()).toEqual([
      'computeMatches',
      'deleteAccount',
      'fetchDrawResults',
      'ingestDrawPrizes',
      'precomputeAnalytics',
      'seedHistoricalDraws',
      'sendNotifications',
      'validateIap',
    ]);
  });
});

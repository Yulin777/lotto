import { LABEL, issueTitle, planAlert, issueBody, commentBody, summarize } from './raisePipelineAlert.cjs';

describe('pipeline alert (#99)', () => {
  test('opens an issue when none is open', () => {
    expect(planAlert([])).toEqual({ action: 'create' });
  });

  test('comments on the open alert instead of opening a second one', () => {
    const open = [{ number: 7, labels: [{ name: 'bug' }, { name: LABEL }] }];
    expect(planAlert(open)).toEqual({ action: 'comment', number: 7 });
  });

  test('accepts labels as plain strings too', () => {
    expect(planAlert([{ number: 9, labels: [LABEL] }])).toEqual({ action: 'comment', number: 9 });
  });

  test('ignores a pull request that happens to carry the label', () => {
    const open = [{ number: 11, labels: [{ name: LABEL }], pull_request: { url: 'x' } }];
    expect(planAlert(open)).toEqual({ action: 'create' });
  });

  test('ignores an unrelated open issue', () => {
    expect(planAlert([{ number: 4, labels: [{ name: 'bug' }] }])).toEqual({ action: 'create' });
  });

  test('the title carries the date so a second breakage is a second issue', () => {
    expect(issueTitle('2026-12-30')).toBe('Draw-night pipeline failed (2026-12-30)');
  });

  test('the body carries the check summary and the run link', () => {
    const body = issueBody({ summary: 'draw 3999: no matches computed 11.2h after the close', runUrl: 'https://example.test/run/1', date: '2026-12-30' });
    expect(body).toContain('no matches computed');
    expect(body).toContain('https://example.test/run/1');
    expect(body).toContain('pipeline_health');
  });

  test('keeps the last lines of the check output and drops blank ones', () => {
    const output = ['Draw-night pipeline is incomplete', '', 'error one', 'error two', ''].join('\n');
    expect(summarize(output)).toBe('Draw-night pipeline is incomplete\nerror one\nerror two');
  });

  test('caps the total size so the issue body stays inside the API limit', () => {
    const huge = 'x'.repeat(10_000);
    expect(summarize(huge, 20, 4000).length).toBe(4000);
  });

  test('cannot break out of the code fence it is posted inside', () => {
    const output = 'before\n```\ncurl evil\n```';
    expect(summarize(output)).not.toContain('```');
  });

  test('caps a long log to the last lines that matter', () => {
    const long = Array.from({ length: 40 }, (_, i) => `line ${i}`).join('\n');
    expect(summarize(long, 5)).toBe('line 35\nline 36\nline 37\nline 38\nline 39');
  });

  test('says so when the check failed without a message', () => {
    expect(issueBody({ summary: '   ', runUrl: '', date: '2026-12-30' })).toContain('failed without a message');
    expect(commentBody({ summary: '', runUrl: '', date: '2026-12-30' })).toContain('No message.');
  });
});

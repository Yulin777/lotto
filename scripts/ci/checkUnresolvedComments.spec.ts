/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { summarizeThreads, describeThread, formatFailure, fetchReviewThreads } = require('./checkUnresolvedComments.cjs');

const thread = (over: Record<string, unknown> = {}) => ({
  isResolved: false,
  isOutdated: false,
  path: 'lib/a.ts',
  line: 12,
  originalLine: null,
  comments: {
    nodes: [
      {
        url: 'https://github.com/Yulin777/lotto/pull/1#discussion_r1',
        bodyText: 'why?',
        author: { login: 'Yulin777' },
      },
    ],
  },
  ...over,
});

describe('unresolved review comments check', () => {
  it('passes when the pull request has no threads', () => {
    expect(summarizeThreads([])).toEqual({ unresolved: [], ok: true });
  });

  it('passes when every thread is resolved', () => {
    expect(summarizeThreads([thread({ isResolved: true }), thread({ isResolved: true })]).ok).toBe(true);
  });

  it('fails while one thread is unresolved', () => {
    const { unresolved, ok } = summarizeThreads([thread({ isResolved: true }), thread()]);
    expect(ok).toBe(false);
    expect(unresolved).toHaveLength(1);
  });

  it('counts an outdated thread until it is resolved', () => {
    expect(summarizeThreads([thread({ isOutdated: true })]).ok).toBe(false);
  });

  it('tolerates a missing thread list', () => {
    expect(summarizeThreads(undefined as any).ok).toBe(true);
  });

  it('describes a thread with its file, line, author and comment', () => {
    expect(describeThread(thread())).toContain('lib/a.ts:12 - @Yulin777: "why?"');
  });

  it('falls back to the original line and marks outdated threads', () => {
    expect(describeThread(thread({ line: null, originalLine: 7, isOutdated: true }))).toContain(
      'lib/a.ts:7 (outdated)',
    );
  });

  it('keeps a long comment to one short line', () => {
    const long = describeThread(
      thread({ comments: { nodes: [{ url: null, bodyText: `${'x'.repeat(200)}\nsecond line`, author: null }] } }),
    );
    expect(long).toContain('someone');
    expect(long).not.toContain('\nsecond line');
    expect(long.length).toBeLessThan(200);
  });

  it('lists every unresolved thread in the failure report', () => {
    const report = formatFailure([thread(), thread({ path: 'app/b.tsx', line: 3 })]);
    expect(report).toContain('Unresolved review threads: 2');
    expect(report).toContain('lib/a.ts:12');
    expect(report).toContain('app/b.tsx:3');
  });
});

describe('the gate cannot certify itself (#114)', () => {
  const workflow = readFileSync(
    join(__dirname, '..', '..', '.github', 'workflows', 'unresolved-comments.yml'),
    'utf8',
  );

  it('runs the base branch copy of the script, not the pull request copy', () => {
    expect(workflow).toMatch(/ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
    expect(workflow).toMatch(/persist-credentials: false/);
  });

  it('fails instead of passing when the API answers with an error status', async () => {
    const fetchImpl = async () => ({ ok: false, status: 502, json: async () => ({}) });
    await expect(
      fetchReviewThreads({ token: 't', owner: 'o', name: 'n', number: 1, fetchImpl }),
    ).rejects.toThrow(/502/);
  });

  it('fails rather than truncating when the thread pages run out of budget', async () => {
    const fetchImpl = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          repository: {
            pullRequest: {
              reviewThreads: {
                nodes: [],
                pageInfo: { hasNextPage: true, endCursor: 'cursor' },
              },
            },
          },
        },
      }),
    });
    await expect(
      fetchReviewThreads({ token: 't', owner: 'o', name: 'n', number: 1, fetchImpl }),
    ).rejects.toThrow(/truncating/);
  });
});

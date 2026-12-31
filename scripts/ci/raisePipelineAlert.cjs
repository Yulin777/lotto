// Turns a failed draw-night check into something a person sees (#99).
//
// The workflow's red run is easy to miss: nothing tells Ivan that last night's
// chain broke. This opens one issue, labelled `pipeline-alert`, and comments on it
// for later failures instead of opening a new one every night. It uses the
// workflow's own GITHUB_TOKEN, so no new account or webhook is involved.
const { readFileSync } = require('node:fs');

const LABEL = 'pipeline-alert';

/** The last lines of the check's output: the problems it printed, not the whole log. */
function summarize(text, maxLines = 20) {
  const lines = String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim() !== '');
  return lines.slice(-maxLines).join('\n');
}

function readSummary() {
  const file = process.env.HEALTH_SUMMARY_FILE;
  if (file) {
    try {
      return summarize(readFileSync(file, 'utf8'));
    } catch {
      // The check may have died before writing anything; fall through.
    }
  }
  return summarize(process.env.HEALTH_SUMMARY ?? '');
}

/** The issue title carries the date so a new one per breakage stays readable. */
function issueTitle(date) {
  return `Draw-night pipeline failed (${date})`;
}

/**
 * What to do with the alert: comment on the open one when there is one, open a new
 * issue otherwise. Pure, so the decision is tested without the API.
 */
function planAlert(openIssues) {
  const existing = openIssues.find((issue) => (issue.labels ?? []).some((label) => (label.name ?? label) === LABEL));
  return existing ? { action: 'comment', number: existing.number } : { action: 'create' };
}

function issueBody({ summary, runUrl, date }) {
  const lines = [
    `The draw-night pipeline check failed on ${date}.`,
    '',
    '```',
    summary.trim() || 'The check failed without a message.',
    '```',
    '',
    runUrl ? `Run: ${runUrl}` : null,
    '',
    'The check reads the outcome of the last draw: matches computed, analytics recomputed,',
    'notification run recorded, and no failed pg_net sends since the close. The recorded rows',
    'are in `pipeline_health`; `docs/runbook.md` has the apply checklist.',
    '',
    'Close this issue once the cause is fixed. The next failure comments here instead of',
    'opening another issue.',
  ];
  return lines.filter((line) => line !== null).join('\n');
}

function commentBody({ summary, runUrl, date }) {
  return [`Still failing on ${date}.`, '', '```', summary.trim() || 'No message.', '```', runUrl ? `Run: ${runUrl}` : '']
    .filter((line) => line !== '')
    .join('\n');
}

async function github(path, init = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`GitHub API ${path} returned HTTP ${res.status}: ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !token) throw new Error('GITHUB_REPOSITORY and GITHUB_TOKEN are required');

  const summary = readSummary();
  const date = process.env.ALERT_DATE ?? new Date().toISOString().slice(0, 10);
  const runUrl =
    process.env.GITHUB_RUN_ID && process.env.GITHUB_SERVER_URL
      ? `${process.env.GITHUB_SERVER_URL}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`
      : '';

  const open = await github(`/repos/${repo}/issues?state=open&labels=${LABEL}&per_page=20`);
  const plan = planAlert(open);

  if (plan.action === 'comment') {
    await github(`/repos/${repo}/issues/${plan.number}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body: commentBody({ summary, runUrl, date }) }),
    });
    console.log(`Commented on issue #${plan.number}.`);
    return;
  }

  const issue = await github(`/repos/${repo}/issues`, {
    method: 'POST',
    body: JSON.stringify({ title: issueTitle(date), body: issueBody({ summary, runUrl, date }), labels: [LABEL] }),
  });
  console.log(`Opened issue #${issue.number}.`);
}

if (process.argv[1] && process.argv[1].endsWith('raisePipelineAlert.cjs')) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}

module.exports = { LABEL, issueTitle, planAlert, issueBody, commentBody, summarize };

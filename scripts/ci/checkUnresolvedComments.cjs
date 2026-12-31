// Fails a pull request while it has an unresolved review thread.
//
// A review thread is a line-level comment thread on the PR diff. General PR
// comments (issue comments) have no resolved state, so they are not counted.
// An outdated thread keeps counting until someone resolves it.
//
// GitHub's REST API does not expose review threads, so this reads them through
// GraphQL. Reads GITHUB_TOKEN, GITHUB_REPOSITORY and PR_NUMBER from the
// environment; exits 1 with the open threads listed.

const API = 'https://api.github.com/graphql';

const QUERY = `query ($owner: String!, $name: String!, $number: Int!, $after: String) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      reviewThreads(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          isResolved
          isOutdated
          path
          line
          originalLine
          comments(first: 1) { nodes { url bodyText author { login } } }
        }
      }
    }
  }
}`;

function summarizeThreads(threads) {
  const unresolved = (threads || []).filter((thread) => thread && !thread.isResolved);
  return { unresolved, ok: unresolved.length === 0 };
}

function oneLine(text, max = 120) {
  const flat = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length > max ? `${flat.slice(0, max - 3)}...` : flat;
}

function describeThread(thread) {
  const first = (thread.comments && thread.comments.nodes && thread.comments.nodes[0]) || null;
  const login = first && first.author && first.author.login;
  const author = login ? `@${login}` : 'someone';
  const line = thread.line || thread.originalLine;
  const where = `${thread.path}${line ? `:${line}` : ''}${thread.isOutdated ? ' (outdated)' : ''}`;
  const quote = first && first.bodyText ? `: "${oneLine(first.bodyText)}"` : '';
  const link = first && first.url ? `\n    ${first.url}` : '';
  return `${where} - ${author}${quote}${link}`;
}

function formatFailure(unresolved) {
  return [
    `Unresolved review threads: ${unresolved.length}`,
    '',
    ...unresolved.map((thread) => `  ${describeThread(thread)}`),
    '',
    'Resolve every review thread on the pull request, then push or re-run this check.',
    'General PR comments are not counted: only line-level review threads have a resolved state.',
  ].join('\n');
}

async function fetchReviewThreads({ token, owner, name, number, query = QUERY, fetchImpl = fetch }) {
  const threads = [];
  let after = null;
  for (let page = 0; page < 50; page += 1) {
    const response = await fetchImpl(API, {
      method: 'POST',
      headers: {
        Authorization: `bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'lotto-unresolved-comments',
      },
      body: JSON.stringify({ query, variables: { owner, name, number, after } }),
    });
    if (!response.ok) {
      throw new Error(`GitHub API answered ${response.status} for the review-thread query.`);
    }
    const payload = await response.json();
    if (payload.errors && payload.errors.length > 0) {
      throw new Error(`GitHub GraphQL: ${payload.errors.map((error) => error.message).join('; ')}`);
    }
    const pullRequest = payload.data && payload.data.repository && payload.data.repository.pullRequest;
    if (!pullRequest) {
      throw new Error(`Pull request ${owner}/${name}#${number} not found or not readable with this token.`);
    }
    const connection = pullRequest.reviewThreads;
    threads.push(...connection.nodes);
    if (!connection.pageInfo.hasNextPage) break;
    after = connection.pageInfo.endCursor;
    if (page === 49) {
      // Truncating here would pass any unresolved thread past the cap.
      throw new Error('More review-thread pages than this check will read; failing rather than truncating.');
    }
  }
  return threads;
}

async function main() {
  const number = Number(process.env.PR_NUMBER);
  if (!number) {
    // In CI this is always set; a missing value means the workflow is broken, and
    // reporting success would disable the gate silently (#114).
    if (process.env.CI) {
      console.error('PR_NUMBER is missing or not a number; refusing to report success.');
      return 1;
    }
    console.log('No PR_NUMBER in the environment; nothing to check.');
    return 0;
  }
  const [owner, name] = String(process.env.GITHUB_REPOSITORY || '').split('/');
  const token = process.env.GITHUB_TOKEN;
  if (!owner || !name || !token) {
    console.error('GITHUB_REPOSITORY and GITHUB_TOKEN are required to read review threads.');
    return 1;
  }
  const threads = await fetchReviewThreads({ token, owner, name, number });
  const { unresolved, ok } = summarizeThreads(threads);
  console.log(`Review threads: ${threads.length}; unresolved: ${unresolved.length}`);
  if (ok) {
    console.log('No unresolved review threads.');
    return 0;
  }
  console.error(formatFailure(unresolved));
  return 1;
}

if (require.main === module) {
  main()
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(`Unresolved review comments check could not run: ${error.message}`);
      process.exit(1);
    });
}

module.exports = { QUERY, summarizeThreads, describeThread, formatFailure, fetchReviewThreads, main };

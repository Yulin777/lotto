#!/usr/bin/env node
// Joins changelog/unreleased/*.md into a new dated section at the top of CHANGELOG.md,
// deletes the fragments, and prints Play Console release notes (EN and HE, 500 chars max each).
// Usage: npm run release-notes [-- --date=YYYY-MM-DD] [-- --dry-run]
const fs = require('node:fs');
const path = require('node:path');

const CATEGORIES = ['new', 'improved', 'fixed', 'security'];
const HEADINGS = {
  en: { new: 'New', improved: 'Improved', fixed: 'Fixed', security: 'Security' },
  he: { new: 'חדש', improved: 'שופר', fixed: 'תוקן', security: 'אבטחה' },
};
const PLAY_TAGS = { en: 'en-US', he: 'iw-IL' };
const PLAY_LIMIT = 500;

function parseFragment(text, name) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) throw new Error(name + ': missing frontmatter (--- ... ---)');
  const out = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const kv = /^(\w+):\s*(.*)$/.exec(line);
    if (!kv) throw new Error(name + ': cannot read frontmatter line "' + line + '"');
    out[kv[1]] = kv[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  if (!CATEGORIES.includes(out.category)) {
    throw new Error(name + ': category must be one of ' + CATEGORIES.join(', ') + ' (got "' + (out.category ?? '') + '")');
  }
  if (!out.en && !out.he) throw new Error(name + ': needs an "en:" or "he:" line');
  return { category: out.category, en: out.en || '', he: out.he || '', name };
}

function readFragments(dir) {
  const unreleased = path.join(dir, 'changelog', 'unreleased');
  if (!fs.existsSync(unreleased)) return [];
  return fs
    .readdirSync(unreleased)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => parseFragment(fs.readFileSync(path.join(unreleased, f), 'utf8'), f));
}

function grouped(fragments, lang) {
  return CATEGORIES.map((c) => ({
    category: c,
    lines: fragments.filter((f) => f.category === c).map((f) => f[lang] || f.en || f.he),
  })).filter((g) => g.lines.length > 0);
}

function changelogSection(fragments, date) {
  const parts = ['## ' + date, ''];
  for (const category of CATEGORIES) {
    const items = fragments.filter((f) => f.category === category);
    if (items.length === 0) continue;
    parts.push('### ' + HEADINGS.en[category]);
    for (const f of items) {
      parts.push('- ' + (f.en || f.he));
      // Hebrew goes into CHANGELOG.md too, so the in-app What's new screen can
      // show the notes in Hebrew (#158). It sits under the line it translates.
      if (f.en && f.he) parts.push('  - he: ' + f.he);
    }
    parts.push('');
  }
  return parts.join('\n');
}

function insertSection(changelog, section) {
  const lines = changelog.split('\n');
  const first = lines.findIndex((l) => l.startsWith('## '));
  if (first === -1) return changelog.replace(/\n*$/, '\n') + '\n' + section;
  return [...lines.slice(0, first), ...section.split('\n'), ...lines.slice(first)].join('\n');
}

function playNotes(fragments, lang) {
  const out = [];
  for (const g of grouped(fragments, lang)) {
    out.push(HEADINGS[lang][g.category] + ':', ...g.lines.map((l) => '• ' + l));
  }
  return out.join('\n');
}

function releaseNotes(dir, { date, dryRun = false } = {}) {
  const fragments = readFragments(dir);
  if (fragments.length === 0) throw new Error('No fragments in changelog/unreleased/. Nothing to release.');
  const file = path.join(dir, 'CHANGELOG.md');
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '# Changelog\n';
  const next = insertSection(current, changelogSection(fragments, date));
  if (!dryRun) {
    // Parse the new file before touching anything: the parser throws on a heading it
    // cannot read, and writing CHANGELOG.md first would leave a half-applied release
    // with the fragments still in place (#175 review).
    const changelogData = require('./changelogData.cjs');
    changelogData.parseChangelog(next);
    fs.writeFileSync(file, next);
    // Keep the app's copy of the notes in step with CHANGELOG.md (#158).
    changelogData.writeModule(dir);
    for (const f of fragments) fs.unlinkSync(path.join(dir, 'changelog', 'unreleased', f.name));
  }
  return { fragments, changelog: next, en: playNotes(fragments, 'en'), he: playNotes(fragments, 'he') };
}

function main(argv) {
  const dateArg = argv.find((a) => a.startsWith('--date='));
  const date = dateArg ? dateArg.slice(7) : new Date().toISOString().slice(0, 10);
  const dryRun = argv.includes('--dry-run');
  const root = process.env.RELEASE_ROOT || path.resolve(__dirname, '..');
  let result;
  try {
    result = releaseNotes(root, { date, dryRun });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  console.log((dryRun ? '[dry run] ' : '') + 'Added ' + result.fragments.length + ' fragment(s) to CHANGELOG.md under ## ' + date + '.');
  let over = false;
  for (const lang of ['en', 'he']) {
    const len = [...result[lang]].length;
    if (len > PLAY_LIMIT) over = true;
    const tag = PLAY_TAGS[lang];
    console.log('\n--- Play Console release notes (' + lang + '), ' + len + '/' + PLAY_LIMIT + ' characters' + (len > PLAY_LIMIT ? ' — TOO LONG, shorten before pasting' : '') + ' ---\n<' + tag + '>\n' + result[lang] + '\n</' + tag + '>');
  }
  if (over) process.exitCode = 2;
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { parseFragment, releaseNotes, changelogSection, insertSection, playNotes, PLAY_LIMIT };

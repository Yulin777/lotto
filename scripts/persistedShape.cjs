// Builds a fingerprint of everything that ends up in persisted client storage:
// TanStack Query keys and the columns they select, and zustand persisted stores.
const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join } = require('node:path');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.(spec|test)\./.test(name)) out.push(p);
  }
  return out;
}

function persistedShape(root = process.cwd()) {
  const files = ['app', 'features', 'lib', 'components'].flatMap((d) => walk(join(root, d))).sort();
  const queries = [];
  const stores = [];
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    const rel = file.slice(root.length + 1);
    for (const m of src.matchAll(/queryKey:\s*(\[[^\]]*\])/g)) {
            const lineStart = src.lastIndexOf('\n', m.index) + 1;
      if (src.slice(lineStart, m.index).includes('invalidateQueries')) continue;
      const after = src.slice(m.index, m.index + 1500);
      const selects = [...after.matchAll(/\.select\(\s*'([^']*)'/g)].map((s) => s[1]);
      queries.push(`${rel} ${m[1].replace(/\s+/g, ' ')} select=${selects[0] ?? ''}`);
    }
    for (const m of src.matchAll(/name:\s*'([^']+-storage)'/g)) {
      const version = /version:\s*(\d+)/.exec(src)?.[1] ?? '0';
      stores.push(`${rel} ${m[1]} version=${version}`);
    }
  }
  const qc = readFileSync(join(root, 'lib/queryClient.ts'), 'utf8');
  const buster = /persistBuster = '([^']+)'/.exec(qc)?.[1] ?? '';
  // The draws row mapping moved to its own module (#57); the guard follows it so
  // a column added to or dropped from the mapper still needs a new buster.
  const drawsMap = readFileSync(join(root, 'features/results/drawMappers.ts'), 'utf8');
  const mapped = [...drawsMap.matchAll(/row\.(\w+)/g)].map((m) => m[1]).sort();
  return { buster, shape: [...queries.sort(), ...stores.sort(), `draws mapped: ${mapped.join(',')}`] };
}

if (process.argv[1] && process.argv[1].endsWith('persistedShape.cjs') && process.argv.includes('--print')) {
  console.log(JSON.stringify(persistedShape(), null, 2));
}
module.exports = { persistedShape };

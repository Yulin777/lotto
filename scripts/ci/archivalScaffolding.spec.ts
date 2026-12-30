import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #62: _bmad, .claude and _bmad-output are archival scaffolding, documented in AGENTS.md.
const root = join(__dirname, '..', '..');

describe('archival scaffolding is documented (#62)', () => {
  it('AGENTS.md marks _bmad, .claude and _bmad-output as archival', () => {
    const doc = readFileSync(join(root, 'AGENTS.md'), 'utf8');
    expect(doc).toContain('### Archival scaffolding (not app code)');
    for (const dir of ['_bmad/', '.claude/skills/', '_bmad-output/']) expect(doc).toContain(dir);
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('draw freshness alert wiring', () => {
  const workflow = read('.github/workflows/draw-freshness.yml');

  test('the workflow may write issues and does nothing else with the token', () => {
    expect(workflow).toMatch(/permissions:\s*\n\s*contents: read/);
    expect(workflow).toMatch(/issues: write/);
  });

  test('the check output survives to the alert step, and a failure still fails the job', () => {
    expect(workflow).toContain('set -o pipefail');
    expect(workflow).toContain('tee /tmp/draw-freshness.txt');
    expect(workflow).toContain('HEALTH_SUMMARY_FILE: /tmp/draw-freshness.txt');
  });

  test('the alert runs only when the check failed', () => {
    expect(workflow).toMatch(/if: failure\(\)[\s\S]*raisePipelineAlert\.cjs/);
  });

  test('it keeps its own label and title so the two checks do not share a thread', () => {
    expect(workflow).toContain('ALERT_LABEL: freshness-alert');
    expect(workflow).toContain('ALERT_TITLE: No new draw arrived');
    // The pipeline alert keeps the default label, so the two cannot collide.
    expect(workflow).not.toContain('ALERT_LABEL: pipeline-alert');
  });

  test('an overlapping manual run cannot open a second issue', () => {
    expect(workflow).toMatch(/concurrency:\s*\n\s*group: draw-freshness/);
  });
});

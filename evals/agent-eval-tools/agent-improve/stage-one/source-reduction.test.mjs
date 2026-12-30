// Retrospective decision check on published, normalized outputs. No model calls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../../../../plugins/agent-eval-tools/skills/agent-improve/scripts/agent-eval.mjs';
import tasks from './tasks.json' with { type: 'json' };
import plan from './protocol.json' with { type: 'json' };
import observations from './observations.json' with { type: 'json' };

test('the recorded desk pair meets 40% reduction but a quality tie alone still retains', async t => {
  const root = mkdtempSync(join(tmpdir(), 'agent-reduction-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const [id] = plan.order.find(([, task, arm]) => task === 'desk' && arm === 'D');
  const { submission, probe, runner } = observations.attempts[id];
  assert.equal(runner.outcome, 'retain');
  const file = join(root, 'experiment.json');
  for (const [name, text] of [['current', tasks.desk.base], ['proposal', submission.text]]) {
    mkdirSync(join(root, name));
    writeFileSync(join(root, name, 'policy.txt'), text);
  }
  for (const [label, extra, expected] of [
    ['original', {}, 'retain'], ['declared', { sourceReductionPercent: 40 }, 'accept'],
    ['above-measured', { sourceReductionPercent: 55 }, 'retain'],
  ]) {
    writeFileSync(file, JSON.stringify({ ...runner.config, ...extra }));
    const calls = [];
    const result = await run(file, join(root, label), () => ({
      identity: { replay: 'stage-one/desk/D' },
      invoke({ prompt }) {
        const input = JSON.stringify({ prompt, outputSchema: null }, null, 2) + '\n';
        const hash = createHash('sha256').update(input).digest('hex');
        calls.push(hash);
        return { status: 'completed', output: probe.find(p => p.inputHash === hash)?.output };
      },
    }));
    assert.deepEqual(calls, probe.map(p => p.inputHash));
    assert.equal(result.outcome, expected, label);
    if (label === 'declared') assert.deepEqual(result.sourceReduction,
      { minPercent: 40, starting: 533, limit: 319, selected: 244 });
  }
  assert.equal(readFileSync(join(root, 'current', 'policy.txt'), 'utf8'), tasks.desk.base);
});

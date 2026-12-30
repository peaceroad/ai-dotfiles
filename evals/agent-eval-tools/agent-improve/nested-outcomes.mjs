// Synthetic counterexamples to interpreting a gain in pass count as preserved behavior.
// Exercise the real controller and its saved-evidence check, never apply a change.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../../../plugins/agent-eval-tools/skills/agent-improve/scripts/agent-eval.mjs';
import { compareRows, verifyHistoricalAcceptance } from '../../../plugins/agent-eval-tools/skills/agent-improve/scripts/experiment.mjs';

// Each string lists the cases that pass. The two arms run the same target source.
// Varying a start simulates a different sampled output from that source.
const examples = {
  gain:           [['', 'a'],   ['', 'ab']],
  changedStart:   [['a', 'ab'], ['', 'abc']],
  tie:            [['', 'ab'],  ['', 'ab']],
  displaced:      [['', 'ab'],  ['', 'bcd']],
  weakerStart:    [['ab', 'abc'], ['', 'ab']],
  recoveredOnly:  [['a', 'ab'], ['', 'ab']],
};

async function simulate(root, arms) {
  const bundle = name => ({ root: './' + name, files: ['SKILL.md'] });
  for (const id of ['start', 'h0', 'h1']) {
    mkdirSync(join(root, id));
    writeFileSync(join(root, id, 'SKILL.md'), id);
  }
  const shared = {
    schema: 1, runtime: { model: 'synthetic' }, goal: 'Improve without losing any passing case.',
    budget: { maxCalls: 26, maxMs: 60000, callTimeoutMs: 1000 },
  };
  const inner = {
    ...shared, mode: 'improve', method: bundle('h0'), target: bundle('start'), editable: ['SKILL.md'],
    cases: [...'abcd'].map(id => ({
      id, input: id, group: id, split: 'explore',
      checks: [{ kind: 'json-equals', pointer: '', value: true }],
      calibration: [{ output: 'true', pass: true }, { output: 'false', pass: false }],
    })),
  };
  const config = {
    ...shared, mode: 'compare', target: bundle('h0'), candidates: [bundle('h1')],
    tasks: [{ id: 'rewrite', group: 'rewrite', split: 'explore', experiment: inner }],
  };
  const file = join(root, 'config.json'), output = join(root, 'out');
  writeFileSync(file, JSON.stringify(config));
  let calls = 0;
  await run(file, output, () => ({
    identity: { kind: 'synthetic' },
    async invoke({ prompt }) {
      const data = JSON.parse(prompt.split('\n').at(-1));
      const arm = Math.floor(calls++ / 13); // 4 initial, 1 proposal, 4 pairs
      if (data.history) {
        const method = data.method['SKILL.md'];
        assert.equal(method, 'h' + arm);
        return { status: 'completed', output: JSON.stringify({
          action: 'candidate', hypothesis: 'Synthetic edit', parent: data.history[0].hash,
          edits: [{ path: 'SKILL.md', content: method + '-edit' }],
        }) };
      }
      const changed = data.skill['SKILL.md'] !== 'start';
      return { status: 'completed', output: JSON.stringify(arms[arm][Number(changed)].includes(data.task)) };
    },
  }));
  assert.equal(calls, 26);
  const state = JSON.parse(readFileSync(join(output, 'record.json')));
  const final = state.decisions.find(d => d.prefix === 'main' && d.final);
  const selected = state.decisions.filter(d => d.prefix !== 'main' && d.final);
  const passes = rows => rows.filter(row => row.score === 1).map(row => row.id).join('');
  assert.deepEqual(selected.map(d => [passes(d.baseline), passes(d.selected)]), arms);
  const [[a, b], [c, d]] = arms;
  let verification = 'not applicable';
  if (final.status === 'accept') {
    verifyHistoricalAcceptance(state);
    verification = 'passed';
  }
  return { gain: [b.length - a.length, d.length - c.length], finals: [b, d],
    lost: [...b].filter(id => !d.includes(id)), decision: final.status, verification };
}

const decisions = {};
for (const [name, arms] of Object.entries(examples)) {
  const root = mkdtempSync(join(tmpdir(), 'synthetic-outcome-'));
  try {
    const result = await simulate(root, arms);
    console.log(name, JSON.stringify(result));
    decisions[name] = result.decision;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
assert.deepEqual(decisions, {
  gain: 'accept', changedStart: 'accept', tie: 'retain',
  displaced: 'retain', weakerStart: 'retain', recoveredOnly: 'retain',
});

// Isolate the comparison rule. For each case, a method can fail throughout,
// gain a pass, or preserve a pass. Enumerate both methods independently.
const ids = [...'abcd'];
const subsets = Array.from({ length: 2 ** ids.length }, (_, mask) =>
  new Set(ids.filter((_, i) => mask & (1 << i))));
const observations = [];
for (const start of subsets) for (const end of subsets) {
  if (!start.isSubsetOf(end)) continue;
  const selected = ids.map(id => ({
    id, repeat: 0, status: 'graded', score: Number(end.has(id)), checks: [{ pass: end.has(id) }],
  }));
  const row = { id: 'rewrite', repeat: 0, status: 'graded', score: end.size - start.size,
    evidence: { result: { selected } } };
  observations.push({ end, row });
}
const tasks = [{ id: 'rewrite', experiment: {} }];
const counts = { accept: 0, retain: 0, reject: 0 };
for (const a of observations) for (const b of observations) {
  const expected = !a.end.isSubsetOf(b.end) || b.row.score < a.row.score ? 'reject'
    : b.end.size > a.end.size && b.row.score > a.row.score ? 'accept' : 'retain';
  const verdict = compareRows([a.row], [b.row], { tasks });
  assert.equal(verdict, expected);
  counts[verdict]++;
}
console.log('single-task comparisons', observations.length ** 2, counts);

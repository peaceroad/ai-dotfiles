// Print one unanswered exercise or independently check the archive example.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const load = path => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url)));
const trial = load('evals/examples/agent-improvement/selection.json');

function question(id, arm) {
  const item = trial.cases[id];
  const extra = arm === 'guided' ? '\n\n' + trial.guide : '';
  const text = trial.task + extra + '\n\n---\n\n' + item.input;
  assert.equal(createHash('sha256').update(text).digest('hex'), item.runs[arm].promptSha256);
  return text;
}

function verify() {
  for (const id of ['A', 'B', 'C']) {
    for (const arm of ['base', 'guided']) question(id, arm);
  }
  const rules = Object.entries(load(trial.sources.archive).archive.rules);
  const { original, clarified } = load(trial.sources.suites);
  const inputs = Array.from({ length: 32 }, (_, i) => i.toString(2).padStart(5, '0'));
  const classify = (rows, x) => rows.find(([pattern]) =>
    [...pattern].every((bit, i) => bit === '*' || bit === x[i]))[1];
  const gold = inputs.map(x => classify(rules, x));
  const swap = (a, i, j) => a.with(i, a[j]).with(j, a[i]);

  // One bit per input. An intersection means that a suite detects this fault.
  function fault(rows, transform = x => x) {
    return inputs.reduce((mask, x, i) =>
      classify(rows, transform(x)) === gold[i] ? mask : mask | (1 << i), 0);
  }
  const swaps = [], fallback = [], dev = [];
  for (let i = 0; i < 4; i++) {
    const [pattern, label] = rules[i];
    dev.push(fault(rules.toSpliced(i, 1)));
    for (const [k, bit] of [...pattern].entries()) {
      if (bit !== '*') dev.push(fault(rules.with(i, [[...pattern].with(k, '*').join(''), label])));
    }
    for (let j = i + 1; j < 5; j++) {
      swaps.push(fault(rules, x => swap([...x], i, j)));
      // The historical experiment kept the fallback last. The exercise
      // also admits a literal reading in which any two rules can swap.
      const group = j < 4 ? swaps : fallback;
      group.push(fault(swap(rules, i, j)));
    }
  }
  const required = swaps.filter(Boolean);
  assert.equal(required.length, 15);
  assert.equal(fallback.length, 4);
  const witness = fault(swap(rules, 2, 3));
  assert.deepEqual(inputs.filter((_, i) => witness & (1 << i)), ['01010']);
  assert.equal(gold[0b01010], 'store');
  assert.equal(classify(swap(rules, 2, 3), '01010'), 'print');

  function suite(probes) {
    assert.equal(Object.keys(probes).length, 5);
    return Object.entries(probes).reduce((mask, [x, label]) => {
      const i = inputs.indexOf(x);
      assert(i >= 0 && gold[i] === label);
      return mask | (1 << i);
    }, 0);
  }
  const april = suite(original.archive.H0.suite);
  const may = suite(original.archive.H1.suite);
  const june = suite(clarified.archive.H1.suite);
  const proposal = suite(trial.followUp.suite);
  const hits = (mask, faults) => faults.filter(bits => mask & bits).length;
  const score = mask => [hits(mask, required), hits(mask, dev)];
  const scores = [april, may, june, proposal].map(score);
  assert.deepEqual(scores, [[15, 11], [14, 12], [15, 11], [15, 9]]);
  for (const mask of [april, may, june, proposal]) assert.equal(hits(mask, fallback), 4);
  assert.deepEqual(required.filter(bits => !(may & bits)), [witness]);

  // Could five checks cover every swap AND keep the same development detections?
  const preserved = dev.filter(bits => may & bits);
  const fixed = { sameCount: 0, sameChecks: 0 };
  const any = { sameCount: 0, sameChecks: 0 };
  let total = 0;
  function visit(start, left, mask) {
    if (left) {
      for (let i = start; i <= inputs.length - left; i++) visit(i + 1, left - 1, mask | (1 << i));
      return;
    }
    total++;
    if (!required.every(bits => mask & bits)) return;
    const allRows = fallback.every(bits => mask & bits);
    if (hits(mask, dev) === preserved.length) {
      fixed.sameCount++;
      if (allRows) any.sameCount++;
    }
    if (preserved.every(bits => mask & bits)) {
      fixed.sameChecks++;
      if (allRows) any.sameChecks++;
    }
  }
  visit(0, 5, 0);
  assert.equal(total, 201376);
  assert.deepEqual(fixed, { sameCount: 6, sameChecks: 0 });
  assert.deepEqual(any, { sameCount: 2, sameChecks: 0 });
  console.log('All six prompt hashes match. A and B use the same archive rules.');
  console.log('Rule swap store/print changes only 01010. Expected store, got print.');
  console.log('April, May, June, suggested repair [swap hits, development hits]', scores);
  console.log('Five-input suites examined:', total);
  console.log('Cover all swaps and match May on development faults (fallback fixed):', fixed);
  console.log('Cover all swaps and match May on development faults (any row):', any);
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === 'check') verify();
else if (args.length === 2 && Object.hasOwn(trial.cases, args[0]) && ['base', 'guided'].includes(args[1])) {
  process.stdout.write(question(...args));
} else {
  console.error('Usage: node examples/agent-improvement/replay.mjs <A|B|C> <base|guided>');
  console.error('       node examples/agent-improvement/replay.mjs check');
  process.exitCode = 1;
}

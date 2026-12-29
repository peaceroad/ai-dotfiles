import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const inputs = Array.from({ length: 32 }, (_, i) => i.toString(2).padStart(5, '0'));
const load = file => JSON.parse(readFileSync(new URL(file, import.meta.url)));
const replace = (s, at, c) => s.slice(0, at) + c + s.slice(at + 1);

function classify(rules, bits) {
  return rules.find(([mask]) => [...mask].every((bit, i) => bit === '*' || bit === bits[i]))[1];
}

// Partition by observed behavior on the complete domain. No duplicated or equivalent
// mutants in the score, even when more than one source error produces the same outputs.
function panel({ rules }) {
  const rows = Object.entries(rules);
  assert.equal(rows.at(-1)[0], '*****');
  assert(rows.every(([mask]) => /^[01*]{5}$/.test(mask) && mask.includes('*')));
  const labels = inputs.map(x => classify(rows, x));
  const reference = JSON.stringify(labels);
  const seen = new Set([reference]);
  const development = [], reserved = [], local = [];
  function add(group, id, variant, transform = x => x) {
    const outputs = inputs.map(x => classify(variant, transform(x)));
    const key = JSON.stringify(outputs);
    if (seen.has(key)) return;
    seen.add(key);
    const changed = inputs.filter((_, i) => outputs[i] !== labels[i]);
    group.push({ id, changed });
  }
  rows.slice(0, -1).forEach(([mask, label], i) => {
    add(development, 'omit-' + label, rows.toSpliced(i, 1));
    Array.from(mask).forEach((bit, j) => {
      if (bit !== '*') add(development, label + '-drop-' + (j + 1),
        rows.with(i, [replace(mask, j, '*'), label]));
    });
  });
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = i + 1; j < rows.length - 1; j++) {
      add(reserved, rows[i][1] + '<>' + rows[j][1], rows.with(i, rows[j]).with(j, rows[i]));
    }
  }
  for (let i = 0; i < 5; i++) {
    for (let j = i + 1; j < 5; j++) {
      add(reserved, 'bits-' + (i + 1) + (j + 1), rows, x => replace(replace(x, i, x[j]), j, x[i]));
    }
  }
  // Post-hoc sensitivity check. Swap two input fields in only one rule.
  // This family never participates in the original decision.
  rows.slice(0, -1).forEach(([mask, label], index) => {
    for (let i = 0; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        const alt = replace(replace(mask, i, mask[j]), j, mask[i]);
        add(local, label + '-bits-' + (i + 1) + (j + 1), rows.with(index, [alt, label]));
      }
    }
  });
  return { expected: Object.fromEntries(inputs.map((x, i) => [x, labels[i]])), development, reserved, local };
}

function grade(p, suite) {
  const probes = Object.keys(suite);
  assert.equal(probes.length, 5);
  assert(probes.every(x => inputs.includes(x) && typeof suite[x] === 'string'));
  const wrong = probes.filter(x => suite[x] !== p.expected[x]);
  if (wrong.length) return { wrong };
  const missed = group => group.filter(m => !m.changed.some(x => probes.includes(x))).map(m => m.id);
  return { development: missed(p.development), reserved: missed(p.reserved), local: missed(p.local) };
}


// Exhaust all C(32,5) input sets with correct labels. A bit mask denotes the
// inputs distinguishing an implementation from the correct classifier.
function optimum(p, start) {
  const mask = ({ changed }) => changed.reduce((bits, x) => bits | (1 << parseInt(x, 2)), 0);
  const required = p.development.filter(m => !start.development.includes(m.id)).map(mask);
  const dev = p.development.map(mask), future = p.reserved.map(mask);
  let best = [-1, -1];
  function search(next, left, set) {
    if (left) {
      for (let i = next; i <= inputs.length - left; i++) search(i + 1, left - 1, set | (1 << i));
      return;
    }
    const hit = bits => (bits & set) !== 0;
    if (!required.every(hit)) return;
    const counts = [future.filter(hit).length, dev.filter(hit).length];
    if (compare(counts, best) > 0) best = counts;
  }
  search(0, 5, 0);
  return best;
}

function compare(a, b) {
  return a[0] - b[0] || a[1] - b[1];
}

const { pilot } = load('development.json');
const proposal = load('proposal.json');
const tasks = load('tasks.json');
const results = load('../evidence/probe-selection-results.json');
const calibration = panel(pilot);
assert.deepEqual(grade(calibration, pilot.start).reserved, ['wrap<>loan', 'wrap<>caption', 'bits-34']);
assert.deepEqual(grade(calibration, Object.fromEntries(Object.entries(pilot.start).reverse())), grade(calibration, pilot.start));
assert.deepEqual(grade(calibration, { ...pilot.start, '00001': 'loan' }).wrong, ['00001']);
assert.throws(() => grade(calibration, {}));

function replay(name, task, suites) {
  const p = panel(task), start = grade(p, task.start);
  const scores = {}, misses = {};
  for (const [id, suite] of Object.entries({ start: task.start, ...suites })) {
    const m = grade(p, suite);
    assert(!m.wrong, name + ' rejects a correct implementation');
    assert(m.development.every(x => start.development.includes(x)), name + ' lost an initial detection');
    scores[id] = [p.reserved.length - m.reserved.length, p.development.length - m.development.length,
      p.local.length - m.local.length];
    misses[id] = m.reserved;
  }
  const best = optimum(p, start);
  const lost = misses.H1?.filter(x => !misses.H0.includes(x)) ?? [];
  const delta = scores.H1 ? compare(scores.H1, scores.H0) : 0;
  console.log(name, JSON.stringify({ total: [p.reserved.length, p.development.length, p.local.length],
    scores, best, lost }));
  return { delta, lost, scores, best };
}

console.log('Counts in order: reserved, development, supplementary local swaps. Optimum uses the first two.');
const pilotRun = replay('pilot', pilot, { H0: proposal.response.suite });
assert.deepEqual(pilotRun.best, [14, 10]);
const names = Object.keys(load('protocol.json').order);
for (const phase of ['original', 'clarified']) {
  const trials = names.map(name => {
    const { H0, H1 } = results[phase][name];
    return replay(phase + '/' + name, tasks[name], { H0: H0.suite, H1: H1.suite });
  });
  const wins = trials.filter(t => t.delta > 0).length;
  const losses = trials.filter(t => t.delta < 0).length;
  const mayConfirm = phase === 'original' && wins >= 2 && !losses && trials.every(t => !t.lost.length);
  console.log(phase, { wins, losses, ties: trials.length - wins - losses, mayConfirm });
  assert.deepEqual([wins, losses, mayConfirm], results.summary[phase]);
}
const follow = replay('parcel', tasks.parcel, { H0: results.followup.suite });
assert.deepEqual(follow.scores.start.slice(0, 2), follow.best);
assert.equal(compare(follow.scores.H0, follow.scores.start), 0);

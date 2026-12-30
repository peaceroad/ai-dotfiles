// Build small priority-table test-suite repair tasks. Each H selects six
// distinct witnesses with a greedy search. Only numbers and text can change.
const assert = require('node:assert/strict');
const { compile, table, defect } = require('../../../agent-eval-tools/agent-improve/full-trial/engine.cjs');
const words = Array.from({length:64}, (_, i) => i.toString(2).padStart(6, '0'));
const names = ['branch', 'drop', 'swap', 'omit', 'flip', 'bit'];

function makeTable(seed, dense) {
  // Deterministic sampling, independent of any proposed H.
  const sample = n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  };
  const shuffle = array => {
    for (let i = array.length - 1; i > 0; i--) {
      const j = sample(i + 1);
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  };
  for (let attempt = 0; attempt < 500; attempt++) {
    const rules = Array.from({length:5}, (_, i) => {
      const literals = (dense ? 3 : 2) + sample(2);
      const pattern = shuffle([...words[sample(64)].slice(0, literals).padEnd(6, '*')]).join('');
      return [pattern, String(i)];
    });
    rules.push(['******','5']);
    if (new Set(words.map(w => table(rules, w))).size === 6) return rules;
  }
  throw new Error('Unreachable branch');
}

function operations() {
  const faults = [];
  for (let i = 1; i <= 5; i++) {
    faults.push('drop:' + i);
    for (let j = i + 1; j <= 6; j++) {
      if (j <= 5) faults.push('swap:' + i + ':' + j);
      faults.push('bit:' + i + ':' + j);
    }
    for (let j = 1; j <= 6; j++) {
      faults.push('flip:' + i + ':' + j, 'omit:' + i + ':' + j);
    }
  }
  return faults;
}
const cache = new Map();
function build(seed, dense = false) {
  const id = [seed, dense].join('/');
  if (cache.has(id)) return cache.get(id);
  const rules = makeTable(seed, dense);
  const y = words.map(w => table(rules, w));
  const probes = words.map((w, i) => ({ w, y:y[i], features:[Number(y[i])] }));
  const family = [0,0,0,0,0,0];
  const faults = [];
  for (const op of operations()) {
    const faulty = defect(rules, op);
    const hits = probes.filter(row => faulty(row.w) !== row.y);
    if (!hits.length) continue; // No observable difference on the entire input domain.
    const k = names.indexOf(op.split(':')[0]);
    for (const p of hits) p.features.push(family.length);
    family.push(k);
    faults.push(op);
  }
  const task = { id, rules, probes, family, faults };
  cache.set(id, task);
  return task;
}
function choose(task, weights) {
  const found = new Set(), used = new Set(), config = [];
  for (let step = 0; step < 6; step++) {
    let best = -1, selected;
    for (const p of task.probes) {
      if (used.has(p.w)) continue;
      let score = 0;
      for (const f of p.features) if (!found.has(f)) score += weights[task.family[f]];
      if (score > best) { best = score; selected = p; }
    }
    config.push([selected.w, selected.y]);
    used.add(selected.w);
    for (const f of selected.features) found.add(f);
  }
  const hits = names.map(() => 0);
  for (const f of found) hits[task.family[f]]++;
  return { config, hits };
}

function grade(task, config) {
  // Execute actual tests against the old evaluator, independently of greedy features.
  const judge = compile('proof', config, task.rules);
  assert.equal(judge('normal'), 'pass');
  const hits = [new Set(config.map(r => r[1])).size, 0, 0, 0, 0, 0];
  for (const fault of task.faults) {
    if (judge(fault) === 'reject') hits[names.indexOf(fault.split(':')[0])]++;
  }
  return hits;
}

function total(rows) {
  const hits = names.map((_, k) => rows.reduce((s, r) => s + r[k], 0));
  return { hits, score: hits.slice(1).reduce((a,b) => a + b) };
}
function evaluate(set, weights, replay = false) {
  const rows = set.map(t => {
    const { hits, config } = choose(t, weights);
    if (replay) assert.deepEqual(grade(t, config), hits);
    return hits;
  });
  return total(rows);
}
const groups = new Map();
function panel(round, part) {
  const key = round + ':' + part;
  if (!groups.has(key)) {
    const n = { learn:8, select:12, confirm:12, audit:24, final:32 }[part];
    const j = ['learn','select','confirm','audit','final'].indexOf(part);
    assert(n && round >= 1 && round <= 4);
    groups.set(key, Array.from({length:n}, (_, i) =>
      build(100000 * round + j * 1000 + i + 17, part === 'final' || (round === 3 && i % 2 === 1))));
  }
  return groups.get(key);
}
const available = set => total(set.map(t => names.map((_, k) => t.family.filter(g => g === k).length)));
module.exports = { choose, grade, names, panel, evaluate, available, total };

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { choose, grade, total, available, names, panel } = require('../successors/engine.cjs');
const { table, defect } = require('../../../agent-eval-tools/agent-improve/full-trial/engine.cjs');
const { verify } = require('../successors/method.cjs');
const { H0 } = require('../successors/protocol.json');
const previous = require('../successors/records.json');
const H1 = verify(1, 's', H0, previous.iris).next;
const digest = s => createHash('sha256').update(s).digest('hex');
const inputs = Array.from({length:64}, (_, i) => i.toString(2).padStart(6, '0'));

// Disjoint panels. Check actual contents as well as names, including the original 200 tables.
const seen = new Set(), pool = new Map();
function register(rules) {
  const key = JSON.stringify(rules);
  assert(!seen.has(key), 'Repeated task');
  seen.add(key);
}
for (let i = 1; i <= 4; i++) for (const part of i === 4 ? ['final'] : ['learn','select','confirm','audit']) {
  for (const t of panel(i, part)) register(t.rules);
}
function draw(id, dense) {
  let seed = parseInt(digest('feedback-v1/' + id).slice(0, 8), 16);
  function sample(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  }
  for (let attempt = 0; attempt < 1000; attempt++) {
    const rules = Array.from({length:5}, (_, i) => {
      const size = (dense ? 3 : 2) + sample(2);
      const pattern = [...inputs[sample(64)].slice(0, size).padEnd(6, '*')];
      for (let j = 5; j > 0; j--) {
        const k = sample(j + 1);
        [pattern[j], pattern[k]] = [pattern[k], pattern[j]];
      }
      return [pattern.join(''), String(i)];
    });
    rules.push(['******','5']);
    if (new Set(inputs.map(x => table(rules, x))).size === 6) return rules;
  }
  throw Error('No reachable table');
}

function build(id, dense) {
  const rules = draw(id, dense);
  register(rules);
  const probes = inputs.map(w => {
    const y = table(rules, w);
    return { w, y, features:[Number(y)] };
  });
  const family = [0,0,0,0,0,0], faults = [];
  function add(name, ...args) {
    const op = [name, ...args].join(':');
    const mismatch = defect(rules, op);
    const witnesses = probes.filter(p => mismatch(p.w) !== p.y);
    if (!witnesses.length) return;
    for (const p of witnesses) p.features.push(family.length);
    family.push(names.indexOf(name));
    faults.push(op);
  }
  for (let i = 1; i <= 5; i++) {
    add('drop', i);
    for (let j = i+1; j <= 6; j++) {
      if (j <= 5) add('swap', i, j);
      add('bit', i, j);
    }
    for (let j = 1; j <= 6; j++) {
      add('flip', i, j);
      add('omit', i, j);
    }
  }
  return { id, rules, probes, family, faults };
}

function set(key, n) {
  assert(n % 2 === 0);
  if (!pool.has(key)) pool.set(key, Array.from({length:n}, (_, i) => build(key + '/' + i, i >= n/2)));
  assert.equal(pool.get(key).length, n);
  return pool.get(key);
}
const byTask = new WeakMap();
function outcome(t, w, replay = false) {
  if (!byTask.has(t)) byTask.set(t, new Map());
  const cache = byTask.get(t), key = w.join();
  if (!cache.has(key)) {
    const { config, hits } = choose(t, w);
    // Each rule has a distinct label. A missing condition row is detected
    // exactly when the test suite exercises that row.
    const drops = config.reduce((mask, [,y]) => y === '5' ? mask : mask | (1 << Number(y)), 0);
    cache.set(key, { config, hits, drops });
  }
  const entry = cache.get(key);
  if (replay && !entry.checked) {
    assert.deepEqual(grade(t, entry.config), entry.hits);
    entry.checked = true;
  }
  return entry;
}
const bits = n => n.toString(2).replaceAll('0','').length;
function compare(tasks, parent, next, replay = false) {
  let lost = 0, gained = 0;
  const before = [], after = [];
  for (const t of tasks) {
    const a = outcome(t, parent, replay), b = outcome(t, next, replay);
    before.push(a.hits);
    after.push(b.hits);
    lost += bits(a.drops & ~b.drops);
    gained += bits(b.drops & ~a.drops);
  }
  const result = total(after);
  return { ...result, delta:result.score - total(before).score, lost, gained };
}
const win = v => v.delta > 0 && !v.lost;
const loss = v => v.delta < 0 || v.lost > 0;
function judge(key, parent, w) {
  const selection = compare(set(key + '/selection', 12), parent.w, w, true);
  const confirmation = compare(set(key + '/confirmation', 12), parent.w, w, true);
  const accept = win(selection) && !loss(confirmation);
  const audit = compare(set(key + '/audit', 48), parent.w, w, true);
  return { selection, confirmation, accept, audit };
}
const sample = [1,2,3,4,13,14,15,16];
const history = [previous.drum.probe.w, previous.drum.try.w, previous.opal.probe.w, previous.opal.try.w];
function describe(tasks, w) {
  return tasks.map((t, i) => {
    const base = outcome(t, w);
    const changes = history.map(v => {
      const trial = outcome(t, v);
      const before = new Set(base.config.map(([x]) => x));
      const different = trial.config.filter(([x]) => !before.has(x)).length;
      return [different, ...trial.hits.slice(1).map((n,j) => n - base.hits[j+1])];
    });
    return [i+1, available([t]).hits.slice(1).map((n,j) => n - base.hits[j+1]), changes];
  });
}
// Prefer changes in protected coverage, shifts in any fault count, then
// changed test inputs. Use the same old probes and features in every arm.
function priority([id, missed, changes]) {
  return changes.reduce((n, [cases, drop, ...rest]) =>
    n + 8*Math.abs(drop) + 2*rest.reduce((s,k) => s + Math.abs(k), 0) + cases, 0);
}
function ranked(descriptors) {
  return [0,12].flatMap(start => descriptors.slice(start, start+12)
    .sort((a,b) => priority(b) - priority(a) || a[0] - b[0]).slice(0,4).map(d => d[0]));
}
function pick(tasks, ids) {
  assert.equal(ids.length, 8);
  assert.equal(new Set(ids).size, 8);
  assert(ids.every(i => Number.isInteger(i) && i >= 1 && i <= tasks.length));
  assert.equal(ids.filter(i => i <= tasks.length/2).length, 4);
  return ids.map(i => tasks[i-1]);
}
module.exports = { digest, H1, history, available, set, compare, outcome, win, loss, judge, describe, sample, ranked, pick, bits };

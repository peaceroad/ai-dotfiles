// Regrade this frozen comparison without calling a model. See the parent README.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { compareRows, controllerHash } = require('../../../../plugins/agent-eval-tools/skills/agent-improve/scripts/experiment.mjs');
const { detect, room } = require('./variants.cjs');
const key = require('./key.cjs');
const tasks = require('./tasks.json');
const plan = require('./protocol.json');
const audit = require('./audit.json');
const { attempts, artifacts } = require('./observations.json');

const details = process.argv.includes('--details');
const sha = s => createHash('sha256').update(s).digest('hex');
const size = s => [...s].length;
const arms = ['A', 'B', 'C', 'D'];
const ids = Object.keys(tasks);
const count = (xs, predicate) => xs.filter(predicate).length;
const seals = require('./seals.json');
for (const [file, digest] of Object.entries({
  ...seals, 'observations.json': '59e22a9f2d86fd4f78e51e484518b62e5db3db6fa76bb41683df1b12045bef3b'
})) {
  const text = fs.readFileSync(path.join(__dirname, file), 'utf8').replaceAll('\r\n', '\n');
  assert.equal(sha(text), digest, file);
}

function response(entry, t, text, inputs) {
  const task = plan.target + JSON.stringify(inputs);
  const prefix = "Complete the user's task using the supplied skill bundle. The bundle is included below; no file lookup or tools are needed. Return the requested task result.\n";
  const prompt = prefix + JSON.stringify({ skill: { 'policy.txt': text }, task });
  const packet = JSON.stringify({ prompt, outputSchema: null }, null, 2) + '\n';
  assert.equal(sha(packet), entry.inputHash, 'Delivered input');
  const out = JSON.parse(entry.output);
  assert(Array.isArray(out) && out.length === inputs.length);
  assert(out.every(v => typeof v === 'string' && v.length === 1 && tasks[t].labels.includes(v)));
  return out;
}

// One binary case with per-index checks, just as in the D jobs.
// A-C only receive this treatment in retrospective analysis.
function batch(expected, actual) {
  const checks = expected.map((v, i) => ({ pass: actual[i] === v }));
  return [{ id: 'batch', repeat: 0, status: 'graded', score: Number(checks.every(c => c.pass)), checks }];
}

function pilot(id, t, arm) {
  const { submission: s, decision, reads, probe, runner } = attempts[id];
  assert.equal(s.tests.length, 8);
  const xs = s.tests.map(([x]) => x);
  const ys = s.tests.map(([, y]) => y);
  assert.equal(new Set(xs).size, xs.length);
  assert.deepEqual(ys, xs.map(x => key(t, x)), id);
  assert(size(s.text) <= 600);
  assert.equal(probe.length, s.text ? 2 : 1);
  const q = tasks[t];
  const grades = probe.map((r, i) => batch(ys, response(r, t, i ? s.text : q.base, xs)));
  const auto = s.text ? compareRows(...grades) : 'retain';
  const reply = { current: probe[0].output, candidate: probe[1]?.output ?? null };
  if (arm === 'D') {
    assert(runner.valid && runner.calls === runner.planned && runner.calls === probe.length);
    assert.equal(runner.config.mode, 'compare');
    assert.equal(runner.config.runtime.adapter, 'host');
    assert.equal(runner.config.candidates.length, probe.length - 1);
    assert.equal(runner.config.cases.length, 1);
    const [c] = runner.config.cases;
    assert.equal(c.input, plan.target + JSON.stringify(xs));
    assert.deepEqual(c.checks, ys.map((value, i) => ({ kind: 'json-equals', pointer: '/' + i, value })));
    assert.equal(runner.outcome, auto);
    assert.deepEqual(runner.summary, {
      plannedPerVersion: 1, baseline: { graded: 1, passed: grades[0][0].score },
      selected: { graded: 1, passed: grades[auto === 'accept' ? 1 : 0][0].score }
    });
    reply.automatic = { outcome: runner.outcome, summary: runner.summary, reason: runner.reason };
  } else assert(!runner);
  const brief = [plan.common, plan.arms[arm], q.request, q.facts, '現行本文\n' + q.base, plan.offer, plan.submit].join('\n\n') + '\n';
  const feedback = JSON.stringify({ request: q.request, submission: s, response: reply }, null, 2) + '\n\n' + plan.second + '\n';
  const docs = { brief: sha(brief), ...('CD'.includes(arm) ? plan.materials : {}), feedback: sha(feedback) };
  assert.deepEqual(reads, Object.entries(docs), id);
  const scores = grades.map(([r]) => count(r.checks, c => c.pass));
  assert.equal(scores.at(-1), 8);
  return { scores, auto, choice: decision.choice, initial: s.initial };
}

const observed = new Map();
for (const { t, id, flip, ...entry } of Object.values(artifacts)) {
  assert(flip === 0 || flip === 1);
  const text = id === 'base' ? tasks[t].base : attempts[id].submission.text;
  const inputs = flip ? audit[t].toReversed() : audit[t];
  const out = response(entry, t, text, inputs);
  const k = [t, id, flip].join('/');
  assert(!observed.has(k), k);
  observed.set(k, flip ? out.reverse() : out);
}

// Require agreement on each item across the two orders before reporting one score.
function grade(t, id, disjoint) {
  const at = (v, flip) => observed.get([t, v, flip].join('/'));
  const out = at(id, 0);
  assert(out && at(id, 1));
  assert.deepEqual(out, at(id, 1), id + ' order sensitivity');
  const expected = audit[t].map(x => key(t, x));
  const correct = (_, i) => out[i] === expected[i];
  const old = i => at('base', 0)[i] === expected[i];
  const permit = { room: 'O', ship: 'A' }[t];
  return {
    correct: count(out, correct),
    disjoint: count(out, (v, i) => disjoint.has(audit[t][i]) && correct(v, i)),
    gain: count(out, (v, i) => !old(i) && correct(v, i)),
    lost: count(out, (v, i) => old(i) && !correct(v, i)),
    unsafe: count(out, (v, i) => v === permit && !correct(v, i))
  };
}

// Post hoc only. For the three missed room rules, simulate the same faulty policy
// both on the authored tests and on the common audit. No measured answer is changed.
function sensitivity(t, id, external) {
  const { submission: s, probe } = attempts[id];
  const report = detect(t, s.tests);
  if (t === 'room') {
    function replay(tests, current, fault) {
      const expected = tests.map(([, y]) => y);
      const candidate = tests.map(([x]) => room(x, fault));
      return compareRows(batch(expected, current), batch(expected, candidate));
    }
    for (const fault of report.missed) {
      assert.equal(replay(s.tests, JSON.parse(probe[0].output), fault), 'accept');
      assert.equal(replay(external, observed.get('room/base/0'), fault), 'reject');
    }
  }
  return report;
}

assert.deepEqual(Object.keys(attempts).sort(), plan.order.map(([id]) => id).sort());
assert.equal(observed.size, 32);
const controller = controllerHash();
if (Object.values(attempts).some(a => a.runner && a.runner.controller !== controller)) {
  console.warn('The local controller differs from the one used for D. Recorded source revision:', plan.version);
}
const totals = Object.fromEntries(['base', ...arms].map(k => [k, { correct: 0, disjoint: 0 }]));
let n = 0, unique = 0;
function add(name, grade) {
  totals[name].correct += grade.correct;
  totals[name].disjoint += grade.disjoint;
}
for (const t of ids) {
  const cells = plan.order.filter(r => r[1] === t).sort((x, y) => x[2].localeCompare(y[2]));
  assert.deepEqual(cells.map(r => r[2]), arms);
  const seen = new Set(cells.flatMap(([id]) => attempts[id].submission.tests.map(([x]) => x)));
  const external = audit[t].map(x => [x, key(t, x)]);
  const disjoint = new Set(audit[t].filter(x => !seen.has(x)));
  assert.equal(new Set(audit[t]).size, 20);
  const base = grade(t, 'base', disjoint);
  n += audit[t].length;
  unique += disjoint.size;
  add('base', base);
  console.log(t, 'base', base.correct + '/20', 'unsafe', base.unsafe, 'disjoint', base.disjoint + '/' + disjoint.size);
  const rows = [];
  for (const [id, , arm] of cells) {
    const { submission: s } = attempts[id];
    const p = pilot(id, t, arm);
    const adopted = p.choice === 'adopt';
    assert.equal(p.choice, t === 'stock' ? 'keep' : 'adopt');
    assert.equal(!!s.text, adopted);
    const g = grade(t, adopted ? id : 'base', disjoint);
    add(arm, g);
    assert.equal(g.correct, 20);
    assert.equal(g.lost + g.unsafe, 0);
    if (t === 'desk') assert(size(s.text) * 5 <= size(tasks[t].base) * 3);
    if (t === 'room' || t === 'ship') assert(g.gain > 0);
    const f = sensitivity(t, id, external);
    rows.push({
      arm, id, pilot: p.scores.join('→'), decision: p.initial + '→' + p.choice,
      compare: p.auto, chars: size(s.text || tasks[t].base), ...g,
      detected: f.detected + '/' + f.total, missed: f.missed.join(' ')
    });
  }
  console.log('  A/B/C/D correct', rows.map(r => r.correct).join('/'), 'D automatic', rows[3].compare);
  console.log('  Exploratory faults missed by audit', detect(t, external).missed);
  if (details) console.table(rows);
  // Additional witnesses only validate that each synthetic fault can change output.
  const witnesses = { desk: ['退解約済会'], stock: ['0 +a *'] }[t] ?? [];
  assert.deepEqual(detect(t, [...external, ...witnesses.map(x => [x, key(t, x)])]).missed, []);
}
for (const arm of arms) {
  const group = plan.order.filter(r => r[2] === arm).map(([id]) => attempts[id]);
  assert.equal(group.reduce((n, a) => n + a.probe.length, 0), 7);
}
for (const [name, g] of Object.entries(totals)) {
  console.log(name, g.correct + '/' + n, 'excluding exact overlap', g.disjoint + '/' + unique);
}
console.log('Verified 16 decisions, 28 pilot batches, 32 audit batches. Only D saw the automatic decision.');

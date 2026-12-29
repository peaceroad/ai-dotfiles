// Pure replay. Re-run the selected suites against every nontrivial defect;
// search results below never feed into the selection of an H.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { sha, verify, better, valid } = require('./method.cjs');
const { panel, evaluate, available } = require('./engine.cjs');
const plan = require('./protocol.json');
const { H0 } = plan;
const records = require('./records.json');
for (const [name, h] of Object.entries({
  ...require('./seals.json'), 'records.json': '8b6007f6693850db86dda5922f7f0bb9d3866caecd8f3aecfbb635bec63a68a6'
})) {
  assert.equal(sha(fs.readFileSync(path.join(__dirname, name), 'utf8').replaceAll('\r\n', '\n')), h, name);
}
assert.deepEqual(Object.keys(records).sort(), plan.schedule.map(([id]) => id).sort());
const seen = new Set();
for (let i = 1; i <= 4; i++) {
  for (const part of i < 4 ? ['learn','select','confirm','audit'] : ['final']) {
    for (const task of panel(i, part)) {
      const text = JSON.stringify(task.rules);
      assert(!seen.has(text));
      seen.add(text);
    }
  }
}
assert.equal(seen.size, 200);

// Hold the other five weights fixed. This is room within one move, not
// the optimum across all possible methods. Never show it to workers.
function headroom(set, w, parent) {
  let gain = 0;
  for (let i = 0; i < w.length; i++) for (let v = 0; v <= 20; v++) {
    const alt = w.with(i, v);
    if (!alt.some(Boolean) || v === w[i]) continue;
    const next = evaluate(set, alt);
    if (better(parent, next)) gain = Math.max(gain, next.score - parent.score);
  }
  return gain;
}
const cache = new Map();
function test(round, part, w) {
  const id = [round, part, ...w].join('/');
  if (!cache.has(id)) cache.set(id, evaluate(panel(round, part), w, true));
  return cache.get(id);
}
// Per-table comparisons are descriptive. A fault operation is not a separate run.
function paired(round, part, wa, wb) {
  const deltas = panel(round, part).map(t => evaluate([t], wa).score - evaluate([t], wb).score);
  return [1, 0, -1].map(n => deltas.filter(x => Math.sign(x) === n).length).join('/');
}
const snapshots = [H0];
const local = [];
const trace = [], summary = [];
for (let round = 1; round <= 3; round++) {
  const current = snapshots.at(-1);
  const roles = {};
  for (const [id, role] of plan.schedule.slice(4 * (round - 1), 4 * round)) {
    const r = records[id];
    const { parent, status, next, select, confirm } = verify(round, role, current, r);
    const proposal = valid(r.submission) ? r.submission : parent;
    for (const [stage, stats] of [['select',select], ['confirm',confirm]]) {
      const a = test(round, stage, parent.w), b = test(round, stage, proposal.w);
      if (stats) assert.deepEqual(stats, { diff:b.score-a.score, drop:b.hits[1]-a.hits[1] });
    }
    const train = test(round, 'learn', parent.w);
    const p1 = test(round, 'learn', r.probe.w);
    const a = test(round, 'audit', parent.w);
    const b = test(round, 'audit', proposal.w);
    const diag = test(round, 'audit', r.probe.w);
    const delivered = test(round, 'audit', next.w);
    const result = {
      round, id, role, parent:a.score,
      probeTrain: p1.score - train.score, trainPass:better(train, p1),
      probeAudit:diag.score - a.score, probeDrop:diag.hits[1] - a.hits[1], auditPass:better(a, diag),
      room:headroom(panel(round, 'audit'), parent.w, a),
      select:select?.diff, confirm:confirm?.diff, selectDrop:select?.drop, confirmDrop:confirm?.drop,
      status, proposed:b.score,
      rawGain:b.score - a.score, drop:b.hits[1] - a.hits[1],
      output:delivered.score, guideChanged:parent.guide !== next.guide
    };
    trace.push(result);
    roles[role] = { result, next };
  }
  assert.deepEqual(Object.keys(roles).sort(), ['f','s','x','y']);
  snapshots.push(roles.s.next);
  local.push(roles.f.next);
  const { s, f, x, y } = roles;
  summary.push({
    round, possible:available(panel(round, 'audit')).score,
    frozen:f.result.parent, parent:s.result.parent, carry:s.result.output,
    fixedLocal:f.result.output, commonCarry:x.result.proposed, commonFixed:y.result.proposed,
    vsLocal:paired(round, 'audit', s.next.w, f.next.w), vsFrozen:paired(round, 'audit', s.next.w, H0.w)
  });
}

const finalSet = panel(4, 'final');
const final = [...snapshots, ...local].map(({ w }, i) => {
  const { score, hits } = test(4, 'final', w);
  return { version: i < 4 ? 'carry@' + i : 'local@' + (i-3), w:w.join(','), score, hits:hits.join('/') };
});
console.log('Audits on fresh tables, one panel per round');
console.table(summary);
const fields = ['possible', 'frozen', 'fixedLocal', 'carry'];
console.log('Totals', Object.fromEntries(fields.map(k => [k, summary.reduce((s, t) => s + t[k], 0)])));
console.log('Final panel, possible', available(finalSet));
console.table(final);
const last = snapshots.at(-1).w;
console.log('Final win/tie/loss vs local and frozen', paired(4, 'final', last, local.at(-1).w), paired(4, 'final', last, H0.w));
if (process.argv.includes('--details')) console.table(trace);
for (const role of 'sfxy') {
  const rows = trace.filter(t => t.role === role);
  console.log(role, 'probe improvements on train/audit, accepted, better raw successors',
    [rows.filter(t => t.trainPass), rows.filter(t => t.auditPass),
      rows.filter(t => t.status === 'accept'), rows.filter(t => t.rawGain > 0 && t.drop >= 0)].map(v => v.length));
}

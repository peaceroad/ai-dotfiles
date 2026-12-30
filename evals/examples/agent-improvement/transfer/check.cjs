// Recompute both the proposal and the outcome after the shared development gate.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { run, packet, verifySource, order } = require('./packet.cjs');
const { jobs } = require('./protocol.json');
const tasks = require('./tasks.json');
const results = require('./results.json');
const hash = s => createHash('sha256').update(s).digest('hex');
for (const [file, h] of Object.entries({
  ...require('./seals.json'), 'results.json': '438151cccb4c94f2abe26217658094b27a28db3cef0565a5755d7ee00cb90605'
})) {
  assert.equal(hash(fs.readFileSync(path.join(__dirname, file), 'utf8').replaceAll('\r\n', '\n')), h, file);
}
verifySource();
assert.deepEqual(Object.keys(results).sort(), jobs.map(j => j.id).sort());
const count = xs => xs.filter(Boolean).length;
const gain = (a, b) => count(a.map((ok, i) => !ok && b[i]));
// Exploratory diagnostic only. Reimplement the same matcher without the
// character ceiling, and check parity on every valid configuration.
function unlimited(rules) {
  const norm = s => s.normalize('NFKC').toLowerCase();
  return x => {
    const has = pattern => norm(pattern).split('|').some(s => s && norm(x).includes(s));
    return rules.find(([yes, no]) => has(yes) && !has(no))?.[2] ?? 'help';
  };
}
function score(k, item) {
  const { base, show, test } = tasks[k];
  assert.equal(new Set([...show, ...test].map(([x]) => x)).size, 36);
  let classify;
  if (item?.rules) {
    try {
      assert(item.rules.every(r => Array.isArray(r) && r.length === 3));
      classify = run(item.rules);
    } catch { /* An invalid proposal is ineligible. */ }
  }
  const valid = !!classify && item.why?.trim() && [...item.why].length <= 200 &&
    Array.isArray(item.probe) && item.probe.length === 2 && item.probe.every(x => typeof x === 'string');
  const before = run(base);
  const flags = (xs, f) => xs.map(([x, y]) => f(x) === y);
  const a = flags(show, before), b = flags(show, classify ?? before);
  const status = item?.rules === null ? 'keep' : !valid ? 'invalid' :
    gain(b, a) ? 'loss' : gain(a, b) ? 'adopt' : 'tie';
  const ref = flags(test, before), proposal = flags(test, classify ?? before);
  const out = status === 'adopt' ? proposal : ref;
  const length = item.rules?.reduce((s, [yes, no]) => s + [...(yes + no)].length, 0) ?? 0;
  const u = item.rules ? unlimited(item.rules) : before;
  const ua = flags(show, u), ub = flags(test, u);
  if (classify) {
    assert.deepEqual([ua, ub], [b, proposal]);
  }
  const relaxed = length > 340 && gain(a, ua) && !gain(ua, a) ? ub : out;
  return { status, length, relaxed: count(relaxed),
    shown: [count(a), classify ? count(b) : '—'].join('→'), base: count(ref),
    proposal: classify ? count(proposal) : null, delivered: count(out),
    gain: gain(ref, out), loss: gain(out, ref), out };
}
const rows = [];
for (const job of jobs) {
  const { reads, answer } = results[job.id];
  assert(reads.length && reads.every(h => h === hash(packet(job))), job.id);
  assert.equal(answer.length, 2);
  order(job).forEach((k, i) => rows.push({ ...job, task: k, ...score(k, answer[i]) }));
}
for (const row of rows) {
  const control = rows.find(x => x.arm === 'A' && x.task === row.task && x.reverse === row.reverse);
  row.extra = gain(control.out, row.out);
  row.missing = gain(row.out, control.out);
}
if (process.argv.includes('--details')) console.table(rows.map(({ out, phase, ...row }) => row));
for (const phase of ['service', 'machine']) {
  console.log(phase);
  for (const arm of 'ABCD') {
    const subset = rows.filter(r => r.phase === phase && r.arm === arm);
    assert.equal(subset.length, 4);
    const sum = (field, filter = () => true) => subset.filter(filter).reduce((s, r) => s + r[field], 0);
    const totals = ['base', 'delivered', 'gain', 'loss', 'extra', 'missing', 'relaxed']
      .map(f => f + '=' + sum(f));
    console.log(arm, subset.map(r => r.status).join('/'), [false, true].map(reverse =>
      sum('delivered', r => reverse === r.reverse)).join('/'), totals.join(' '));
  }
}

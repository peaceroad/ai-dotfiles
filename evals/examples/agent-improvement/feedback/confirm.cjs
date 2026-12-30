// The stricter rule was derived on the previous panels. No result from these
// new panels is fed back into construction.
const assert = require('node:assert/strict');
const { H1, outcome, set, digest } = require('./tables.cjs');
const { proposals } = require('./exchange.cjs');
const { compile, table } = require('../../../agent-eval-tools/agent-improve/full-trial/engine.cjs');

// A valid replacement must recover everything detected solely by the removed
// input. Among these replacements, maximize newly detected faults.
function filtered(t,base) {
  const counts = new Map();
  const probes = new Map(t.probes.map(p => [p.w,p.features.filter(f => f >= 6)]));
  for (const [w] of base) for (const f of probes.get(w)) counts.set(f,(counts.get(f) ?? 0)+1);
  const required = base.map(([w]) => probes.get(w).filter(f => counts.get(f) === 1));
  let best = base, gain = 0, first, eligible = 0;
  for (const p of t.probes) {
    if (base.some(([w]) => w === p.w)) continue;
    const features = probes.get(p.w);
    const added = features.filter(f => !counts.has(f)).length;
    if (!added) continue;
    for (const [i,needed] of required.entries()) {
      if (!needed.every(f => features.includes(f))) continue;
      eligible++;
      const key = digest([t.id,i,p.w].join('/'));
      if (added > gain || (added === gain && key < first)) {
        best = base.with(i,[p.w,p.y]);
        gain = added;
        first = key;
      }
    }
  }
  return { tests:best, gain, eligible };
}
function* doubles(t) {
  const active = t.rules.slice(0,5).map(([s]) =>
    [...s].flatMap((c,i) => c === '*' ? [] : [s.slice(0,i)+'*'+s.slice(i+1)]));
  for (let a=0;a<5;a++) for (let b=a+1;b<5;b++) {
    for (const x of active[a]) for (const y of active[b]) {
      const rules = t.rules.with(a,[x,String(a)]).with(b,[y,String(b)]);
      const changed = t.probes.filter(p => table(rules,p.w) !== p.y);
      if (changed.length) yield new Set(changed.map(p => p.w));
    }
  }
}
function confirm(block) {
  const r = { block,tables:0,eligible:0,changed:0,known:0,knownHits:0,added:0,lost:0,
    doubles:0,detected:0,extra:0,missed:0 };
  for (const t of set('holdout-exchange-'+block,96)) {
    const base = outcome(t,H1.w,true);
    const { tests,gain } = proposals(t,base,true).at(-1);
    const check = filtered(t,base.config);
    assert.deepEqual(tests,check.tests);
    assert.equal(gain,check.gain);
    r.tables++;
    r.eligible += check.eligible;
    if (gain) r.changed++;
    const before = compile('proof',base.config,t.rules);
    const after = compile('proof',tests,t.rules);
    assert.equal(after('normal'),'pass');
    const old = r.added;
    for (const f of t.faults) {
      const a = before(f) === 'reject', b = after(f) === 'reject';
      r.known++;
      if (a) r.knownHits++;
      if (a && !b) r.lost++;
      if (!a && b) r.added++;
    }
    assert.equal(r.added-old,gain);
    assert.equal(r.lost,0);
    for (const faults of doubles(t)) {
      const a = base.config.some(([x]) => faults.has(x));
      const b = tests.some(([x]) => faults.has(x));
      r.doubles++;
      if (a) r.detected++;
      if (a && !b) r.missed++;
      if (!a && b) r.extra++;
    }
  }
  return r;
}
module.exports = { confirm, doubles };

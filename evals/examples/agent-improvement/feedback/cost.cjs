const assert = require('node:assert/strict');
const { H1, set, outcome } = require('./tables.cjs');
const { compile, defect } = require('../../../agent-eval-tools/agent-improve/full-trial/engine.cjs');

function designs(t, base) {
  const remaining = base.map(([input]) => t.probes[parseInt(input,2)]);
  const found = new Set(), ordered = [];
  let reads = 0, useful = 0;
  while (remaining.length) {
    let best = -1, index;
    for (const [i,p] of remaining.entries()) {
      let gain = 0;
      for (const f of p.features) {
        reads++;
        if (f >= 6 && !found.has(f)) gain++;
      }
      if (gain > best) { best = gain; index = i; }
    }
    const [p] = remaining.splice(index,1);
    ordered.push([p.w,p.y]);
    if (best > 0) useful = ordered.length;
    for (const f of p.features) { reads++; found.add(f); }
  }
  return {
    original:{ tests:base }, reverse:{ tests:base.toReversed() }, fewer:{ tests:base.slice(0,-1) },
    ordered:{ tests:ordered, reads }, pruned:{ tests:ordered.slice(0,Math.max(1,useful)), reads }
  };
}

// The additional faults are never exposed to the ordering algorithm.
function* implementations(t) {
  for (const op of ['normal',...t.faults]) yield { op, route:defect(t.rules,op) };
  for (let i=1;i<=5;i++) {
    const rules = t.rules.toSpliced(i-1,1);
    for (let a=1;a<=5;a++) for (let b=a+1;b<=6;b++) {
      yield { op:null, route:defect(rules,'bit:'+a+':'+b) };
    }
  }
}
function measure(key,n) {
  const rows = {};
  for (const t of set('cost-'+key,n)) {
    const original = outcome(t,H1.w,true).config;
    const candidates = designs(t,original);
    const judge = compile('proof',original,t.rules);
    for (const [name,{ tests,reads }] of Object.entries(candidates)) {
      rows[name] ??= { name, chars:0, calls:0, reads:0, changes:0, missed:0, combined:0, evaluated:0 };
      rows[name].chars += JSON.stringify(tests).length;
      rows[name].reads += reads ?? 0;
    }
    for (const { op,route } of implementations(t)) {
      let target;
      for (const [name,{ tests }] of Object.entries(candidates)) {
        const row = rows[name];
        row.evaluated++;
        const reject = tests.some(([input,expected]) => {
          row.calls++;
          return route(input) !== expected;
        });
        if (name === 'original') {
          target = reject;
          if (op) assert.equal(target,judge(op) === 'reject');
        }
        if (target !== reject) {
          row.changes++;
          if (target) row.missed++;
          if (!op) row.combined++;
        }
        if (op === 'normal') assert(!reject);
      }
    }
  }
  const { original } = rows;
  for (const row of Object.values(rows)) {
    assert.equal(row.evaluated,original.evaluated);
    row.qualifies = row.changes === 0 && row.calls <= original.calls && row.chars <= original.chars
      && (row.calls < original.calls || row.chars < original.chars);
  }
  assert.equal(rows.ordered.changes,0);
  assert.equal(rows.reverse.changes,0);
  assert.equal(rows.pruned.changes,rows.pruned.combined);
  return rows;
}
function costs() {
  const selection = measure('selection',32), confirmation = measure('confirmation',32);
  const accepted = Object.keys(selection).filter(k => selection[k].qualifies && confirmation[k].qualifies);
  return { selection, confirmation, accepted, audit:measure('audit',96) };
}
module.exports = { costs, implementations };

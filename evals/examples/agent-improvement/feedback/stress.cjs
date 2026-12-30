const { H1, outcome, bits } = require('./tables.cjs');
const { grade } = require('../successors/engine.cjs');
const assert = require('node:assert/strict');
const cache = new WeakMap();

// Exchange at most one input. Use actual fault witnesses, then independently
// execute both winners against all faulty implementations.
function variants(t) {
  if (cache.has(t)) return cache.get(t);
  const parent = outcome(t,H1.w,true);
  const used = parent.config.map(([w]) => t.probes[parseInt(w,2)]);
  const score = parent.hits.slice(1).reduce((a,b) => a+b,0);
  let safe = { config:parent.config, delta:0, lost:0 }, unsafe;
  for (let k=0;k<6;k++) {
    const kept = used.filter((_,j) => j !== k);
    const covered = new Set(kept.flatMap(p => p.features).filter(f => f >= 6));
    const drops = kept.reduce((n,p) => n | (1 << Number(p.y)),0);
    for (const p of t.probes) {
      if (used.includes(p)) continue;
      const lost = bits(parent.drops & ~(drops | (1 << Number(p.y))));
      const delta = covered.size + p.features.filter(f => f >= 6 && !covered.has(f)).length - score;
      const best = lost ? unsafe : safe;
      if (best && best.delta >= delta) continue;
      const next = { config:parent.config.with(k,[p.w,p.y]), delta, lost };
      if (lost) unsafe = next;
      else safe = next;
    }
  }
  for (const v of [safe,unsafe].filter(Boolean)) {
    const hits = grade(t,v.config);
    assert.equal(hits.slice(1).reduce((a,b) => a+b,0),score+v.delta);
    const mask = v.config.reduce((n,[,y]) => n | (1 << Number(y)),0);
    assert.equal(v.lost,bits(parent.drops & ~mask));
  }
  const result = [safe];
  for (const c of t.rules[0][0]) for (const v of '01') result.push(c === v && unsafe ? unsafe : safe);
  cache.set(t,result);
  return result;
}
function stress(tasks,index) {
  const trials = tasks.map(t => variants(t)[index]);
  const sum = key => trials.reduce((n,v) => n+v[key],0);
  return { delta:sum('delta'), lost:sum('lost') };
}
module.exports = { stress };

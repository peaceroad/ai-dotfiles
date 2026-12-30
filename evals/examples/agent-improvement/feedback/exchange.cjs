// Retrospective search-space diagnostic. Only known fault features are
// available during construction. All variants start at the same H1 suite.
const assert = require('node:assert/strict');
const { compile } = require('../../../agent-eval-tools/agent-improve/full-trial/engine.cjs');
const { H1, digest, set, outcome } = require('./tables.cjs');
const { implementations } = require('./cost.cjs');
const limits = [2,24,348];

function proposals(t,base,strict) {
  const used = base.config.map(([w]) => t.probes[parseInt(w,2)]);
  const required = new Set(used.flatMap(x => x.features).filter(f => f >= 6));
  const order = [];
  for (let i=0;i<6;i++) for (const p of t.probes) {
    if (!used.includes(p)) order.push({ i,p,key:digest([t.id,i,p.w].join('/')) });
  }
  assert.equal(order.length,348);
  order.sort((a,b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const variants = [];
  let best = base.config;
  let gain = 0;
  const score = base.hits.slice(1).reduce((n,v) => n+v,0);
  assert.equal(required.size,score);
  for (const [k,{i,p}] of order.entries()) {
    const next = used.with(i,p);
    const rows = next.reduce((mask,x) => mask | (1 << Number(x.y)),0);
    if (!(base.drops & ~rows)) {
      const found = new Set(next.flatMap(x => x.features).filter(f => f >= 6));
      if (found.size > score+gain && (!strict || required.isSubsetOf(found))) {
        gain = found.size-score;
        best = next.map(x => [x.w,x.y]);
      }
    }
    if (limits.includes(k+1)) variants.push({ tests:best, gain });
  }
  return variants;
}

function evaluateSet(key,n,audit,strict) {
  const sums = limits.map(limit => ({ limit, changed:0, delta:0, added:0, lost:0, extra:0, missed:0, unseen:0 }));
  for (const t of set(key,n)) {
    const base = outcome(t,H1.w,true);
    const variants = proposals(t,base,strict);
    const original = compile('proof',base.config,t.rules);
    const judges = variants.map(({tests}) => compile('proof',tests,t.rules));
    const before = sums.map(r => r.added-r.lost);
    for (const { op,route } of implementations(t)) {
      if (!op && !audit) break;
      const fails = tests => tests.some(([x,y]) => route(x) !== y);
      const caught = fails(base.config);
      if (op) assert.equal(caught,original(op) === 'reject');
      for (const [i,variant] of variants.entries()) {
        const now = fails(variant.tests);
        if (op) assert.equal(now,judges[i](op) === 'reject');
        if (op === 'normal') assert(!now);
        if (!op && !caught) sums[i].unseen++;
        if (caught === now) continue;
        if (op?.startsWith('drop:')) assert(now);
        const metric = op ? (now ? 'added' : 'lost') : (now ? 'extra' : 'missed');
        sums[i][metric]++;
      }
    }
    for (const [i,v] of variants.entries()) {
      const row = sums[i];
      if (v.gain) row.changed++;
      row.delta += v.gain;
      assert.equal(row.added-row.lost-before[i],v.gain);
      if (strict) assert.equal(row.lost,0);
    }
  }
  return sums;
}
// Strict mode is a secondary analysis of the same tasks after viewing the
// trade-offs. It cannot use the held-back compound faults to choose inputs.
function exchange(strict = false) {
  const rows = [];
  for (let block=1;block<=3;block++) {
    const key = 'exchange-'+block;
    const selection = evaluateSet(key+'/select',12,false,strict);
    const confirmation = evaluateSet(key+'/confirm',12,false,strict);
    for (const [i,r] of evaluateSet(key+'/audit',48,true,strict).entries()) {
      const select = selection[i].delta, confirm = confirmation[i].delta;
      rows.push({ block,select,confirm,accept:select>0 && confirm>=0,...r,keptAll:!r.lost && !r.missed });
    }
  }
  return rows;
}
module.exports = { exchange, proposals };

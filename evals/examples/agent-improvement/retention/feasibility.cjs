// Offline feasibility check, deliberately outside the proposal budget. Each
// requirement is a bit mask of inputs that can satisfy it. Return a concrete
// witness, null after exhausting the tree, or undefined on truncation.
const assert = require('node:assert/strict');
const { compile,table } = require('../../../agent-eval-tools/agent-improve/full-trial/engine.cjs');
const { count } = require('./core.cjs');

function find(requirements,limit,remaining = 50000) {
  const minimal = [];
  const sorted = Array.from(new Set(requirements),mask => ({ mask,n:count(mask) }));
  sorted.sort((a,b) => a.n-b.n);
  for (const { mask } of sorted) {
    if (!mask) return null;
    if (!minimal.some(m => (m & mask) === m)) minimal.push(mask);
  }
  function visit(pending,left,picked) {
    if (--remaining < 0) return undefined;
    if (!pending.length) return picked;
    if (!left) return null;
    let used = 0n, necessary = 0;
    for (const mask of pending) {
      if (mask & used) continue;
      used |= mask;
      if (++necessary > left) return null;
    }
    // Every solution must use at least one witness of the first constraint.
    let options = pending[0];
    while (options) {
      const x = options & -options;
      options -= x;
      const result = visit(pending.filter(m => !(m & x)),left-1,picked | x);
      if (result !== null) return result;
    }
    return null;
  }
  return visit(minimal,limit,0n);
}
const bit = i => 1n << BigInt(i);
const cache = new WeakMap();
function environment(t,pairs) {
  if (cache.has(t)) return cache.get(t);
  const singles = t.faults.map(() => 0n);
  for (const [i,p] of t.probes.entries()) {
    for (const f of p.features.slice(1)) singles[f-6] |= bit(i);
  }
  const results = new Map();
  function solve(target,add) {
    const key = [target.single,target.pair,add].join('/');
    if (results.has(key)) return results.get(key);
    const requirements = [];
    let extra = 0n;
    for (const [i,mask] of singles.entries()) {
      if (target.single & bit(i)) requirements.push(mask);
      else extra |= mask;
    }
    for (const [i,mask] of pairs.entries()) if (target.pair & bit(i)) requirements.push(mask);
    if (add) requirements.push(extra);
    const found = find(requirements,6);
    const answer = found === undefined ? 'unknown' : found === null ? 'no' : 'yes';
    if (answer === 'yes') {
      let padded = found;
      for (let i=0;count(padded)<6;i++) padded |= bit(i);
      const tests = t.probes.filter((p,i) => bit(i) & padded).map(p => [p.w,p.y]);
      const run = compile('proof',tests,t.rules);
      assert.equal(run('normal'),'pass');
      let hits = 0n;
      for (const [i,f] of t.faults.entries()) if (run(f) === 'reject') hits |= bit(i);
      assert.equal(target.single & ~hits,0n);
      if (add) assert(hits & ~target.single);
      verifyPairs(t,tests,target.pair,pairs.length);
    }
    results.set(key,answer);
    return answer;
  }
  cache.set(t,solve);
  return solve;
}
// Rebuild the two omissions from their row and column positions, including
// the rule for skipping unobservable mutations.
function verifyPairs(t,tests,required,total) {
  let index = 0;
  const variants = t.rules.slice(0,5).map(([pattern,label]) => [...pattern].flatMap((v,i) =>
    v === '*' ? [] : [[[...pattern].with(i,'*').join(''),label]]));
  for (let a=0;a<5;a++) for (let b=a+1;b<5;b++) {
    for (const u of variants[a]) for (const v of variants[b]) {
      const rules = t.rules.with(a,u).with(b,v);
      if (!t.probes.some(p => table(rules,p.w) !== p.y)) continue;
      if (required & bit(index)) assert(tests.some(([x,y]) => table(rules,x) !== y));
      index++;
    }
  }
  assert.equal(index,total);
}
function counters() {
  return Object.fromEntries(['start','end','restore','beyond'].map(k => [k,{ yes:0,no:0,unknown:0 }]));
}
function inspect(result,t,witnesses,start,end,ever) {
  const test = environment(t,witnesses);
  result.start[test(start,true)]++;
  result.end[test(end,true)]++;
  // The endpoint itself witnesses restoration whenever nothing has been lost.
  const complete = end.single === ever.single && end.pair === ever.pair;
  const restore = complete ? 'yes' : test(ever,false);
  result.restore[restore]++;
  result.beyond[restore === 'no' ? 'no' : test(ever,true)]++;
}
function testOracle() {
  assert.equal(find([0n],6),null);
  assert.equal(find([1n],1,0),undefined);
  assert.equal(find([1n,2n,4n,8n],3),null);
  assert.equal(find([1n,3n,7n],1),1n);
  assert.equal(find([bit(63)],1),bit(63));
  let seed = 9;
  const sample = () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return BigInt(seed >>> 24);
  };
  const subsets = Array.from({ length:256 },(_,i) => BigInt(i));
  for (let i=0;i<160;i++) {
    const masks = Array.from({ length:1+i%11 },sample), limit = i%6;
    const exact = subsets.some(s => count(s) <= limit && masks.every(m => m & s));
    const result = find(masks,limit);
    assert.notEqual(result,undefined);
    assert.equal(result !== null,exact);
    if (exact) assert(count(result) <= limit && masks.every(m => m & result));
  }
}
module.exports = { counters,inspect,testOracle };

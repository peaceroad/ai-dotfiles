// Only offline replay imports this file. Both fault families are keyed by
// table and individual operation, never pooled across tables or generations.
const assert = require('node:assert/strict');
const { doubles } = require('../feedback/confirm.cjs');
const { prepare } = require('../search/language.cjs');
const { initial,count,panel,checked,accepted } = require('./core.cjs');
const { jobs } = require('./trial.cjs');
const { counters,inspect } = require('./feasibility.cjs');
const families = ['single','pair'];
const views = new WeakMap();

function observation(t) {
  if (views.has(t)) return views.get(t);
  const witnesses = Array.from(doubles(t),matches => {
    let bits = 0n;
    for (const w of matches) bits |= 1n << BigInt(parseInt(w,2));
    return bits;
  });
  const seen = new Map();
  function pairs(inputs) {
    if (!seen.has(inputs)) {
      let hits = 0n;
      for (const [i,mask] of witnesses.entries()) if (inputs & mask) hits |= 1n << BigInt(i);
      seen.set(inputs,hits);
    }
    return seen.get(inputs);
  }
  const { base,known } = prepare(t).constants;
  const h1 = { single:known,pair:pairs(base) };
  const score = source => {
    const { inputs,hits,cost,error } = checked(t,source,true);
    return { single:hits,pair:pairs(inputs),cost,error };
  };
  const view = { score,h1,witnesses,total:{ single:t.faults.length,pair:witnesses.length } };
  views.set(t,view);
  return view;
}
function difference(before,after) {
  return { added:count(after & ~before),lost:count(before & ~after) };
}
function audit(run,tables = panel(run.job.g,'audit')) {
  const { job:{ id,g,arm },state,source,decision } = run;
  const result = { id,g,arm,decision,added:0,lost:0,extra:0,missed:0,errors:0,parentErrors:0,
    oldCost:0,cost:0 };
  for (const t of tables) {
    const { score } = observation(t);
    const parent = score(state.source), candidate = score(source);
    const one = difference(parent.single,candidate.single);
    const two = difference(parent.pair,candidate.pair);
    result.added += one.added;
    result.lost += one.lost;
    result.extra += two.added;
    result.missed += two.lost;
    result.errors += Number(!!candidate.error);
    result.parentErrors += Number(!!parent.error);
    result.oldCost += parent.cost;
    result.cost += candidate.cost;
  }
  result.safe = result.added > 0 && !result.lost && !result.missed && !result.errors && !result.parentErrors;
  result.delivered = accepted(decision) && result.safe;
  result.regression = accepted(decision) && !!(result.lost || result.missed || result.errors);
  return result;
}

function counter() {
  return { total:0,h1:0,gain:0,h1Lost:0,added:0,lost:0,novel:0,restored:0,acquired:0,missing:0,
    overStart:0,belowStart:0 };
}
function track(v,total,h1,start,prev,ever,hits) {
  const after = ever | hits;
  v.total += total;
  v.h1 += count(h1);
  v.gain += count(hits & ~h1);
  v.h1Lost += count(h1 & ~hits);
  v.added += count(hits & ~prev);
  v.lost += count(prev & ~hits);
  v.novel += count(hits & ~ever);
  v.restored += count(hits & ever & ~prev);
  v.acquired += count(after & ~h1);
  v.missing += count(after & ~hits & ~h1);
  v.overStart += count(hits & ~start);
  v.belowStart += count(start & ~hits);
  return after;
}
function lineage(runs,arm,block,room) {
  const versions = [initial,...jobs.filter(j => j.arm === arm).map(j => runs[j.id].next.source)];
  assert.equal(versions.length,6);
  const rows = versions.map((_,g) => ({ arm,block,g,cost:0,errors:0,single:counter(),pair:counter() }));
  for (const t of panel(block,'final')) {
    const { h1,score,total,witnesses } = observation(t);
    const start = score(initial), ever = { ...h1 };
    let prev = h1;
    for (const [g,source] of versions.entries()) {
      const row = rows[g], now = score(source);
      row.cost += now.cost;
      row.errors += Number(!!now.error);
      for (const k of families) {
        ever[k] = track(row[k],total[k],h1[k],start[k],prev[k],ever[k],now[k]);
      }
      prev = now;
    }
    if (room) inspect(room,t,witnesses,start,prev,ever);
  }
  for (const [i,row] of rows.entries()) {
    for (const k of families) {
      const m = row[k];
      assert.equal(m.added,m.novel+m.restored);
      assert.equal(m.gain+m.missing,m.acquired);
      const balance = r => r[k].gain-r[k].h1Lost;
      assert.equal(balance(row)-balance(rows[0]),m.overStart-m.belowStart);
      if (i) assert.equal(balance(row)-balance(rows[i-1]),m.added-m.lost);
    }
  }
  return rows;
}
function combine(panels) {
  return panels[0].map(({ arm,g }) => {
    const parts = panels.map(rows => rows[g]);
    const sum = f => parts.reduce((n,r) => n+f(r),0);
    const combined = { arm,g,cost:sum(r => r.cost),errors:sum(r => r.errors) };
    for (const k of families) {
      combined[k] = counter();
      for (const field of Object.keys(combined[k])) combined[k][field] = sum(r => r[k][field]);
    }
    return combined;
  });
}
function verdict(series) {
  const transitions = series.slice(1);
  const last = series.at(-1);
  const intact = transitions.every(r => !r.single.lost && !r.pair.lost) && series.every(r => !r.errors);
  const net = last.single.overStart-last.single.belowStart;
  const steps = transitions.filter(r => r.single.added > r.single.lost).length;
  return { arm:last.arm,intact,net,steps,success:intact && net > 0,repeated:intact && steps >= 2 };
}
function evaluate({ rows,runs }) {
  const external = jobs.map(j => audit(runs[j.id]));
  const parts = {}, room = {}, final = [], decisions = [];
  for (const arm of 'ABCD') {
    room[arm] = counters();
    const panels = [1,2,3].map(block => lineage(runs,arm,block,room[arm]));
    parts[arm] = panels;
    const series = combine(panels);
    final.push(...series);
    decisions.push(verdict(series));
  }
  return { gates:rows,external,parts,final,decisions,room };
}
function overview(row) {
  const { arm,g,cost,errors,single:a,pair:b } = row;
  const pair = key => a[key]+'/'+b[key];
  return { arm,g,vsH1:pair('gain'),h1Lost:pair('h1Lost'),added:pair('added'),lost:pair('lost'),
    novel:pair('novel'),restored:pair('restored'),ever:pair('acquired'),missing:pair('missing'),
    overStart:pair('overStart'),belowStart:pair('belowStart'),cost,errors };
}
module.exports = { counter,track,verdict,evaluate,overview,observation,lineage,combine,audit };

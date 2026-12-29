const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {packet,parent,split} = require('./branches.cjs');
const plan = require('./protocol.json');
const {seals,records} = require('./results.json');
const original = require('../generations/protocol.json');
const recordedSource = require('../generations/recorded-source.cjs');
const previous = require('../generations/results.json').records;
const {build,evaluate,pools} = require('../generations/lineage.cjs');
const {main,summary,effects,contrast,fresh} = require('./score.cjs');
const hash = s=>createHash('sha256').update(s).digest('hex');
const read = f=>fs.readFileSync(path.join(__dirname,f),'utf8').replaceAll('\r\n','\n');
const details = process.argv.includes('--details');

for (const [f,digest] of Object.entries(plan.files)) {
  assert.equal(hash(recordedSource(f)),digest,f);
}
assert.deepEqual([plan,read('branches.cjs'),require('./new-subjects.json')].map(v=>hash(JSON.stringify(v))),seals);
const sources = Object.fromEntries(Object.entries(original.source.sha256).map(([k,h])=>[path.basename(k,'.md'),h]));
assert.equal(plan.order.length,48);
assert.equal(new Set(plan.order).size,48);
assert.deepEqual(Object.keys(records).sort(),[...plan.order].sort());
assert.equal(new Set(fresh.map(([x])=>x)).size,100);
const existing = new Set([...pools.desk.open.flat(),...pools.desk.gate.flat(),...pools.desk.audit,
  ...Object.values(previous).flatMap(r=>r.trials.flatMap(t=>t.tests))].map(([x])=>x));
assert(fresh.every(([x])=>!existing.has(x)));

function verifyReceipt(record, state, brief) {
  const names = ['brief'];
  if (state.mode==='skill') names.push('SKILL','experiments','measurement','improvement');
  assert.deepEqual([...new Set(record.reads)],names);
  const lookup = {brief:hash(brief),...sources};
  const delivery = record.reads.map(op=>({op,sha256:lookup[op]}));
  assert.equal(record.receipt,hash(JSON.stringify(delivery)));
}
let newTrials = 0, reusedTrials = 0;
for (const [id,branch,add,remove] of plan.paths) {
  for (const tag of [id+5,branch+5,add+5,remove+5]) {
    const info = split(tag);
    for (let n=info.slot>1?5:info.slot===1?2:1; n<=5; n++) {
      const name = tag.slice(0,-1)+n;
      const record = (info.slot===0?previous:records)[name];
      const state = parent(name,records);
      const {input,brief} = packet(name,records);
      const full = build(state).input;
      if (!info.notes) {
        for (const item of full.history) delete item.note;
      }
      assert.deepEqual(input,full);
      assert.equal(input.history.length,n-1);
      assert(input.history.every(h=>Object.hasOwn(h,'note')===info.notes));
      verifyReceipt(record,state,brief);
      const {trials,decision} = record;
      assert(trials.length && trials.length<=2 && ['keep','adopt'].includes(decision.choice));
      assert(Number.isInteger(decision.trial) && decision.trial>=1 && decision.trial<=trials.length);
      assert([...decision.note].length<=160 && decision.why.trim());
      if (decision.choice==='adopt') assert.notEqual(trials[decision.trial-1].config,null);
      if (info.slot===0) reusedTrials+=trials.length;
      else newTrials+=trials.length;
      for (const t of trials) {
        assert(t.tests.length<=10 && t.goal.trim());
        const run = rows=>evaluate(state.type,state.current,t.config ?? state.current,rows);
        const given = run([...input.earlier,...input.latest]), own = run(t.tests);
        if (details) console.log(name,'given and self-authored',given,own);
      }
    }
  }
  assert.deepEqual(parent(id+2,records),parent(branch+2,records));
  assert.deepEqual(parent(branch+5,records),parent(add+5,records));
  assert.deepEqual(parent(id+5,records),parent(remove+5,records));
}
console.log('Verified inputs and lineage',{newRuns:Object.keys(records).length,newTrials,reused:Object.keys(previous).length,reusedTrials});

const {series,paired} = main();
const keys = Object.keys(series).sort();
const values = i=>Object.fromEntries(keys.map(k=>[k,series[k].scores[i]]));
console.table(Array.from({length:6},(_,i)=>({step:i,...values(i),...effects(values(i))})));
console.table(keys.map(k=>{const {scores,...rest}=series[k];return {condition:k,...rest};}));
for (const p of paired) {
  const line = t=>({scores:t.scores,critical:t.critical,recurrence:t.recurrence,lostAtEnd:t.lostAtEnd});
  assert.deepEqual(p.without.scores.slice(0,2),p.withNotes.scores.slice(0,2));
  console.log(p.id, 'no notes',line(p.without),'notes',line(p.withNotes));
  if (details) console.log(JSON.stringify(p));
}
for (const filter of ['all','disjoint','fresh','fresh-disjoint']) {
  const result = summary(filter), {pairs,sets} = result;
  console.log(filter,sets.desk.length,sets.routing.length,result.scores,result.effects);
  if (filter==='all') {
    for (const k of keys) assert(Math.abs(result.scores[k]-values(5)[k])<1e-9);
    console.table(pairs.map(p=>({id:p.id,prior:p.prior,mode:p.mode,
      no:p.no.active.after,yes:p.yes.active.after,diff:p.diff,
      outcomeNo:p.no.outcome,outcomeYes:p.yes.outcome})));
    if (details) console.log(JSON.stringify(pairs));
  }
  console.log('Matched round 5',contrast(pairs));
  for (const prior of [false,true]) {
    const rows = pairs.filter(p=>p.prior===prior);
    console.log('Parent with prior notes',prior,contrast(rows));
  }
  for (const mode of ['plain','skill']) console.log(mode,contrast(pairs.filter(p=>p.mode===mode)));
}

// The participant corrected a count in ray3. Never change its submitted why or packet.
const {input} = packet('ray3',records);
const chosen = records.ray3.trials[records.ray3.decision.trial-1];
const stops = rows=>rows.filter(([,y])=>y==='stop');
const supplied = stops([...input.earlier,...input.latest]), extra = stops(chosen.tests);
assert.deepEqual([supplied.length,extra.length],[6,2]);
assert.equal(evaluate('desk',input.current,chosen.config,[...supplied,...extra]).after,8);

// Descriptive check on identical first-generation parents only.
// Exact mentions cannot detect paraphrases or establish that a note caused a result.
function submitted(r) {
  return new Set(r.trials.flatMap(t=>t.tests.map(([x])=>x)));
}
const copied = [];
for (const [id,branch] of plan.paths) {
  const note = previous[id+1].decision.note;
  const withNotes = submitted(previous[id+2]);
  const without = submitted(records[branch+2]);
  const {earlier,latest} = packet(branch+2,records).input;
  const provided = new Set([...earlier,...latest].map(([x])=>x));
  const union = new Set([...withNotes,...without]);
  for (const x of union) {
    if ([...x].length>=5 && !provided.has(x) && note.includes(x)) {
      copied.push({id,x,withNotes:withNotes.has(x),without:without.has(x)});
    }
  }
}
console.table(copied);

// Cross-check the published counts through both the trajectory and matched-parent scorers.
assert.deepEqual(paired.map(r=>r.without.scores.at(-1)),[78,77,796,824,84,80,824,824]);
assert.deepEqual(paired.map(r=>r.diff[5]),[1,1,0,0,1,0,0,0]);
assert.equal(copied.length,7);
assert(copied.every(r=>r.withNotes && !r.without));
const primary = summary('all');
assert.deepEqual(contrast(primary.pairs).winTieLoss,[4,11,1]);
assert.equal(primary.effects.notes,0.375);
assert.deepEqual(contrast(primary.pairs.filter(p=>!p.prior)).winTieLoss,[2,6,0]);
const check = summary('fresh');
assert.equal(check.effects.notes,1.125);
assert.deepEqual(contrast(check.pairs).winTieLoss,[7,9,0]);
for (const source of [primary,check]) {
  for (const mode of ['plain','skill']) {
    const shop = source.pairs.filter(p=>p.type==='desk' && p.mode===mode);
    const without = shop.filter(p=>!p.prior).map(p=>p.no.active.after);
    const noted = shop.filter(p=>p.prior).map(p=>p.yes.active.after);
    console.log(source===check?'New shop':'Original shop',mode,{without,noted});
  }
}

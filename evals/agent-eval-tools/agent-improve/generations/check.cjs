const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {summarize} = require('./score.cjs');
const {start,build,advance,pools,oracle,evaluate,chunks} = require('./lineage.cjs');
const component = require('./component.cjs');
const plan = require('./protocol.json');
const {seals,records} = require('./results.json');
const hash = s=>createHash('sha256').update(s).digest('hex');
const read = f=>fs.readFileSync(path.join(__dirname,f),'utf8').replaceAll('\r\n','\n');
const source = Object.fromEntries(Object.entries(plan.source.sha256).map(([name,h])=>[path.basename(name,'.md'),h]));
const frozen = [plan,require('./subjects.json'),read('lineage.cjs'),read('job.cjs'),read('component.cjs'),
  read('../full-trial/engine.cjs'),require('../full-trial/tasks.json'),require('../full-trial/external.json').desk];
assert.deepEqual(frozen.map(s=>hash(JSON.stringify(s))),seals);

// Validate both controls and both sides of the approval boundary.
const complete = [["10********","rights"],["****1*10**","edit"],["******101*","edit"],["**10******","lang"],["****10****","edit"],["******10**","review"],["********10","review"],["**********","ready"]];
const rule = component('routing',complete);
const allRows = type=>[...pools[type].open.flat(),...pools[type].gate.flat(),...pools[type].audit];
for (const type of Object.keys(pools)) {
  const rows = allRows(type);
  assert.equal(rows.length,type==='desk'?200:1024);
  assert.equal(new Set(rows.map(([x])=>x)).size,rows.length);
}
for (const [x,y] of allRows('routing')) {
  assert.equal(rule(x),y);
  assert.equal(oracle(x),y);
}
assert.equal(evaluate('desk',start('lake').current,[],pools.desk.audit).before,31);
assert.equal(evaluate('routing',start('moss').current,complete,pools.routing.audit).before,538);
assert.throws(()=>component('routing',[]));
assert.throws(()=>component('desk',[['x'.repeat(341),'','stop']]));
const probe = (state,config,choice='adopt')=>advance(state,{trials:[{config}],decision:{trial:1,choice,note:'probe'}});
const base = start('moss');
assert.equal(probe(base,complete).history[0].outcome,'applied');
assert.equal(probe(base,base.current).history[0].outcome,'blocked-score');
assert.equal(probe(base,complete,'keep').history[0].outcome,'keep');
const lost = probe(base,complete.slice(1));
assert(lost.history[0].gate.after > lost.history[0].gate.before);
assert.equal(lost.history[0].outcome,'blocked-critical');
assert.deepEqual(lost.current,base.current);
assert.equal(chunks(start('lake'),'open')[0],pools.desk.open[0]);
assert.equal(chunks(start('hill'),'open')[0],pools.desk.open[4]);

const reads = {plain:0,skill:0};
const seen = new Set();
const detailed = process.argv.includes('--details');
for (const [id,type,mode] of plan.paths) {
  let s = start(id);
  for (let i=1;i<=plan.generations;i++) {
    const tag = id+i, record = records[tag];
    assert(record,tag);
    const {brief,input} = build(s);
    const lookup = {brief:hash(brief),...source};
    const sequence = ['brief'];
    if (mode==='skill') sequence.push('SKILL','experiments','measurement','improvement');
    assert.deepEqual([...new Set(record.reads)],sequence);
    assert.equal(record.receipt,hash(JSON.stringify(record.reads.map(op=>({op,sha256:lookup[op]})))),tag);
    reads[mode] += record.reads.length;
    seen.add(tag);
    const {trials,decision} = record;
    assert(trials.length && trials.length<=2);
    assert(['keep','adopt'].includes(decision.choice) && [...decision.note].length<=160);
    assert(Number.isInteger(decision.trial) && decision.trial>=1 && decision.trial<=trials.length);
    if (decision.choice==='adopt') assert.notEqual(trials[decision.trial-1].config,null);
    for (const t of trials) {
      assert(t.tests.length<=10 && t.goal.trim());
      const config = t.config ?? s.current;
      const development = evaluate(type,s.current,config,[...input.earlier,...input.latest]);
      const authored = evaluate(type,s.current,config,t.tests);
      if (detailed) console.log(tag,'observed development and submitted expectations',development,authored);
    }
    s = advance(s,record);
  }
}
assert.deepEqual(Object.keys(records).sort(),[...seen].sort());
console.log('Completed and checked',seen.size,'assignments. Receipt counts',reads);


const labels = ['all','fresh','disjoint'];
for (const key of labels) {
  const {paths,means} = summarize(records,key);
  const out = paths.map(({id,type,mode,order,scores,audit,critical,everLost,lostAtEnd,recurrence})=>({
    id,type,mode,order,n:audit.n,scores:scores.join(' '),critical,everLost,lostAtEnd,recurrence
  }));
  console.log(key);
  console.table(out);
  console.log('Percentage points, skill minus plain',means.skill.scores.map((v,i)=>v-means.plain.scores[i]));
  if (key==='all') {
    const expected = {
      lake:[31,75,75,75,75,79], reed:[31,72,70,73,73,78],
      moss:[538,765,765,765,796,796], vale:[538,786,794,794,824,824],
      tide:[31,78,82,84,86,85], hill:[31,78,78,78,80,80],
      sand:[538,782,782,800,800,824], mint:[538,782,782,800,800,824]
    };
    for (const p of paths) assert.deepEqual(p.scores,expected[p.id]);
    assert.deepEqual(paths.map(p=>p.recurrence),[0,2,0,11,1,1,0,0]);
    assert.deepEqual(paths.map(p=>p.critical),[3,1,0,0,1,3,0,0]);
    assert.deepEqual(paths.map(p=>p.lostAtEnd),[4,9,4,0,5,5,0,0]);
    for (const mode of ['plain','skill']) {
      const steps = paths.filter(p=>p.mode===mode).flatMap(p=>p.steps);
      for (const outcome of ['applied','blocked-score']) {
        const chosen = steps.filter(s=>s.outcome===outcome);
        const delta = chosen.map(s=>Math.sign(s.nominated.after-s.nominated.before));
        console.log(mode,outcome,'external gains / ties / losses',
          [1,0,-1].map(n=>delta.filter(d=>d===n).length));
      }
    }
    console.log(means);
    for (const p of paths) {
      if (detailed) console.log(p.id,JSON.stringify(p.steps));
      const key = p.mode + ':' + p.type;
      console.log(key,p.order,p.steps.map(s=>s.outcome).join(' '));
    }
  }
}

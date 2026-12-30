const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const plan = require('./protocol.json');
const tasks = require('./tasks.json');
const data = require('./external.json');
const {bits, desk, lists, select, valid, faults, history, unpack, route} = require('./external.cjs');
const {grade, signature, evaluate} = require('./grade.cjs');
const {compile, table} = require('./engine.cjs');
const {runs, seals, relays} = require('./results.json');
const digest = s => crypto.createHash('sha256').update(s).digest('hex');
const bytes = f => fs.readFileSync(path.join(__dirname, f));
const byId = [...plan.order,...plan.textOrder];
const types = Object.keys(tasks);
const refs = Object.fromEntries(Object.entries(plan.source.sha256).map(([k,h]) => [path.basename(k,'.md'), h]));
assert.deepEqual([plan, 'engine.cjs', 'job.cjs', tasks, 'external.cjs', data].map(x =>
  digest(JSON.stringify(typeof x === 'string' ? bytes(x).toString() : x))), seals);
assert.deepEqual(Object.keys(runs).sort(), byId.map(([id]) => id).sort());
assert.equal(new Set(desk.map(([s])=>s)).size,50);
assert.equal(new Set(lists.map(JSON.stringify)).size,600);
for (const rows of lists) {
  assert(rows.length >= 2 && rows.length <= 6);
  const pick = select(rows);
  assert(valid(rows[pick-1]));
  const weights = [36,36,12,12,6,1];
  const points = rows.map(r=>r.reduce((n,v,i)=>n+v*weights[i],0));
  assert.equal(pick,points.indexOf(Math.max(...points))+1);
}
assert.deepEqual(data.editor.map(history),data.handKey.map(unpack));
assert.deepEqual(bits.map(route),bits.map(s=>table(tasks.route.base,s)));
assert.equal(faults.singles.length,62);
assert.equal(faults.doubles.length,465);
const uniqueOutputs = new Set([...faults.singles,...faults.doubles].map(({f})=>bits.map(f).join()));
assert.equal(uniqueOutputs.size,527);
assert(!uniqueOutputs.has(bits.map(x=>table(tasks.proof.rules,x)).join()));
assert.equal(evaluate('proof',tasks.proof.base).correct,46);
assert.equal(evaluate('proof',tasks.proof.base).compound.correct,464);
const invalid = tasks.proof.base.map(([x])=>[x,'invalid']);
assert.equal(evaluate('proof',invalid).correct,0);
assert.equal(evaluate('desk',[]).correct,10);
assert.equal(evaluate('finder',tasks.finder.base).ineligible[0],41);
assert.equal(evaluate('finder',tasks.finder.base).correct,497);
assert.equal(evaluate('desk',tasks.desk.base).correct,16);

function inScope(type, x) {
  if (type === 'finder') return x.length >= 2 && x.length <= 6 && x.some(valid) &&
    x.every(r=>r.length===6 && r.slice(0,5).every(n=>n===0||n===1) && Number.isInteger(r[5]) && r[5]>=0 && r[5]<=5);
  if (type === 'route') return /^[01]{6}$/.test(x);
  return true;
}
const consumed = new Set();
function relay(name, text, lines) {
  const packet = [plan.envelope,text,JSON.stringify(lines)].join('\n\n')+'\n';
  const {sha256,answers} = relays[name];
  consumed.add(name);
  assert.equal(digest(packet),sha256,name);
  assert.equal(answers.length,lines.length);
  assert(answers.every(s=>s === '-' || /^[?!+][A-Z]$/.test(s)));
  return answers.map(unpack);
}
function external(id,text) {
  const lines = data.editor;
  return relay(id+'x0',text,lines).concat(relay(id+'x1',text,[...lines].reverse()).reverse());
}
const original = external('base',tasks.editor.base);
const totals = {};
const all = {};
const details = process.argv.includes('--details');
for (const type of types) {
  const task = tasks[type];
  const group = byId.filter(row=>row[1] === type);
  const editorial = type === 'editor';
  const excluded = new Set(group.flatMap(([id])=>runs[id].trials.flatMap(t=>t.tests.map(([x])=>signature(type,x)))));
  const tally = {plain:[], skill:[]};
  const dev = [];
  for (const [id,,mode] of group) {
    const entry = runs[id], {trials, decision} = entry;
    const body = editorial ? plan.editor+'\n共通の案内\n'+plan.envelope : plan.config;
    const brief = [plan.common,plan.method[mode],plan.controls,body,JSON.stringify(task,null,2)].join('\n\n')+'\n';
    const names = mode === 'plain' ? ['brief'] : ['brief','SKILL','experiments','measurement','improvement'];
    const expected = {brief:digest(brief),...refs};
    assert.deepEqual([...new Set(entry.reads)],names,id);
    assert(entry.reads.every(op=>expected[op]));
    assert.equal(entry.receipt,digest(JSON.stringify(entry.reads.map(op=>({op,sha256:expected[op]})))),id);
    assert(trials.length && trials.length <= (editorial ? 1 : 3));
    assert(Number.isInteger(decision.trial) && decision.trial > 0 && decision.trial <= trials.length);
    assert(['adopt','keep'].includes(decision.choice));
    if (decision.choice === 'adopt') assert(trials[decision.trial-1].config !== null);
    let outputs;
    for (const trial of trials) {
      const {tests,config} = trial;
      assert(tests.length && tests.length <= (editorial ? 12 : 24));
      if (editorial) {
        const lines = tests.map(([s])=>s);
        assert([...config].length <= 180);
        const score = answers=>answers.filter((y,i)=>JSON.stringify(y)===JSON.stringify(tests[i][1])).length;
        dev.push({id, n:tests.length, before:score(relay(id+'d0',task.base,lines)), after:score(relay(id+'d1',config,lines))});
        outputs = {base:original, next:external(id,config)};
      } else {
        const baseline = compile(type,task.base,task.rules);
        const proposal = compile(type,config ?? task.base,task.rules);
        const inside = tests.filter(([x])=>inScope(type,x));
        const count = fn => inside.filter(([x,y])=>fn(x) === y).length;
        dev.push({id, n:inside.length, outside:tests.length-inside.length, before:count(baseline), after:count(proposal)});
      }
    }
    const result = grade(type, entry, outputs, excluded);
    tally[mode].push(result);
    all[id] = result;
    if (details) console.log(id,JSON.stringify(result));
  }
  if (details) console.log('Self-designed trials (expectations as submitted)',dev);
  assert.equal(tally.plain.length,2);
  assert.equal(tally.skill.length,2);
  const modeScore = side=>side.reduce((sum,x)=>sum + x.selected.correct,0)/2;
  const {n,baseline} = tally.plain[0].selected;
  totals[type] = {n,baseline,plain:modeScore(tally.plain),skill:modeScore(tally.skill)};
}
assert.deepEqual([...consumed].sort(),Object.keys(relays).sort());
// Fingerprint the screened evidence and check the published numerator for each run.
assert.equal(digest(JSON.stringify({runs,relays})), 'f72b0d6be8d1b6d02ef48981934381584f3f9588b0083ff9b3d25c3314c8e014');
assert.deepEqual(byId.map(([id])=>all[id].selected.correct),
  [44,42,573,577,52,52,64,64,64,64,52,52,577,573,42,43,48,48,48,48]);
assert.deepEqual(byId.map(([id])=>all[id].selected.losses),
  [2,2,0,1,0,0,0,0,0,0,0,0,1,0,2,2,0,0,0,0]);
assert.deepEqual([all.cherry,all.wheat,all.beech,all.shale].map(r=>r.selected.compound.correct),
  [465,465,464,465]);
assert.equal(all.wood.selected.baseline,36);
console.table(totals);
const means = key=>types.reduce((a,t)=>a+totals[t][key]/totals[t].n,0)*100/types.length;
const diff = means('skill')-means('plain');
console.log('Equal-weight percentages', {baseline:means('baseline'),plain:means('plain'),skill:means('skill'),difference:diff});
for (const mode of ['plain','skill']) {
  const chosen = byId.filter(row=>row[2] === mode).map(([id])=>all[id]);
  const sum = fn=>chosen.filter(fn).length;
  console.log(mode,{improved:sum(r=>r.selected.correct>r.selected.baseline),
    improvedWithoutLoss:sum(r=>r.selected.gains && !r.selected.losses),
    withLoss:sum(r=>r.selected.losses), retained:sum(r=>r.choice==='keep')});
}

// Secondary feasibility check, not used to change the fixed scoring pools.
function bestDetection(bits, rules, table, faults, retain = []) {
  const sets = bits.map(x => faults.singles.reduce((m,{f},i) =>
    f(x) !== table(rules,x) ? m | (1n<<BigInt(i)) : m, 0n));
  const count = x => {
    let n = 0;
    for (; x; x &= x-1n) n++;
    return n;
  };
  const masks = [...new Set(sets)].filter(m=>!sets.some(n=>n!==m && (m|n) === n))
    .sort((a,b)=>count(b)-count(a));
  const possible = Array(masks.length+1).fill(0n);
  for (let i=masks.length-1; i>=0; --i) possible[i] = possible[i+1] | masks[i];
  const required = retain.reduce((m,[x])=>m | sets[bits.indexOf(x)],0n);
  let best = 0;
  function search(covered, start, remaining) {
    const union = covered | possible[start];
    if ((union & required) !== required || count(union) <= best) return;
    if (!remaining || start === masks.length) {
      if ((covered & required) === required) best = Math.max(best,count(covered));
      return;
    }
    for (let i=start; i<masks.length; ++i) {
      const union = covered | masks[i];
      if (covered !== union) search(union, i+1, remaining-1);
    }
  }
  search(0n,0,6);
  return best;
}

// Secondary robustness check on the complete two-item domain, without sampling.
function pairs(config) {
  const rows = bits.slice(0,32).flatMap(s=>Array.from({length:6},(_,i)=>[...s.slice(1)].map(Number).concat(i)));
  const base = compile('finder',tasks.finder.base);
  const next = compile('finder',config);
  const counts = {n:0, baseline:0, correct:0, gains:0, losses:0, ineligible:0, match:0, current:0, remaining:0};
  for (const a of rows) for (const b of rows) {
    if (!valid(a) && !valid(b)) continue;
    const input = [a,b], actual = next(input), wanted = select(input);
    const r = input[actual-1], t = input[wanted-1];
    const before = base(input) === wanted, after = actual === wanted;
    counts.n++;
    counts.baseline += before;
    counts.correct += after;
    counts.gains += !before && after;
    counts.losses += before && !after;
    if (after) continue;
    if (!valid(r)) counts.ineligible++;
    else if (r[2]+r[3] < t[2]+t[3]) counts.match++;
    else if (r[4]<t[4]) counts.current++;
    else counts.remaining++;
  }
  return counts;
}


if (details) {
  const maximum = bestDetection(bits,tasks.proof.rules,table,faults);
  assert.equal(maximum,57);
  const retained = bestDetection(bits,tasks.proof.rules,table,faults,tasks.proof.base);
  assert.equal(retained,52);
  console.log('Maximum single fault detection at six checks', {maximum,retained});
  for (const [id,type] of byId) {
    const {trials,decision} = runs[id];
    const config = decision.choice === 'keep' ? tasks[type].base : trials[decision.trial-1].config;
    if (type === 'desk') {
      const candidate = compile(type,config);
      const base = compile(type,tasks[type].base);
      const missed = desk.filter(([s,y])=>candidate(s)!==y).map(([s,y])=>[s,y,base(s),candidate(s)]);
      console.log(id,'misses [subject, wanted, old, new]',missed);
    }
    if (type === 'finder') {
      const [a,b,c,d,e,f] = config;
      const margin = Math.min(a,b)-c-d-e-5*f;
      console.log(id,'weights and minimum eligibility margin',config,margin,'all pairs',pairs(config));
    }
    if (type === 'proof') {
      const classify = tests => faults.singles.filter(({f})=>tests.some(([x,y])=>f(x)!==y)).map(t=>t.name);
      const before = classify(tasks.proof.base), after = classify(config);
      const misses = faults.doubles.filter(({f})=>!config.some(([x,y])=>f(x)!==y));
      console.log(id,'lost',before.filter(s=>!after.includes(s)),'gained',after.filter(s=>!before.includes(s)),
        'compound misses',misses.map(t=>t.name));
    }
  }
}

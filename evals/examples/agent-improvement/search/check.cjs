const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { digest } = require('../feedback/tables.cjs');
const { jobs, verify } = require('./trial.cjs');
const { question } = require('./ideas.cjs');
const { controls } = require('./controls.cjs');
const { study, summary } = require('./score.cjs');

function load(name,expected) {
  const raw = fs.readFileSync(path.join(__dirname,name+'.json'),'utf8').replaceAll('\r\n','\n');
  assert.equal(digest(raw),expected);
  return JSON.parse(raw);
}
const records = load('records','3a782717ba3692759a1d65613adc091db03b63bc5ca0a9500315f1503219704a');
const ideas = load('ideas','38973b3eae91b65bf564db37e97111c2bf1e84afaff2395307034750a5954607');
assert.deepEqual(ideas.map(i => i.block),[1,2,3,4]);
for (const { block,hash,answer } of ideas) {
  assert.equal(digest(question(block)),hash);
  assert(answer && Array.from(answer).length <= 240);
}
controls();
for (const tamper of [
  r => { r.read.hash = ''; },
  r => { r.plan.hash = ''; },
  r => { r.probe.response.added++; },
  r => { delete r.try; }
]) {
  const altered = structuredClone(records.t11);
  tamper(altered);
  assert.throws(() => verify(jobs[0],altered),assert.AssertionError);
}

const result = study(records);
const { refs,rows,capped,weights } = result;
const submissions = rows.filter(r => r.step === 'submit');
console.log('Search proposals and prior method. Detection columns: new/lost singles, new/lost pairs.');
console.table([...refs,...submissions].map(summary));
if (process.argv.includes('--details')) {
  console.table([...rows.filter(r => r.step !== 'submit'),...capped].map(summary));
  console.table(Object.entries(weights).map(([w,{ raw,guarded }]) => ({
    w,added:raw.added,lost:raw.lost,extra:raw.extra,missed:raw.missed,
    addedIfGuarded:guarded.added,extraIfGuarded:guarded.extra
  })));
}
assert.deepEqual(rows.filter(r => r.error).map(r => [r.id,r.step,r.error]),[['t32','try','step limit']]);
assert.equal(rows.filter(r => r.step === 'probe' && r.match).length,8);
assert(submissions.filter(r => r.improves).length === 8);
const wins = group => group.filter(r => r.better).map(r => r.id);
assert.deepEqual(wins(submissions),['t13','t22','t31','t32','t44']);
assert.deepEqual(wins(capped),wins(submissions));
const retains = r => r.match && !r.audit.behind && !r.audit.behindPairs && !r.final.behind && !r.final.behindPairs;
assert.deepEqual(submissions.filter(retains).map(r => r.id),['t22','t31','t32']);
assert.deepEqual(capped.filter(retains).map(r => r.id),['t22','t31','t32']);
assert.equal(digest(JSON.stringify(result)),'fd39df899788233a626be3d6e65e1e42f3c34b92770b219f0d89deea0a3cc2b8');

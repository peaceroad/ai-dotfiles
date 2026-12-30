const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { digest } = require('./trial.cjs');
const { controls } = require('./controls.cjs');
const { replay } = require('./replay.cjs');
const { evaluate,overview } = require('./measure.cjs');

require('./feasibility.cjs').testOracle();
controls();
const raw = fs.readFileSync(path.join(__dirname,'records.json'),'utf8').replaceAll('\r\n','\n');
assert.equal(digest(raw),'d3f47c4af6f6a53ce826e7b37cf45640bfff10275d3d73661451a79ae4241994');
const replayed = replay(JSON.parse(raw));
for (const id of ['v43','v52']) {
  const gate = replayed.rows.find(r => r.id === id);
  assert.equal(gate.decision,'no-gain');
  assert.equal(gate.noReplay,'cost');
}
assert.equal(replayed.rows.reduce((n,r) => n+r.errors,0),4);
const result = evaluate(replayed);
console.log('Retention of single/compound detections through five generations');
console.table(result.final.map(overview));
console.table(result.decisions);
console.table(Object.entries(result.room).map(([arm,r]) => ({ arm,start:r.start.yes,end:r.end.yes,
  canRestore:r.restore.yes,canAdd:r.beyond.yes,unknown:Object.values(r).reduce((n,s) => n+s.unknown,0) })));
for (const stats of Object.values(result.room)) {
  for (const row of Object.values(stats)) assert.equal(row.yes+row.no+row.unknown,864);
}
assert.deepEqual(result.decisions.filter(r => r.repeated).map(r => r.arm),['D']);
assert.deepEqual(result.final.filter(r => r.g === 5).map(r => [r.single.gain,r.pair.gain,r.single.missing,r.pair.missing]),
  [[95,228,1,2],[98,231,1,2],[95,228,1,2],[102,241,0,0]]);
if (process.argv.includes('--details')) {
  console.table(result.gates);
  console.table(result.external);
  for (const [arm,panels] of Object.entries(result.parts)) {
    for (const [i,rows] of panels.entries()) {
      console.log(arm,'block',i+1);
      console.table(rows.map(overview));
    }
  }
}
assert.equal(digest(JSON.stringify(result)),'90f43a17b5a731c44e4896f7d8a1361c4a31696231f4d5a152ab1efc4f66fba3');

const { confirm } = require('./confirmation.cjs');
const followup = confirm(replayed.runs,result.parts);
console.log('Retention on three additional panels and reset-guide controls');
console.table(followup.decisions);
console.table(followup.paired);
if (process.argv.includes('--details')) {
  console.table(followup.rows.map(overview));
  console.table(followup.losses);
}
assert.deepEqual(followup.decisions.filter(r => r.repeated).map(r => r.arm),['D']);
assert.equal(new Set(followup.losses.map(r => r.id)).size,3);
assert.equal(digest(JSON.stringify(followup)),'84307ef547af0e818631656150a198fbf549a3eb8555b17d8dde016d4a4f9c99');

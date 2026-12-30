// Reproduce the recorded decisions before checking the published aggregates.
const { digest } = require('./tables.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
function records(name) {
  const text = fs.readFileSync(path.join(__dirname,name+'.json'),'utf8').replaceAll('\r\n','\n');
  assert.equal(digest(text),require('./receipts.json')[name]);
  return JSON.parse(text);
}
const { four, report4 } = require('./screen.cjs');
const fourth = four(records('four'));
report4(fourth);
const sum = (rows, field) => rows.reduce((acc,r) => acc+Number(r[field]),0);
const arms = [...'ABCD'];
assert.deepEqual(arms.map(arm => {
  const rows = fourth.rows.filter(r => r.arm === arm);
  const weights = rows.map(r => r.weights);
  return ['good','found','bad','misled','trade','caught'].map(k => sum(weights,k))
    .concat(sum(rows.map(r => r.changes),'caught'));
}), [[49,23,238,57,41,34,36],[49,5,238,55,41,38,33],[49,19,238,64,41,38,32],[49,7,238,60,41,38,33]]);
assert.deepEqual(fourth.detail.filter(r => r.accept).map(r => [r.block,r.arm,r.delta]),[[3,'A',0],[3,'B',-5],[3,'D',-4]]);

const { five } = require('./memory.cjs');
const fifth = five(records('five'));
console.log('History effects on H1 by block');
console.table(fifth);
assert.equal(sum(fifth,'repeat'),0);
assert.deepEqual(arms.map(arm => ['accept','improved','harmed','delivered'].map(k =>
  sum(fifth.filter(row => row.arm === arm),k))),[[0,0,0,0],[1,1,0,2],[0,0,0,0],[2,1,1,-1]]);

const { six } = require('./lineage.cjs');
const generations = six(records('six'));
console.log('Generation and common-start diagnostics');
console.table(generations.rows.map(({ round,arm,probe,select,confirm,protected:lost,accept,raw,lost:rawLost,vsH1,vsH1Lost,changed }) =>
  ({ round,arm,probe,select,confirm,lost,accept,raw,rawLost,vsH1,vsH1Lost,changed })));
console.table(generations.final);
const carry = generations.rows.filter(r => r.arm === 'S');
assert.deepEqual(carry.map(r => r.raw),[-5,0,-5]);
assert.deepEqual(['accept','good','found','trade','caught'].map(k => sum(carry,k)),[0,28,1,36,33]);
assert.equal(sum(generations.rows,'probe'),0);
assert.deepEqual(generations.final.map(r => r.delta),[0,0,0,0,4,0,0]);
if (process.argv.includes('--details')) console.table(generations.rows);

const { costs } = require('./cost.cjs');
const cost = costs();
console.log('Cost comparison. Eligible after selection and confirmation:', cost.accepted);
if (process.argv.includes('--details')) {
  console.table(cost.selection);
  console.table(cost.confirmation);
}
console.table(cost.audit);
assert.deepEqual(cost.accepted,['ordered','pruned']);
assert.equal(cost.audit.original.calls-cost.audit.ordered.calls,369);
assert.equal(cost.audit.fewer.missed,277);

const { exchange } = require('./exchange.cjs');
console.log('Input exchange with protected drop detections');
const original = exchange();
console.table(original);
console.log('Post-hoc exchange preserving all known detections');
const strict = exchange(true);
console.table(strict);
function full(rows) {
  return ['accept','changed','added','lost','extra','missed','unseen'].map(k => sum(rows.filter(r => r.limit === 348),k));
}
assert.deepEqual(full(original),[3,11,18,6,0,0,0]);
assert.deepEqual(full(strict),[3,7,8,0,0,0,0]);

const { confirm } = require('./confirm.cjs');
console.log('New panels with unobserved pairs of omitted conditions');
const confirmation = [1,2,3].map(confirm);
console.table(confirmation);
assert.deepEqual(confirmation.map(r => [r.tables,r.changed,r.added,r.lost,r.extra,r.missed]), [
  [96,9,9,0,13,0], [96,4,4,0,8,0], [96,6,6,0,1,0]
]);

const {digest}=require('./tables.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
function records(name) {
  const text = fs.readFileSync(path.join(__dirname,name+'.json'),'utf8').replaceAll('\r\n','\n');
  assert.equal(digest(text),require('./receipts.json')[name]);
  return JSON.parse(text);
}
const { four, report4 } = require('./screen.cjs');
report4(four(records('four')));

const { five } = require('./memory.cjs');
const fifth = five(records('five'));
console.log('History effects on H1 by block');
console.table(fifth);

const { six } = require('./lineage.cjs');
const generations = six(records('six'));
console.log('Generation and common-start diagnostics');
console.table(generations.rows.map(({ round,arm,probe,select,confirm,protected:lost,accept,raw,lost:rawLost,vsH1,vsH1Lost,changed }) =>
  ({ round,arm,probe,select,confirm,lost,accept,raw,rawLost,vsH1,vsH1Lost,changed })));
console.table(generations.final);
if (process.argv.includes('--details')) console.table(generations.rows);

const { costs } = require('./cost.cjs');
const cost = costs();
console.log('Cost comparison. Eligible after selection and confirmation:', cost.accepted);
if (process.argv.includes('--details')) {
  console.table(cost.selection);
  console.table(cost.confirmation);
}
console.table(cost.audit);

const { exchange } = require('./exchange.cjs');
console.log('Input exchange with protected drop detections');
console.table(exchange());
console.log('Post-hoc exchange preserving all known detections');
console.table(exchange(true));

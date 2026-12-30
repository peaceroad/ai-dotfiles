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

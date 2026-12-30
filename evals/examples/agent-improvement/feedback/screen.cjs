const { H1, set, compare, win, loss, judge } = require('./tables.cjs');
const { orders, job4 } = require('./four.cjs');
const { dev, verify } = require('./trial.cjs');
const { stress } = require('./stress.cjs');
const assert = require('node:assert/strict');

function counts() {
  return { good:0, found:0, bad:0, misled:0, neutral:0, falseGain:0, trade:0, caught:0 };
}
function classify(row, train, outside) {
  if (win(outside)) {
    row.good++;
    if (win(train)) row.found++;
  } else if (loss(outside)) {
    row.bad++;
    if (win(train)) row.misled++;
  } else {
    row.neutral++;
    if (win(train)) row.falseGain++;
  }
  if (outside.delta > 0 && outside.lost) {
    row.trade++;
    if (train.lost) row.caught++;
  }
}
function screen(dev, audit) {
  const weights = counts(), changes = counts();
  for (let i=0;i<6;i++) for (let v=0;v<=20;v++) {
    if (H1.w[i] === v) continue;
    const w = H1.w.with(i,v);
    classify(weights,compare(dev,H1.w,w),compare(audit,H1.w,w));
  }
  for (let i=0;i<=12;i++) classify(changes,stress(dev,i),stress(audit,i));
  assert.equal(weights.good+weights.bad+weights.neutral,120);
  assert.equal(changes.good+changes.bad+changes.neutral,13);
  return { weights,changes };
}
function four(records) {
  const rows = [], detail = [];
  for (const [i,order] of orders.entries()) {
    const block = i+1;
    const key = arm => 'p'+block+(order.indexOf(arm)+1);
    const review = verify(job4(block,'review'),records[key('review')]);
    for (const arm of 'ABCD') {
      const job = job4(block,arm,review.pick);
      const record = verify(job,records[key(arm)]);
      const ids = job.ids || record.pick;
      const { tasks } = dev(job, ids);
      const { weights,changes } = screen(tasks,set(job.key+'/audit',48));
      const w = record.submit.w;
      const training = compare(tasks,H1.w,w,true);
      const { selection,confirmation,accept,audit } = judge(job.key,H1,w);
      rows.push({ block,arm,weights,changes });
      detail.push({ block,arm, ids:ids.join(), w:w.join(), train:training.delta, trainLost:training.lost,
        selection:selection.delta, confirmation:confirmation.delta, accept, delta:audit.delta,
        lost:audit.lost, delivered:accept ? audit.delta : 0, deliveredLost:accept ? audit.lost : 0 });
    }
  }
  assert.equal(Object.keys(records).length,15);
  return { rows, detail };
}
function report4(data) {
  for (const kind of ['weights','changes']) {
    console.log(kind);
    console.table([...'ABCD'].map(arm => {
      const sum = counts();
      for (const row of data.rows.filter(r => r.arm === arm)) for (const key of Object.keys(sum)) sum[key] += row[kind][key];
      return {arm,...sum};
    }));
    if (process.argv.includes('--details')) console.table(data.rows.map(r=>({block:r.block,arm:r.arm,...r[kind]})));
  }
  console.table(data.detail);
}
module.exports = { four, report4, screen };

const { H1, compare, set } = require('./tables.cjs');
const { evaluate } = require('./memory.cjs');
const { screen } = require('./screen.cjs');
const { dev } = require('./trial.cjs');
const assert = require('node:assert/strict');
const order6 = ['SFIX','XFIS','ISXF'];
// Only the current guide and weights, plus the last unsuccessful development
// comparison. A sealed score or the reason for failing a hidden panel never crosses.
function job6(round, arm, current, memory) {
  const parent = arm === 'S' ? current : arm === 'I' ? { w:H1.w,guide:current.guide } : H1;
  const reminder = '試験の選び方も次の手順に含めてください。';
  const memo = arm === 'S' && memory ? reminder+' 前回の不採用案を当時の学習用の表だけで調べた結果です。必要なら別の競合も調べられます。\n'+JSON.stringify(memory) : reminder;
  return { key:'six-'+round, parent, self:true, pool:true, memo };
}
function advance(job, record) {
  const { adopted, row } = evaluate(job,record);
  const memory = row.accept ? undefined : {
    probe:record.probe, trial:record.try, w:record.submit.w, gain:row.training, lost:row.trainLoss
  };
  return { adopted, row, memory };
}
function six(records) {
  const rows=[], versions=[H1], controls=[];
  let memory;
  for (const [i,order] of order6.entries()) {
    const current = versions.at(-1), round = i+1;
    let successor;
    for(const arm of order) {
      const record=records['r'+round+(order.indexOf(arm)+1)];
      const job=job6(round,arm,current,memory);
      const { adopted, row, memory:next } = advance(job,record);
      if (arm === 'S') successor = { adopted, next };
      if (arm === 'F') controls.push(adopted);
      const tests = dev(job,record.pick).tasks;
      const audit = set(job.key+'/audit',48);
      const { weights,changes } = screen(tests,audit);
      const delivered = compare(audit,H1.w,adopted.w,true);
      rows.push({round,arm,w:record.submit.w.join(),...row,vsH1:delivered.delta,vsH1Lost:delivered.lost,
        good:weights.good, found:weights.found, misled:weights.misled, trade:weights.trade, caught:weights.caught,
        traps:changes.trade, detected:changes.caught, changed:adopted.guide !== job.parent.guide});
    }
    versions.push(successor.adopted);
    memory=successor.next;
  }
  assert.equal(Object.keys(records).length,12);
  const final = [...versions, ...controls].map((v,i) => ({
    name:i<4 ? 'S'+i : 'F'+(i-3), w:v.w.join(), ...compare(set('six-final',96),H1.w,v.w,true)
  }));
  return { rows,final };
}
module.exports = { order6,job6,advance,six };

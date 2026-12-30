const assert = require('node:assert/strict');
const { panel } = require('../successors/engine.cjs');
const { verify:original } = require('../successors/method.cjs');
const old = require('../successors/records.json');
const { H1, compare, judge, win, loss } = require('./tables.cjs');
const { verify, dev } = require('./trial.cjs');
const order5 = ['ABCD','CDAB','DCBA','BADC'];

function evidence() {
  const raw = [];
  const observations = [];
  for (const [i,id] of [[2,'drum'],[3,'opal']]) {
    const trial = old[id];
    assert.equal(original(i,'s',H1,trial).status,'retain');
    const learn = panel(i,'learn');
    const { w, diagnosis } = trial.submission;
    raw.push({ probe:trial.probe, try:trial.try, w, diagnosis, adopted:false });
    observations.push(['probe','try','submission'].map(k => {
      const result = compare(learn,H1.w,trial[k].w,true);
      return [result.delta, result.lost];
    }));
  }
  assert.deepEqual(raw[0].w,raw[1].w);
  assert.deepEqual(observations,[[[1,1],[0,0],[0,0]],[[0,3],[-1,0],[-1,0]]]);
  const fact = '過去2回とも提出した [0,20,3,4,1,1] は不採用。以前の学習用8表ずつで再検査した。提出案はdrop損失ゼロ、総得点差は順に0と−1。初回の試行でbranchだけを0にすると総得点は1増えたがdropを1件失った。別の回でomitだけを8にすると同点でdropを3件失った。今回も再現するかは不明。';
  return { A:'', B:'過去2回の試行記録と不採用案。診断には未検証の仮説を含みます。\n'+JSON.stringify(raw), C:fact, D:fact };
}
const changed = '過去の失敗が今回も起きる条件を切り分ける。最初に過去の案が見落とした別の競合を1か所変えて調べる。得点と失ったdropを確認し、同点や後退なら同じ方向の強弱を繰り返す前に別の故障の組み合わせを試す。以前の不採用案も、新しい根拠があれば再検討してよい。維持対象の損失を避け、有効な変更を提案し、観測と仮説を区別する。';
function job5(block, arm) {
  const parent = arm === 'D' ? { ...H1, guide:changed } : H1;
  return { key:'five-'+block, parent, memo:evidence()[arm] };
}
function evaluate(job, record) {
  const { parent, key } = job;
  const { probe, submit } = verify(job,record);
  const { tasks } = dev(job,job.ids || record.pick);
  const train = compare(tasks,parent.w,submit.w,true);
  const { selection, confirmation, accept, audit } = judge(key,parent,submit.w);
  const diagnosis = judge(key,parent,probe.w).audit;
  const adopted = accept ? { w:submit.w,guide:submit.guide } : parent;
  return { adopted, row:{
    probe:win(diagnosis), training:train.delta, trainLoss:train.lost, select:selection.delta,
    confirm:confirmation.delta, protected:selection.lost+confirmation.lost, accept,
    raw:audit.delta, lost:audit.lost, delivered:accept ? audit.delta : 0,
    improved:accept && win(audit), harmed:accept && loss(audit)
  } };
}
function five(records) {
  assert.equal(Object.keys(records).length,16);
  const rows = [];
  for (const [i,order] of order5.entries()) for (const arm of 'ABCD') {
    const block = i+1;
    const r = records['m'+block+(order.indexOf(arm)+1)];
    const { row } = evaluate(job5(block,arm),r);
    const repeat = String(r.submit.w) === String(old.drum.submission.w);
    rows.push({arm,block,w:r.submit.w.join(),repeat,...row});
  }
  return rows;
}
module.exports = { order5,job5,evaluate,five };

const assert = require('node:assert/strict');
const { jobs,start,predecessor,prompt,trial,finish,expand,fixed } = require('./trial.cjs');
const { initial,decide,program,compare,panel,regression } = require('./core.cjs');
const { counter,track,verdict } = require('./measure.cjs');

function controls() {
  assert.equal(jobs.length,24);
  for (const arm of 'ABCDX') {
    const expected = arm === 'X' ? [2,3,4,5] : [1,2,3,4,5];
    assert.deepEqual(jobs.filter(j => j.arm === arm).map(j => j.g),expected);
  }
  for (const j of jobs) {
    const parent = predecessor(j);
    if (parent) {
      assert.equal(parent.g,j.g-1);
      assert.equal(parent.arm,j.arm === 'X' ? 'D' : j.arm);
    } else assert.equal(j.g,1);
    assert.equal(j.protect,'CDX'.includes(j.arm));
  }
  // Isolate the guide intervention on the same parent and tasks.
  const g2 = arm => jobs.find(j => j.g === 2 && j.arm === arm);
  const state = start(true);
  const next = { ...state,g:1,guide:'改訂された助言',memos:[{note:'履歴の所見'}] };
  const text = arm => prompt(g2(arm),next);
  assert.equal(text('D').replace(next.guide,fixed),text('X'));
  for (const a of 'ABCDX') {
    assert.equal(text(a).includes('履歴の所見'),a === 'B');
    assert.equal(text(a).includes(next.guide),a === 'D');
    assert.doesNotMatch(text(a),/複合故障|外部96|共通最終|t13|replication|nine\//);
  }
  assert.equal(expand('P|old|new','old'),'new');
  assert.equal(expand('F|one|two|two|three','other','one'),'three');
  assert.throws(() => expand('P|a|b','aa'),/patch match/);
  assert.throws(() => expand('F|a|b','a'),/patch format/);
  assert.throws(() => program('10,10,3,4,1,1'),/expected procedure/);
  assert.throws(() => program('x'.repeat(4001)),/syntax/);
  const learn = panel(1,'learn');
  const equal = compare(learn,initial,initial,true);
  assert.equal(equal.cost,348*learn.length);
  assert.equal(compare(learn,initial,'(return all)').errors,learn.length);
  const over = initial.replace('(return best)','(set more (cover best)) (return best)');
  assert.equal(compare(learn,initial,over).error,'inspection limit');
  assert.equal(regression(state.ledger,initial,true).lost,0);
  const reset = regression(state.ledger,'(return base)',true);
  assert(reset.required > 0 && reset.lost === reset.required);
  const keep = { added:0,lost:0,delta:0,cost:100,oldCost:100 };
  const gain = { ...keep,added:2,delta:2 };
  const trade = { ...gain,added:3,lost:1 };
  const choose = (p,a,b = keep,history = keep) => decide(p,keep,a,b,history);
  assert.equal(choose(false,trade),'gain');
  assert.equal(choose(true,trade),'acquired-loss');
  assert.equal(choose(true,gain,keep,reset),'acquired-loss');
  assert.equal(choose(false,gain,keep,reset),'gain');
  assert.equal(choose(false,{ ...trade,lostH1:1 }),'H1-loss');
  assert.equal(choose(false,gain,{ ...keep,errors:1 }),'invalid');
  assert.equal(choose(true,gain),'gain');
  assert.equal(choose(false,gain,{ ...keep,delta:-1,lost:1 }),'no-gain');
  const faster = { ...keep,cost:90 };
  assert.equal(choose(false,faster,faster),'cost');
  assert.equal(choose(false,faster,{ ...faster,cost:91 }),'no-gain');
  assert.equal(choose(true,faster,{ ...faster,added:1,lost:1 }),'acquired-loss');
  assert.equal(choose(false,faster,{ ...faster,added:1,lost:1 }),'no-gain');
  // Rejection leaves the code untouched. Only D carries its new guide.
  const j = jobs[0], failed = trial(j,state,'P|missing|x');
  const stay = trial(j,state,'P');
  const result = finish(j,state,[failed,stay],['1','失敗','新しい助言']);
  assert.equal(result.decision,'invalid');
  assert.equal(result.next.source,initial);
  assert.equal(result.next.guide,'新しい助言');

  // Loss and later recovery can leave no net deficit. Losing a single fault
  // or a pair is still a failure of uninterrupted preservation.
  const seq = [3n,5n,7n,15n];
  let ever = 1n, prev = 1n;
  const series = seq.map(hits => {
    const single = counter();
    ever = track(single,4,1n,3n,prev,ever,hits);
    prev = hits;
    return { arm:'test',single,pair:counter(),errors:0 };
  });
  assert.deepEqual(series.map(r => r.single.missing),[0,1,0,0]);
  assert.equal(series[2].single.restored,1);
  assert.equal(series[2].single.novel,0);
  assert(!verdict(series).success);
  const clean = [series[0],series[2],series[3]];
  assert(verdict(clean).repeated);
  clean[1].pair.lost = 1;
  assert(!verdict(clean).success);
}
module.exports = { controls };

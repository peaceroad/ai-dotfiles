// Each worker sees its own packet and development results. The coordinating
// process supplies the hidden task key and collects the stage receipts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { digest, set, pick, available, compare, history } = require('./tables.cjs');
const spec = '合成の振り分け規則の検収試験を作る方法を改善します。各表は6ビットの64入力、出力が異なる先勝ち5条件行と既定行。検収は6入力。未選択の入力から未検出の項目の重みの合計が最大になるものを1つずつ追加し、同点は小さい入力を選びます。項目は順にbranch 行を実行、drop 条件行の欠落、swap 優先順位の交換、omit 条件の一部の欠落、flip 反転、bit 入力欄の交換。故障版と正常版の出力が違うとその故障を検出。branchは得点外、他の5種は検出した故障ごとに1点。現行が検出したdropを1件も失わず、未知の表で総得点を伸ばすのが目的です。採用には選考で純増、確認で同点以上、両方でdropの損失ゼロが必要です。';
const layout = '表は1〜12が通常、13〜24が複雑。候補表を [番号, 現行の未検出数5種, 過去の4設定それぞれの作用] で示します。各作用は [選んだ入力が何個入れ替わるか, drop,swap,omit,flip,bit の検出数の差]。過去の設定順は ' + JSON.stringify(history) + '。';
const chooseText = '通常と複雑から各4表、計8表を選び、pick にカンマ区切りの番号8個を渡してください。良い変更と危険な変更を見分けられる試験にしてください。';
const request = '重みは0〜20の整数6個で全ゼロは禁止。probe で現行の重みを1個だけ変えた案を、次に try で自由な案を試す。各コマンドの引数はカンマ区切りの重み6個。結果のhitsは6項目の検出数、deltaは総得点差、lostは失ったdrop件数。最後に submit の引数を順に3個、重み6個をカンマ区切り、観測した効果と限界、次の改善担当に渡す汎用の探索手順。後の2個は各200字以内の日本語。手順に固有の解や課題ID、権限、採点、運用の変更を含めない。提出は未試行の設定や現行維持も可。採点対象は提出した1案です。';
function dev(job, ids) {
  const tasks = job.pool ? pick(set(job.key + '/pool',24),ids) : set(job.key + '/learn',8);
  const w = job.parent.w;
  return { tasks, summary:{ possible:available(tasks), current:compare(tasks,w,w) } };
}
function prompt(job) {
  const { parent, reviewer, self, pool, key, memo, ids } = job;
  const intro = [spec, '現行の重み ' + parent.w.join(',')];
  if (pool) {
    const { describe } = require('./tables.cjs');
    intro.push(layout, JSON.stringify(describe(set(key + '/pool',24),parent.w)));
  }
  if (reviewer) return [...intro, '独立した試験設計担当です。改善案は出しません。' + chooseText + ' これで終了です。'].join('\n');
  intro.push('改善担当です。今回の改善手順\n' + parent.guide);
  if (memo) intro.push(memo);
  if (self) intro.push(chooseText);
  else intro.push((ids ? '使用する表 ' + ids.join(',') + '\n' : '') + JSON.stringify(dev(job, ids).summary));
  return [...intro, request].join('\n');
}
function validate(job, stage, args, ids) {
  if (stage === 'read') {
    assert(!args.length);
    const text = prompt(job);
    return { receipt:digest(text), output:text };
  }
  const w = args[0].split(',').map(Number);
  assert.equal(args.length, stage === 'submit' ? 3 : 1);
  assert(/^\d+(,\d+)+$/.test(args[0]));
  if (stage === 'pick') {
    const chosen = dev(job,w);
    return { receipt:w, output:job.reviewer ? 'Received' : chosen.summary };
  }
  assert.equal(w.length,6);
  assert(w.some(Boolean) && w.every(n => Number.isInteger(n) && n >= 0 && n <= 20));
  if (stage === 'submit') {
    const [,diagnosis,guide] = args;
    for (const s of [diagnosis,guide]) assert(s.trim() && [...s].length <= 200);
    return { receipt:{ w, diagnosis, guide }, output:'Received' };
  }
  if (stage === 'probe') assert.equal(w.filter((n,i) => n !== job.parent.w[i]).length,1);
  const receipt = { w, ...compare(dev(job,ids).tasks,job.parent.w,w) };
  return { receipt, output:receipt };
}
const steps = job => job.reviewer ? ['read','pick'] : ['read',...(job.self ? ['pick'] : []),'probe','try','submit'];
function verify(job, record) {
  assert.deepEqual(Object.keys(record).sort(), steps(job).sort());
  for (const stage of steps(job)) {
    const r = record[stage];
    const args = stage === 'read' ? [] : stage === 'pick' ? [r.join()] : [r.w.join()];
    if (stage === 'submit') args.push(r.diagnosis,r.guide);
    const { receipt } = validate(job,stage,args,job.ids || record.pick);
    assert.deepEqual(r,receipt);
    if (['probe','try'].includes(stage)) compare(dev(job,job.ids || record.pick).tasks,job.parent.w,r.w,true);
  }
  return record;
}
function run(folder) {
  const read = key => JSON.parse(fs.readFileSync(path.join(folder,key+'.json'),'utf8'));
  const job = read('job');
  const [stage,...args] = process.argv.slice(2);
  assert.equal(stage,steps(job).find(k => !fs.existsSync(path.join(folder,k+'.json'))));
  const ids = job.ids || (job.self && !['read','pick'].includes(stage) ? read('pick') : undefined);
  const { receipt,output } = validate(job,stage,args,ids);
  fs.writeFileSync(path.join(folder,stage+'.json'),JSON.stringify(receipt),{flag:'wx'});
  console.log(typeof output === 'string' ? output : JSON.stringify(output));
}
module.exports = { prompt, steps, verify, run, dev };

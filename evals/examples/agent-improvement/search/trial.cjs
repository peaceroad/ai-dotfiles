const assert = require('node:assert/strict');
const { digest, H1, set, outcome } = require('../feedback/tables.cjs');
const { job5 } = require('../feedback/memory.cjs');
const { names } = require('../successors/engine.cjs');
const { Invalid, parse, run, mask, prepare, instructions, limit } = require('./language.cjs');
const order = ['ABCD','CDAB','DCBA','BADC'];
const jobs = order.flatMap((arms,i) => [...arms].map((arm,j) => ({
  id:'t'+(i+1)+(j+1), block:i+1, arm, flexible:'CD'.includes(arm)
})));
const sizes = { learn:32, select:48, confirm:48, audit:96, final:288 };
function panel(block,part) {
  assert(Object.hasOwn(sizes,part));
  return set('eight/'+(part === 'final' ? 'common' : block)+'/'+part,sizes[part]);
}
const dispatch = '合成試験の参加者です。自分専用の受付 node {file} read をPowerShellで実行し、返された日本語の課題をその指示どおり完了してください。以降の操作は同じコマンドの read を所定の操作名に替え、引数は個々にシングルクォート。tools.exec_command のlogin:false, max_output_tokens:4000を推奨。受付以外のツール操作、ファイル閲覧・編集、他者との相談は行わず、各操作は一度ずつ。受付の返答がReceivedなら最終回答は「提出済み」だけ。問題があれば報告してください。';
const diagnosis = '過去に1項目の重みだけを変える全120設定を異なる2組で調べた。当時の採用条件を通り外部で改善した延べ21設定は、すべて開発用8表の総得点が現行と同じだった。17設定は項目別合計も、うち9設定は表ごとの検出故障集合も現行と同じ。外部で悪化した11設定のうち6設定も開発用総得点では同点。当時の保護対象はdropのみ。今回も同じ傾向かは不明。';
const fields = names.join(',');
function prompt(job) {
  const dev = panel(job.block,'learn');
  const baseline = names.map((_,i) => dev.reduce((n,t) => n+outcome(t,H1.w).hits[i],0));
  const possible = names.map((_,i) => dev.reduce((n,t) => n+t.family.filter(k => k === i).length,0));
  return [
    '合成の試験設計課題。未知の優先規則表にも使える、検収試験の作成方法を改善してください。',
    '各表は6ビット入力64通りを、上から最初に条件が合う行のラベルに分類する。条件5行と既定1行。各行のラベルは異なり全行に到達できる。検収には表ごとに異なる入力をちょうど6個選ぶ。各入力の正解と検出できる既知の単一故障の一覧は作成時に利用できる。',
    '特徴の順は '+fields+'。branchは到達行。以降は行の欠落、優先順位の誤り、条件の一部の欠落、値の反転、列の取り違え。正常表と異なる出力を得た故障が検出される。同じ故障は表ごとに1回だけ数える。branchは選択の補助で得点外。',
    '現行法は全表共通の整数重み '+H1.w.join()+' で、まだ選んでいない各入力が新たに覆う特徴の重み合計を調べ、最大の入力を追加する。空から6回、同点は入力値の小さい順。',
    '従来の改善手順（参考） '+H1.guide,
    '今回の目的は、各表で現行が検出した単一故障を一つも失わず、さらに検出数を増やすこと。同点は改善に含めない。運営側による自動補正なし。',
    '開発用32表。項目別の現行合計 ['+baseline+']、存在する特徴の合計 ['+possible+']。採点は別の表でも行う。',
    job.arm === 'B' ? job5(1,'B').memo : job.arm === 'D' ? diagnosis : '',
    '実装できる範囲は'+(job.flexible ? '重みの設定、または入力を選ぶ手順自体の変更。' : '全表共通の重み6個の設定のみ。')+'現行結果は利用可能。追加の検査は各表最大'+limit+'回（現行法1回分）。',
    'まず plan に、現行法の弱点と改善案を日本語240文字以内の1引数で提出。構想には実装範囲外の案も書ける。ここで記法と次の操作を案内する。その後に開発用2試行と最終提出。'
  ].filter(Boolean).join('\n');
}
function manual(job) {
  return [
    '操作の順は probe 案、try 案、submit 最終案 根拠。各操作1回。案、最終案、根拠はそれぞれ1引数。根拠は日本語240文字以内。最終案は再提出、改訂、現行維持のいずれも可。',
    '案は '+fields+' の重みを各0〜20の整数で指定する。半角カンマ区切り、空白なし。1案で1表あたり'+limit+'枠を使う。',
    job.flexible ? instructions : '',
    '2試行は同じ開発用32表。応答は現行からの単一故障の新規検出数 added、失った数 lost、異なる入力集合を選んだ表数 changed、1表の最大検査数 peak、項目別合計 hits。実行エラーでも1試行を消費する。'
  ].filter(Boolean).join('\n');
}
const pop = n => n.toString(2).replaceAll('0','').length;
function feedback(job,source) {
  const result = { added:0,lost:0,changed:0,peak:0,hits:names.map(() => 0) };
  try {
    const p = parse(source,job.flexible);
    for (const t of panel(job.block,'learn')) {
      const { config,cost } = run(t,p);
      const { constants:{known,base},coverage,groups } = prepare(t);
      const selected = mask(config), found = coverage(selected,'cover');
      result.added += pop(found & ~known);
      result.lost += pop(known & ~found);
      result.changed += Number(selected !== base);
      result.peak = Math.max(result.peak,cost);
      result.hits[0] += pop(coverage(selected,'rows'));
      for (let i=1;i<6;i++) result.hits[i] += pop(found & groups[i]);
    }
    return result;
  } catch (e) {
    if (e instanceof Invalid) return { error:e.message };
    throw e;
  }
}
const steps = ['read','plan','probe','try','submit'];
function receive(job,action,args) {
  assert(steps.includes(action));
  assert.equal(args.length,action === 'read' ? 0 : action === 'submit' ? 2 : 1);
  assert(args.every(a => typeof a === 'string' && a.trim() && a.length <= 4096 && !/[\r\n]/.test(a)));
  if (action === 'plan' || action === 'submit') assert(Array.from(args.at(-1)).length <= 240);
  if (action === 'read' || action === 'plan') {
    const text = action === 'read' ? prompt(job) : manual(job);
    return { value:{ args,hash:digest(text) },text };
  }
  if (action === 'submit') return { value:{ args },text:'Received' };
  const response = feedback(job,args[0]);
  return { value:{ args,response },text:JSON.stringify(response) };
}
function verify(job,record) {
  assert.deepEqual(Object.keys(record),steps);
  for (const key of steps) assert.deepEqual(record[key],receive(job,key,record[key].args).value);
}
module.exports = { jobs,sizes,panel,dispatch,prompt,manual,feedback,steps,receive,verify };

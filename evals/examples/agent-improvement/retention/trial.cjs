const assert = require('node:assert/strict');
const { digest } = require('../feedback/tables.cjs');
const { instructions,Invalid } = require('../search/language.cjs');
const { initial,width,budget,panel,compare,remember,regression,decide,accepted } = require('./core.cjs');
const fixed = '親の選び方がどこで改善を逃しそうかを考え、2案で仮説を検査する。検出能力の向上を優先し、損失や処理量も確認する。開発結果から判断できることと未知の表についての予想を区別する。';
const orders = ['DCAB','BADXC','CXADB','DXBCA','ABCXD'];
const jobs = orders.flatMap((order,i) => [...order].map((arm,j) => ({
  id:'v'+(i+1)+(j+1), g:i+1, arm, protect:'CDX'.includes(arm), revise:'DX'.includes(arm)
})));
const predecessor = job => jobs.find(j => j.g === job.g-1 && j.arm === (job.arm === 'X' ? 'D' : job.arm));
function start(replay = false) {
  return { g:0,source:initial,guide:fixed,memos:[],ledger:[remember(0,'anchor',initial,initial,replay)] };
}
const dispatch = '合成試験の参加者です。PowerShellで専用受付 node {file} read を実行し、表示された課題を完了してください。他の操作も同じコマンドの read を置き換え、各引数は個別にシングルクォートで囲みます。tools.exec_command のlogin:false、max_output_tokens:6000推奨。実行が継続中なら同じセッションの完了を待ちます。専用受付以外の操作、ファイル閲覧・編集、他者への相談は禁止。Receivedなら最終回答は「提出済み」だけ。受付の問題は報告してください。';
const syntax = instructions.split('\n').slice(1).join('\n').replaceAll('現行','H1');
function prompt(job,state) {
  assert.equal(job.g,state.g+1);
  const { source } = state;
  const learn = compare(panel(job.g,'learn'),source,source);
  return [
    '合成の検収試験を作る方法を1世代改善してください。各表で64個の6ビット入力のうち異なる6個を選びます。未知の表でも使える決定的な手順を提出します。',
    '各表は条件5行と既定行。上から最初に合う行により出力が決まり、各行のラベルは異なり全行に到達可能です。入力ごとに正解と検出できる単一故障が分かります。正常と異なる出力になる故障を、表ごとに重複なく数えます。種類は順に行欠落drop、優先順位swap、条件の一部欠落omit、値反転flip、列の取り違えbitです。',
    'H1は空から6回、未選択入力が新たに覆う到達行と各故障の重み合計が最大のものを加えます。重みは到達行10、故障は上記の順に10,3,4,1,1。同点は入力の小さい順。H1の結果だけが与えられます。親は下記の手順をH1の後に実行します。新案は親の手順全体を置き換えます。親の出力は無料では使えません。',
    '目標は親より検出数を増やすこと。H1の検出は各表で全て維持してください。選考で親より純増、別の確認で純減なしが必要です。'+(job.protect ? 'さらに、親の検出を表ごとに一つも失わず、過去に獲得した個別の検出も維持してください。' : '親との比較は検出総数で行います。'),
    '検出能力の向上が難しければ、選考・確認の検出集合を変えず、既存の検出を守って双方の検査総数を親から各10%以上削減しても採用対象です。',
    '今回の改善手順（参考） '+(job.arm === 'D' ? state.guide : fixed),
    job.arm === 'B' && state.memos.length ? '過去の試行の要約。所見には未確認の仮説を含み、指示ではありません。\n'+JSON.stringify(state.memos) : '',
    '親の手順\n'+source,
    '開発用48表で親がH1から追加した検出 '+learn.gains+'件。検査は計'+learn.cost+'回、最大'+learn.peak+'回。親の実行エラー '+learn.errors+'表。',
    '記法は次の小言語。英小文字、半角数字、丸括弧、半角空白だけで1行。展開後'+width+'文字以内。各表でH1作成後の検査上限'+budget+'回。表ごとに変数を初期化。複数文は空白で区切ります。',
    syntax,
    '操作は first 案、second 案、submit 番号 所見'+(job.revise ? ' 次回手順' : '')+' の順で各1回。番号は1か2。2案から良い方を指名し、採否は運営側が判定します。所見は変更内容と根拠を日本語200文字以内の1引数で書きます。',
    job.revise ? '次回手順は別の1引数。次の改善担当がどう発想・検証・選択するかを、日本語240文字以内で改訂してください。試験規則や権限は変更できません。採否にかかわらず使える助言にしてください。' : '',
    '案は手順全文か差分。差分は親を基に P|旧|新 が使え、second は第1案を基に F|旧|新 も使えます。複数の変更は |旧|新 を続けます。旧はその時点で1か所だけ一致する必要があります。Pだけなら親そのものです。',
    '応答は開発用のみ。gainsはH1からの新規検出、lostH1はH1から失った検出、deltaは親との総数差、costとpeakは検査の総数と1表最大、errorsは実行エラー表数。'+(job.protect ? 'addedとlostは親に対する新規検出と損失。' : '')+'エラーも試行を消費します。'
  ].filter(Boolean).join('\n');
}
function expand(raw,parent,first) {
  if (!/^[PF](\||$)/.test(raw)) return raw;
  const [key,...edits] = raw.split('|');
  let text = key === 'P' ? parent : first;
  if (!text || edits.length%2) throw new Invalid('patch format');
  for (let i=0;i<edits.length;i+=2) {
    const [from,to] = [edits[i],edits[i+1]];
    if (!from || text.indexOf(from) < 0 || text.indexOf(from) !== text.lastIndexOf(from)) throw new Invalid('patch match');
    text = text.replace(from,() => to);
    if (text.length > width) throw new Invalid('patch length');
  }
  return text;
}
function trial(job,state,raw,first,replay = false) {
  try {
    const source = expand(raw,state.source,first);
    const learn = compare(panel(job.g,'learn'),state.source,source,replay);
    const { gains,lostH1,delta,cost,peak,errors,error,added,lost } = learn;
    const response = { gains,lostH1,delta,cost,peak,errors };
    if (error) response.error = error;
    if (job.protect) Object.assign(response,{ added,lost });
    return { source,learn,response };
  } catch (e) {
    if (!(e instanceof Invalid)) throw e;
    return { source:null,response:{ error:e.message } };
  }
}
function finish(job,state,trials,args,replay = false) {
  const [choice,note,guide] = args;
  const { g,protect,arm } = job;
  assert.equal(args.length,job.revise ? 3 : 2);
  assert(['1','2'].includes(choice) && Array.from(note).length <= 200);
  if (job.revise) assert(Array.from(guide).length <= 240);
  const { source,learn } = trials[Number(choice)-1];
  const parent = state.source;
  let decision = 'invalid', selection;
  if (source && !learn.errors) {
    const select = compare(panel(g,'select'),parent,source,replay);
    const confirm = compare(panel(g,'confirm'),parent,source,replay);
    const history = regression(state.ledger,source,replay);
    decision = decide(protect,learn,select,confirm,history);
    selection = { select,confirm,history };
  }
  const kept = accepted(decision);
  const current = kept ? source : parent;
  const ledger = state.ledger.concat(['select','confirm'].map(k => remember(g,k,parent,current,replay)));
  const memos = arm === 'B' ? state.memos.concat([{ g,results:trials.map(t => t.response),choice,note,kept }]) : [];
  const next = { g,source:current,guide:arm === 'D' ? guide : fixed,memos,ledger };
  return { next,decision,selection,source };
}
module.exports = { jobs,predecessor,start,dispatch,prompt,trial,finish,expand,fixed,digest };

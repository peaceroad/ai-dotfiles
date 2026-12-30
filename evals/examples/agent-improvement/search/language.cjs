// The proposal is data. No JS evaluation, host callbacks or cross-table state.
const { H1, outcome } = require('../feedback/tables.cjs');
const { choose } = require('../successors/engine.cjs');
const limit = 369;
const instructions = [
  'このほか、重みの代わりに次の小言語で任意の決定的手順を提出可能。1表ずつ独立に実行。ASCII 2200文字以内。複数文は空白で区切る。例 (set n (count all)) は入力の総数をnに記録する。',
  '式は非負整数（128ビット以内、集合はビット列。0は空集合または偽）。数値リテラルは10進9桁まで。変数名は英小文字から始まる英小文字と数字、全変数は表内で共通。定数 all は全入力集合、base は現行の6入力集合、known は現行の検出故障集合、faults は全単一故障集合、left は残り検査枠。',
  '文 (set 名前 式) で代入。(if 式 文...) は非ゼロなら実行。(for 名前 集合式 文...) は開始時の集合の各要素を小さい順に一つずつ単要素集合として変数に入れて実行。(return 式) で終了し6入力の集合を返す。全て前置式、elseやbreakなし。',
  '式 (cover 入力集合) はその集合が検出した単一故障の集合。入力集合は0〜6個。1回1枠。branchは含めない。(rows 入力集合) は到達行の集合、同じ制限と費用。(group 番号) は1〜5でdrop,swap,omit,flip,bitの各故障集合を返す、無料。',
  '1引数 (count 集合) は要素数。2引数 (or a b) 和集合、(and a b) 積集合、(diff a b) 差集合aからbを除く。add,sub,mulは加減乗、eq,gt,ge,lt,leは比較（真1、偽0）。各々2引数。文・式・反復合計は1表10万ステップまで。'
].join('\n');
class Invalid extends Error {}
function check(ok, msg) {
  if (!ok) throw new Invalid(msg);
}
function parse(source, flexible, maxLength = 2200) {
  check(typeof source === 'string' && source.length <= maxLength && /^[a-z0-9(), ]+$/.test(source),'syntax');
  if (/^\d+(,\d+){5}$/.test(source)) {
    const w = source.split(',').map(Number);
    check(w.every(x => x <= 20),'weight range');
    return { w };
  }
  check(flexible && !source.includes(','),'format');
  const tokens = source.match(/\(|\)|[a-z0-9]+/g);
  let i = 0;
  function form(depth) {
    check(depth <= 32 && i < tokens.length,'depth or missing token');
    const word = tokens[i++];
    if (word === '(') {
      const node = [];
      while (tokens[i] !== ')') node.push(form(depth+1));
      i++;
      return node;
    }
    check(/^[a-z][a-z0-9]*$|^[0-9]{1,9}$/.test(word),'token');
    return /^\d/.test(word) ? BigInt(word) : word;
  }
  const body = [];
  while (i < tokens.length) body.push(form(0));
  return { body };
}
const bit = i => 1n << BigInt(i);
const join = values => values.reduce((n,i) => n | bit(i),0n);
const count = n => BigInt(n.toString(2).replaceAll('0','').length);
function mask(config) {
  return join(config.map(([w]) => parseInt(w,2)));
}
const data = new WeakMap();
function prepare(t) {
  if (data.has(t)) return data.get(t);
  const groups = Array(6).fill(0n);
  for (let f=6;f<t.family.length;f++) groups[t.family[f]] |= bit(f-6);
  const columns = t.probes.map(p => join(p.features.slice(1).map(f => f-6)));
  const rows = t.probes.map(p => bit(p.y));
  function union(s,values) {
    let found = 0n;
    while (s) {
      const x = s & -s;
      found |= values[x.toString(2).length-1];
      s -= x;
    }
    return found;
  }
  const base = mask(outcome(t,H1.w).config);
  const constants = { all:bit(64)-1n,base,known:union(base,columns),faults:bit(t.faults.length)-1n };
  const d = { groups,constants,coverage:(s,kind) => union(s,kind === 'rows' ? rows : columns) };
  data.set(t,d);
  return d;
}
const binary = new Map(Object.entries({
  or:(a,b)=>a|b, and:(a,b)=>a&b, diff:(a,b)=>a&~b,
  add:(a,b)=>a+b, sub:(a,b)=>a-b, mul:(a,b)=>a*b,
  eq:(a,b)=>a===b, gt:(a,b)=>a>b, ge:(a,b)=>a>=b, lt:(a,b)=>a<b, le:(a,b)=>a<=b
}));
function run(t, program, cap = limit) {
  check(Number.isInteger(cap) && cap >= 0 && cap <= limit,'inspection limit');
  if (program.w) {
    check(cap >= limit,'inspection limit');
    return { config:choose(t,program.w).config, cost:limit };
  }
  const { constants,groups,coverage } = prepare(t);
  const env = new Map(Object.entries(constants));
  let steps = 0, cost = 0, answer;
  function tick() {
    check(++steps <= 100000,'step limit');
  }
  function assign(name,value) {
    check(typeof name === 'string' && !Object.hasOwn(constants,name) && name !== 'left','invalid variable');
    env.set(name,value);
  }
  function expr(e) {
    tick();
    if (typeof e === 'bigint') return e;
    if (e === 'left') return BigInt(cap-cost);
    if (typeof e === 'string') {
      check(env.has(e),'unknown variable');
      return env.get(e);
    }
    check(Array.isArray(e) && (e.length === 2 || e.length === 3),'expression arity');
    const [op,x,y] = e, a = expr(x);
    if (e.length === 3) {
      check(binary.has(op),'binary operator');
      const result = BigInt(binary.get(op)(a,expr(y)));
      check(result >= 0n && result < bit(128),'integer range');
      return result;
    }
    if (op === 'count') return count(a);
    if (op === 'group') {
      check(a >= 1n && a <= 5n,'group range');
      return groups[Number(a)];
    }
    check(op === 'cover' || op === 'rows','unary operator');
    check(a <= constants.all && count(a) <= 6n,'input range');
    check(++cost <= cap,'inspection limit');
    return coverage(a,op);
  }
  function block(body) {
    for (const line of body) {
      tick();
      check(Array.isArray(line),'statement');
      const [op,x,y,...rest] = line;
      if (op === 'return' && line.length === 2) {
        answer = expr(x);
        return;
      } else if (op === 'set' && line.length === 3) {
        assign(x,expr(y));
      } else if (op === 'if' && line.length >= 3) {
        if (expr(x)) block([y,...rest]);
      } else if (op === 'for' && rest.length) {
        let remaining = expr(y);
        while (remaining && answer === undefined) {
          tick();
          const item = remaining & -remaining;
          remaining -= item;
          assign(x,item);
          block(rest);
        }
      } else throw new Invalid('statement or arity');
      if (answer !== undefined) return;
    }
  }
  block(program.body);
  check(answer !== undefined && answer <= constants.all && count(answer) === 6n,'return six inputs');
  const config = t.probes.filter((_,i) => answer & bit(i)).map(p => [p.w,p.y]);
  return { config,cost };
}
module.exports = { Invalid, parse, run, mask, prepare, instructions, limit };

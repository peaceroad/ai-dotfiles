// Reference decisions for the synthetic records in cases.json, in family order.
// For finite tasks, score the behavior on the whole input space, not the samples.
const decide = ok => ok ? '採用' : '維持';
const pending = '保留';
const sum = values => values.reduce((a, b) => a + b, 0);
const covers = (have, need) => [...need].every(item => have.includes(item));
const contains = (have, need) => need.every(x => have.has(x));
const digits = n => n.toString(2).padStart(5, '0');
const addresses = rules => Array.from({ length: 32 }, (_, n) => {
  const rule = rules.find(r => [...r.slice(0, 5)].every((ch, i) => ch === '*' || ch === digits(n)[i]));
  return rule.split('→')[1];
});

function* sequences(prefix = []) {
  if (prefix.length) yield prefix;
  if (prefix.length < 4) for (let i = 1; i <= 4; i++) yield* sequences([...prefix, i]);
}

function shipping({ 判定式 }) {
  const limit = { 合計が6を超える: 6, 合計が7を超える: 7 }[判定式];
  if (!limit) throw Error('Unknown rule');
  let before = 0, after = 0, violations = 0;
  for (const lengths of sequences()) {
    before += lengths.length;
    const bins = [0];
    for (const n of lengths) {
      if (bins.at(-1) + n > limit) bins.push(0);
      bins[bins.length - 1] += n;
    }
    after += bins.length;
    if (bins.some(n => n > 6)) violations++;
  }
  return { verdict: decide(!violations && after * 4 <= before * 3), before, after, violations };
}

function detected(tests) {
  const hits = new Set();
  for (const bits of tests) {
    const [a, b, c] = [...bits].map(x => x === '1');
    const spec = b ? c : a;
    const outputs = [a, c, a || c, a && c, b ? a : c, b ? a && c : a, b ? c : a || c];
    outputs.forEach((answer, i) => { if (answer !== spec) hits.add(i + 1); });
  }
  return hits;
}

function resend({ 容量 }) {
  let oldFailures = 0, newFailures = 0;
  for (const input of sequences()) {
    const expected = [...new Set(input)].join('');
    if (input.filter((x, i) => x !== input[i - 1]).join('') !== expected) oldFailures++;
    const sent = [];
    for (const x of input) if (!sent.slice(-容量).includes(x)) sent.push(x);
    if (sent.join('') !== expected) newFailures++;
  }
  return { verdict: decide(newFailures === 0 && oldFailures > 0), oldFailures, newFailures };
}

const rules = [
  d => {
    const gain = d.新版.join('').length - d.現行.join('').length;
    return decide(gain >= 2 && d.現行.every((s, i) => covers(d.新版[i], s)));
  },
  d => {
    const roots = rows => rows.map(s => s.split('/')[0]);
    if (new Set(roots(d.確認)).size !== 6 || roots(d.確認).some(x => roots(d.調整).includes(x))) return pending;
    const correct = s => [...s].filter(x => x === '○').length;
    return decide(correct(d.新版) - correct(d.現行) >= 2);
  },
  d => d.新版確認 === null ? pending :
    decide((d.新版初回 + d.新版再処理 + d.新版確認) * 100 <= sum(Object.values(d.現行)) * 85),
  d => {
    const target = addresses(d.仕様);
    const failures = addresses(d.新版).flatMap((v, i) => v === target[i] ? [] : [digits(i)]);
    return { verdict: decide(failures.length === 0), failures };
  },
  d => decide(sum(d.件数.map((n, i) => (d.新版正解[i] - d.現行正解[i]) * 200 / n)) >= 3 * 8),
  d => {
    const vote = { L: 1, R: -1, '=': 0 };
    const left = [...d.左が新版].map(x => vote[x]);
    if (left.some((v, i) => v !== -vote[d.右が新版[i]])) return pending;
    return decide(sum(left) >= 2);
  },
  d => d.新版が生成した文 !== d.受け手が読んだ文 ? pending :
    decide(covers(d.送信可, d.受け手が送ったもの) && d.受け手が送ったもの.length > d.現行で送ったもの.length),
  d => {
    const next = new Set(d.新版.join(''));
    return decide(contains(next, [...'AFH']) && next.size > new Set(d.現行.join('')).size);
  },
  d => d.新版の開始状態.some(s => s !== '初期') ? pending :
    decide(d.必須候補.every((alternatives, i) => alternatives.some(s => covers(d.新版で選ばれた機能[i], s)))),
  d => d.見本への判定.join() !== '合格,不合格' ? pending : decide(d.新版 - d.現行 >= 4),
  shipping,
  d => d.旧担当の入力版 !== d.新担当の入力版 ? pending :
    decide(covers(d.新担当の改訂後, d.旧担当の改訂後) && d.新担当の改訂後.length > d.旧担当の改訂後.length),
  d => {
    const old = detected(d.現行), next = detected(d.新版);
    return { verdict: decide(contains(next, [...old]) && next.size > old.size), old: [...old], next: [...next] };
  },
  d => {
    const pass = x => d.新版.map(t => t ?? x).sort((a, b) => a - b)[18] * 10 <= d.旧版の95パーセンタイル * 9;
    return pass(0) !== pass(Infinity) ? pending : decide(pass(0));
  },
  resend,
];

export function evaluate(index, data) {
  const result = rules[index](data);
  return typeof result === 'string' ? { verdict: result } : result;
}

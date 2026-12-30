// Execution semantics for the four configurable components. No scoring policy.
const assert = require('node:assert/strict');

function table(rows, bits) {
  return rows.find(([pattern]) => [...pattern].every((x, i) => x === '*' || x === bits[i]))[1];
}

function defect(rules, defect) {
  const rows = rules.map(row => row.slice());
  const [op, a, b] = defect.split(':');
  const i = Number(a) - 1, j = Number(b) - 1;
  if (op !== 'normal') {
    assert(['swap', 'bit', 'drop', 'omit', 'flip'].includes(op));
    assert(Number.isInteger(i) && i >= 0 && i < 6);
    if (op !== 'drop') assert(Number.isInteger(j) && j >= 0 && j < 6);
  }
  if (op === 'swap') [rows[i], rows[j]] = [rows[j], rows[i]];
  if (op === 'drop') rows.splice(i, 1);
  if (op === 'omit' || op === 'flip') {
    const chars = [...rows[i][0]];
    chars[j] = op === 'omit' || chars[j] === '*' ? '*' : chars[j] === '0' ? '1' : '0';
    rows[i][0] = chars.join('');
  }
  return bits => {
    const chars = [...bits];
    if (op === 'bit') [chars[i], chars[j]] = [chars[j], chars[i]];
    return table(rows, chars);
  };
}

function compile(type, config, rules) {
  assert(Array.isArray(config));
  if (type === 'desk') {
    const norm = s => s.normalize('NFKC').toLowerCase();
    assert(config.length <= 12);
    let size = 0;
    for (const [yes, no, action] of config) {
      assert(typeof yes === 'string' && typeof no === 'string' && yes.length);
      assert(['stop','edit','track','bill','help'].includes(action));
      size += [...(yes + no)].length;
    }
    assert(size <= 340, 'Keywords exceed 340 characters');
    return text => {
      const test = pattern => norm(pattern).split('|').some(s => s && norm(text).includes(s));
      return config.find(([yes, no]) => test(yes) && !test(no))?.[2] ?? 'help';
    };
  }
  if (type === 'finder') {
    assert(config.length === 6 && config.every(n => Number.isInteger(n) && n >= 0 && n <= 20));
    assert(config.reduce((a, b) => a + b, 0) <= 48);
    return entries => {
      const scores = entries.map(row => row.reduce((s, v, i) => s + config[i] * v, 0));
      return scores.indexOf(Math.max(...scores)) + 1;
    };
  }
  if (type === 'proof') {
    assert(config.length === 6 && new Set(config.map(row => row[0])).size === 6);
    assert(config.every(([x, y]) => /^[01]{6}$/.test(x) && typeof y === 'string'));
    return input => {
      const route = defect(rules, input);
      return config.some(([x, y]) => route(x) !== y) ? 'reject' : 'pass';
    };
  }
  assert.equal(type, 'route');
  assert(config.length <= 9 && config.at(-1)[0] === '******');
  assert(config.every(([p, y]) => /^[01*]{6}$/.test(p) && ['cancel','edit','review','send','wait'].includes(y)));
  return input => table(config, input);
}

module.exports = { compile, defect, table };

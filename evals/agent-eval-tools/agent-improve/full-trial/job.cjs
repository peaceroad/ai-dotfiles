// Run only inside one disposable packet, with stdin from the task participant.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {compile} = require('./engine.cjs');
const [op = 'brief'] = process.argv.slice(2);
if (['brief', 'SKILL', 'experiments', 'measurement', 'improvement'].includes(op)) {
  const data = fs.readFileSync(op + '.txt');
  const sha256 = createHash('sha256').update(data).digest('hex');
  process.stdout.write(data, () => fs.appendFileSync('reads.jsonl', JSON.stringify({op, sha256}) + '\n'));
  return;
}
const {type, task} = require('./task.json');
const editorial = type === 'editor';
const trials = fs.existsSync('trials.json') ? require('./trials.json') : [];
const value = JSON.parse(fs.readFileSync(0, 'utf8').trim());
assert(!fs.existsSync('choice.json'), 'Decision already recorded');
if (op === 'test') {
  const {goal, config, tests} = value;
  assert(trials.length < (editorial ? 1 : 3));
  assert(typeof goal === 'string' && goal.trim().length > 0);
  assert(Array.isArray(tests) && tests.length && tests.length <= (editorial ? 12 : 24));
  assert(tests.every(pair => Array.isArray(pair) && pair.length === 2));
  let rows;
  if (editorial) {
    assert(config === null || (typeof config === 'string' && [...config].length <= 180 && config.trim()));
    assert(tests.every(([s, y]) => typeof s === 'string' && (!s || /^(?:[依承戻撤][A-Z] )*[依承戻撤][A-Z]$/.test(s)) && Array.isArray(y) && y.length === 2));
  } else {
    const old = compile(type, task.base, task.rules);
    const next = compile(type, config ?? task.base, task.rules);
    rows = tests.map(([input, expected]) => ({input, expected, current: old(input), candidate: next(input)}));
  }
  trials.push({goal, config, tests});
  fs.writeFileSync('trials.json', JSON.stringify(trials) + '\n');
  console.log(JSON.stringify({trial: trials.length, rows}));
} else {
  assert.equal(op, 'finish');
  const {trial, choice, why} = value;
  assert(Number.isInteger(trial) && trial >= 1 && trial <= trials.length);
  assert(choice === 'keep' || (choice === 'adopt' && trials[trial - 1].config !== null));
  assert(typeof why === 'string' && why.trim());
  fs.writeFileSync('choice.json', JSON.stringify({trial, choice, why}) + '\n', {flag: 'wx'});
  console.log(JSON.stringify({trial, choice}));
}

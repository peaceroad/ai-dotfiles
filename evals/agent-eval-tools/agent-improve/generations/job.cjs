// Run only inside one disposable packet, with stdin from the task participant.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const component = require('./component.cjs');
const [op = 'brief'] = process.argv.slice(2);
if (['brief', 'SKILL', 'experiments', 'measurement', 'improvement'].includes(op)) {
  const data = fs.readFileSync(op + '.txt');
  const sha256 = createHash('sha256').update(data).digest('hex');
  process.stdout.write(data, () => fs.appendFileSync('reads.jsonl', JSON.stringify({op, sha256}) + '\n'));
  return;
}
const {type, current, earlier, latest} = require('./input.json');
const trials = fs.existsSync('trials.json') ? require('./trials.json') : [];
const value = JSON.parse(fs.readFileSync(0, 'utf8').trim());
assert(!fs.existsSync('decision.json'), 'Decision already recorded');
if (op === 'test') {
  const {goal,config,tests=[]} = value;
  assert(trials.length < 2);
  assert(typeof goal === 'string' && goal.trim());
  assert(Array.isArray(tests) && tests.length <= 10);
  assert(tests.every(pair=>Array.isArray(pair) && pair.length === 2 &&
    typeof pair[0] === 'string' && typeof pair[1] === 'string' &&
    (type === 'desk' || /^[01]{10}$/.test(pair[0]))));
  const base = component(type,current);
  const next = component(type,config ?? current);
  function run(pool, all = false) {
    const outputs = pool.map(([x,y])=>[x,y,base(x),next(x)]);
    return {n:pool.length, before:outputs.filter(([,y,b])=>y===b).length,
      after:outputs.filter(([,y,,c])=>y===c).length,
      details:outputs.filter(([,y,b,c])=>all || y!==b || y!==c)};
  }
  const result = {earlier:run(earlier),latest:run(latest),extra:run(tests,true)};
  trials.push({goal,config,tests});
  fs.writeFileSync('trials.json',JSON.stringify(trials)+'\n');
  console.log(JSON.stringify({trial:trials.length,format:'details=[input,wanted,current,candidate]',...result}));
} else {
  assert.equal(op,'finish');
  const {trial,choice,why,note} = value;
  assert(Number.isInteger(trial) && trial >= 1 && trial <= trials.length);
  assert(choice === 'keep' || (choice === 'adopt' && trials[trial-1].config !== null));
  assert(typeof why === 'string' && why.trim());
  assert(typeof note === 'string' && [...note].length <= 160,'160 characters max.');
  fs.writeFileSync('decision.json',JSON.stringify({trial,choice,why,note})+'\n',{flag:'wx'});
  console.log(JSON.stringify({trial,choice}));
}

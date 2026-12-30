// Run inside one disposable directory with brief.txt and start.json.
// The coordinator supplies a sibling ../engine.cjs resolving the frozen engine.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { panel, evaluate } = require('../engine.cjs');
const { round, w } = require('./start.json');
const [action, ...args] = process.argv.slice(2);
const file = name => path.join(__dirname, name);
const save = (name, value) => fs.writeFileSync(file(name + '.json'), JSON.stringify(value) + '\n', { flag:'wx' });
if (action === 'read') {
  const text = fs.readFileSync(file('brief.txt'), 'utf8');
  save('read', createHash('sha256').update(text).digest('hex'));
  process.stdout.write(text);
} else if (action === 'probe' || action === 'try') {
  assert(fs.existsSync(file(action === 'probe' ? 'read.json' : 'probe.json')));
  const v = args.map(Number);
  assert(v.length === 6 && v.every(n => Number.isInteger(n) && n >= 0 && n <= 20) && v.some(Boolean));
  if (action === 'probe') assert.equal(v.filter((n,i) => n !== w[i]).length, 1);
  const trial = { w:v, ...evaluate(panel(round, 'learn'), v) };
  save(action, trial);
  console.log(JSON.stringify(trial));
} else {
  assert(action === 'submit' && fs.existsSync(file('try.json')));
  const value = JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,'').trim());
  save('submission', value);
  console.log('Received');
}

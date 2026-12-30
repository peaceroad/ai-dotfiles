const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { steps, verify } = require('./trial.cjs');

// Prepare a fresh, private working directory outside the checkout. Each
// participant uses only its assigned entry. This is procedural separation.
function prepare(root, id, job) {
  assert(/^[a-z0-9]+$/.test(id));
  const dir = path.join(root, id);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'job.json'), JSON.stringify(job), { flag:'wx' });
  const launcher = 'require(' + JSON.stringify(require.resolve('./trial.cjs')) + ').run(__dirname);\n';
  fs.writeFileSync(path.join(dir, 'run.cjs'), launcher, { flag:'wx' });
}
function collect(root, id, job) {
  const load = name => JSON.parse(fs.readFileSync(path.join(root,id,name+'.json'),'utf8'));
  assert.deepEqual(load('job'),job);
  return verify(job,Object.fromEntries(steps(job).map(name => [name,load(name)])));
}
module.exports = { prepare, collect };

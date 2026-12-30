// Keep temporary receipts outside the checkout. Each fresh participant gets
// only a path to its own command. This is an instruction boundary, not an OS sandbox.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { jobs, steps, receive, verify } = require('./trial.cjs');
function setup(root) {
  assert.deepEqual(fs.readdirSync(root),[]);
  for (const { id } of jobs) {
    fs.mkdirSync(path.join(root,id));
    fs.writeFileSync(path.join(root,id,'run.cjs'),
      'require('+JSON.stringify(__filename)+').main(__dirname,process.argv.slice(2));\n',{ flag:'wx' });
  }
}
function main(dir,[action,...args]) {
  const job = jobs.find(j => j.id === path.basename(dir));
  const next = steps.find(key => !fs.existsSync(path.join(dir,key+'.json')));
  if (!job || !next || next !== action) return console.log('Unexpected step');
  try {
    const { value,text } = receive(job,action,args);
    fs.writeFileSync(path.join(dir,action+'.json'),JSON.stringify(value),{ flag:'wx' });
    console.log(text);
  } catch (e) {
    if (e.code !== 'ERR_ASSERTION') throw e;
    console.log('Check argument count and length. Not recorded.');
  }
}
function collect(root) {
  return Object.fromEntries(jobs.map(job => {
    const record = Object.fromEntries(steps.map(k => [k,
      JSON.parse(fs.readFileSync(path.join(root,job.id,k+'.json'),'utf8'))]));
    verify(job,record);
    return [job.id,record];
  }));
}
module.exports = { setup,main,collect };

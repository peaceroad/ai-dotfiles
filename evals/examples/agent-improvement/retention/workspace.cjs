// Private, one-use receipts. The participant is instructed to use one path.
// This separates messages by procedure, not by OS permissions.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { jobs,predecessor,start,prompt,trial,finish,digest } = require('./trial.cjs');
const steps = ['read','first','second','submit'];
const file = (dir,k) => path.join(dir,k+'.json');
const load = (dir,k) => JSON.parse(fs.readFileSync(file(dir,k),'utf8'));
function setup(root) {
  assert.deepEqual(fs.readdirSync(root),[]);
  for (const { id } of jobs) {
    fs.mkdirSync(path.join(root,id));
    fs.writeFileSync(path.join(root,id,'run.cjs'),
      'require('+JSON.stringify(__filename)+').main(__dirname,process.argv.slice(2));\n',{ flag:'wx' });
  }
  fs.writeFileSync(file(root,'origin'),JSON.stringify(start()),{ flag:'wx' });
}
function main(dir,[action,...args]) {
  const job = jobs.find(j => j.id === path.basename(dir));
  const key = steps.find(k => !fs.existsSync(file(dir,k)));
  if (!job || !key || key !== action) return console.log('Unexpected step');
  const root = path.dirname(dir), prior = predecessor(job);
  const state = prior ? load(path.join(root,prior.id),'submit').next : load(root,'origin');
  if (!args.every(x => x.trim() && x.length <= 6000 && !/[\r\n]/.test(x))) return console.log('Check arguments. Not recorded.');
  let receipt,text;
  if (key === 'read' && !args.length) {
    text = prompt(job,state);
    receipt = { hash:digest(text) };
  } else if (['first','second'].includes(key) && args.length === 1) {
    const t = trial(job,state,args[0],key === 'second' ? load(dir,'first').source : null);
    receipt = { raw:args[0],...t };
    text = JSON.stringify(t.response);
  } else if (key === 'submit' && args.length === (job.revise ? 3 : 2) &&
      ['1','2'].includes(args[0]) && Array.from(args[1]).length <= 200 &&
      (!job.revise || Array.from(args[2]).length <= 240)) {
    const result = finish(job,state,['first','second'].map(k => load(dir,k)),args);
    receipt = { args,...result };
    text = 'Received';
  } else return console.log('Check arguments and length. Not recorded.');
  fs.writeFileSync(file(dir,key),JSON.stringify(receipt),{ flag:'wx' });
  console.log(text);
}
function collect(root) {
  return Object.fromEntries(jobs.map(({ id }) => {
    const dir = path.join(root,id);
    const take = k => {
      const { raw,response } = load(dir,k);
      return { raw,response };
    };
    const { args,next,decision,selection } = load(dir,'submit');
    return [id,{ ...load(dir,'read'),first:take('first'),second:take('second'),args,decision,
      transition:digest(JSON.stringify({ next,selection })) }];
  }));
}
module.exports = { setup,main,collect };

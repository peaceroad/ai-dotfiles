const { H1, set, describe, sample, ranked } = require('./tables.cjs');
const orders = [
  ['B','review','A','D','C'],
  ['D','A','review','C','B'],
  ['review','B','C','A','D']
];
function job4(block, arm, selected) {
  const key = 'four-' + block;
  const ranks = ranked(describe(set(key + '/pool',24),H1.w));
  const job = { key, parent:H1, pool:true };
  if (arm === 'review') job.reviewer = true;
  else if (arm === 'B') job.self = true;
  else {
    job.ids = { A:sample, C:selected, D:ranks }[arm];
    if (!job.ids) throw new Error('Missing reviewed panel');
    job.ids = job.ids.slice().sort((a,b) => a-b);
  }
  return job;
}
module.exports = { orders, job4 };

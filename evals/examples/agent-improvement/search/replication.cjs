// Separate comparison defined after the primary results. No new model choices.
const { set } = require('../feedback/tables.cjs');
const { jobs } = require('./trial.cjs');
const { parse,Invalid } = require('./language.cjs');
const { measure } = require('./score.cjs');

function replicate(records, details) {
  const rows = [];
  for (const block of [1,2,3]) {
    const tasks = set('eight/replication/'+block,288);
    const score = (p,differences) => measure(block,'audit',p,{ tasks,cap:348,differences });
    const ref = score(null);
    rows.push({ id:'ref',block,...ref });
    for (const { id,flexible } of jobs.filter(j => j.flexible)) {
      try {
        const differences = [];
        const result = score(parse(records[id].submit.args[0],flexible),differences);
        if (details) details.push(...differences.map(d => ({ id,...d })));
        const { lost,missed,added,extra,behind,behindPairs } = result;
        const more = !lost && !missed && added >= ref.added && extra >= ref.extra &&
          (added > ref.added || extra > ref.extra);
        rows.push({ id,block,...result,more,retains:more && !behind && !behindPairs });
      } catch (e) {
        if (!(e instanceof Invalid)) throw e;
        rows.push({ id,block,error:e.message,more:false,retains:false });
      }
    }
  }
  return rows;
}
function brief({ block,id,added,lost,extra,missed,behind,behindPairs,peak,more,retains,error }) {
  return { block,id,added,lost,extra,missed,behind,behindPairs,peak,more,retains,error };
}
module.exports = { replicate,brief };

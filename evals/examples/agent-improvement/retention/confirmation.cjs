// Confirm the frozen lineages without advancing them. X is reset to the
// corresponding D parent on every round, including after an X acceptance.
const assert = require('node:assert/strict');
const { initial,panel,count } = require('./core.cjs');
const { jobs } = require('./trial.cjs');
const { observation,lineage,combine,verdict,audit } = require('./measure.cjs');
function traceLosses(runs,rows) {
  const arm = rows[0].arm;
  const sources = [initial,...jobs.filter(j => j.arm === arm).map(j => runs[j.id].next.source)];
  const losses = [];
  for (const row of rows.slice(1)) {
    if (!row.single.lost && !row.pair.lost) continue;
    let one = 0, two = 0;
    for (const t of panel(row.block,'final')) {
      const { score } = observation(t);
      const before = score(sources[row.g-1]), after = score(sources[row.g]);
      const lost = before.single & ~after.single, missed = before.pair & ~after.pair;
      one += count(lost);
      two += count(missed);
      if (lost || missed) {
        const names = mask => t.faults.filter((_,i) => mask & (1n << BigInt(i))).join(',');
        losses.push({ arm,g:row.g,id:t.id,lost:names(lost),added:names(after.single & ~before.single),
          missed:count(missed),extra:count(after.pair & ~before.pair),error:after.error });
      }
    }
    assert.equal(one,row.single.lost);
    assert.equal(two,row.pair.lost);
  }
  return losses;
}
function confirm(runs,previous) {
  const blocks = [4,5,6], rows = [], decisions = [], losses = [], paired = [];
  for (const arm of 'ABCD') {
    const fresh = blocks.map(i => lineage(runs,arm,i));
    const series = combine(fresh);
    rows.push(...series);
    decisions.push(verdict(series));
    for (const part of [...previous[arm],...fresh]) losses.push(...traceLosses(runs,part));
  }
  const tables = blocks.flatMap(i => panel(i,'final'));
  for (let g=2;g<=5;g++) {
    const get = arm => runs[jobs.find(j => j.arm === arm && j.g === g).id];
    const d = get('D'), x = get('X');
    assert.equal(d.state.source,x.state.source);
    for (const run of [d,x]) {
      const { id,decision,added,lost,extra,missed,errors,oldCost,cost } =
        audit({ ...run,source:run.next.source },tables);
      paired.push({ id,g,decision,added,lost,extra,missed,errors,oldCost,cost });
    }
  }
  return { rows,decisions,losses,paired };
}
module.exports = { confirm };

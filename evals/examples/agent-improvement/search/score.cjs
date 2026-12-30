// Independent execution of both H1 and every distinct submitted suite.
// Never expose the benchmark or the compound faults through the participant interface.
const assert = require('node:assert/strict');
const { compile } = require('../../../agent-eval-tools/agent-improve/full-trial/engine.cjs');
const { H1, outcome, digest } = require('../feedback/tables.cjs');
const { doubles } = require('../feedback/confirm.cjs');
const { proposals } = require('../feedback/exchange.cjs');
const { jobs, panel, verify } = require('./trial.cjs');
const { Invalid, parse, run, mask, prepare, limit } = require('./language.cjs');
const count = n => n.toString(2).replaceAll('0','').length;
const cache = new WeakMap();
function detected(list, fails) {
  let bits = 0n;
  for (const [i,f] of list.entries()) if (fails(f)) bits |= 1n << BigInt(i);
  return bits;
}
function evaluator(t, audit) {
  if (cache.has(t)) {
    const old = cache.get(t);
    assert.equal(old.audit,audit);
    return old;
  }
  const compound = audit ? Array.from(doubles(t)) : [];
  const results = new Map();
  function score(config) {
    const inputs = mask(config);
    assert.equal(count(inputs),6);
    const judge = compile('proof',config,t.rules);
    assert.equal(judge('normal'),'pass');
    if (!results.has(inputs)) {
      const singles = detected(t.faults,op => judge(op) === 'reject');
      assert.equal(singles,prepare(t).coverage(inputs,'cover'));
      const pairs = detected(compound,f => config.some(([x]) => f.has(x)));
      results.set(inputs,{ inputs,singles,pairs });
    }
    return results.get(inputs);
  }
  const baseline = outcome(t,H1.w);
  const base = score(baseline.config);
  assert.equal(base.singles,prepare(t).constants.known);
  const { tests,gain } = proposals(t,baseline,true).at(-1);
  const ref = score(tests);
  assert.equal(base.singles & ~ref.singles,0n);
  assert.equal(count(ref.singles & ~base.singles),gain);
  const record = { audit, score, base, ref, total:compound.length };
  cache.set(t,record);
  return record;
}
function measure(block,part,program,{ cap = limit, guard = false, tasks = panel(block,part), differences } = {}) {
  const audit = part === 'audit' || part === 'final';
  const stats = { tables:0, known:0, knownHits:0, pairs:0, pairHits:0, changed:0, same:0,
    added:0, lost:0, extra:0, missed:0, behind:0, behindPairs:0, cost:0, peak:0 };
  const configs = [];
  for (const t of tasks) {
    const { score,base,ref,total } = evaluator(t,audit);
    const trial = program ? run(t,program,cap) : null;
    let result = trial ? score(trial.config) : ref;
    if (guard && ((base.singles & ~result.singles) || result.singles === base.singles)) result = base;
    const { inputs,singles,pairs } = result;
    const cost = trial ? trial.cost : 348;
    assert(cost >= 0 && cost <= cap);
    configs.push(inputs.toString(16));
    stats.tables++;
    stats.cost += cost;
    stats.peak = Math.max(stats.peak,cost);
    stats.known += t.faults.length;
    stats.knownHits += count(base.singles);
    stats.pairs += total;
    stats.pairHits += count(base.pairs);
    stats.changed += Number(inputs !== base.inputs);
    stats.same += Number(inputs === ref.inputs);
    stats.added += count(singles & ~base.singles);
    stats.lost += count(base.singles & ~singles);
    stats.extra += count(pairs & ~base.pairs);
    stats.missed += count(base.pairs & ~pairs);
    stats.behind += count(ref.singles & ~singles);
    stats.behindPairs += count(ref.pairs & ~pairs);
    if (differences && ((ref.singles & ~singles) || (ref.pairs & ~pairs))) {
      differences.push({ table:t.id, refAdded:count(ref.singles & ~base.singles),
        added:count(singles & ~base.singles), behind:count(ref.singles & ~singles),
        refExtra:count(ref.pairs & ~base.pairs), extra:count(pairs & ~base.pairs),
        behindPairs:count(ref.pairs & ~pairs) });
    }
  }
  return { ...stats, suites:digest(configs.join('/')) };
}
function verdict(row,benchmark) {
  const { select,confirm,audit,final } = row;
  const pass = select.added > 0 && !select.lost && !confirm.lost;
  const safe = r => r.added > 0 && !r.lost && !r.missed;
  const improves = pass && safe(audit) && safe(final);
  const match = improves && ['audit','final'].every(k =>
    row[k].added >= benchmark[k].added && row[k].extra >= benchmark[k].extra);
  const better = match && ['audit','final'].some(k =>
    row[k].added > benchmark[k].added || row[k].extra > benchmark[k].extra);
  const peak = Math.max(select.peak,confirm.peak,audit.peak,final.peak);
  return { pass,improves,match,better,peak };
}
function study(records) {
  assert.deepEqual(Object.keys(records),jobs.map(j => j.id));
  for (const job of jobs) verify(job,records[job.id]);
  const measured = new Map();
  function evaluate(block,program,source,cap = limit) {
    const row = {};
    for (const part of ['select','confirm','audit','final']) {
      const key = JSON.stringify([part === 'final' ? 0 : block,part,source,cap]);
      if (!measured.has(key)) measured.set(key,measure(block,part,program,{ cap }));
      row[part] = measured.get(key);
    }
    return row;
  }
  const refs = [1,2,3,4].map(block => {
    const row = evaluate(block,null,null);
    return { block,...row,...verdict(row,row) };
  });
  const rows = [], capped = [], weights = new Map();
  for (const { id,arm,block,flexible } of jobs) {
    const cases = ['probe','try','submit'];
    if (flexible) cases.push('capped');
    for (const step of cases) {
      const reduced = step === 'capped';
      const out = reduced ? capped : rows;
      const entry = records[id][reduced ? 'submit' : step], source = entry.args[0];
      const info = { id,block,arm,step };
      try {
        if (entry.response?.error) throw new Invalid(entry.response.error);
        const program = parse(source,flexible);
        const row = evaluate(block,program,source,reduced ? 348 : limit);
        out.push({ ...info,...row,...verdict(row,refs[block-1]) });
        if (!flexible && step !== 'submit' && !weights.has(program.w.join())) {
          const guarded = measure(block,'final',program,{ guard:true });
          weights.set(program.w.join(),{ raw:row.final,guarded });
        }
      } catch (e) {
        if (!(e instanceof Invalid)) throw e;
        out.push({ ...info,error:e.message,pass:false,improves:false,match:false,better:false });
      }
    }
  }
  return { refs,rows,capped,weights:Object.fromEntries(weights) };
}
function summary(row) {
  if (row.error) return { id:row.id,error:row.error };
  const scores = x => [x.added,x.lost,x.extra,x.missed].join('/');
  return { id:row.id ?? 'ref'+row.block,arm:row.arm ?? '-',step:row.step ?? '-',
    select:row.select.added+'/'+row.select.lost, confirm:row.confirm.added+'/'+row.confirm.lost,
    pass:row.pass, audit:scores(row.audit), final:scores(row.final), peak:row.peak,
    same:row.audit.same+row.final.same, behind:row.audit.behind+row.final.behind,
    behindPairs:row.audit.behindPairs+row.final.behindPairs,
    improves:row.improves, match:row.match, better:row.better };
}
module.exports = { study,verdict,summary,measure };

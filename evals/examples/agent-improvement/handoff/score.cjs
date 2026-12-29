// Compare the original noted runs with the branches without notes.
// Do not load final rows into the worker's context.
const {start, advance, evaluate, pools} = require('../generations/lineage.cjs');
const {summarize} = require('../generations/score.cjs');
const previous = require('../generations/results.json').records;
const {parent} = require('./branches.cjs');
const plan = require('./protocol.json');
const records = require('./results.json').records;
const extra = require('./new-subjects.json');
const {paths} = plan;
const fresh = Object.entries(extra).flatMap(([y,ss])=>ss.map(s=>[s,y]));
const avg = a=>a.reduce((sum,n)=>sum+n,0)/a.length;
const pct = (n,count)=>100*n/count;
const labels = {plain:['A','C'],skill:['B','D']};

function main() {
  const withheld = {};
  for (const [id,branch] of paths) {
    withheld[id+1] = previous[id+1];
    for (let n=2;n<=5;n++) withheld[id+n] = records[branch+n];
  }
  const denied = summarize(withheld), noted = summarize(previous);
  const series = {};
  for (const mode of Object.keys(labels)) {
    for (const [i,source] of [denied,noted].entries()) {
      const subset = source.paths.filter(t=>t.mode===mode);
      const steps = subset.flatMap(t=>t.steps.slice(1));
      const applied = steps.filter(s=>s.outcome==='applied');
      const scores = source.means[mode].scores;
      series[labels[mode][i]] = {
        scores,mean2to5:avg(scores.slice(2)),afterFirst:scores[5]-scores[1],
        trials:steps.reduce((n,s)=>n+s.proposals.length,0),
        kept:steps.filter(s=>s.choice==='keep').length,applied:applied.length,
        blocked:steps.filter(s=>s.outcome.startsWith('blocked')).length,
        repeated:steps.filter(s=>s.repeated).length,
        lostAny:applied.filter(s=>s.active.losses).length,
        netWorse:applied.filter(s=>s.active.before>s.active.after).length
      };
    }
  }
  const paired = denied.paths.map((without,i)=>{
    const withNotes = noted.paths[i];
    const diff = withNotes.scores.map((v,n)=>v-without.scores[n]);
    return {id:without.id,type:without.type,mode:without.mode,order:without.order,
      without,withNotes,diff,points:pct(diff[5],without.audit.n)};
  });
  return {series,paired};
}

function effects({A,B,C,D}) {
  return {noSkill:C-A,skill:D-B,notes:((C-A)+(D-B))/2,
    skillNoNotes:B-A,skillWithNotes:D-C,interaction:(D-B)-(C-A)};
}

function endpoint(state, record, rows) {
  const {type,current} = state;
  const {trials,decision} = record;
  const proposal = trials[decision.trial-1].config ?? current;
  const next = advance(state,record);
  const test = version=>evaluate(type,current,version,rows);
  return {nominated:test(proposal),active:test(next.current),outcome:next.history.at(-1).outcome};
}

// One paired comparison on each no-note parent, one on each reference parent.
// The note intervention affects only the delivered packet in this last step.
function comparisons(sets) {
  const out = [];
  for (const [id,branch,add,remove] of paths) {
    const {type,mode,order} = start(id), rows = sets[type];
    for (const prior of [false,true]) {
      const state = parent((prior?remove:branch)+5,records);
      const no = endpoint(state,records[(prior?remove:branch)+5],rows);
      const yes = endpoint(state,prior?previous[id+5]:records[add+5],rows);
      const diff = key=>yes[key].after - no[key].after;
      out.push({id,type,mode,order,prior,n:rows.length,no,yes,
        diff:diff('active'),points:pct(diff('active'),rows.length),
        proposedPoints:pct(diff('nominated'),rows.length)});
    }
  }
  return out;
}

function rowsFor(filter) {
  const out = {};
  for (const type of ['desk','routing']) {
    const audit = pools[type].audit;
    const tests = new Set();
    for (const family of paths.filter(([id])=>start(id).type===type)) {
      for (const [i,name] of family.entries()) {
        for (let n=i===0?1:i===1?2:5;n<=5;n++) {
          const r = (i===0?previous:records)[name+n];
          for (const t of r.trials) for (const [s] of t.tests) tests.add(s);
        }
      }
    }
    const source = filter.startsWith('fresh') && type==='desk' ? fresh : audit;
    out[type] = filter.endsWith('disjoint') ? source.filter(([s])=>!tests.has(s)) : source;
  }
  return out;
}

function summary(filter) {
  const sets = rowsFor(filter);
  const pairs = comparisons(sets);
  const cells = {A:[],B:[],C:[],D:[]};
  for (const row of pairs) {
    const key = labels[row.mode][Number(row.prior)];
    const final = (row.prior ? row.yes : row.no).active;
    cells[key].push(pct(final.after,final.n));
  }
  const scores = Object.fromEntries(Object.entries(cells).map(([k,v])=>[k,avg(v)]));
  return {sets,pairs,scores,effects:effects(scores)};
}

function contrast(rows) {
  return {count:rows.length,points:avg(rows.map(x=>x.points)),
    proposed:avg(rows.map(x=>x.proposedPoints)),
    winTieLoss:[1,0,-1].map(sign=>rows.filter(x=>Math.sign(x.diff)===sign).length)};
}
module.exports = {main,summary,effects,contrast,fresh};

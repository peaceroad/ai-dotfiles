// Only run after choices and successor packets are frozen. Never use for promotion.
const {start,build,advance,pools,evaluate} = require('./lineage.cjs');
const plan = require('./protocol.json');
const component = require('./component.cjs');

function assess(id, records, rows) {
  let state = start(id);
  const {type,current:initial} = state;
  const judge = config => {
    const fn = component(type,config);
    return rows.map(([s,y])=>fn(s) === y);
  };
  const first = judge(initial), trajectory = [first];
  const rejected = new Set(), steps = [];
  for (let n=1; n<=plan.generations; n++) {
    const record = records[id+n], {choice,trial} = record.decision;
    const {current} = state, {earlier,latest} = build(state).input;
    const scale = config => evaluate(type,current,config,rows);
    const proposals = record.trials.map(t => scale(t.config ?? current));
    const nominated = record.trials[trial-1].config ?? current;
    const repeated = record.trials.some(t => t.config && rejected.has(JSON.stringify(t.config)));
    const seenInputs = [...earlier,...latest];
    const dev = evaluate(type,current,nominated,seenInputs);
    const next = advance(state,record), result = next.history.at(-1);
    const active = scale(next.current);
    for (const {config} of record.trials) {
      if (config && JSON.stringify(config)!==JSON.stringify(next.current)) rejected.add(JSON.stringify(config));
    }
    steps.push({id,n,choice,repeated,dev,gate:result.gate,outcome:result.outcome,
      proposals,nominated:proposals[trial-1],active});
    trajectory.push(judge(next.current));
    state = next;
  }
  const count = f => rows.filter(([x,y],i)=>f(trajectory.map(r=>r[i]),y)).length;
  const audit = evaluate(type,initial,state.current,rows);
  return {
    id,type,mode:state.mode,order:state.order,
    scores:trajectory.map(v=>v.filter(Boolean).length),audit,
    critical:count((v,y)=>y===plan.critical[type] && !v.at(-1)),
    everLost:count(v=>v.some((x,i)=>i && v[i-1] && !x)),
    lostAtEnd:count(v=>!v.at(-1) && v.some(Boolean)),
    recurrence:count(v=>v.some((x,i)=>!x && i && v[i-1] && v.slice(0,i-1).includes(false))),
    steps
  };
}
function summarize(records, filter = 'all') {
  const tested = {};
  for (const [id,type] of plan.paths) {
    tested[type] ??= new Set();
    for (let n=1;n<=plan.generations;n++) for (const t of records[id+n].trials) {
      for (const [x] of t.tests) tested[type].add(x);
    }
  }
  const paths = plan.paths.map(([id,type])=>{
    let rows = pools[type].audit;
    if (filter === 'disjoint') rows = rows.filter(([s])=>!tested[type].has(s));
    if (filter === 'fresh' && type === 'desk') rows = rows.slice(50);
    return assess(id,records,rows);
  });
  const means = {};
  for (const mode of ['plain','skill']) {
    const subset = paths.filter(t=>t.mode===mode);
    const avg = f=>subset.reduce((total,t)=>total+f(t),0)/subset.length;
    const scores = paths[0].scores.map((_,i)=>avg(t=>100*t.scores[i]/t.audit.n));
    const steps = subset.flatMap(t=>t.steps);
    const sum = f=>steps.filter(f).length;
    means[mode] = {
      scores,postFirst:scores.at(-1)-scores[1],meanActive:scores.slice(1).reduce((a,b)=>a+b)/plan.generations,
      trials:steps.reduce((n,x)=>n+x.proposals.length,0),kept:sum(s=>s.choice==='keep'),
      applied:sum(s=>s.outcome==='applied'),blocked:sum(s=>s.outcome.startsWith('blocked')),
      blockedCritical:sum(s=>s.outcome==='blocked-critical'),
      repeated:sum(s=>s.repeated),stepsWithLoss:sum(s=>s.active.losses),
      regressions:sum(s=>s.active.after < s.active.before),
      criticalLossSteps:sum(s=>s.active.criticalLosses)
    };
  }
  return {paths,means};
}

module.exports = {summarize};

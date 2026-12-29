// Separate development and promotion cohorts. Final checks never enter build() or advance().
const component = require('./component.cjs');
const plan = require('./protocol.json');
const desk = require('../../../agent-eval-tools/agent-improve/full-trial/tasks.json').desk;
const examples = require('./subjects.json');
const previous = require('../../../agent-eval-tools/agent-improve/full-trial/external.json').desk;

function oracle(s) {
  const [art,ok,eng,bilingual,price,checked,change,corrected,special,signed] = [...s].map(Number);
  if (art && !ok) return 'rights';
  if (change && !corrected && (price || special)) return 'edit';
  if (eng && !bilingual) return 'lang';
  if (price && !checked) return 'edit';
  if ((change && !corrected) || (special && !signed)) return 'review';
  return 'ready';
}

const flatten = group => Object.entries(group).flatMap(([y,inputs])=>inputs.map(s=>[s,y]));
const batches = group => Array.from({length:5},(_,i)=>Object.entries(group).flatMap(
  ([y,inputs])=>inputs.slice(2*i,2*i+2).map(s=>[s,y])));
const routing = Array.from({length:1024},(_,i)=>i.toString(2).padStart(10,'0')).map(s=>[s,oracle(s)]);
let seed = plan.seed;
for (let i=routing.length-1;i>0;i--) {
  seed = (1664525*seed+1013904223) >>> 0;
  const j = Math.floor(seed * (i+1) / 2**32);
  [routing[i],routing[j]] = [routing[j],routing[i]];
}
const pools = {
  desk:{open:batches(examples.open),gate:batches(examples.gate),
    audit:[...flatten(previous),...flatten(examples.fresh)]},
  routing:{open:Array.from({length:5},(_,i)=>routing.slice(i*16,i*16+16)),
    gate:Array.from({length:5},(_,i)=>routing.slice(80+i*24,104+i*24)),audit:routing.slice(200)}
};

function start(id) {
  const [,type,mode,order] = plan.paths.find(row=>row[0]===id);
  const {base,...spec} = type === 'desk' ? desk : plan.routing;
  return {id,type,mode,order,spec,round:1,current:base,history:[]};
}
function chunks(state,name) {
  const groups = pools[state.type][name].slice();
  return (state.order === 1 ? groups : groups.reverse()).slice(0,state.round);
}
function build(state) {
  const {type,mode,spec,current,history,round} = state;
  const groups = chunks(state,'open');
  const latest = groups.pop();
  const input = {type,round,spec,critical:plan.critical[type],current,history,earlier:groups.flat(),latest};
  const brief = [plan.common,plan.method[mode],plan.controls,plan.instructions,JSON.stringify(input)].join('\n\n')+'\n';
  return {input,brief};
}
function evaluate(type,current,next,rows) {
  const base = component(type,current), candidate = component(type,next);
  let before = 0, after = 0, losses = 0, criticalLosses = 0;
  for (const [x,y] of rows) {
    const old = base(x)===y, now = candidate(x)===y;
    before += old;
    after += now;
    losses += old && !now;
    criticalLosses += old && !now && y === plan.critical[type];
  }
  return {n:rows.length,before,after,gains:after-before+losses,losses,criticalLosses};
}
function advance(state,record) {
  const {round,type,current,history} = state;
  const {choice,trial,note} = record.decision;
  const candidate = record.trials[trial-1].config ?? current;
  const gate = evaluate(type,current,candidate,chunks(state,'gate').flat());
  const outcome = choice === 'keep' ? 'keep' : gate.criticalLosses ? 'blocked-critical' :
    gate.after <= gate.before ? 'blocked-score' : 'applied';
  const summary = {round,choice,outcome,gate,note};
  return {...state,round:round+1,current:outcome==='applied'?candidate:current,history:[...history,summary]};
}
module.exports = {start,build,advance,evaluate,pools,oracle,chunks};

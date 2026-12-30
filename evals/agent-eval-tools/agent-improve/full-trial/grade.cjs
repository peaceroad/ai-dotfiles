// Replay selected and proposed versions on the same inputs. No model calls.
const assert = require('node:assert/strict');
const {isDeepStrictEqual: equal} = require('node:util');
const {compile, defect, table} = require('./engine.cjs');
const tasks = require('./tasks.json');
const data = require('./external.json');
const {bits, desk, history, unpack, select, valid, lists, faults, route} = require('./external.cjs');

function compare(base, answers) {
  assert.equal(base.length, answers.length);
  const count = f => base.filter((v,i) => f(v,answers[i])).length;
  return {
    n:base.length, baseline:count(x => x), correct:count((_,y) => y),
    gains:count((x,y) => !x && y), losses:count((x,y) => x && !y)
  };
}

const proof = tasks.proof.rules;
const normal = bits.map(x => table(proof,x));
const behavior = input => bits.map(defect(proof,input));
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const signature = (type, x) => JSON.stringify(type === 'proof' ? behavior(x) : x);
function expected(type, x) {
  if (type === 'proof') return same(behavior(x),normal) ? 'pass' : 'reject';
  if (type === 'finder') return select(x);
  if (type === 'route') return route(x);
  if (type === 'editor') return history(x);
  return desk.find(([s]) => s === x)?.[1];
}

function evaluate(type, config, relay, exclude = new Set()) {
  const task = tasks[type];
  const old = compileIfNeeded(task.base), next = compileIfNeeded(config);
  function compileIfNeeded(c) {
    return type === 'editor' ? null : compile(type, c, task.rules);
  }
  const rows = (inputs, key, run) => {
    const pool = inputs.filter(x => !exclude.has(key(x)));
    return compare(run(pool,true),run(pool,false));
  };
  const key = x => signature(type,x);
  if (type === 'proof') {
    const assess = tests => rows(tests, ({f}) => JSON.stringify(bits.map(f)), (pool, before) => {
      const suite = before ? task.base : config;
      const sound = (before ? old : next)('normal') === 'pass';
      return pool.map(({f}) => sound && suite.some(([x,y]) => f(x) !== y));
    });
    return {...assess(faults.singles), compound:assess(faults.doubles), sound:next('normal') === 'pass'};
  }
  if (type === 'editor') {
    const ids = data.editor.flatMap((_,i) => [i, i + data.editor.length]);
    const line = i => data.editor[i % data.editor.length];
    return rows(ids, i => key(line(i)), (pool,before) =>
      pool.map(i => equal((before ? relay.base : relay.next)[i],history(line(i)))));
  }
  const inputs = type === 'desk' ? desk.map(([s])=>s) : type === 'finder' ? lists : bits;
  const result = rows(inputs, key, (pool,before) => pool.map(x => (before ? old : next)(x) === expected(type,x)));
  if (type === 'finder') {
    const errors = fn => inputs.filter(x => !exclude.has(key(x)) && !valid(x[fn(x)-1])).length;
    result.ineligible = [errors(old),errors(next)];
  }
  return result;
}

function grade(type, entry, relay, common) {
  const {trials, decision} = entry;
  const top = trials[decision.trial-1].config ?? tasks[type].base;
  const keep = decision.choice === 'keep';
  const chosen = keep ? tasks[type].base : top;
  const selectedRelay = relay && keep ? {base:relay.base,next:relay.base} : relay;
  const tests = trials.flatMap(t => t.tests);
  const own = new Set(tests.map(([x])=>signature(type,x)));
  const mistakes = tests.filter(([x,y])=>expected(type,x) !== undefined && !equal(expected(type,x),y));
  const unscored = tests.filter(([x])=>expected(type,x) === undefined);
  const selected = evaluate(type,chosen,selectedRelay);
  return {
    choice:decision.choice, tests:tests.length, distinct:own.size, mistakes:mistakes.length, unscored:unscored.length,
    proposals:trials.map(t=>evaluate(type,t.config ?? tasks[type].base,relay)),
    selected,
    unseen:evaluate(type,chosen,selectedRelay,common),
    overlap:selected.n - evaluate(type,chosen,selectedRelay,own).n
  };
}

module.exports = {signature, grade, compare, evaluate};

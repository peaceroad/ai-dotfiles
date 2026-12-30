// The live gate operates on known single faults only. The withheld evaluations
// are loaded by a separate replay after the lineage is closed.
const assert = require('node:assert/strict');
const { H1, set, outcome } = require('../feedback/tables.cjs');
const { parse, run, Invalid, prepare, mask } = require('../search/language.cjs');
const { compile } = require('../../../agent-eval-tools/agent-improve/full-trial/engine.cjs');
const initial = require('../search/records.json').t13.probe.args[0];
const budget = 348;
const width = 4000;
const sizes = { anchor:64, learn:48, select:64, confirm:64, audit:96, final:288 };
function panel(g,part) {
  assert(Object.hasOwn(sizes,part));
  return set('nine/'+g+'/'+part,sizes[part]);
}
const count = n => n.toString(2).replaceAll('0','').length;
const programs = new Map(), cache = new WeakMap();
function program(source) {
  if (!programs.has(source)) {
    const p = parse(source,true,width);
    if (!p.body) throw new Invalid('expected procedure');
    programs.set(source,p);
  }
  return programs.get(source);
}
function execute(t,source) {
  if (!cache.has(t)) cache.set(t,new Map());
  const seen = cache.get(t);
  if (seen.has(source)) return seen.get(source);
  const { constants,coverage } = prepare(t);
  let entry;
  try {
    const { config,cost } = run(t,program(source),budget);
    const inputs = mask(config);
    const hits = coverage(inputs,'cover');
    entry = { inputs,hits,cost,error:null };
  } catch (e) {
    if (!(e instanceof Invalid)) throw e;
    // Account for the failed table. A failed candidate cannot pass selection.
    entry = { inputs:constants.base,hits:constants.known,cost:budget,error:e.message };
  }
  seen.set(source,entry);
  return entry;
}
function verifyHits(t,entry) {
  const config = t.probes.filter((_,i) => entry.inputs & (1n << BigInt(i))).map(p => [p.w,p.y]);
  const judge = compile('proof',config,t.rules);
  assert.equal(judge('normal'),'pass');
  let hits = 0n;
  for (const [i,f] of t.faults.entries()) if (judge(f) === 'reject') hits |= 1n << BigInt(i);
  assert.equal(hits,entry.hits);
}
// Checks against executable faults are not part of the search budget.
// Cache only inside offline verification, by table and unordered suite.
const verified = new WeakMap();
function checked(t,source,replay) {
  const entry = execute(t,source);
  if (replay) {
    if (!verified.has(t)) verified.set(t,new Set());
    const inputs = verified.get(t);
    if (!inputs.has(entry.inputs)) {
      outcome(t,H1.w,true);
      verifyHits(t,entry);
      inputs.add(entry.inputs);
    }
  }
  return entry;
}
function compare(tables,parent,source,replay = false) {
  const r = { parentGains:0, gains:0, added:0, lost:0, lostH1:0, changed:0,
    oldCost:0, cost:0, peak:0, errors:0, parentErrors:0 };
  for (const t of tables) {
    const a = checked(t,parent,replay), b = checked(t,source,replay);
    const h1 = prepare(t).constants.known;
    r.parentGains += count(a.hits & ~h1);
    r.gains += count(b.hits & ~h1);
    r.added += count(b.hits & ~a.hits);
    r.lost += count(a.hits & ~b.hits);
    r.lostH1 += count(h1 & ~b.hits);
    r.changed += Number(a.inputs !== b.inputs);
    r.oldCost += a.cost;
    r.cost += b.cost;
    r.peak = Math.max(r.peak,b.cost);
    r.parentErrors += Number(!!a.error);
    if (b.error) {
      r.errors++;
      r.error ??= b.error;
    }
  }
  r.delta = r.added-r.lost;
  return r;
}
// Replay the particular detections acquired beyond H1, not a scalar threshold.
// Preserve their identities even when an unprotected arm subsequently loses them.
function remember(g,part,parent,current,replay) {
  const cases = [];
  for (const [i,t] of panel(g,part).entries()) {
    const h1 = prepare(t).constants.known;
    const gained = (checked(t,parent,replay).hits | checked(t,current,replay).hits) & ~h1;
    if (gained) cases.push([i,gained.toString(16)]);
  }
  return { g,part,cases };
}
function regression(ledger,source,replay) {
  const result = { required:0, lost:0, lostH1:0, errors:0 };
  for (const { g,part,cases } of ledger) {
    const tables = panel(g,part);
    for (const [i,hex] of cases) {
      const t = tables[i], actual = checked(t,source,replay);
      const required = BigInt('0x'+hex);
      result.required += count(required);
      result.lost += count(required & ~actual.hits);
      result.lostH1 += count(prepare(t).constants.known & ~actual.hits);
      result.errors += Number(!!actual.error);
    }
  }
  return result;
}
function decide(protect,learn,select,confirm,history) {
  const rows = [learn,select,confirm,history];
  if (rows.some(r => r.errors)) return 'invalid';
  if (rows.some(r => r.lostH1)) return 'H1-loss';
  if (protect && rows.some(r => r.lost)) return 'acquired-loss';
  if (select.delta > 0 && confirm.delta >= 0) return 'gain';
  if ([select,confirm].every(r => !r.lost && !r.added && r.oldCost > 0 && r.cost*10 <= r.oldCost*9)
    && !history.lost && !learn.lost) return 'cost';
  return 'no-gain';
}
const accepted = decision => decision === 'gain' || decision === 'cost';
module.exports = { initial,width,budget,panel,count,program,checked,compare,remember,regression,decide,accepted };

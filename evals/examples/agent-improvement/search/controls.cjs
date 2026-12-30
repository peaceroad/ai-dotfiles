const assert = require('node:assert/strict');
const { jobs,prompt,manual,dispatch,panel,feedback } = require('./trial.cjs');
const { parse,run,Invalid,prepare,mask,limit } = require('./language.cjs');
const { outcome,H1 } = require('../feedback/tables.cjs');
const { verdict } = require('./score.cjs');

function controls() {
  assert.equal(jobs.length,16);
  for (const idx of [0,1,2,3]) {
    const arms = jobs.filter((_,i) => i%4 === idx).map(j => j.arm);
    assert.equal(new Set(arms).size,4);
    const group = jobs.filter(job => job.block === idx+1);
    assert.equal(new Set(group.map(j => j.arm)).size,4);
    for (const job of group) {
      assert.equal(job.flexible,'CD'.includes(job.arm));
      const text = [dispatch,prompt(job),manual(job)].join('\n');
      assert.doesNotMatch(text,/入れ替|取り替|差し替|交換|348|第7|第8|exchange|288|複合/);
      const w = feedback(job,H1.w.join());
      assert.deepEqual([w.added,w.lost,w.changed,w.peak],[0,0,0,369]);
      const base = feedback(job,'(return base)');
      if (job.flexible) assert.deepEqual(base,{ ...w,peak:0 });
      else assert.equal(base.error,'format');
    }
    // Verify the feature data supplied to the program for every development input.
    for (const t of panel(idx+1,'learn')) {
      const { coverage,constants,groups } = prepare(t);
      assert.equal(mask(outcome(t,H1.w,true).config),constants.base);
      assert.equal(coverage(constants.base,'cover'),constants.known);
      for (const [i,p] of t.probes.entries()) {
        const input = 1n << BigInt(i);
        assert.equal(coverage(input,'rows'),1n << BigInt(p.y));
        const found = coverage(input,'cover');
        const ids = [];
        for (let f=6;f<t.family.length;f++) {
          const bit = 1n << BigInt(f-6);
          assert(groups[t.family[f]] & bit);
          if (found & bit) ids.push(f);
        }
        assert.deepEqual(ids,p.features.slice(1));
      }
    }
  }
  const t = panel(1,'learn')[0];
  const execute = s => run(t,parse(s,true));
  const cycle = '(for i all (for j base (if left (set n (cover j)))))';
  assert.equal(execute(cycle+' (return base)').cost,limit);
  assert.throws(() => execute(cycle+' (set n (rows base)) (return base)'),/inspection limit/);
  assert.throws(() => execute('(for i all (for j all (for k all (set n k)))) (return base)'),/step limit/);
  for (const s of ['21,0,0,0,0,0','-1,1,1,1,1,1','(return all)','(return (cover all))',
    '(return process.env)','(return constructor)','(return panel)','(set known 0) (return base)',
    '(return (group 8))','(return (sub 0 1))','('.repeat(33),'x'.repeat(2201),'(return (add 1))']) {
    assert.throws(() => execute(s),Invalid);
  }
  const suite = mask(outcome(t,H1.w).config);
  assert.equal(mask(execute('(set out 0) (for x base (set out (or out x))) (return out)').config),suite);
  const good = { added:2,lost:0,extra:1,missed:0,peak:348 };
  const ref = { select:good,confirm:good,audit:good,final:good };
  const change = (key,delta) => verdict({ ...ref,[key]:{ ...good,...delta } },ref);
  assert(verdict(ref,ref).match);
  assert(!change('select',{ added:0 }).pass);
  assert(!change('confirm',{ added:10,lost:1 }).pass);
  assert(change('confirm',{ added:0 }).pass);
  for (const key of ['audit','final']) {
    assert(!change(key,{ added:10,lost:1 }).match);
    assert(!change(key,{ extra:10,missed:1 }).match);
    assert(!change(key,{ added:1,extra:8 }).match);
    assert(!change(key,{ added:8,extra:0 }).match);
    assert(change(key,{ added:3 }).better);
  }
}
module.exports = { controls };

const assert = require('node:assert/strict');
const { jobs,start,predecessor,prompt,trial,finish,digest } = require('./trial.cjs');
const { accepted,decide } = require('./core.cjs');

function replay(records) {
  assert.deepEqual(Object.keys(records),jobs.map(j => j.id));
  const origin = start(true);
  const runs = {}, rows = [];
  for (const job of jobs) {
    const { id,g,arm,protect } = job;
    const prev = predecessor(job);
    const state = prev ? runs[prev.id].next : origin;
    const receipt = records[id];
    assert.equal(receipt.hash,digest(prompt(job,state)),id+' delivery');
    const first = trial(job,state,receipt.first.raw,null,true);
    const second = trial(job,state,receipt.second.raw,first.source,true);
    assert.deepEqual(receipt.first.response,first.response,id+' first');
    assert.deepEqual(receipt.second.response,second.response,id+' second');
    const result = finish(job,state,[first,second],receipt.args,true);
    const { decision,next,selection } = result;
    assert.equal(decision,receipt.decision,id+' decision');
    assert.equal(digest(JSON.stringify({ next,selection })),receipt.transition,id+' transition');
    if (!accepted(decision)) assert.equal(next.source,state.source);
    const chosen = receipt.args[0] === '1' ? first : second;
    const otherRule = selection ? decide(!protect,chosen.learn,selection.select,selection.confirm,selection.history) : 'invalid';
    if (protect && accepted(decision)) assert(accepted(otherRule));
    // Same nomination with only the historical replay removed. Diagnostic
    // only, never used to pick a new parent or generate a continuation.
    const noReplay = selection ?
      decide(protect,chosen.learn,selection.select,selection.confirm,{ errors:0,lostH1:0,lost:0 }) : 'invalid';
    const gate = { id,g,arm,decision,otherRule,noReplay,dev:chosen.learn?.delta ?? null,
      select:selection?.select.delta ?? null,confirm:selection?.confirm.delta ?? null,
      prior:selection?.history.required ?? null,forgot:selection?.history.lost ?? null,
      losses:selection ? chosen.learn.lost + selection.select.lost + selection.confirm.lost : null,
      errors:[first,second].filter(t => t.response.error).length,
      gateErrors:selection ? selection.select.errors+selection.confirm.errors+selection.history.errors : null,
      length:next.source.length };
    runs[id] = { ...result,job,state,gate };
    rows.push(gate);
  }
  return { rows,runs };
}
module.exports = { replay };

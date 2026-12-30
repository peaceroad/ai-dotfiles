const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { panel, evaluate, available } = require('./engine.cjs');
const plan = require('./protocol.json');
const { H0 } = plan;
const sha = s => createHash('sha256').update(s).digest('hex');
const weights = w => Array.isArray(w) && w.length === 6 &&
  w.every(v => Number.isInteger(v) && v >= 0 && v <= 20) && w.some(Boolean);
const briefText = s => typeof s === 'string' && s.trim() && [...s].length <= 200;
const valid = s => weights(s?.w) && briefText(s.guide) && briefText(s.diagnosis);
const noDropLoss = (before, after) => after.hits[1] >= before.hits[1];
const better = (before, after) => after.score > before.score && noDropLoss(before, after);

function packet(round, role, current) {
  const parent = role === 's' ? current : H0;
  const guide = role === 's' || role === 'x' ? current.guide : H0.guide;
  const learn = panel(round, 'learn');
  const evidence = { parent, possible: available(learn), current: evaluate(learn, parent.w) };
  const text = [plan.task, plan.spec, '今回あなたが使う改善手順\n' + guide,
    '改善対象と学習群の実績\n' + JSON.stringify(evidence), plan.actions].join('\n\n') + '\n';
  return { parent, text };
}

function select(round, parent, record) {
  const { submission: proposal } = record;
  if (!valid(proposal)) return { status: 'invalid', next: parent };
  const stats = {};
  for (const part of ['select', 'confirm']) {
    const set = panel(round, part);
    const a = evaluate(set, parent.w), b = evaluate(set, proposal.w);
    stats[part] = { diff: b.score - a.score, drop: b.hits[1] - a.hits[1] };
  }
  const accept = stats.select.diff > 0 && stats.confirm.diff >= 0 &&
    stats.select.drop >= 0 && stats.confirm.drop >= 0;
  const next = accept ? { w:proposal.w, guide:proposal.guide } : parent;
  return { ...stats, status: accept ? 'accept' : 'retain', next };
}

function verify(round, role, current, record) {
  const { parent, text } = packet(round, role, current);
  assert.equal(record.read, sha(text));
  for (const action of ['probe', 'try']) {
    const { w, ...result } = record[action];
    assert(weights(w));
    if (action === 'probe') assert.equal(w.filter((n,i) => n !== parent.w[i]).length, 1);
    assert.deepEqual(result, evaluate(panel(round, 'learn'), w));
  }
  return { parent, ...select(round, parent, record) };
}
module.exports = { packet, select, verify, better, valid, sha };

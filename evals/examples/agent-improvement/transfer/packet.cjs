const assert = require('node:assert/strict');
const { compile } = require('../../../agent-eval-tools/agent-improve/full-trial/engine.cjs');
const plan = require('./protocol.json');
const tasks = require('./tasks.json');
const { records } = require('../generations/results.json');
const run = rules => compile('desk', rules);
const B = ['以前の書店業務での申し送りです。', ...plan.history.map(k => records[k].decision.note)].join('\n');

// Check the examples behind the derived lessons against both earlier configurations.
function verifySource() {
  for (const [id, x, expected] of [
    ['lake2', '到着予定日を過ぎてもまだ届かない', ['help', 'track']],
    ['reed2', '指定の届け先に届かない', ['track']],
    ['reed2', '届け先を変更して追跡もお願い', ['edit']],
    ['lake5', '注文取消は不要、宛名を訂正希望', ['stop', 'edit']],
    ['tide3', '支払い方法の質問と、注文取消を希望', ['stop', 'stop']],
    ['tide3', '注文取消を希望しません、配送先を変更して', ['stop', 'edit']]
  ]) {
    const { trials } = records[id];
    assert.deepEqual(trials.map(v => run(v.config)(x)), expected);
    assert.equal(new Map(trials.at(-1).tests).get(x), expected.at(-1));
  }
}

function order({ phase, reverse }) {
  const keys = phase === 'service' ? ['studio', 'rental'] : ['sorter', 'printer'];
  return reverse ? keys.reverse() : keys;
}
function packet(job) {
  const cases = order(job).map(k => {
    const { request, base, show } = tasks[k];
    const classify = run(base);
    return { request, base, examples: (job.reverse ? show.toReversed() : show).map(([x, y]) => [x, y, classify(x)]) };
  });
  return [plan.common, job.arm === 'B' ? B : plan[job.arm], JSON.stringify(cases)].filter(Boolean).join('\n\n') + '\n';
}
module.exports = { run, packet, verifySource, order };

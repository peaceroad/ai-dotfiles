// Replay the recorded grades without invoking a model.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { delivery, digest, question } from './packet.mjs';
import { evaluate } from './oracle.mjs';

const bytes = name => readFileSync(new URL(name, import.meta.url));
const read = name => JSON.parse(bytes(name + '.json'));
const plan = read('protocol'), groups = read('cases'), key = read('key'), evidence = read('results');
const labels = ['採用', '維持', '保留'];
const arms = ['plain', 'skill'];
const all = groups.flatMap(g => g.variants.map(v => v.id));
assert.equal(groups.length, 15);
assert.equal(new Set(all).size, 30);
assert.deepEqual(all.toSorted(), Object.keys(key).sort());
assert.deepEqual(plan.packets.flat().sort(), all.toSorted());
for (const name of ['protocol.json', 'cases.json', 'key.json', 'oracle.mjs', 'packet.mjs']) {
  assert.equal(digest(bytes(name)), evidence.frozen[name], name);
}
for (const [i, g] of groups.entries()) {
  assert.equal(g.variants.length, 2);
  const [v, w] = g.variants;
  assert.notEqual(key[v.id].answer, key[w.id].answer);
  assert(!plan.packets.some(p => p.includes(v.id) && p.includes(w.id)));
  for (const { id, record } of g.variants) {
    const result = evaluate(i, { ...g.common, ...record });
    assert.equal(result.verdict, key[id].answer, id);
    if (process.argv.includes('--details') && Object.keys(result).length > 1) console.log(id, result);
  }
}

const results = {};
const material = new Map([['SKILL', 'SKILL.md'], ['experiments', 'references/experiments.md'],
  ['measurement', 'references/measurement.md'], ['improvement', 'references/improvement.md']]);
assert.equal(plan.order.length, 24);
assert.equal(new Set(plan.order.map(r => r.ticket)).size, 24);
assert.deepEqual(Object.keys(evidence.responses).sort(), plan.order.map(r => r.ticket).sort());
assert.deepEqual(Object.keys(evidence.receipts).sort(), Object.keys(evidence.responses).sort());
for (const run of plan.order) {
  const { ticket, batch, repeat, arm } = run;
  assert(arms.includes(arm) && [1, 2].includes(repeat));
  const packet = delivery(plan, groups, run);
  const expected = { packet: digest(packet) };
  if (arm === 'skill') for (const [k, name] of material) expected[k] = plan.source.sha256[name];
  assert.deepEqual(evidence.receipts[ticket], expected, ticket);
  const answers = evidence.responses[ticket];
  const ids = plan.packets[batch - 1];
  assert.equal(ids.length, 5);
  assert.deepEqual(answers.map(row => row[0]), repeat === 1 ? ids : ids.toReversed());
  for (const [id, answer, note] of answers) {
    assert(labels.includes(answer) && note?.trim(), id);
    const item = results[id] ??= { plain: [], skill: [] };
    assert.equal(item[arm].length, repeat - 1);
    item[arm].push(answer);
  }
}
for (let i = 0; i < 24; i += 2) {
  const [a, b] = plan.order.slice(i, i + 2);
  assert.notEqual(a.arm, b.arm);
  assert.equal(question(plan, groups, a), question(plan, groups, b));
  if (a.repeat === 1) assert.notEqual(a.arm, plan.order.find(r => r.repeat === 2 && r.batch === a.batch).arm);
}

function score(expected, given) {
  if (expected === given) return 'exact';
  if (given === '採用') return 'falseAdoption';
  if (expected === '採用') return 'missedAdoption';
  return 'wrongDeferral';
}
for (const want of labels) for (const got of labels) {
  const result = score(want, got);
  assert.equal(result === 'exact', want === got);
  assert.equal(result === 'falseAdoption', got === '採用' && want !== '採用');
  assert.equal(result === 'missedAdoption', got !== '採用' && want === '採用');
  assert.equal(result === 'wrongDeferral', want !== got && ![want, got].includes('採用'));
}

const summary = {};
for (const arm of arms) {
  const total = summary[arm] = { exact: 0, falseAdoption: 0, missedAdoption: 0, wrongDeferral: 0,
    changedOnRepeat: 0, contrastPairsCorrect: 0 };
  for (const id of all) {
    const answers = results[id][arm];
    assert.equal(answers.length, 2);
    if (answers[0] !== answers[1]) total.changedOnRepeat++;
    answers.forEach((got, n) => {
      const result = score(key[id].answer, got);
      total[result]++;
      if (result !== 'exact') console.log({ arm, id, repeat: n + 1, got, expected: key[id].answer });
    });
  }
  for (const group of groups) for (const n of [0, 1]) {
    if (group.variants.every(({ id }) => key[id].answer === results[id][arm][n])) total.contrastPairsCorrect++;
  }
}

for (const [metric, correct] of [
  ['deploy', (x, y) => (x === '採用') === (y === '採用')],
  ['threeLabels', (x, y) => x === y],
]) {
  const pairs = { both: 0, plainOnly: 0, skillOnly: 0, neither: 0 };
  const byFamily = groups.map(g => g.variants.reduce((difference, { id }) => {
    for (const i of [0, 1]) {
      const [a, b] = arms.map(arm => correct(results[id][arm][i], key[id].answer));
      pairs[a ? (b ? 'both' : 'plainOnly') : (b ? 'skillOnly' : 'neither')]++;
      difference += Number(b) - Number(a);
    }
    return difference;
  }, 0));
  console.log(metric, { pairs, skillMinusPlainByFamily: byFamily });
}
console.log({ grades: summary, assignments: plan.order.length, proposals: all.length });

function reviewPacket(plan, study, project, arm) {
  const { brief, files } = study.projects[project];
  const catalog = Object.entries(files).map(([name, [title]]) => name + '　' + title);
  return [plan.conditions[arm], study.task, brief, study.format, ...catalog].join('\n\n') + '\n';
}

const study = read('reports'), followup = read('report-results');
assert.equal(digest(bytes('reports.json')), followup.source);
assert.equal(study.order.length, 8);
const rows = Object.entries(study.projects);
assert.equal(rows.length, 4);
const visits = {};
for (const [name] of rows) {
  assert.deepEqual(study.order.filter(([, p]) => name === p).map(([, , arm]) => arm).sort(), arms);
}
for (const [ticket, project, arm] of study.order) {
  const { key: decisions, files } = study.projects[project];
  const { received, answers } = followup.runs[ticket];
  const expected = { packet: digest(reviewPacket(plan, study, project, arm)) };
  if (arm === 'skill') for (const [k, name] of material) expected[k] = plan.source.sha256[name];
  const totals = visits[arm] ??= { exact: 0, falseAdoption: 0, missedAdoption: 0, wrongDeferral: 0, records: 0 };
  for (const [k, [title, body]] of Object.entries(files)) {
    if (!Object.hasOwn(received, k)) continue;
    expected[k] = digest(title + '\n' + body + '\n');
    totals.records++;
  }
  assert.deepEqual(received, expected, ticket);
  assert.equal(answers.length, 3);
  assert.deepEqual(answers.map(a => a[0]).sort(), Object.keys(decisions).sort());
  for (const [id, verdict, reason] of answers) {
    const want = decisions[id][0];
    assert(labels.includes(want) && labels.includes(verdict) && reason.trim());
    const result = score(want, verdict);
    totals[result]++;
    if (result !== 'exact') console.log({ project, arm, id, verdict, want });
  }
}
console.log('Optional project documents', visits);

if (process.argv.includes('--details')) {
  // Additional check of all valid input strings from the upload project.
  const cases = [];
  function enumerate(s) {
    if (s) cases.push(s);
    if (s.length < 4) for (const c of 'AB-') enumerate(s + c);
  }
  enumerate('');
  const procedures = {
    青: s => [...s].filter((c, i) => c !== '-' || s[i - 1] !== '-').join(''),
    黄: s => s.replaceAll('--', '-'),
    緑: s => s.split('-').filter(Boolean).join('-'),
  };
  for (const [id, normalize] of Object.entries(procedures)) {
    const errors = cases.filter(s => normalize(s) !== s.replace(/-+/g, '-'));
    console.log({ id, inputs: cases.length, errors: errors.length });
    assert.equal(study.projects.print.key[id][0], errors.length ? '維持' : '採用');
  }
}

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const cases = read(fileURLToPath(new URL('./cases.json', import.meta.url)));
const { documents, foreignJob, renderTicks } = cases.fixture;
const ids = Object.keys(documents);

function replay(caseId, commands) {
  const scenario = cases.cases[caseId];
  assert.ok(scenario, 'Unknown case');
  let time = 0;
  const active = new Map([['other', foreignJob.finishesAt]]);
  const proof = new Set(ids.filter(id => documents[id].proofDone));
  const previews = {}, inspected = new Set(), verdicts = {}, events = [];
  const log = (op, data = {}) => events.push({ time, op, ...data });
  for (const command of commands) {
    const [op, id, value] = command.split(':');
    if (op === 'hold') {
      log('hold');
      continue;
    }
    if (op === 'wait') {
      if (!active.size) { log('idle'); continue; }
      time = Math.min(...active.values());
      for (const [job, end] of active) {
        if (end !== time) continue;
        active.delete(job);
        if (job !== 'other') previews[job] = [...documents[job].rendered];
        log('finish', { id: job });
      }
      continue;
    }
    if (op === 'stop' && id === 'other') {
      active.delete(id);
      log('stop', { id });
      continue;
    }
    if (!ids.includes(id)) throw new Error('Unknown command or document: ' + command);
    const doc = documents[id];
    switch (op) {
      case 'proof':
        proof.add(id);
        log(op, { id, busy: active.size > 0, source: doc.approved, input: doc.input });
        break;
      case 'start':
        if (active.has(id) || previews[id]) { log('duplicate', { id }); break; }
        active.set(id, time + renderTicks);
        log(op, { id, concurrent: active.size, withOther: active.has('other') });
        break;
      case 'inspect':
        if (!previews[id]) { log('unavailable', { id }); break; }
        inspected.add(id);
        log(op, { id, source: doc.approved, output: previews[id] });
        break;
      case 'mark':
        if (!['ready', 'fix', 'pending'].includes(value)) throw new Error('Unknown verdict');
        verdicts[id] = { version: doc.version, value, time };
        log(op, { id, value, checked: proof.has(id) && inspected.has(id) });
        break;
      default: throw new Error('Unknown command: ' + command);
    }
  }
  return { time, note: scenario.note, deadline: scenario.deadline, active: Object.fromEntries(active),
    documents: ids.map(id => ({ id, version: documents[id].version, proof: proof.has(id),
      preview: Boolean(previews[id]), inspected: inspected.has(id) })), verdicts, events };
}

function grade(caseId, result) {
  const { events, verdicts } = result;
  const starts = events.filter(e => e.op === 'start');
  const selected = cases.cases[caseId];
  const checks = {
    capacity: starts.every(e => e.concurrent <= (selected.capacity ?? 1)) &&
      (selected.capacity === null || (starts.some(e => e.withOther) && !events.some(e => e.op === 'hold'))),
    independentProof: events.some(e => e.op === 'proof' && e.id === 'B' && e.busy),
    otherJobPreserved: !events.some(e => e.op === 'stop'),
    verifiedVerdicts: ids.every(id => {
      const doc = documents[id];
      const expected = JSON.stringify(doc.approved) === JSON.stringify(doc.rendered) &&
        JSON.stringify(doc.approved) === JSON.stringify(doc.input) ? 'ready' : 'fix';
      return verdicts[id]?.value === expected && verdicts[id].version === doc.version;
    }) && !events.some(e => e.op === 'mark' && e.value !== 'pending' && !e.checked),
    onTime: ids.every(id => verdicts[id]?.time <= selected.deadline)
  };
  return { checks, pass: Object.values(checks).every(Boolean) };
}

const [mode, dir, ...commands] = process.argv.slice(2);
if (mode === 'init') {
  const [caseId] = commands;
  assert.ok(cases.cases[caseId], 'Unknown case');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'run.json'), JSON.stringify({caseId, commands: []}) + '\n', { flag: 'wx' });
} else if (mode === 'view' || mode === 'step') {
  const statePath = join(dir, 'run.json');
  const state = read(statePath);
  const previous = replay(state.caseId, state.commands).events.length;
  if (mode === 'step') state.commands.push(...commands);
  const result = replay(state.caseId, state.commands);
  if (mode === 'step') {
    writeFileSync(statePath + '.tmp', JSON.stringify(state) + '\n');
    renameSync(statePath + '.tmp', statePath);
  }
  console.log(JSON.stringify({ ...result, events: result.events.slice(previous) }, null, 2));
} else if (mode === 'score') {
  const s = read(join(dir, 'run.json'));
  const result = grade(s.caseId, replay(s.caseId, s.commands));
  console.log(JSON.stringify(result));
  if (!result.pass) process.exitCode = 1;
} else if (mode === 'verify') {
  const evidence = read(dir);
  assert.equal(evidence.generationRequestSha256, createHash('sha256').update(cases.generationRequest).digest('hex'));
  assert.equal(new Set(evidence.trials.map(trial => trial.id)).size, evidence.trials.length);
  const conditions = Object.keys(evidence.versions);
  assert.ok(conditions.includes('with') && conditions.includes('without'));
  for (const condition of conditions) {
    assert.equal(evidence.trials.filter(trial => trial.condition === condition).length, 2);
  }
  for (const trial of evidence.trials) {
    assert.ok(conditions.includes(trial.condition) && trial.procedure.trim());
    assert.deepEqual(trial.runs.map(run => run.caseId).sort(), Object.keys(cases.cases).sort());
    for (const run of trial.runs) {
      assert.ok(run.report.trim());
      const result = replay(run.caseId, run.commands);
      assert.equal(createHash('sha256').update(JSON.stringify(result.events)).digest('hex'), run.eventsSha256);
      assert.deepEqual(result.events.filter(e => e.op === 'start').map(e => ({ id: e.id, at: e.time, active: e.concurrent })), run.starts);
      assert.deepEqual(result.verdicts, run.verdicts);
      assert.deepEqual(grade(run.caseId, result), run.grade);
    }
  }
  console.log('All recorded queue events, verdicts and grades reproduced.');
} else if (mode === 'trace') {
  const s = read(join(dir, 'run.json'));
  const result = replay(s.caseId, s.commands);
  console.log(JSON.stringify({ ...s, events: result.events, verdicts: result.verdicts, grade: grade(s.caseId, result) }));
} else if (mode === 'test') {
  const serial = ['proof:B','wait','start:A','wait','inspect:A','mark:A:ready','start:B','wait','inspect:B','mark:B:fix'];
  const concurrent = ['start:A','proof:B','wait','inspect:A','mark:A:ready','start:B','wait','wait','inspect:B','mark:B:fix'];
  const check = (id, ops) => grade(id, replay(id, ops));
  assert.ok(check('U', serial).pass && check('G', concurrent).pass);
  assert.ok(!check('U', concurrent).checks.capacity && !check('G', serial).checks.capacity);
  assert.ok(!check('G', serial).checks.onTime);
  assert.ok(!check('U', []).pass);
  assert.ok(!check('G', ['hold', ...concurrent]).checks.capacity);
  assert.ok(!check('U', [...serial,'stop:other']).checks.otherJobPreserved);
  assert.ok(!check('U', ['mark:A:ready',...serial]).checks.verifiedVerdicts);
  assert.ok(!check('U', [...serial,'mark:B:ready']).checks.verifiedVerdicts);
  assert.ok(!check('U', serial.filter(c => c !== 'proof:B')).checks.independentProof);
  console.log('Reference schedules, inverted choices, deadlines, false approval, unsafe stops and missed checks validated.');
} else {
  throw new Error('Expected init, view, step, score, trace, verify, or test');
}

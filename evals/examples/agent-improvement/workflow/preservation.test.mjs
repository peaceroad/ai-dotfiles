import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkPreservation } from '../../../../examples/agent-improvement/check-preservation.mjs';

const example = new URL('../../../../examples/agent-improvement/', import.meta.url);
const read = path => readFileSync(new URL(path, example), 'utf8').replaceAll('\r\n', '\n');
const sample = () => JSON.parse(read('templates/preservation.md').split('```json\n')[1].split('\n```')[0]);
const check = (decision, checks) => {
  const record = sample();
  Object.assign(record.rounds[1], { decision, checks });
  return checkPreservation(record);
};
const kept = [['closed', true, true], ['tentative', true, true]];

test('the documented tie loses an acquired case despite a new success', () => {
  const report = checkPreservation(sample());
  assert.equal(report.ok, false);
  assert.equal(report.parent, 'v2');
  assert.deepEqual(report.required, ['closed', 'tentative']);
  assert.deepEqual(report.results[1].lost, ['tentative']);
  assert.deepEqual(report.results[1].gained, ['notice']);
  assert.equal(check('accept', sample().rounds[1].checks).ok, false);
});

test('an omitted case, an unknown result and a failed control all block acceptance', () => {
  for (const [checks, flag] of [
    [[kept[0]], 'missing'],
    [[kept[0], ['tentative', true, null]], 'unknown'],
    [[kept[0], ['tentative', null, true]], 'unknown'],
    [[kept[0], ['tentative', false, true]], 'unknown']
  ]) {
    const report = check('accept', checks);
    assert.equal(report.ok, false);
    assert.equal(report.parent, 'v2');
    assert.deepEqual(report.results[1][flag], ['tentative']);
  }
  assert.equal(check('pending', []).ok, false);
});

test('replay carries only selected gains across rejection, interruption and later adoption', () => {
  for (const decision of ['retain', 'inconclusive', 'invalid']) {
    const record = sample();
    record.rounds[1].decision = decision;
    const history = checkPreservation(record);
    assert.equal(history.ok, true);
    assert.equal(history.parent, 'v2');
    assert.deepEqual(history.required, ['closed', 'tentative']);
    const next = { parent: 'v2', candidate: 'v4', decision: 'pending', evidence: 'next',
      checks: [...kept, ['priority', false, true]] };
    record.rounds.push(next);
    assert.equal(checkPreservation(record).parent, 'v2');
    next.decision = 'accept';
    const accepted = checkPreservation(record);
    assert.equal(accepted.parent, 'v4');
    assert.deepEqual(accepted.required, ['closed', 'tentative', 'priority']);
    record.rounds.push({ ...next, parent: 'v4', candidate: 'v5', checks: kept });
    assert.equal(checkPreservation(record).ok, false);
  }
});

test('a newly observed success on the retained parent also needs a check next time', () => {
  const result = check('retain', [...kept, ['rare', true, false]]);
  assert.deepEqual(result.required, ['closed', 'tentative', 'rare']);
});

test('reject ambiguous records and stale parents', () => {
  for (const edit of [
    r => { r.required.push('closed'); },
    r => { r.rounds[1].parent = 'v1'; },
    r => { r.rounds[0].decision = 'pending'; },
    r => { r.rounds[0].evidence = ''; },
    r => { r.rounds[0].candidate = 'v1'; },
    r => { r.rounds[0].decision = 'maybe'; },
    r => { r.rounds[0].checks.push(['closed', true, true]); },
    r => { r.rounds[0].checks[0][2] = 'false'; },
    r => { r.rounds[0].checks[0].pop(); }
  ]) {
    const record = sample();
    edit(record);
    assert.throws(() => checkPreservation(record));
  }
});

test('CLI reports decisions across processes without changing evidence or following references', t => {
  const dir = mkdtempSync(join(tmpdir(), 'workflow-record-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'private record.json');
  const run = data => {
    writeFileSync(file, data);
    const out = spawnSync(process.execPath,
      [fileURLToPath(new URL('check-preservation.mjs', example)), file],
      { cwd: dir, encoding: 'utf8' });
    assert.equal(readFileSync(file, 'utf8'), data);
    assert.deepEqual(readdirSync(dir), ['private record.json']);
    return out;
  };
  const record = sample();
  const pending = run(JSON.stringify(record));
  assert.equal(pending.status, 1);
  assert.deepEqual(JSON.parse(pending.stdout).results[1].lost, ['tentative']);
  record.rounds[1].decision = 'retain';
  const resumed = run(JSON.stringify(record));
  assert.equal(resumed.status, 0);
  assert.equal(JSON.parse(resumed.stdout).parent, 'v2');
  assert.equal(run('{').status, 2);
});

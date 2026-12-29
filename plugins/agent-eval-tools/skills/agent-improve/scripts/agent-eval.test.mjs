import { test } from 'node:test';
import assert from 'node:assert/strict';
import childProcess, { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { syncBuiltinESMExports } from 'node:module';
import { PassThrough, Writable } from 'node:stream';
import fs, { cpSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, renameSync, rmSync, existsSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshot, editBundle, openStore, measuredCall, saveJson, readJson, readRecord, digest, applyBundle } from './records.mjs';
import { loadExperiment, callPlan, checkOutput, compareRows, improve, verifyHistoricalAcceptance } from './experiment.mjs';
import { createEventReader, codexArguments, codexInvoker, findCodex } from './codex-adapter.mjs';
import { hostInvoker, readHostInput, hostInputSlice } from './host-adapter.mjs';
import { run, report, applyRecord, hostOperation } from './agent-eval.mjs';

function temp(t) {
  const root = mkdtempSync(join(tmpdir(), 'agent-eval-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}
const budget = { maxCalls: 30, maxMs: 60000, callTimeoutMs: 1000 };
const completed = output => ({ status: 'completed', output, usage: { input_tokens: 10, output_tokens: 3 } });
const promptPayload = prompt => JSON.parse(prompt.slice(prompt.lastIndexOf('\n') + 1));
const cases = () => [
  { id: 'primary', group: 'primary-family', split: 'explore', input: 'Return the requested primary result.', checks: [{ kind: 'json-equals', pointer: '/value', value: 'correct' }], calibration: [{ output: '{"value":"correct"}', pass: true }, { output: '{"value":"wrong"}', pass: false }] },
  { id: 'preserve', group: 'preserve-family', split: 'select', input: 'Preserve established behavior.', checks: [{ kind: 'json-equals', pointer: '/value', value: 'correct' }], calibration: [{ output: '{"value":"correct"}', pass: true }, { output: '', pass: false }] },
];
function fixture(root, overrides = {}) {
  for (const [name, content] of [['target', 'BASE'], ['method', 'METHOD'], ['candidate', 'BETTER']]) {
    mkdirSync(join(root, name)); writeFileSync(join(root, name, 'SKILL.md'), content);
  }
  return { schema: 1, mode: 'improve', goal: 'Improve the synthetic target without regressions.', target: { root: './target', files: ['SKILL.md'] },
    method: { root: './method', files: ['SKILL.md'] }, editable: ['SKILL.md'], budget, maxCandidates: 2, cases: cases(), runtime: { model: 'synthetic-test' }, ...overrides };
}
function fake() {
  let calls = 0;
  const prompts = [];
  const invoke = async req => {
    calls++; prompts.push(req.prompt);
    const data = promptPayload(req.prompt);
    if (data.history) return completed(JSON.stringify(data.history.length > 1
      ? { action: 'stop', parent: data.history.at(-1).hash, hypothesis: 'No further changes.', edits: [] }
      : { action: 'candidate', parent: data.history[0].hash, hypothesis: 'Synthetic behavior change.', edits: [{ path: 'SKILL.md', content: 'BETTER' }] }));
    if (data.skill) return completed(JSON.stringify({ value: data.task.includes('Preserve') || data.skill['SKILL.md'] === 'BETTER' ? 'correct' : 'wrong' }));
    return completed('{"pass":true,"evidence":"Synthetic judge"}');
  };
  return { invoke, prompts, get calls() { return calls; } };
}

function mockBuiltin(t, module, method, ...args) {
  const mock = t.mock.method(module, method, ...args);
  syncBuiltinESMExports();
  t.after(() => { mock.mock.restore(); syncBuiltinESMExports(); });
  return mock;
}

function mockCodex(t, respond) {
  mockBuiltin(t, childProcess, 'spawnSync', (binary, args) => {
    assert.equal(binary, process.execPath);
    if (args[0] === 'exec') {
      assert.deepEqual(args, ['exec', '--help']);
      return { status: 0, stdout: '  --effort <LEVEL>\n  --web-search <MODE>\n  --no-subagents\n  --no-read-memories\n' };
    }
    assert.deepEqual(args, ['--version']);
    return { status: 0, stdout: 'synthetic-codex-test\n' };
  });
  mockBuiltin(t, childProcess, 'spawn', (binary, args) => {
    assert.equal(binary, process.execPath); assert.equal(args[0], 'exec');
    const child = new EventEmitter();
    child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.unref = () => {};
    let prompt = '';
    child.stdin = new Writable({
      write(chunk, encoding, done) { prompt += chunk.toString(); done(); },
      final(done) {
        queueMicrotask(() => {
          const response = respond(prompt);
          for (const chunk of response.chunks || []) child.stdout.write(chunk);
          if (response.error) child.emit('error', new Error(response.error));
          else child.emit('close', response.code ?? 0, null);
        });
        done();
      },
    });
    return child;
  });
}

const cliMessage = text => ({ type: 'item.completed', item: { type: 'agent_message', text } });
const cliTurn = { type: 'turn.completed', usage: { input_tokens: 1, output_tokens: 1 } };
const cliChunks = events => [Buffer.from(events.map(JSON.stringify).join('\n'))];

test('CLI commands execute through a linked script directory as well as the source', t => {
  const root = temp(t), source = fileURLToPath(new URL('.', import.meta.url)), linked = join(root, 'linked-scripts');
  symlinkSync(source, linked, process.platform === 'win32' ? 'junction' : 'dir');
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  for (const directory of [source, linked]) {
    const help = spawnSync(process.execPath, [join(directory, 'agent-eval.mjs'), '--help'], { encoding: 'utf8', env });
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /^Agent Eval/);
    const capabilities = spawnSync(process.execPath, [join(directory, 'agent-eval.mjs'), 'capabilities'], { encoding: 'utf8', env });
    assert.equal(capabilities.status, 0, capabilities.stderr);
    assert.deepEqual(Object.keys(JSON.parse(capabilities.stdout)), ['host', 'codex-cli']);
  }
});

test('bundle content is frozen and traversal and undeclared/executable edits are refused', t => {
  const root = temp(t); fixture(root);
  const initial = snapshot({ root: 'target', files: ['SKILL.md'] }, root);
  writeFileSync(join(root, 'target', 'SKILL.md'), 'CHANGED');
  assert.equal(initial.files['SKILL.md'], 'BASE');
  assert.throws(() => snapshot({ root: 'target', files: ['../method/SKILL.md'] }, root), /relative/);
  assert.throws(() => editBundle(initial, [{ path: 'other.md', content: 'x' }], ['SKILL.md']), /declared/);
  assert.throws(() => editBundle({ files: { 'script.mjs': 'x' } }, [{ path: 'script.mjs', content: 'y' }], ['script.mjs']), /executable/);
});

test('bundle snapshots retain declared filenames that also name object properties', t => {
  const root = temp(t);
  for (const name of ['__proto__', 'constructor', 'SKILL.md']) writeFileSync(join(root, name), name);
  const bundle = snapshot({ root, files: ['__proto__', 'constructor', 'SKILL.md'] });
  const saved = JSON.parse(JSON.stringify(bundle));
  assert.deepEqual(Object.keys(saved.files).sort(), ['SKILL.md', '__proto__', 'constructor']);
  assert.equal(saved.files.__proto__, '__proto__');
  writeFileSync(join(root, '__proto__'), 'CHANGED');
  assert.notEqual(snapshot({ root, files: ['__proto__', 'constructor', 'SKILL.md'] }).hash, bundle.hash);
});

test('Unicode replacement validation rejects isolated surrogates', () => {
  const parent = { files: { 'SKILL.md': 'BASE' } };
  for (const content of ['\ud800', '\udfff', '\ud800\ud800', '\udfff\ud800', '\ud800X\udc00']) {
    assert.throws(() => editBundle(parent, [{ path: 'SKILL.md', content }], ['SKILL.md']), /Invalid replacement text/);
  }
});

test('BOM snapshots preserve leading and interior text without weakening UTF-8 validation', t => {
  const root = temp(t), path = join(root, 'SKILL.md');
  for (const content of ['\ufeffBASE', '\ufeff\ufeffBASE', 'before\ufeffafter 🧪']) {
    writeFileSync(path, content);
    const bundle = snapshot({ root, files: ['SKILL.md'] });
    assert.equal(bundle.files['SKILL.md'], content);
    assert.equal(bundle.hash, digest({ 'SKILL.md': content }));
  }
  for (const bytes of [Buffer.from([0xc0, 0xaf]), Buffer.from([0xef, 0xbb, 0xbf, 0xff]), Buffer.from('a\0b'), Buffer.alloc(512 * 1024 + 1, 97)]) {
    writeFileSync(path, bytes);
    assert.throws(() => snapshot({ root, files: ['SKILL.md'] }));
  }
});

test('Unicode invalid generated proposals stay unaccepted and are never evaluated', async t => {
  for (const content of ['\ud800', '\udfff']) {
    const root = temp(t), config = fixture(root, { maxCandidates: 1 }), file = join(root, 'experiment.json'), out = join(root, 'out');
    saveJson(file, config);
    let targetCalls = 0, invalidTargetCalls = 0;
    const result = await run(file, out, () => ({ identity: { synthetic: true }, invoke: async request => {
      const data = promptPayload(request.prompt);
      if (data.history) return completed(JSON.stringify({ action: 'candidate', parent: data.history[0].hash,
        hypothesis: 'Synthetic malformed Unicode.', edits: [{ path: 'SKILL.md', content }] }));
      targetCalls++;
      if (data.skill['SKILL.md'] !== 'BASE') invalidTargetCalls++;
      return completed('{"value":"correct"}');
    } }));
    const record = readRecord(out);
    assert.equal(result.outcome, 'inconclusive'); assert.equal(result.stopReason, 'invalid-proposals');
    assert.equal(result.selectedHash, record.contract.experiment.target.hash);
    assert.equal(targetCalls, config.cases.length); assert.equal(invalidTargetCalls, 0);
    assert.equal(record.candidates.length, 0);
    assert.equal(record.decisions.filter(d => d.status === 'invalid-candidate').length, 1);
    assert.equal(readFileSync(join(root, 'target', 'SKILL.md'), 'utf8'), 'BASE');
  }
});

test('records reject repositories, simultaneous writers, and changed contracts', t => {
  const root = temp(t), output = join(root, 'records');
  mkdirSync(join(root, 'repo', '.git'), { recursive: true });
  writeFileSync(join(root, 'repo', '.git', 'HEAD'), 'ref: refs/heads/main\n');
  assert.throws(() => openStore(join(root, 'repo', 'ignored'), {}), /outside/);
  const store = openStore(output, { fixed: true });
  assert.throws(() => openStore(output, { fixed: true }), /locked/);
  store.close();
  assert.throws(() => openStore(output, { fixed: false }), /changed/);
  assert.equal(existsSync(join(output, 'run.lock')), false);
});

test('empty Git placeholders do not block private output or hide repository ancestors', t => {
  const root = temp(t), output = join(root, 'private', 'records');
  mkdirSync(join(root, '.git'));
  const store = openStore(output, { fixed: true }); store.close();
  const saved = readFileSync(join(output, 'record.json'), 'utf8');
  mkdirSync(join(root, 'private', '.git'));
  writeFileSync(join(root, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  assert.throws(() => openStore(output, { fixed: true }), /outside/);
  assert.equal(readFileSync(join(output, 'record.json'), 'utf8'), saved);
  assert.equal(existsSync(join(output, 'run.lock')), false);
});

test('gitfiles and symlinked repository locations remain refused', t => {
  const root = temp(t), repository = join(root, 'repository');
  mkdirSync(repository);
  writeFileSync(join(repository, '.git'), 'gitdir: ../main/.git/worktrees/example\n');
  assert.throws(() => openStore(join(repository, 'ignored'), {}), /outside/);
  const link = join(root, 'linked');
  symlinkSync(repository, link, process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => openStore(join(link, 'ignored'), {}), /outside/);
  assert.equal(existsSync(join(repository, 'ignored')), false);
});

test('retained records can be read without their original source and reject a changed frozen contract', async t => {
  const root = temp(t), config = fixture(root); config.cases[1].split = 'explore';
  const configFile = join(root, 'experiment.json'), output = join(root, 'out'), retained = join(root, 'retained');
  saveJson(configFile, config);
  const adapter = fake(), first = await run(configFile, output, () => ({ identity: { test: true }, invoke: adapter.invoke }));
  mkdirSync(retained, { mode: 0o700 });
  cpSync(output, retained, { recursive: true, force: false });
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(output).mode & 0o777, 0o700);
    assert.equal(fs.statSync(retained).mode & 0o777, 0o700);
  }
  assert.equal(readFileSync(join(retained, 'record.json'), 'utf8'), readFileSync(join(output, 'record.json'), 'utf8'));
  renameSync(join(root, 'target'), join(root, 'target-unavailable'));
  renameSync(join(root, 'method'), join(root, 'method-unavailable'));
  assert.deepEqual(report(readRecord(retained)), first);
  const state = readRecord(retained);
  assert.equal(state.contractHash, digest(state.contract));
  assert.equal(state.contract.experiment.target.files['SKILL.md'], 'BASE');
  state.contract.experiment.goal = 'CHANGED'; saveJson(join(retained, 'record.json'), state);
  assert.throws(() => readRecord(retained), /hash changed/);
  assert.throws(() => openStore(retained, readRecord(output).contract), /hash changed/);
  assert.equal(existsSync(join(retained, 'run.lock')), false);
});

test('failed atomic replacement preserves the existing destination and removes its temporary sibling', t => {
  const root = temp(t), destination = join(root, 'blocked.json');
  mkdirSync(destination); writeFileSync(join(destination, 'keep.txt'), 'KEEP');
  assert.throws(() => saveJson(destination, { result: 'never-published' }));
  assert.deepEqual(readdirSync(root), ['blocked.json']);
  assert.equal(readFileSync(join(destination, 'keep.txt'), 'utf8'), 'KEEP');
});

function mockRecordRename(t, platform, replace) {
  const descriptor = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { ...descriptor, value: platform });
  mockBuiltin(t, fs, 'renameSync', replace);
  t.after(() => Object.defineProperty(process, 'platform', descriptor));
}

test('record and source staging collisions preserve files this operation did not create', t => {
  const root = temp(t), file = join(root, 'record.json'), staged = `${file}.collision.tmp`;
  writeFileSync(file, '{"value":"old"}\n');
  writeFileSync(staged, 'OTHER WRITER');
  mockBuiltin(t, crypto, 'randomUUID', () => 'collision');
  assert.throws(() => saveJson(file, { value: 'new' }), { code: 'EEXIST' });
  assert.equal(readJson(file).value, 'old');
  const baseline = snapshot({ root, files: ['record.json'] });
  const replacement = editBundle(baseline, [{ path: 'record.json', content: '{}' }], ['record.json']);
  assert.throws(() => applyBundle(root, baseline, replacement), { code: 'EEXIST' });
  assert.equal(readJson(file).value, 'old');
  assert.equal(readFileSync(staged, 'utf8'), 'OTHER WRITER');
});

test('record staging write failures close and remove only the incomplete owned file', t => {
  const root = temp(t), file = join(root, 'record.json');
  writeFileSync(file, '{"value":"old"}\n');
  const write = fs.writeFileSync;
  const failure = Object.assign(new Error('Synthetic disk full'), { code: 'ENOSPC' });
  let opened;
  mockBuiltin(t, fs, 'writeFileSync', (target, content, options) => {
    opened = target;
    write(target, content.slice(0, 3), options);
    throw failure;
  });
  assert.throws(() => saveJson(file, { value: 'new' }), error => error === failure);
  if (typeof opened === 'number') assert.throws(() => fs.fstatSync(opened), { code: 'EBADF' });
  assert.equal(readJson(file).value, 'old');
  assert.deepEqual(readdirSync(root), ['record.json']);
});

test('record replacement retries transient Windows conflicts without removing the old record', async t => {
  for (const code of ['EPERM', 'EBUSY']) await t.test(code, t => {
    const root = temp(t), file = join(root, 'record.json');
    writeFileSync(file, '{"value":"old"}\n');
    const rename = fs.renameSync;
    let attempts = 0, staged;
    mockRecordRename(t, 'win32', (from, to) => {
      assert.equal(to, file);
      assert.equal(readJson(file).value, 'old');
      assert.equal(readJson(from).value, 'new');
      staged ??= from;
      assert.equal(from, staged, 'Retry the same staged file, not the evaluation.');
      if (++attempts <= 2) throw Object.assign(new Error('Synthetic sharing conflict'), { code });
      return rename(from, to);
    });
    saveJson(file, { value: 'new' });
    assert.ok(attempts >= 3 && attempts <= 6);
    assert.equal(readJson(file).value, 'new');
    assert.deepEqual(readdirSync(root), ['record.json']);
  });
});

test('record replacement bounds persistent Windows conflicts and preserves the original error and record', t => {
  const root = temp(t), file = join(root, 'record.json');
  writeFileSync(file, '{"value":"old"}\n');
  const denied = Object.assign(new Error('Synthetic persistent denial'), { code: 'EPERM' });
  let attempts = 0;
  mockRecordRename(t, 'win32', () => { attempts++; throw denied; });
  assert.throws(() => saveJson(file, { value: 'new' }), error => error === denied);
  assert.ok(attempts > 1 && attempts <= 6);
  assert.equal(readJson(file).value, 'old');
  assert.deepEqual(readdirSync(root), ['record.json']);
});

test('record replacement does not retry unrelated errors or change POSIX behavior', async t => {
  for (const [platform, code] of [['win32', 'ENOSPC'], ['linux', 'EPERM'], ['darwin', 'EBUSY']]) {
    await t.test(`${platform}-${code}`, t => {
      const root = temp(t), file = join(root, 'record.json');
      writeFileSync(file, '{"value":"old"}\n');
      const failure = Object.assign(new Error('Synthetic non-retryable failure'), { code });
      let attempts = 0;
      mockRecordRename(t, platform, () => { attempts++; throw failure; });
      assert.throws(() => saveJson(file, { value: 'new' }), error => error === failure);
      assert.equal(attempts, 1);
      assert.equal(readJson(file).value, 'old');
      assert.deepEqual(readdirSync(root), ['record.json']);
    });
  }
});

test('record replacement retries never repeat target execution', async t => {
  const root = temp(t), store = openStore(join(root, 'out'), { fixed: true });
  const rename = fs.renameSync, rejected = new Set();
  let calls = 0;
  mockRecordRename(t, 'win32', (from, to) => {
    const status = readJson(from).trials[0]?.status;
    if (status && !rejected.has(status)) {
      rejected.add(status);
      throw Object.assign(new Error('Synthetic sharing conflict'), { code: 'EPERM' });
    }
    return rename(from, to);
  });
  try {
    await measuredCall(store, 'once', 'target', { prompt: 'task' }, async () => { calls++; return completed('ok'); }, budget);
    assert.equal(calls, 1);
    assert.deepEqual([...rejected], ['running', 'completed']);
    assert.equal(readRecord(store.root).trials[0].status, 'completed');
  } finally { store.close(); }
});

test('save failures do not dispatch unrecorded work or silently repeat a completed execution', async t => {
  const root = temp(t), output = join(root, 'out'); let calls = 0;
  const failure = () => { throw new Error('Synthetic storage failure'); };
  let store = openStore(output, { fixed: true });
  store.save = failure;
  await assert.rejects(measuredCall(store, 'unreserved', 'target', { prompt: 'task' }, async () => { calls++; return completed('ok'); }, budget), /storage failure/);
  assert.equal(calls, 0); assert.equal(readRecord(output).trials.length, 0); store.close();
  store = openStore(output, { fixed: true });
  await assert.rejects(measuredCall(store, 'reserved', 'target', { prompt: 'task' }, async () => {
    calls++; store.save = failure; return completed('ok');
  }, budget), /storage failure/);
  assert.equal(calls, 1); assert.equal(readRecord(output).trials[0].status, 'running'); store.close();
  store = openStore(output, { fixed: true });
  assert.equal(store.state.trials[0].status, 'interrupted');
  const result = await measuredCall(store, 'next', 'target', { prompt: 'next' }, async () => { calls++; return completed('ok'); }, budget);
  assert.equal(result.status, 'budget_stopped'); assert.equal(calls, 1); store.close();
});

test('trial reservations survive interruption and completed calls are not repeated', async t => {
  const root = temp(t); let now = 0, count = 0;
  let store = openStore(join(root, 'record'), {}, { now: () => now });
  const invoke = async () => { count++; return completed('ok'); };
  const req = { prompt: 'task' };
  await measuredCall(store, 'one', 'target', req, invoke, budget);
  await measuredCall(store, 'one', 'target', req, invoke, budget);
  assert.equal(count, 1);
  await assert.rejects(measuredCall(store, 'one', 'target', { prompt: 'other' }, invoke, budget), /different/);
  store.state.trials.push({ key: 'pending', status: 'running', attempted: true }); store.save(); store.close();
  store = openStore(join(root, 'record'), {}, { now: () => now });
  const next = await measuredCall(store, 'two', 'target', req, invoke, budget);
  assert.equal(next.status, 'budget_stopped'); assert.equal(count, 1);
  assert.equal(store.state.trials[1].status, 'interrupted'); store.close();
});

test('time, call and unknown-token budgets stop before further paid work', async t => {
  const root = temp(t); let now = 0;
  const store = openStore(root, {}, { now: () => now });
  const unknown = async () => ({ status: 'runtime_error', reason: 'No usage available.' });
  await measuredCall(store, 'a', 'generator', { prompt: 'a' }, unknown, budget);
  const b = await measuredCall(store, 'b', 'judge', { prompt: 'b' }, unknown, { ...budget, maxTokens: 100 });
  assert.equal(b.status, 'budget_stopped');
  now = 70000;
  const c = await measuredCall(store, 'c', 'target', { prompt: 'c' }, unknown, budget);
  assert.equal(c.status, 'budget_stopped'); store.close();
});

test('calibration includes alternatives and rejects an invalid grader before target execution', async t => {
  const root = temp(t), config = fixture(root);
  config.cases[0].calibration.push({ output: '{"value":"correct","extra":1}', pass: true });
  let spec = loadExperiment(config, root);
  const store = openStore(join(root, 'records'), { spec });
  const adapter = fake();
  spec.cases[0].calibration[0].pass = false;
  const result = await improve(store, 'main', spec, adapter.invoke);
  assert.equal(result.status, 'evaluation-invalid'); assert.equal(adapter.calls, 0); store.close();
  assert.equal(checkOutput('{"nested":{"a/b":2}}', [{ kind: 'json-equals', pointer: '/nested/a~1b', value: 2 }])[0].pass, true);
});

test('bad split groups and budgets fail validation without executing', t => {
  const root = temp(t), config = fixture(root);
  config.cases[1].group = config.cases[0].group;
  assert.throws(() => loadExperiment(config, root), /cross splits/);
  config.cases[1].group = 'other'; config.budget = { ...budget, maxCalls: 0 };
  assert.throws(() => loadExperiment(config, root), /positive/);
});

test('deterministic checks resolve JSON values rather than JavaScript properties', t => {
  const output = '{"rows":["ok"],"a/b":{"~key":null},"":false,"length":7,"01":"object key"}';
  const checks = [
    { kind: 'json-equals', pointer: '/rows/0', value: 'ok' },
    { kind: 'json-equals', pointer: '/a~1b/~0key', value: null },
    { kind: 'json-equals', pointer: '/', value: false },
    { kind: 'json-equals', pointer: '/length', value: 7 },
    { kind: 'json-equals', pointer: '/01', value: 'object key' },
    { kind: 'json-equals', pointer: '/rows/length', value: 1 },
    { kind: 'json-equals', pointer: '/rows/0/0', value: 'o' },
    { kind: 'json-equals', pointer: '/rows/01', value: 'ok' },
    { kind: 'json-equals', pointer: '/missing', value: null },
  ];
  assert.deepEqual(checkOutput(output, checks).map(r => r.pass), [true, true, true, true, true, false, false, false, false]);
  for (const value of [null, false, 0, 'ok', [], { nested: true }]) {
    assert.equal(checkOutput(JSON.stringify(value), [{ kind: 'json-equals', pointer: '', value }])[0].pass, true);
  }
  const mixed = [checks[0], { kind: 'includes', value: 'bad' }, checks[1], { kind: 'excludes', value: 'ok' }];
  assert.deepEqual(checkOutput('bad JSON', mixed).map(r => r.pass), [false, true, false, true]);
  assert.deepEqual(checkOutput('字🧪', [{ kind: 'max-chars', value: 1 }, { kind: 'max-chars', value: 2 }]).map(r => r.pass), [false, true]);
  const root = temp(t), config = fixture(root);
  for (const pointer of ['/bad~2key', '/bad~']) {
    config.cases[0].checks[0].pointer = pointer;
    assert.throws(() => loadExperiment(config, root), /JSON pointer/);
  }
});

test('character limits count code points across UTF-16 boundaries and repeated limits', () => {
  for (const output of ['', 'ab', '𠮷🧪', '字🧪e\u0301', '\ud800X\udc00', '🧪'.repeat(500)]) {
    const n = [...output].length;
    const limits = [1, n + 1, Math.max(1, n - 1), Math.max(1, n), output.length + 1];
    const checks = limits.map(value => ({ kind: 'max-chars', value }));
    assert.deepEqual(checkOutput(output, checks).map(c => c.pass), limits.map(limit => n <= limit));
  }
});

test('deep JSON equality completes without recursive stack exhaustion', () => {
  const output = '['.repeat(6000) + '{"value":0,"nested":{"a/b":true}}' + ']'.repeat(6000);
  const expected = JSON.parse('['.repeat(6000) + '{"nested":{"a/b":true},"value":0}' + ']'.repeat(6000));
  assert.equal(checkOutput(output, [{ kind: 'json-equals', pointer: '', value: expected }])[0].pass, true);
  assert.equal(checkOutput(output.replace('"value":0', '"value":1'), [{ kind: 'json-equals', pointer: '', value: expected }])[0].pass, false);
  assert.equal(checkOutput('{"value":[0]}', [{ kind: 'json-equals', pointer: '', value: { value: { 0: 0 } } }])[0].pass, false);
});

test('search records generator separately, accepts a supported candidate, and preserves method/source', async t => {
  const root = temp(t), config = fixture(root);
  // Both development cases select here so improvement is observable in this fixture.
  config.cases[1].split = 'explore';
  const spec = loadExperiment(config, root), store = openStore(join(root, 'records'), { spec });
  const adapter = fake();
  const result = await improve(store, 'main', spec, adapter.invoke);
  assert.equal(result.status, 'accept'); assert.equal(result.bundle.files['SKILL.md'], 'BETTER');
  assert.equal(readFileSync(join(root, 'target', 'SKILL.md'), 'utf8'), 'BASE');
  assert.equal(readFileSync(join(root, 'method', 'SKILL.md'), 'utf8'), 'METHOD');
  assert.ok(store.state.trials.some(r => r.role === 'generator'));
  assert.equal(store.state.candidates[0].generator, spec.method.hash);
  assert.equal(store.state.observations.length, 0);
  const before = adapter.calls;
  await improve(store, 'main', spec, adapter.invoke);
  assert.equal(adapter.calls, before); store.close();
});

test('source reduction is an explicit Unicode threshold with unchanged passing outputs', async t => {
  const root = temp(t), file = join(root, 'experiment.json'), source = join(root, 'target');
  const config = fixture(root, { mode: 'compare', candidates: [{ root: 'candidate', files: ['SKILL.md'] }] });
  const good = '{"value":"correct"}';
  const start = '0123456789', shorter = '短いです🙂。'; // Six code points, seven UTF-16 units.
  writeFileSync(join(source, 'SKILL.md'), start);
  for (const [name, text, outcome] of [
    ['default', shorter, 'retain'], ['boundary', shorter, 'accept'], ['over', shorter + 'x', 'retain'],
    ['blank', '  ', 'retain'], ['changed-pass', shorter, 'retain'], ['both-fail', shorter, 'inconclusive'],
    ['incomplete', shorter, 'inconclusive'], ['confirmation', shorter, 'reject'],
  ]) {
    const out = join(root, name);
    writeFileSync(join(root, 'candidate', 'SKILL.md'), text);
    saveJson(file, { ...config, ...(name === 'default' ? {} : { sourceReductionPercent: 40 }),
      cases: [...cases(), { ...cases()[0], split: 'confirm', id: 'fresh', group: 'fresh' }] });
    const result = await run(file, out, () => ({ identity: {}, invoke(req) {
      const candidate = promptPayload(req.prompt).skill['SKILL.md'] === text;
      if (name === 'incomplete' && candidate) return { status: 'timeout' };
      if (name === 'both-fail') return completed('{}');
      if (candidate && (name === 'changed-pass' || (name === 'confirmation' && req.trialKey.includes('/confirmation/')))) {
        return completed(good + ' ');
      }
      return completed(good);
    } }));
    assert.equal(result.outcome, outcome, name);
    if (name === 'default') assert.equal(result.sourceReduction, undefined);
    if (name === 'boundary') {
      assert.deepEqual(result.sourceReduction, { minPercent: 40, starting: 10, limit: 6, selected: 6 });
      assert.equal(result.attempted, 6);
      assert.equal(applyRecord(out, source).status, 'source-applied');
      assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), shorter);
      assert.equal(applyRecord(out, source, true).status, 'source-restored');
    } else assert.throws(() => applyRecord(out, source), /No accepted candidate/);
    assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), start);
  }
});

test('source reduction compares the whole bundle against the start and each accepted incumbent', async t => {
  const root = temp(t), file = join(root, 'experiment.json'), out = join(root, 'out');
  const config = fixture(root, { mode: 'compare', sourceReductionPercent: 40 });
  config.target.files.push('ref.txt');
  writeFileSync(join(root, 'target', 'SKILL.md'), 'abcdefgh');
  writeFileSync(join(root, 'target', 'ref.txt'), 'ij');
  config.candidates = ['abcdef', 'abcd', 'ab', 'abc'].map((text, i) => {
    const dir = 'v' + i;
    mkdirSync(join(root, dir));
    writeFileSync(join(root, dir, 'SKILL.md'), text);
    writeFileSync(join(root, dir, 'ref.txt'), 'ij');
    return { root: dir, files: config.target.files };
  });
  saveJson(file, config);
  const factory = () => ({ identity: {}, invoke: () => completed('{"value":"correct"}') });
  const result = await run(file, out, factory);
  assert.equal(result.outcome, 'accept');
  assert.deepEqual(result.sourceReduction, { minPercent: 40, starting: 10, limit: 6, selected: 4 });
  const state = readRecord(out);
  assert.deepEqual(state.candidates.map(c => c.status), ['retain', 'accept', 'accept', 'retain']);
  assert.equal(state.decisions.find(d => d.candidate).sourceReduction.candidate, 8);
  assert.doesNotThrow(() => verifyHistoricalAcceptance(state));
  assert.deepEqual(await run(file, out, factory), result);
  saveJson(file, { ...config, sourceReductionPercent: 50 });
  await assert.rejects(run(file, out, factory), /Contract/);
});

test('a source reduction must preserve the recorded output, even if the fresh control drifts', async t => {
  for (const drift of [true, false]) {
    const root = temp(t), file = join(root, 'experiment.json'), out = join(root, 'out');
    const config = fixture(root, { sourceReductionPercent: 25, maxCandidates: 1 });
    saveJson(file, config);
    const result = await run(file, out, () => ({ identity: {}, invoke(req) {
      const value = promptPayload(req.prompt);
      if (value.history) {
        assert.equal(value.sourceReductionPercent, 25);
        return completed(JSON.stringify({ action: 'candidate', parent: value.history[0].hash,
          hypothesis: 'Remove repetition.', edits: [{ path: 'SKILL.md', content: 'XYZ' }] }));
      }
      assert.equal(value.sourceReductionPercent, undefined);
      return completed('{"value":"correct"}' + (drift && req.trialKey.includes('/pair/') ? ' ' : ''));
    } }));
    assert.equal(result.outcome, drift ? 'inconclusive' : 'accept');
    if (drift) assert.match(result.reason, /recorded/i);
    else assert.doesNotThrow(() => verifyHistoricalAcceptance(readRecord(out)));
  }
});

test('a failing starting version cannot support an exact reduction or spend a proposal call', async t => {
  const root = temp(t), config = fixture(root, { sourceReductionPercent: 25 });
  const spec = loadExperiment(config, root);
  assert.deepEqual(callPlan(spec).sourceReduction, { minPercent: 25, starting: 4, limit: 3 });
  const file = join(root, 'experiment.json'), out = join(root, 'out');
  saveJson(file, config);
  const result = await run(file, out, () => ({ identity: {}, invoke: () => completed('{}') }));
  assert.equal(result.outcome, 'inconclusive');
  assert.equal(result.attempted, config.cases.length);
  assert.ok(readRecord(out).trials.every(t => t.role === 'target'));
});

test('source reduction configuration must be explicit and cannot mix objectives', t => {
  const root = temp(t), config = fixture(root);
  for (const v of [true, null, 0, 100, -1, 1.5, '40']) {
    assert.throws(() => loadExperiment({ ...config, sourceReductionPercent: v }, root), /sourceReductionPercent/);
  }
  const inner = { ...config, sourceReductionPercent: 40 };
  const outer = { ...config, cases: undefined, tasks: [{ id: 'task', group: 'g', split: 'explore', experiment: inner }] };
  assert.throws(() => loadExperiment(outer, root), /sourceReductionPercent/);
  assert.throws(() => loadExperiment({ ...outer, sourceReductionPercent: 30 }, root), /sourceReductionPercent/);
  assert.throws(() => loadExperiment({ ...inner, comparison: {} }, root), /sourceReductionPercent/);
});

test('selection ties retain current and critical regressions cannot be offset', async t => {
  const a = [{ id: 'a', repeat: 0, status: 'graded', score: 0 }, { id: 'b', repeat: 0, status: 'graded', score: 1 }];
  assert.equal(compareRows(a, a), 'retain');
  assert.equal(compareRows(a, [{ ...a[0], score: 1 }, { ...a[1], score: 0 }]), 'reject');
  assert.equal(compareRows(a, [{ ...a[0], status: 'runtime_error' }, a[1]]), 'inconclusive');
  const root = temp(t), config = fixture(root), spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec });
  const result = await improve(store, 'main', spec, fake().invoke);
  assert.equal(result.status, 'retain'); store.close();
});

test('a paired win must preserve the recorded baseline and add a selection gain', async t => {
  for (const scenario of ['lost-check', 'restored-only', 'new-gain']) await t.test(scenario, async t => {
    const root = temp(t), config = fixture(root, { maxCandidates: 1 });
    const [primary, selection] = config.cases;
    primary.checks.push({ kind: 'includes', value: 'marker' });
    primary.calibration[0].output = '{"value":"correct","extra":"marker"}';
    const file = join(root, 'experiment.json'), out = join(root, 'out');
    saveJson(file, config);
    const invoke = async request => {
      const data = promptPayload(request.prompt);
      if (data.history) return fake().invoke(request);
      const initial = !request.trialKey.includes('/pair/');
      const candidate = data.skill['SKILL.md'] === 'BETTER';
      const pass = data.task === selection.input
        ? candidate || initial && scenario === 'restored-only'
        : initial || candidate && scenario !== 'lost-check';
      return completed(JSON.stringify({ value: pass ? 'correct' : 'wrong' }));
    };
    const factory = () => ({ identity: { synthetic: true }, invoke });
    const result = await run(file, out, factory);
    assert.equal(result.outcome, scenario === 'new-gain' ? 'accept' : 'inconclusive');
    const state = readRecord(out), attempt = state.decisions.find(d => d.candidate);
    assert.equal(attempt.status, result.outcome);
    assert.equal(attempt.baselineRows.length, 2);
    assert.ok(attempt.baselineRows.every(r => r.evidence.target.includes('/pair/')));
    if (scenario !== 'new-gain') {
      assert.match(result.reason, /recorded/i);
      assert.equal(result.selectedHash, state.contract.experiment.target.hash);
      assert.throws(() => applyRecord(out, join(root, 'target')), /No accepted/);
    }
    assert.deepEqual(await run(file, out, factory), result);
  });
});

test('a later win cannot trade away the result that selected the incumbent', async t => {
  const root = temp(t), files = ['SKILL.md'];
  const config = fixture(root, { mode: 'compare', candidates: [{ root: './candidate', files }, { root: './method', files }] });
  config.cases[0].split = 'select';
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec });
  const invoke = async request => {
    const data = promptPayload(request.prompt);
    const second = request.trialKey.includes(spec.candidates[1].hash);
    const pass = data.skill['SKILL.md'] === (second ? 'METHOD' : 'BETTER')
      && data.task === config.cases[Number(second)].input;
    return completed(JSON.stringify({ value: pass ? 'correct' : 'wrong' }));
  };
  const result = await improve(store, 'main', spec, invoke);
  store.close();
  assert.deepEqual(store.state.candidates.map(c => c.status), ['accept', 'inconclusive']);
  assert.equal(result.status, 'inconclusive');
  assert.equal(result.selectedHash, spec.target.hash);
  assert.equal(store.state.trials.length, 8);
});

test('failed executions remain ungraded and cannot be adopted', async t => {
  const root = temp(t), config = fixture(root), spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec });
  const result = await improve(store, 'main', spec, async () => ({ status: 'runtime_error', reason: 'Synthetic transport outage.' }));
  assert.equal(result.status, 'inconclusive'); assert.equal(store.state.candidates.length, 0);
  assert.ok(store.state.trials.every(t => t.status === 'runtime_error')); store.close();
});

test('runner resumes the same contract, applies and restores only an accepted bundle', async t => {
  const root = temp(t), config = fixture(root); config.cases[1].split = 'explore';
  const configFile = join(root, 'experiment.json'), out = join(root, 'out'); saveJson(configFile, config);
  const adapter = fake(), factory = () => ({ identity: { test: true }, invoke: adapter.invoke });
  const first = await run(configFile, out, factory), count = adapter.calls;
  assert.equal(first.outcome, 'accept');
  await run(configFile, out, factory); assert.equal(adapter.calls, count);
  const applied = applyRecord(out, join(root, 'target'));
  assert.equal(applied.status, 'source-applied');
  writeFileSync(join(root, 'target', 'unrelated.txt'), 'KEEP');
  assert.equal(applyRecord(out, join(root, 'target'), true).status, 'source-restored');
  assert.equal(readFileSync(join(root, 'target', 'SKILL.md'), 'utf8'), 'BASE');
  assert.equal(readFileSync(join(root, 'target', 'unrelated.txt'), 'utf8'), 'KEEP');
});

async function appliedFixture(t) {
  const root = temp(t), files = ['SKILL.md', 'reference.md'];
  const config = fixture(root, { mode: 'compare', target: { root: './target', files }, candidates: [{ root: './candidate', files }] });
  config.cases[1].split = 'explore';
  writeFileSync(join(root, 'target', 'reference.md'), 'REFERENCE');
  writeFileSync(join(root, 'candidate', 'reference.md'), 'UPDATED REFERENCE');
  const file = join(root, 'experiment.json'), out = join(root, 'out'), source = join(root, 'target');
  saveJson(file, config);
  assert.equal((await run(file, out, () => ({ identity: { synthetic: true }, invoke: fake().invoke }))).outcome, 'accept');
  assert.equal(applyRecord(out, source).status, 'source-applied');
  return { source, out, first: join(source, 'SKILL.md'), second: join(source, 'reference.md'), application: readRecord(out).application };
}

test('rollback persists its intent before replacing source files', async t => {
  const { source, out, first, second, application } = await appliedFixture(t), rename = fs.renameSync;
  let replacements = 0;
  mockBuiltin(t, fs, 'renameSync', (from, to) => {
    if ([first, second].includes(to)) {
      assert.deepEqual(readRecord(out).application, { ...application, status: 'restoring' });
      replacements++;
    }
    return rename(from, to);
  });
  assert.equal(applyRecord(out, source, true).status, 'source-restored');
  assert.equal(replacements, 2);
  assert.equal(readFileSync(first, 'utf8'), 'BASE');
  assert.equal(readFileSync(second, 'utf8'), 'REFERENCE');
});

test('rollback intent write failures cannot change source', async t => {
  for (const persistent of [false, true]) await t.test(persistent ? 'persistent-write-failure' : 'intent-write-failure', async t => {
    const { source, out, first, second, application } = await appliedFixture(t), rename = fs.renameSync;
    const failure = Object.assign(new Error('Synthetic rollback intent write failure.'), { code: 'ENOSPC' });
    let failures = 0;
    mockBuiltin(t, fs, 'renameSync', (from, to) => {
      if (to === join(out, 'record.json')) {
        const status = readJson(from).application?.status;
        if (status === 'restoring' || (persistent && status === 'restoration-needs-inspection')) { failures++; throw failure; }
      }
      return rename(from, to);
    });
    assert.throws(() => applyRecord(out, source, true), error => error === failure);
    assert.equal(failures, persistent ? 2 : 1);
    assert.equal(readFileSync(first, 'utf8'), 'BETTER');
    assert.equal(readFileSync(second, 'utf8'), 'UPDATED REFERENCE');
    const saved = readRecord(out).application;
    if (persistent) assert.deepEqual(saved, application);
    else {
      assert.equal(saved.status, 'restoration-needs-inspection');
      assert.equal(saved.reason, failure.message);
    }
    assert.equal(existsSync(join(out, 'run.lock')), false);
  });
});

test('rollback source failures retain inspection state and preserve intervening edits', async t => {
  for (const external of [false, true]) await t.test(external ? 'external-edit-during-restore' : 'compensated-restore', async t => {
    const { source, out, first, second } = await appliedFixture(t), rename = fs.renameSync;
    const failure = new Error('Synthetic later rollback replacement failure.');
    mockBuiltin(t, fs, 'renameSync', (from, to) => {
      if (to === second) {
        if (external) writeFileSync(first, 'EXTERNAL EDIT');
        throw failure;
      }
      return rename(from, to);
    });
    assert.throws(() => applyRecord(out, source, true), error => error === failure);
    const state = readRecord(out);
    assert.equal(state.application.status, 'restoration-needs-inspection');
    assert.equal(state.application.reason, failure.message);
    assert.equal(readFileSync(first, 'utf8'), external ? 'EXTERNAL EDIT' : 'BETTER');
    assert.equal(readFileSync(second, 'utf8'), 'UPDATED REFERENCE');
    assert.deepEqual(readdirSync(source).sort(), ['SKILL.md', 'reference.md']);
    assert.throws(() => applyRecord(out, source, true), /No matching source application/);
    assert.equal(readFileSync(first, 'utf8'), external ? 'EXTERNAL EDIT' : 'BETTER');
  });
});

test('rollback final receipt failure retains the durable restoration intent', async t => {
  const { source, out, first, second, application } = await appliedFixture(t), rename = fs.renameSync;
  const failure = Object.assign(new Error('Synthetic rollback receipt write failure.'), { code: 'ENOSPC' });
  let failed = false;
  mockBuiltin(t, fs, 'renameSync', (from, to) => {
    if (to === join(out, 'record.json') && readJson(from).application?.status === 'source-restored') { failed = true; throw failure; }
    return rename(from, to);
  });
  assert.throws(() => applyRecord(out, source, true), error => error === failure);
  assert.equal(failed, true);
  assert.equal(readFileSync(first, 'utf8'), 'BASE');
  assert.equal(readFileSync(second, 'utf8'), 'REFERENCE');
  assert.deepEqual(report(readRecord(out)).application, { ...application, status: 'restoring' });
  assert.equal(existsSync(join(out, 'run.lock')), false);
  assert.throws(() => applyRecord(out, source, true), /No matching source application/);
  assert.throws(() => applyRecord(out, source), /Application already recorded/);
  assert.deepEqual(readRecord(out).application, { ...application, status: 'restoring' });
  assert.equal(readFileSync(first, 'utf8'), 'BASE');
  assert.equal(readFileSync(second, 'utf8'), 'REFERENCE');
});

test('rollback preflight refuses external edits before any source replacement', async t => {
  const { source, out, first, second } = await appliedFixture(t);
  writeFileSync(second, 'EXTERNAL EDIT');
  assert.throws(() => applyRecord(out, source, true), /Intervening edit/);
  assert.equal(readFileSync(first, 'utf8'), 'BETTER');
  assert.equal(readFileSync(second, 'utf8'), 'EXTERNAL EDIT');
  assert.equal(readRecord(out).application.status, 'restoration-needs-inspection');
});

test('source conflicts are detected before writing and external edits are retained', t => {
  const root = temp(t); fixture(root);
  const start = snapshot({ root: 'target', files: ['SKILL.md'] }, root);
  const next = editBundle(start, [{ path: 'SKILL.md', content: 'BETTER' }], ['SKILL.md']);
  writeFileSync(join(root, 'target', 'SKILL.md'), 'USER CHANGE');
  assert.throws(() => applyBundle(join(root, 'target'), start, next), /Intervening/);
  assert.equal(readFileSync(join(root, 'target', 'SKILL.md'), 'utf8'), 'USER CHANGE');
});

test('Unicode source conflicts preserve invalid UTF-8 bytes before any replacement', t => {
  const root = temp(t), first = join(root, 'SKILL.md'), other = join(root, 'other.md');
  writeFileSync(first, 'BASE'); writeFileSync(other, '\ufffd');
  const baseline = snapshot({ root, files: ['SKILL.md', 'other.md'] });
  const candidate = editBundle(baseline, [{ path: 'SKILL.md', content: 'BETTER' }], ['SKILL.md']);
  const external = Buffer.from([0xff]);
  writeFileSync(other, external);
  assert.throws(() => applyBundle(root, baseline, candidate), /Intervening edit/);
  assert.equal(readFileSync(first, 'utf8'), 'BASE');
  assert.deepEqual(readFileSync(other), external);
});

test('Unicode source conflicts are rechecked as bytes immediately before replacement', t => {
  const root = temp(t), file = join(root, 'SKILL.md');
  writeFileSync(file, '\ufffd');
  const baseline = snapshot({ root, files: ['SKILL.md'] });
  const candidate = editBundle(baseline, [{ path: 'SKILL.md', content: 'BETTER' }], ['SKILL.md']);
  const external = Buffer.from([0xff]), read = fs.readFileSync;
  let reads = 0;
  mockBuiltin(t, fs, 'readFileSync', (path, ...args) => {
    if (path === file && ++reads === 2) writeFileSync(file, external);
    return read(path, ...args);
  });
  assert.throws(() => applyBundle(root, baseline, candidate), /Concurrent edit/);
  assert.deepEqual(read(file), external);
});

test('Unicode failure recovery restores only byte-identical candidate content', async t => {
  for (const changedExternally of [false, true]) await t.test(changedExternally ? 'preserve-external-bytes' : 'restore-original-bytes', t => {
    const root = temp(t), first = join(root, 'SKILL.md'), second = join(root, 'other.md');
    const original = Buffer.from('\ufeffBASE\r\n'), external = Buffer.from([0xff]);
    writeFileSync(first, original); writeFileSync(second, 'KEEP');
    const baseline = snapshot({ root, files: ['SKILL.md', 'other.md'] });
    const candidate = editBundle(baseline, [{ path: 'SKILL.md', content: '\ufffd' }, { path: 'other.md', content: 'BETTER' }], ['SKILL.md', 'other.md']);
    const rename = fs.renameSync;
    mockBuiltin(t, fs, 'renameSync', (from, to) => {
      if (to === second) {
        if (changedExternally) writeFileSync(first, external);
        throw new Error('Synthetic later replacement failure.');
      }
      return rename(from, to);
    });
    assert.throws(() => applyBundle(root, baseline, candidate), /Synthetic later replacement failure/);
    assert.deepEqual(readFileSync(first), changedExternally ? external : original);
    assert.equal(readFileSync(second, 'utf8'), 'KEEP');
    assert.deepEqual(readdirSync(root).sort(), ['SKILL.md', 'other.md']);
  });
});

test('Unicode application preflights every replacement before writing any file', t => {
  const root = temp(t);
  writeFileSync(join(root, 'SKILL.md'), 'BASE'); writeFileSync(join(root, 'other.md'), 'KEEP');
  const baseline = snapshot({ root, files: ['SKILL.md', 'other.md'] });
  const files = { 'SKILL.md': 'BETTER', 'other.md': '\ud800' };
  const writes = mockBuiltin(t, fs, 'writeFileSync');
  assert.throws(() => applyBundle(root, baseline, { files, hash: digest(files) }), /Invalid replacement text/);
  assert.equal(writes.mock.callCount(), 0);
  assert.equal(readFileSync(join(root, 'SKILL.md'), 'utf8'), 'BASE');
  assert.equal(readFileSync(join(root, 'other.md'), 'utf8'), 'KEEP');
  assert.deepEqual(readdirSync(root).sort(), ['SKILL.md', 'other.md']);
});

function asLegacyRecord(record) {
  delete record.contract.evidenceVersion;
  delete record.evidenceHash;
  record.contract.controller = digest('synthetic earlier controller');
  record.contractHash = digest(record.contract);
}

test('new application checks the completed evidence and leaves later notes outside the hash', async t => {
  const root = temp(t), config = fixture(root, { maxCandidates: 1 });
  config.cases[1].split = 'explore';
  const file = join(root, 'experiment.json'), source = join(root, 'target'), out = join(root, 'out');
  saveJson(file, config);
  assert.equal((await run(file, out, () => ({ identity: { synthetic: true }, invoke: fake().invoke }))).outcome, 'accept');
  const record = readRecord(out);
  assert.match(record.evidenceHash, /^[0-9a-f]{64}$/);
  for (const damage of [
    s => { delete s.evidenceHash; },
    s => { s.id = 'different-experiment'; },
    s => { s.trials[0].output += ' '; }, // Still the same check results.
    s => { s.trials.pop(); },
    s => { s.candidates[0].hypothesis = 'altered'; },
    s => { delete s.decisions.find(d => d.candidate).baselineRows; },
  ]) {
    const copy = structuredClone(record);
    damage(copy);
    saveJson(join(out, 'record.json'), copy);
    assert.throws(() => applyRecord(out, source), /evidence hash/i);
    assert.deepEqual(readRecord(out), copy);
    assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), 'BASE');
  }
  record.observations.push({ text: 'Reviewed the synthetic result.', contractHash: record.contractHash });
  saveJson(join(out, 'record.json'), record);
  assert.equal(applyRecord(out, source).status, 'source-applied');
  assert.equal(applyRecord(out, source, true).status, 'source-restored');
  assert.equal(readRecord(out).evidenceHash, record.evidenceHash);
});

test('legacy acceptance needs a preserved gain for new application, while rollback remains available', async t => {
  const root = temp(t), config = fixture(root, { maxCandidates: 1 });
  config.cases[1].split = 'explore';
  const file = join(root, 'experiment.json'), source = join(root, 'target');
  saveJson(file, config);
  const out = join(root, 'out');
  assert.equal((await run(file, out, () => ({ identity: { synthetic: true }, invoke: fake().invoke }))).outcome, 'accept');
  const record = readRecord(out);
  asLegacyRecord(record);
  const final = record.decisions.findLast(d => d.prefix === 'main' && d.final);
  const historical = structuredClone(record);
  for (const damage of ['missing-checks', 'duplicate-case', 'invalid-candidate', 'changed-proposal', 'missing-target', 'changed-grade']) {
    const copy = structuredClone(historical);
    const baseline = copy.decisions.at(-1).baseline;
    if (damage === 'missing-checks') delete baseline[0].checks;
    if (damage === 'duplicate-case') baseline[0].id = baseline[1].id;
    if (damage === 'invalid-candidate') copy.trials.find(t => t.role === 'generator').output = '{}';
    if (damage === 'changed-proposal') {
      const trial = copy.trials.find(t => t.role === 'generator');
      const value = JSON.parse(trial.output);
      value.edits[0].content = 'unmeasured';
      trial.output = JSON.stringify(value);
    }
    if (damage === 'missing-target') copy.trials = copy.trials.filter(t => t.key !== baseline[0].evidence.target);
    if (damage === 'changed-grade') {
      const failed = baseline.find(r => r.score === 0);
      const trial = copy.trials.find(t => t.key === failed.evidence.target);
      assert.equal(trial.output, '{"value":"wrong"}');
      trial.output = '{"value":"correct"}';
    }
    saveJson(join(out, 'record.json'), copy);
    assert.throws(() => applyRecord(out, source), /Historical result/, damage);
    assert.equal(readRecord(out).application, null);
  }
  final.baseline = final.selected;
  saveJson(join(out, 'record.json'), record);
  assert.throws(() => applyRecord(out, source), /Historical result/);
  assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), 'BASE');
  assert.equal(readRecord(out).application, null);
  saveJson(join(out, 'record.json'), historical);
  assert.equal(applyRecord(out, source).status, 'source-applied');
  record.application = readRecord(out).application;
  saveJson(join(out, 'record.json'), record);
  assert.equal(applyRecord(out, source, true).status, 'source-restored');
  assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), 'BASE');
});

test('application rechecks paired ordinary controls and binds evidence to the original arm', async t => {
  const root = temp(t), config = fixture(root, { maxCandidates: 1 });
  config.cases[1].split = 'explore';
  const file = join(root, 'experiment.json'), out = join(root, 'out'), source = join(root, 'target');
  saveJson(file, config);
  assert.equal((await run(file, out, () => ({ identity: {}, invoke: fake().invoke }))).outcome, 'accept');
  const record = readRecord(out);
  asLegacyRecord(record);
  // Controllers predating baselineRows still have the exact paired trials.
  const key = record.decisions.find(d => d.candidate).baselineRows.find(r => r.id === 'primary').evidence.target;
  delete record.decisions.find(d => d.candidate).baselineRows;
  assert.doesNotThrow(() => verifyHistoricalAcceptance(record));
  for (const damage of ['omitted', 'tied', 'substituted']) await t.test(damage, () => {
    const copy = structuredClone(record);
    const trial = copy.trials.find(t => t.key === key);
    if (damage === 'omitted') copy.trials.splice(copy.trials.indexOf(trial), 1);
    if (damage === 'tied') trial.output = '{"value":"correct"}';
    if (damage === 'substituted') {
      const rows = copy.candidates[0].rows;
      // Equal grades from a different case do not identify this outcome.
      rows[0].evidence.target = rows[1].evidence.target;
    }
    saveJson(join(out, 'record.json'), copy);
    assert.throws(() => verifyHistoricalAcceptance(copy), /Historical result/, damage);
    assert.throws(() => applyRecord(out, source), /Historical result/, damage);
    assert.deepEqual(readRecord(out), copy);
    assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), 'BASE');
  });
});

test('semantic legacy controls use saved single, repeated and batched verdicts, with no new judgments', async t => {
  for (const options of [{}, { judgeRepeats: 2 }, { judgeBatchSize: 3 }]) {
    const root = temp(t), config = fixture(root, { cases: semanticCases(), maxCandidates: 1, budget: { ...budget, maxCalls: 40 }, ...options });
    config.cases[1].split = 'explore';
    const file = join(root, 'experiment.json'), out = join(root, 'out');
    saveJson(file, config);
    const model = fake();
    const result = await run(file, out, () => ({ identity: {}, invoke(req) {
      const data = promptPayload(req.prompt);
      if (data.items) return completed(batchAnswer(data.items));
      if (data.rubric) return completed(JSON.stringify({ pass: !!data.response && JSON.parse(data.response).value === 'correct', evidence: 'Fixture' }));
      return model.invoke(req);
    } }));
    assert.equal(result.outcome, 'accept');
    const state = readRecord(out);
    asLegacyRecord(state);
    const attempt = state.decisions.find(d => d.candidate);
    const primary = attempt.baselineRows.find(r => r.id === 'primary');
    delete attempt.baselineRows;
    assert.doesNotThrow(() => verifyHistoricalAcceptance(state));
    const last = state.trials.findLast(r => r.role === 'judge' && (r.key.startsWith(primary.evidence.target + '/')
      || r.key === primary.evidence.judge));
    assert.ok(last);
    state.trials.splice(state.trials.indexOf(last), 1);
    assert.throws(() => verifyHistoricalAcceptance(state), /paired control/);
  }
});

test('application requires the planned confirmation in both current and older records', async t => {
  const root = temp(t), config = fixture(root, { maxCandidates: 1 });
  config.cases[1].split = 'explore';
  config.cases.push({ ...config.cases[0], id: 'fresh', group: 'fresh', split: 'confirm' });
  const file = join(root, 'experiment.json'), source = join(root, 'target'), out = join(root, 'out');
  saveJson(file, config);
  assert.equal((await run(file, out, () => ({ identity: { synthetic: true }, invoke: fake().invoke }))).outcome, 'accept');
  const record = readRecord(out);
  for (const old of [false, true]) for (const damage of ['missing', 'wrong-case', 'lost-pass']) {
    const copy = structuredClone(record);
    if (old) asLegacyRecord(copy);
    const final = copy.decisions.at(-1);
    if (damage === 'missing') delete final.confirmation;
    if (damage === 'wrong-case') final.confirmation.candidate[0].id = 'primary';
    if (damage === 'lost-pass') {
      const { baseline, candidate } = final.confirmation;
      [baseline[0], candidate[0]] = [candidate[0], baseline[0]];
    }
    saveJson(join(out, 'record.json'), copy);
    assert.throws(() => applyRecord(out, source), old ? /confirmation/i : /evidence hash/i, damage);
    assert.deepEqual(readRecord(out), copy);
    assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), 'BASE');
  }
  saveJson(join(out, 'record.json'), record);
  assert.equal(applyRecord(out, source).status, 'source-applied');
  assert.equal(applyRecord(out, source, true).status, 'source-restored');
});

test('application refuses changes to the selected content, file set or accepted identity', async t => {
  for (const change of ['content', 'hash', 'missing-file', 'unmeasured']) await t.test(change, async t => {
    const root = temp(t), config = fixture(root);
    config.cases[1].split = 'explore';
    const file = join(root, 'experiment.json'), out = join(root, 'out');
    saveJson(file, config);
    await run(file, out, () => ({ identity: { synthetic: true }, invoke: fake().invoke }));
    const state = readRecord(out), final = state.decisions.findLast(d => d.prefix === 'main' && d.final);
    assert.equal(final.status, 'accept');
    if (change === 'hash') final.selectedHash = state.contract.experiment.target.hash;
    else if (change === 'missing-file') delete final.bundle.files['SKILL.md'];
    else final.bundle.files['SKILL.md'] = 'DIFFERENT';
    if (change === 'missing-file' || change === 'unmeasured') final.selectedHash = final.bundle.hash = digest(final.bundle.files);
    saveJson(join(out, 'record.json'), state);
    assert.throws(() => applyRecord(out, join(root, 'target')), /bundle|candidate|files/i);
    assert.equal(readFileSync(join(root, 'target', 'SKILL.md'), 'utf8'), 'BASE');
  });
});

test('restoration refuses an application receipt for another source version', async t => {
  const { source, out, first, second } = await appliedFixture(t);
  const state = readRecord(out);
  state.application.to = state.application.from;
  saveJson(join(out, 'record.json'), state);
  assert.throws(() => applyRecord(out, source, true), /No matching source application/);
  assert.equal(readFileSync(first, 'utf8'), 'BETTER');
  assert.equal(readFileSync(second, 'utf8'), 'UPDATED REFERENCE');
});

test('Unicode malformed candidates retained by an older controller cannot be applied', async t => {
  const root = temp(t), config = fixture(root); config.cases[1].split = 'explore';
  const file = join(root, 'experiment.json'), out = join(root, 'out'); saveJson(file, config);
  const adapter = fake(); await run(file, out, () => ({ identity: { synthetic: true }, invoke: adapter.invoke }));
  const record = readRecord(out), final = record.decisions.findLast(d => d.prefix === 'main' && d.final);
  // A synthetic legacy record bypasses the new proposal validator, as existing records do.
  final.bundle.files['SKILL.md'] = '\udfff';
  final.bundle.hash = digest(final.bundle.files); final.selectedHash = final.bundle.hash;
  saveJson(join(out, 'record.json'), record);
  assert.throws(() => applyRecord(out, join(root, 'target')), /Invalid replacement text/);
  assert.equal(readFileSync(join(root, 'target', 'SKILL.md'), 'utf8'), 'BASE');
  // Preflight rejected the evidence before reserving any source operation.
  assert.equal(readRecord(out).application, null);
});

test('Unicode valid replacements keep their hash through application and rollback', t => {
  const root = temp(t), path = join(root, 'SKILL.md'); writeFileSync(path, 'BASE\r\n');
  const original = readFileSync(path), baseline = snapshot({ root, files: ['SKILL.md'] });
  for (const content of ['', '日本語 🧪 𠮷 \u{10000} \u{10ffff}', 'literal \\ud800', '\ufffd', 'e\u0301 / é', 'a\r\nb\rc\n']) {
    const candidate = editBundle(baseline, [{ path: 'SKILL.md', content }], ['SKILL.md']);
    applyBundle(root, baseline, candidate);
    assert.deepEqual(readFileSync(path), Buffer.from(content.replace(/\r\n?/g, '\n')));
    assert.equal(snapshot({ root, files: ['SKILL.md'] }).hash, candidate.hash);
    applyBundle(root, candidate, baseline); assert.deepEqual(readFileSync(path), original);
  }
});

test('BOM generated and supplied candidates keep identity through apply and rollback', async t => {
  for (const generated of [false, true]) for (const baselineBOM of [false, true]) for (const candidateBOM of [false, true]) {
    await t.test([generated ? 'generated' : 'supplied', baselineBOM, candidateBOM].join('-'), async t => {
      const root = temp(t), config = fixture(root, { mode: generated ? 'improve' : 'compare', maxCandidates: 1 });
      config.cases[1].split = 'explore';
      if (!generated) config.candidates = [{ root: './candidate', files: ['SKILL.md'] }];
      const baseline = (baselineBOM ? '\ufeff' : '') + 'BASE\r\n';
      const candidate = (candidateBOM ? '\ufeff' : '') + 'BETTER\ufeff🧪\n';
      const source = join(root, 'target', 'SKILL.md');
      writeFileSync(source, baseline); writeFileSync(join(root, 'candidate', 'SKILL.md'), candidate);
      const original = readFileSync(source), file = join(root, 'experiment.json'), out = join(root, 'out');
      saveJson(file, config);
      const result = await run(file, out, () => ({ identity: { synthetic: true }, invoke: async request => {
        const data = promptPayload(request.prompt);
        if (data.history) return completed(JSON.stringify({ action: 'candidate', parent: data.history[0].hash,
          hypothesis: 'Synthetic BOM preservation.', edits: [{ path: 'SKILL.md', content: candidate }] }));
        return completed(JSON.stringify({ value: data.skill['SKILL.md'] === baseline ? 'wrong' : 'correct' }));
      } }));
      assert.equal(result.outcome, 'accept');
      assert.equal(applyRecord(out, join(root, 'target')).status, 'source-applied');
      assert.deepEqual(readFileSync(source), Buffer.from(candidate));
      assert.equal(snapshot({ root: join(root, 'target'), files: ['SKILL.md'] }).hash, result.selectedHash);
      assert.equal(applyRecord(out, join(root, 'target'), true).status, 'source-restored');
      assert.deepEqual(readFileSync(source), original);
    });
  }
});

test('Windows PATH respects the npm shim before a later native CLI, without launching the shim',
  { skip: process.platform !== 'win32' }, t => {
    const root = temp(t), npm = join(root, 'npm'), app = join(root, 'app');
    const pkg = join(npm, 'node_modules', '@openai', 'codex');
    const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
    const platform = join(pkg, 'node_modules', '@openai', 'codex-win32-' + arch);
    const triple = (arch === 'arm64' ? 'aarch64' : 'x86_64') + '-pc-windows-msvc';
    const native = join(platform, 'vendor', triple, 'bin', 'codex.exe');
    const bundled = join(app, 'codex.exe');
    mkdirSync(join(native, '..'), { recursive: true }); mkdirSync(app);
    for (const file of [native, bundled, join(npm, 'codex.cmd'), join(pkg, 'package.json'), join(platform, 'package.json')]) writeFileSync(file, '{}');
    const original = process.env.PATH;
    t.after(() => { process.env.PATH = original; });
    process.env.PATH = [npm, app].join(';');
    assert.equal(findCodex(), native);
    assert.equal(findCodex(bundled), bundled);
    assert.throws(() => findCodex(join(npm, 'codex.cmd')), /native/);
    process.env.PATH = [app, npm].join(';');
    assert.equal(findCodex(), bundled);
  });

test('Codex exec options use advertised flags and preserve older effort overrides', () => {
  const runtime = { model: 'synthetic', reasoningEffort: 'high' };
  const help = '  --effort <LEVEL>\n  --no-subagents\n  --web-search <MODE>\n  --no-read-memories\n';
  const args = codexArguments(runtime, 'workspace', undefined, help);
  assert.equal(args[args.indexOf('--effort') + 1], 'high');
  assert.equal(args[args.indexOf('--web-search') + 1], 'disabled');
  assert.ok(args.includes('--no-read-memories') && args.includes('--no-subagents'));
  assert.equal(args[args.indexOf('multi_agent_v2') - 1], '--disable');
  assert.ok(!args.some(s => s.startsWith('model_reasoning_effort=')));
  const old = codexArguments(runtime, 'workspace', undefined, '  --effort-mode <MODE>');
  assert.ok(old.includes('model_reasoning_effort="high"'));
  assert.ok(!old.some(s => ['--effort', '--web-search', '--no-subagents', 'multi_agent_v2', '--no-read-memories'].includes(s)));
  assert.equal(args.at(-1), '-');
});

test('phased text and new CLI activity cannot be scored as an unaided final answer', () => {
  const reader = createEventReader();
  const message = (text, phase) => reader.push(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text, phase } }) + '\n');
  message('progress', 'commentary'); message('partial', 'partial_answer');
  assert.equal(reader.finish().output, null);
  message('answer', 'final_answer'); message('other', 'commentary');
  assert.equal(reader.finish().output, 'answer');
  for (const type of ['tool_call', 'collab_tool_call', 'sub_agent_activity', 'hook_prompt', 'function_call_output', 'todo_list']) {
    const r = createEventReader();
    r.push(JSON.stringify({ type: 'item.started', item: { type, text: 'not retained' } }));
    const result = r.finish();
    assert.equal(result.toolActivity, true, type);
    assert.ok(!JSON.stringify(result).includes('not retained'));
  }
});

test('adapter records terminal events without retaining reasoning or claiming observed model', () => {
  const reader = createEventReader();
  const records = [
    { type: 'thread.started', thread_id: 'synthetic' },
    { type: 'item.completed', item: { type: 'reasoning', text: 'PRIVATE-REASONING' } },
    { type: 'item.completed', item: { type: 'agent_message', text: 'answer' } },
    { type: 'turn.completed', usage: { input_tokens: 7, output_tokens: 2 } },
  ].map(JSON.stringify).join('\n');
  reader.push(records.slice(0, 40)); reader.push(records.slice(40));
  const out = reader.finish();
  assert.equal(out.output, 'answer'); assert.equal(out.completed, true); assert.equal(out.observedModel, null);
  assert.equal(JSON.stringify(out).includes('PRIVATE-REASONING'), false);
  const args = codexArguments({ model: 'synthetic', reasoningEffort: 'medium' }, 'workspace', 'schema.json');
  assert.ok(args.includes('read-only')); assert.ok(args.includes('approval_policy="never"'));
  assert.ok(!args.some(x => x.includes('bypass') || x === '--ignore-rules'));
});

test('CLI event framing preserves results across arbitrary chunks and unterminated lines', () => {
  const answer = '日本語 🧪\nquoted "text" and \\escape'.repeat(2048);
  const events = [
    '', ' \t', JSON.stringify({ type: 'thread.started', thread_id: 'synthetic' }),
    JSON.stringify(cliMessage('earlier')), 'not-json', JSON.stringify(cliMessage(answer)),
    JSON.stringify(cliTurn),
  ];
  for (const ending of ['\n', '\r\n']) for (const trailing of ['', ending]) {
    const text = events.join(ending) + trailing;
    for (const size of [1, 7, 4096, text.length]) {
      const reader = createEventReader();
      reader.push('');
      for (let offset = 0; offset < text.length; offset += size) reader.push(text.slice(offset, offset + size));
      reader.push('');
      assert.deepEqual(reader.finish(), {
        output: answer, usage: cliTurn.usage, threadId: 'synthetic', completed: true,
        errors: [], eventTypes: ['thread.started', 'item.completed', 'turn.completed'],
        toolActivity: false, observedModel: null, invalidLines: 1,
      });
    }
  }
});

test('malformed CLI events stay unscorable and a failed turn cannot become successful', () => {
  const reader = createEventReader();
  const malformed = [null, [], 1, {}, { type: 4 }, { type: 'item.completed', item: { type: 'agent_message', text: { answer: 'wrong type' } } }];
  for (const event of malformed) reader.push(`${JSON.stringify(event)}\n`);
  reader.push('not-json\n');
  reader.push('{"type":"item.completed","item":{"type":"agent_message","text":"answer"}}\n');
  reader.push('{"type":"turn.failed","error":{"message":"Synthetic failure."}}\n');
  reader.push('{"type":"turn.completed","usage":{"input_tokens":1,"output_tokens":1}}\n');
  const result = reader.finish();
  assert.equal(result.invalidLines, malformed.length + 1);
  assert.equal(result.output, 'answer');
  assert.equal(result.completed, false);
  assert.deepEqual(result.errors, ['Synthetic failure.']);
});

test('CLI final response status uses actual invoker events, including empty and absent messages', async t => {
  const root = temp(t); let response;
  mockCodex(t, () => response);
  const adapter = codexInvoker({ model: 'synthetic-test', binary: process.execPath }, root);
  const reasoning = { type: 'item.completed', item: { type: 'reasoning', text: 'PRIVATE-REASONING' } };
  for (const [name, events, status, output, extra = {}] of [
    ['absent', [cliTurn], 'runtime_error', null],
    ['reasoning-only', [reasoning, cliTurn], 'runtime_error', null],
    ['partial-only', [{ type: 'item.completed', item: { type: 'agent_message', phase: 'partial_answer', text: 'OK' } }, cliTurn], 'runtime_error', null],
    ['unknown-phase', [{ type: 'item.completed', item: { type: 'agent_message', phase: 'unknown', text: 'OK' } }, cliTurn], 'runtime_error', null],
    ['critical-error', [{ type: 'error', message: 'Fatal' }, cliMessage('OK'), cliTurn], 'runtime_error', 'OK'],
    ['generic-tool', [{ type: 'item.completed', item: { type: 'tool_call', tool: 'synthetic' } }, cliMessage('OK'), cliTurn], 'unsupported', 'OK'],
    ['empty', [cliMessage(''), cliTurn], 'completed', ''],
    ['whitespace', [cliMessage(' '), cliTurn], 'completed', ' '],
    ['normal', [cliMessage('日本語 🧪'), cliTurn], 'completed', '日本語 🧪'],
    ['missing-completion', [cliMessage('OK')], 'runtime_error', 'OK'],
    ['invalid-text', [cliMessage(null), cliTurn], 'runtime_error', null],
    ['failed-turn', [cliMessage('OK'), { type: 'turn.failed', error: { message: 'Failed.' } }, cliTurn], 'runtime_error', 'OK'],
    ['tool-activity', [{ type: 'item.completed', item: { type: 'command_execution' } }, cliMessage('OK'), cliTurn], 'unsupported', 'OK'],
    ['nonzero-exit', [cliMessage('OK'), cliTurn], 'runtime_error', 'OK', { code: 1 }],
    ['process-error', [], 'runtime_error', null, { error: 'Synthetic process error.' }],
  ]) {
    const bytes = cliChunks(events)[0];
    response = { chunks: Array.from(bytes, byte => Buffer.from([byte])), ...extra };
    const result = await adapter.invoke({ prompt: 'Synthetic task.', timeoutMs: 1000 });
    assert.equal(result.status, status, name); assert.equal(result.output, output, name);
    assert.equal(JSON.stringify(result).includes('PRIVATE-REASONING'), false);
    if (name === 'absent' || name === 'reasoning-only') assert.match(result.reason, /final.*message/i);
    if (name === 'nonzero-exit') assert.match(result.reason, /code 1/);
    if (name === 'invalid-text') assert.match(result.reason, /invalid CLI event/i);
  }
});

test('CLI missing answers cannot win negative-only checks while explicit empty answers stay scorable', async t => {
  let candidateText;
  mockCodex(t, prompt => {
    const data = promptPayload(prompt);
    return { chunks: cliChunks(data.skill['SKILL.md'] === 'BASE' ? [cliMessage('BAD'), cliTurn]
      : candidateText === null ? [cliTurn] : [cliMessage(candidateText), cliTurn]) };
  });
  for (const text of [null, '']) {
    candidateText = text;
    const root = temp(t), config = fixture(root, {
      mode: 'compare', candidates: [{ root: './candidate', files: ['SKILL.md'] }],
      runtime: { model: 'synthetic-test', binary: process.execPath },
      cases: [{ id: 'short-answer', group: 'answer-family', split: 'explore', input: 'Give a short answer without BAD.',
        checks: [{ kind: 'excludes', value: 'BAD' }, { kind: 'max-chars', value: 20 }],
        calibration: [{ output: 'OK', pass: true }, { output: 'BAD', pass: false }] }],
    });
    const file = join(root, 'experiment.json'), out = join(root, 'out'); saveJson(file, config);
    const result = await run(file, out);
    const record = readRecord(out), final = record.decisions.findLast(d => d.prefix === 'main' && d.final);
    assert.equal(result.outcome, text === null ? 'inconclusive' : 'accept');
    const candidate = record.trials.find(trial => promptPayload(trial.request.prompt).skill['SKILL.md'] === 'BETTER');
    assert.equal(candidate.status, text === null ? 'runtime_error' : 'completed'); assert.equal(candidate.output, text);
    if (text === null) {
      assert.equal(result.selectedHash, record.contract.experiment.target.hash);
      const row = record.candidates[0].rows[0];
      assert.equal(row.status, 'runtime_error'); assert.equal(row.score, null); assert.equal(row.checks, undefined);
      assert.ok(final.selected.every(row => row.score === 0));
    }
  }
});

test('improvement task IDs cannot alias another task through string conversion', t => {
  const root = temp(t), inner = fixture(root);
  const task = { group: 'task', split: 'explore', experiment: inner };
  for (const id of [undefined, null, 1, true, ['one'], '', 'two/parts']) {
    const tasks = [{ ...task, id }, { ...task, id: String(id) }];
    assert.throws(() => loadExperiment({ ...inner, cases: undefined, tasks }, root), /Improvement task IDs/);
  }
});

test('nested improvement tasks consume the outer budget and identify the active method', async t => {
  const root = temp(t), inner = fixture(root); inner.cases[1].split = 'explore'; inner.maxCandidates = 1;
  const config = { ...inner, mode: 'compare', target: inner.method, cases: undefined, candidates: [{ root: './candidate', files: ['SKILL.md'] }],
    budget: { ...budget, maxCalls: 7 }, tasks: [{ id: 'improve-one', group: 'task-one', split: 'explore', experiment: inner }] };
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }), adapter = fake();
  await improve(store, 'main', spec, adapter.invoke);
  assert.ok(adapter.calls <= 7);
  assert.ok(adapter.prompts.some(p => p.includes('"method":{"SKILL.md":"METHOD"}')));
  assert.ok(store.state.trials.some(t => t.status === 'budget_stopped'));
  assert.ok(store.state.trials.every(t => !t.key.startsWith('main/proposal'))); store.close();
});

test('self-application compares downstream outcomes and the selected method runs a fresh task', async t => {
  const root = temp(t), inner = fixture(root); inner.cases[1].split = 'explore'; inner.maxCandidates = 1;
  const config = { ...inner, goal: 'SELF', target: inner.method, method: inner.method, maxCandidates: 1, cases: undefined,
    budget: { ...budget, maxCalls: 40 }, tasks: [{ id: 'confirmation', group: 'downstream-family', split: 'explore', experiment: inner }] };
  const spec = loadExperiment(config, root), store = openStore(join(root, 'self'), { spec });
  const observedMethods = [];
  const invoke = async req => {
    const d = promptPayload(req.prompt);
    if (d.history) {
      observedMethods.push(d.method['SKILL.md']);
      const self = d.goal === 'SELF';
      // An ordinary task named 'confirmation' must not hide exploration data.
      if (self) assert.equal(d.history[0].explorationOutputs[0].outputs.length, 2);
      const change = self || d.method['SKILL.md'] === 'METHOD2';
      return completed(JSON.stringify({ action: change ? 'candidate' : 'stop', parent: d.history[0].hash,
        hypothesis: 'Synthetic protocol exercise.', edits: change ? [{ path: 'SKILL.md', content: self ? 'METHOD2' : 'BETTER' }] : [] }));
    }
    return completed(JSON.stringify({ value: d.task.includes('Preserve') || d.skill['SKILL.md'] === 'BETTER' ? 'correct' : 'wrong' }));
  };
  const result = await improve(store, 'main', spec, invoke);
  assert.equal(result.status, 'accept'); assert.equal(result.bundle.files['SKILL.md'], 'METHOD2');
  assert.ok(observedMethods.includes('METHOD')); assert.ok(observedMethods.includes('METHOD2')); store.close();
  const historical = { ...structuredClone(store.state), contract: { experiment: spec } };
  assert.doesNotThrow(() => verifyHistoricalAcceptance(historical));
  const stop = historical.trials.find(t => t.role === 'generator' && JSON.parse(t.output).action === 'stop');
  const valid = JSON.parse(stop.output);
  for (const invalid of [{ action: 'stop', hypothesis: 'Missing required fields.' }, { ...valid, parent: '0'.repeat(64) },
    { ...valid, edits: [{ path: 'SKILL.md', content: 'unapplied' }] }]) {
    stop.output = JSON.stringify(invalid);
    assert.throws(() => verifyHistoricalAcceptance(historical), /declared schema|stop/i);
  }
  const fresh = loadExperiment(inner, root); fresh.method = result.bundle;
  const next = openStore(join(root, 'next-task'), { spec: fresh });
  assert.equal((await improve(next, 'main', fresh, invoke)).status, 'accept');
  assert.equal(observedMethods.at(-1), 'METHOD2'); next.close();
});

// Lowercase letters pass both checks for that case. Uppercase passes only the
// first one. Each task supplies initial and final observations for both methods.
async function runMethods(t, tasks, { repeats = 1, improveMethod = false, innerConfirmation = false, secondCandidate = false } = {}) {
  const root = temp(t);
  const inner = fixture(root, { maxCandidates: 1, cases: [...'abcd'].map(id => ({
    id, input: id, group: id, split: 'explore',
    checks: [{ kind: 'includes', value: 'ok' }, { kind: 'includes', value: '!' }],
    calibration: [{ output: 'ok!', pass: true }, { output: 'ok', pass: false }, { output: '-', pass: false }],
  })) });
  if (innerConfirmation) inner.cases.push({ ...inner.cases[0], id: 'e', input: 'e', group: 'e', split: 'confirm' });
  const config = {
    schema: 1, mode: improveMethod ? 'improve' : 'compare', goal: 'Compare methods', target: inner.method,
    ...(improveMethod ? { method: inner.method, editable: inner.editable }
      : { candidates: [{ root: './candidate', files: ['SKILL.md'] }] }),
    runtime: inner.runtime, repeats, budget: { ...budget, maxCalls: 120 },
    tasks: tasks.map(({ split }, i) => ({ id: 'job-' + i, group: 'group-' + i, split, experiment: inner })),
  };
  const file = join(root, 'experiment.json'), out = join(root, 'out'), source = join(root, 'method');
  if (secondCandidate) config.candidates.push(inner.target);
  saveJson(file, config);
  const methods = [inner.method, { root: './candidate', files: ['SKILL.md'] }, inner.target].map(m => snapshot(m, root).hash);
  const invoke = async request => {
    const d = promptPayload(request.prompt);
    if (d.history) return completed(JSON.stringify({
      action: 'candidate', parent: d.history[0].hash, hypothesis: 'Synthetic edit.',
      edits: [{ path: 'SKILL.md', content: d.goal === config.goal ? 'BETTER' : 'EDIT' }],
    }));
    const [, method, index, repeat] = request.trialKey.match(/\/([a-f0-9]+)\/job-(\d+)\/(\d+)\//);
    const task = tasks[index];
    const initial = improveMethod && !request.trialKey.startsWith('main/pair/');
    const arms = initial ? task.initial : task.rounds[repeat];
    const result = arms[methods.indexOf(method)][d.skill['SKILL.md'] === 'BASE' ? 0 : 1];
    return completed(result.includes(d.task) ? 'ok!' : result.includes(d.task.toUpperCase()) ? 'ok' : '-');
  };
  const factory = () => ({ identity: { synthetic: true }, invoke });
  const report = await run(file, out, factory);
  const state = readRecord(out);
  const attempt = state.decisions.find(d => d.prefix === 'main' && d.candidate);
  return { out, source, report, state, attempt };
}

test('method gains must preserve final target checks and improve a final result', async t => {
  for (const [name, h0, h1, expected] of [
    ['real improvement', ['a', 'ab'], ['', 'abc'], 'accept'],
    ['lost case despite higher total', ['', 'ab'], ['', 'bcd'], 'reject'],
    ['weaker start, worse finish', ['ab', 'abc'], ['', 'ab'], 'reject'],
    ['weaker start, identical finish', ['a', 'ab'], ['', 'ab'], 'retain'],
    ['partial check lost on a failing case', ['', 'aD'], ['', 'ab'], 'reject'],
    ['better finish without a larger gain', ['', 'ab'], ['a', 'abc'], 'retain'],
  ]) await t.test(name, async t => {
    const { out, source, report, attempt, state } = await runMethods(t, [{ split: 'explore', rounds: [[h0, h1]] }]);
    assert.equal(attempt.status, expected);
    assert.equal(report.outcome, expected === 'accept' ? 'accept' : 'retain');
    assert.equal(state.trials.length, 26);
    if (expected === 'accept') {
      assert.equal(applyRecord(out, source).status, 'source-applied');
      assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), 'BETTER');
      assert.equal(applyRecord(out, source, true).status, 'source-restored');
    } else {
      assert.throws(() => applyRecord(out, source), /No accepted/);
    }
    assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), 'METHOD');
  });
});

test('each saved method win is compared to the incumbent at that step', async t => {
  const { report, state, out, source } = await runMethods(t, [{
    split: 'select', rounds: [[['', 'a'], ['', 'ab'], ['', 'abc']]],
  }], { secondCandidate: true });
  assert.equal(report.outcome, 'accept');
  const wins = state.decisions.filter(d => d.prefix === 'main' && d.candidate);
  assert.deepEqual(wins.map(w => w.status), ['accept', 'accept']);
  assert.equal(wins[1].baseline, wins[0].candidate);
  assert.equal(report.selectedHash, wins[1].candidate);
  assert.equal(applyRecord(out, source).status, 'source-applied');
  assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), 'BASE');
  assert.equal(applyRecord(out, source, true).status, 'source-restored');
});

test('method selection cannot borrow a finish from another task or repeat', async t => {
  const gainOnly = [['a', 'ab'], ['', 'ab']], finishOnly = [['', 'a'], ['a', 'ab']];
  for (const [label, tasks, repeats] of [
    ['tasks', [{ split: 'select', rounds: [gainOnly] }, { split: 'select', rounds: [finishOnly] }], 1],
    ['repeats', [{ split: 'select', rounds: [gainOnly, finishOnly] }], 2],
  ]) await t.test(label, async t => {
    const { report, attempt } = await runMethods(t, tasks, { repeats });
    assert.equal(attempt.status, 'retain');
    assert.equal(report.outcome, 'retain');
  });
});

test('a lost final check vetoes method adoption in exploration and confirmation', async t => {
  for (const split of ['explore', 'confirm']) await t.test(split, async t => {
    const { report, out, source, state } = await runMethods(t, [
      { split: 'select', rounds: [[['', 'a'], ['', 'ab']]] },
      { split, rounds: [[['', 'aD'], ['', 'ab']]] },
    ]);
    assert.equal(report.outcome, split === 'confirm' ? 'reject' : 'retain');
    assert.equal(report.selectedHash, state.contract.experiment.target.hash);
    assert.throws(() => applyRecord(out, source), /No accepted/);
  });
});

test('a fresh method win cannot lose a case solved by the recorded method', async t => {
  const { report, attempt } = await runMethods(t, [{
    split: 'explore', initial: [['a', 'ac']], rounds: [[['', 'a'], ['', 'ab']]],
  }], { improveMethod: true });
  assert.equal(attempt.status, 'inconclusive');
  assert.match(report.reason, /recorded/i);
  assert.equal(report.outcome, 'inconclusive');
});

test('saved method wins need both the paired and recorded final outcomes before apply', async t => {
  // Emulate the earlier gain-only decision using real inner trials. A seemingly
  // successful release must not be applied from an obsolete decision.
  for (const [name, initial, paired, failure] of [
    ['paired case lost', ['', 'a'], ['a', 'ac'], /paired method/],
    ['recorded case lost', ['a', 'ac'], ['', 'a'], /recorded incumbent/],
    ['recorded cases merely restored', ['a', 'ab'], ['', 'a'], /recorded incumbent/],
  ]) await t.test(name, async t => {
    const { state, attempt, out, source } = await runMethods(t, [{
      split: 'explore', initial: [initial], rounds: [[paired, ['', 'ab']]],
    }], { improveMethod: true });
    const candidate = state.candidates.find(c => c.experiment === 'main');
    const final = state.decisions.find(d => d.prefix === 'main' && d.final);
    assert.notEqual(final.status, 'accept');
    asLegacyRecord(state);
    candidate.status = attempt.status = 'accept';
    delete attempt.baselineRows;
    delete attempt.reason;
    Object.assign(final, { status: 'accept', selected: candidate.rows, bundle: candidate,
      selectedHash: candidate.hash, stopReason: null });
    delete final.reason;
    saveJson(join(out, 'record.json'), state);
    assert.throws(() => applyRecord(out, source), failure);
    assert.deepEqual(readRecord(out), state);
    assert.equal(readFileSync(join(source, 'SKILL.md'), 'utf8'), 'METHOD');
  });
});

test('saved method controls must identify the right run, task and repeat', async t => {
  const { state, report } = await runMethods(t, [{
    split: 'explore', initial: [['', 'a']], rounds: [[['', 'a'], ['', 'ab']]],
  }], { improveMethod: true });
  assert.equal(report.outcome, 'accept');
  asLegacyRecord(state);
  const attempt = state.decisions.find(d => d.prefix === 'main' && d.candidate);
  const key = attempt.baselineRows[0].evidence.experiment;
  delete attempt.baselineRows;
  assert.doesNotThrow(() => verifyHistoricalAcceptance(state));
  const missing = structuredClone(state);
  missing.decisions = missing.decisions.filter(d => d.prefix !== key);
  assert.throws(() => verifyHistoricalAcceptance(missing), /paired method/);
  const mismatched = structuredClone(state);
  mismatched.candidates.find(c => c.experiment === 'main').rows[0].evidence.experiment = key;
  assert.throws(() => verifyHistoricalAcceptance(mismatched), /Development evidence/);
  const duplicate = structuredClone(state);
  duplicate.decisions.push(state.decisions.find(d => d.final && d.prefix === key));
  assert.throws(() => verifyHistoricalAcceptance(duplicate), /Duplicate final/);
});

test('method confirmation preserves downstream checks, allowing a tie on reserved tasks', async t => {
  const { report, state, source, out } = await runMethods(t, [
    { split: 'select', rounds: [[['', 'a'], ['', 'ab']]] },
    { split: 'confirm', rounds: [[['', 'ab'], ['', 'ab']]] },
  ]);
  assert.equal(report.outcome, 'accept');
  assert.equal(applyRecord(out, source).status, 'source-applied');
  assert.equal(applyRecord(out, source, true).status, 'source-restored');
  asLegacyRecord(state);
  const final = state.decisions.find(d => d.prefix === 'main' && d.final);
  final.confirmation.candidate[0].evidence = final.confirmation.baseline[0].evidence;
  assert.throws(() => verifyHistoricalAcceptance(state), /confirmation evidence/);
});

test('method acceptance checks the selected targets on shared inner confirmation cases', async t => {
  for (const preserves of [true, false]) {
    const { report, state, attempt } = await runMethods(t, [{
      split: 'explore', rounds: [[['', 'ae'], ['', preserves ? 'abe' : 'ab']]],
    }], { innerConfirmation: true });
    assert.deepEqual(state.decisions.filter(d => d.final && d.prefix !== 'main').map(d => d.status), ['accept', 'accept']);
    assert.equal(attempt.status, preserves ? 'accept' : 'reject');
    assert.equal(report.outcome, preserves ? 'accept' : 'retain');
    if (preserves) assert.doesNotThrow(() => verifyHistoricalAcceptance(state));
  }
});

test('an inner confirmation rejection preserves the original target as the control', async t => {
  for (const preserves of [true, false]) {
    const { report, state } = await runMethods(t, [{
      split: 'explore', rounds: [[['e', 'a'], ['', preserves ? 'abe' : 'ab']]],
    }], { innerConfirmation: true });
    const control = state.decisions.find(d => d.final && d.prefix !== 'main');
    assert.equal(control.status, 'reject');
    assert.equal(report.outcome, preserves ? 'accept' : 'retain');
    if (preserves) {
      assert.doesNotThrow(() => verifyHistoricalAcceptance(state));
      asLegacyRecord(state);
      delete control.confirmation;
      assert.throws(() => verifyHistoricalAcceptance(state), /missing its confirmation/);
    }
  }
});

test('a rejected candidate can be an exploration parent without becoming the champion', async t => {
  const root = temp(t), config = fixture(root); config.cases[1].split = 'explore';
  const spec = loadExperiment(config, root), store = openStore(join(root, 'records'), { spec });
  const invoke = async req => {
    const d = promptPayload(req.prompt);
    if (d.history) return completed(JSON.stringify({ action: 'candidate', parent: d.history.at(-1).hash, hypothesis: 'Synthetic branch.',
      edits: [{ path: 'SKILL.md', content: d.history.length === 1 ? 'WORSE' : 'BETTER' }] }));
    return completed(JSON.stringify({ value: d.skill['SKILL.md'] === 'BETTER' || d.task.includes('Preserve') && d.skill['SKILL.md'] !== 'WORSE' ? 'correct' : 'wrong' }));
  };
  const result = await improve(store, 'main', spec, invoke);
  assert.equal(result.status, 'accept');
  assert.equal(store.state.candidates[0].status, 'reject');
  assert.equal(store.state.candidates[1].parent, store.state.candidates[0].hash);
  assert.equal(readFileSync(join(root, 'target', 'SKILL.md'), 'utf8'), 'BASE'); store.close();
});

test('unconfirmed cleanup prevents subsequent calls and remains distinct from a task failure', async t => {
  const root = temp(t), store = openStore(root, {}); let calls = 0;
  const invoke = async () => { calls++; return { status: 'cleanup_unconfirmed', reason: 'Synthetic descendant still running.' }; };
  await measuredCall(store, 'one', 'target', { prompt: 'one' }, invoke, budget);
  const next = await measuredCall(store, 'two', 'target', { prompt: 'two' }, invoke, budget);
  assert.equal(calls, 1); assert.equal(next.status, 'budget_stopped'); store.close();
});

test('a supplied comparison alternates actual calls, not only cached result access', async t => {
  const root = temp(t), config = fixture(root, { mode: 'compare', candidates: [{ root: './candidate', files: ['SKILL.md'] }] });
  config.cases[1].split = 'explore';
  const spec = loadExperiment(config, root), store = openStore(join(root, 'records'), { spec }), adapter = fake();
  assert.equal((await improve(store, 'main', spec, adapter.invoke)).status, 'accept');
  assert.deepEqual(adapter.prompts.map(p => promptPayload(p).skill['SKILL.md']), ['BASE', 'BETTER', 'BETTER', 'BASE']);
  store.close();
});

test('duplicate supplied bundles do not suppress later distinct comparisons or count as trials', async t => {
  const root = temp(t), config = fixture(root, { mode: 'compare' });
  config.cases[1].split = 'explore';
  const other = { root: './candidate', files: ['SKILL.md'] };
  config.candidates = [config.target, other, other, config.method];
  const file = join(root, 'experiment.json'), out = join(root, 'out'), adapter = fake();
  saveJson(file, config);
  const factory = () => ({ identity: { synthetic: true }, invoke: adapter.invoke });
  const result = await run(file, out, factory);
  assert.equal(result.outcome, 'accept');
  assert.equal(result.selectedHash, snapshot(other, root).hash);
  assert.deepEqual(await run(file, out, factory), result);
  assert.equal(adapter.calls, 8);
  const state = readRecord(out);
  assert.deepEqual(state.decisions.filter(d => d.status === 'duplicate-candidate').map(d => d.iteration), [0, 2]);
  assert.equal(state.candidates.length, 2);
});

test('a supplied list containing only the target still measures the baseline', async t => {
  const root = temp(t), config = fixture(root, { mode: 'compare' });
  config.candidates = [config.target];
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }), adapter = fake();
  const result = await improve(store, 'main', spec, adapter.invoke);
  store.close();
  assert.equal(result.status, 'retain');
  assert.equal(result.baseline.length, 2);
  assert.equal(adapter.calls, 2);
  assert.equal(callPlan(spec).baseline.target, 2);
  assert.equal(callPlan(spec).fullSearchUpperBound, 2);
});

test('missing exploration evidence vetoes adoption even when selection improves', async t => {
  const root = temp(t), config = fixture(root, { mode: 'compare', candidates: [{ root: './candidate', files: ['SKILL.md'] }] });
  const spec = loadExperiment(config, root), store = openStore(join(root, 'records'), { spec });
  const invoke = async req => {
    const d = promptPayload(req.prompt);
    if (!d.task.includes('Preserve')) return { status: 'runtime_error', reason: 'Synthetic missing preservation evidence.' };
    return completed(JSON.stringify({ value: d.skill['SKILL.md'] === 'BETTER' ? 'correct' : 'wrong' }));
  };
  const result = await improve(store, 'main', spec, invoke);
  assert.equal(result.status, 'inconclusive'); assert.equal(result.selectedHash, spec.target.hash);
  store.close();
});

test('nested tasks cannot silently claim a different model from the outer invoker', t => {
  const root = temp(t), inner = fixture(root);
  const config = { ...inner, mode: 'compare', cases: undefined, runtime: { model: 'different-model' },
    tasks: [{ id: 'downstream', group: 'downstream-family', split: 'explore', experiment: inner }] };
  assert.throws(() => loadExperiment(config, root), /same runtime/);
});

test('candidate proposals receive exploration output but no selection or confirmation answers', async t => {
  const root = temp(t), config = fixture(root);
  config.maxCandidates = 1;
  config.cases.push({ ...cases()[0], id: 'confirm', group: 'confirmation-family', split: 'confirm', input: 'CONFIRMATION-SECRET' });
  config.cases[1].input = 'SELECTION-SECRET';
  const spec = loadExperiment(config, root), store = openStore(join(root, 'records'), { spec }), adapter = fake();
  await improve(store, 'main', spec, adapter.invoke);
  const proposal = adapter.prompts.find(p => p.includes('"history":'));
  assert.ok(proposal.includes('Return the requested primary result.'));
  assert.equal(proposal.includes('SELECTION-SECRET'), false);
  assert.equal(proposal.includes('CONFIRMATION-SECRET'), false);
  store.close();
});

test('nested proposal history keeps each visible task and repeat separate in trial order', async t => {
  const root = temp(t), inner = fixture(root, { maxCandidates: 1 });
  const tasks = ['confirmation', 'confirmation-2', 'hidden'].map(id => ({
    id, group: id, split: id === 'hidden' ? 'select' : 'explore',
    experiment: { ...inner, cases: [
      { ...inner.cases[0], input: id === 'hidden' ? 'PRIVATE-OUTER' : id },
      { ...inner.cases[1], input: 'PRIVATE-SELECTION' },
      { ...inner.cases[0], id: 'fresh', group: 'unused', split: 'confirm', input: 'PRIVATE-CONFIRMATION' },
    ] },
  }));
  const config = { ...inner, goal: 'SELF', target: inner.method, cases: undefined, tasks,
    repeats: 2, budget: { ...budget, maxCalls: 60 } };
  const spec = loadExperiment(config, root), store = openStore(join(root, 'out'), { spec });
  let proposal;
  try {
    await improve(store, 'main', spec, request => {
      const data = promptPayload(request.prompt);
      if (data.history) {
        if (data.goal !== 'SELF') return fake().invoke(request);
        proposal = data;
        return completed(JSON.stringify({ action: 'stop', parent: data.history[0].hash, edits: [], hypothesis: 'Stop.' }));
      }
      const edited = data.skill['SKILL.md'] === 'BETTER';
      return completed(JSON.stringify({ task: data.task, value: edited ? 'correct' : 'wrong' }));
    });
    assert.doesNotMatch(JSON.stringify(proposal), /PRIVATE-/);
    const views = proposal.history[0].explorationOutputs;
    assert.equal(views.length, 4);
    for (const id of ['confirmation', 'confirmation-2']) {
      const repeats = views.filter(v => v.id === id);
      assert.equal(repeats.length, 2);
      for (const [repeat, view] of repeats.entries()) {
        const prefix = `main/${spec.target.hash}/${id}/${repeat}/`;
        assert.ok(view.outputs.every(o => o.run.startsWith(prefix)));
        assert.deepEqual(view.outputs.map(o => JSON.parse(o.output)), [
          { task: id, value: 'wrong' }, { task: id, value: 'wrong' }, { task: id, value: 'correct' },
        ]);
        assert.deepEqual(view.proposals.map(p => p.status), ['accept']);
      }
    }
  } finally { store.close(); }
});

function hostFixture(t, overrides = {}) {
  // Handoff tests control their clocks independently of filesystem latency.
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const root = temp(t), file = join(root, 'experiment.json');
  const config = fixture(root, { runtime: { adapter: 'host', model: 'host-inherited' }, ...overrides });
  saveJson(file, config);
  return { root, file, out: join(root, 'out'), config };
}

test('host execution resumes reservations without redispatch, duplicates, or invented usage', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const root = temp(t), config = fixture(root, { runtime: { adapter: 'host', model: 'host-inherited' } });
  config.cases[1].split = 'explore';
  const configFile = join(root, 'experiment.json'), out = join(root, 'out'); saveJson(configFile, config);
  const adapter = fake();
  let result = await run(configFile, out), dispatches = 0;
  while (result.outcome === 'needs-host-response') {
    const resumed = await run(configFile, out);
    assert.equal(resumed.pending.requestId, result.pending.requestId);
    assert.equal(resumed.reservedCalls, result.reservedCalls);
    const executionId = `synthetic-${++dispatches}`;
    hostOperation(out, 'attach', { requestId: result.pending.requestId, executionId });
    assert.throws(() => hostOperation(out, 'attach', { requestId: result.pending.requestId, executionId: 'another' }), /another execution/);
    const job = readJson(result.pending.requestFile);
    const response = await adapter.invoke(job);
    assert.throws(() => hostOperation(out, 'receive', { requestId: result.pending.requestId, executionId: 'other', ...response }), /attached/);
    hostOperation(out, 'receive', { requestId: result.pending.requestId, executionId, status: response.status, output: response.output });
    result = await run(configFile, out);
    assert.ok(dispatches <= config.budget.maxCalls);
  }
  assert.equal(result.outcome, 'accept');
  assert.equal(result.reservedCalls, dispatches); assert.equal(result.attempted, dispatches);
  assert.equal(result.usage.unknown_trials, dispatches);
  const record = readJson(join(out, 'record.json'));
  assert.equal(record.candidates.length, 1);
  assert.equal(record.decisions.filter(d => d.candidate).length, 1);
  assert.equal(record.trials.filter(t => t.role === 'generator').length, 2);
  assert.equal(readFileSync(join(root, 'target', 'SKILL.md'), 'utf8'), 'BASE');
});

test('host interruption stops further dispatch and preserves an inconclusive outcome', async t => {
  const { file, out } = hostFixture(t);
  const pending = await run(file, out);
  assert.equal(pending.attempted, 0); assert.equal(pending.reservedCalls, 1);
  hostOperation(out, 'attach', { requestId: pending.pending.requestId, executionId: 'synthetic' });
  hostOperation(out, 'receive', { requestId: pending.pending.requestId, executionId: 'synthetic', status: 'cleanup_unconfirmed', reason: 'Synthetic unconfirmed interruption.' });
  const result = await run(file, out);
  assert.equal(result.outcome, 'inconclusive'); assert.equal(result.attempted, 1); assert.equal(result.pending, null);
});

test('runtime settings are validated before reserving work', t => {
  const root = temp(t), config = fixture(root, { runtime: { adapter: 'host', model: 'specific-model' } });
  assert.throws(() => loadExperiment(config, root), /host-inherited/);
  for (const option of [{ reasoningEffort: 'unknown' }, { ignoreUserConfig: 'false' }]) {
    const runtime = { model: 'synthetic', adapter: 'codex-cli', ...option };
    assert.throws(() => loadExperiment({ ...config, runtime }, root), /reasoningEffort|ignoreUserConfig/);
    assert.throws(() => codexArguments(runtime, 'workspace'), /reasoningEffort|ignoreUserConfig/);
  }
});

test('a never-dispatched host reservation can close without inventing an execution', async t => {
  const { file, out } = hostFixture(t);
  const pending = await run(file, out);
  hostOperation(out, 'cancel', { requestId: pending.pending.requestId });
  const result = await run(file, out);
  assert.equal(result.outcome, 'inconclusive'); assert.equal(result.attempted, 0);
  assert.equal(result.outcomes.not_dispatched, 1); assert.equal(result.pending, null);
});

test('a host execution cannot be reused for a fresh comparison case', async t => {
  const { file, out } = hostFixture(t, { mode: 'compare' });
  let result = await run(file, out);
  hostOperation(out, 'attach', { requestId: result.pending.requestId, executionId: 'one' });
  assert.throws(() => hostOperation(out, 'cancel', { requestId: result.pending.requestId }), /attached execution/);
  hostOperation(out, 'receive', { requestId: result.pending.requestId, executionId: 'one', status: 'completed', output: '{"value":"correct"}' });
  result = await run(file, out);
  assert.throws(() => hostOperation(out, 'attach', { requestId: result.pending.requestId, executionId: 'one' }), /another request/);
});

test('unavailable calibration evidence is inconclusive rather than a demonstrated grader defect', async t => {
  const root = temp(t), config = fixture(root);
  config.cases[0].checks = undefined; config.cases[0].rubric = 'Assess whether the requested value is correct.';
  const spec = loadExperiment(config, root), store = openStore(join(root, 'out'), {spec});
  const result = await improve(store, 'main', spec, async () => ({status:'runtime_error',reason:'Synthetic unavailable judge.'}));
  assert.equal(result.status, 'inconclusive');
  assert.equal(store.state.trials.length, 1); assert.equal(store.state.trials[0].role, 'judge');
  assert.equal(store.state.decisions.some(d=>d.status==='evaluation-invalid'), false); store.close();
});

test('host replay retains each invalid proposal once', async t => {
  const { file, out } = hostFixture(t);
  let result = await run(file, out), calls = 0, proposals = 0;
  while (result.pending) {
    await run(file, out); // Revisit each suspension boundary without dispatching again.
    const job = readJson(result.pending.requestFile), d = promptPayload(job.prompt);
    let output = '{"value":"correct"}';
    if (d.history) {
      if (++proposals === 1) {
        assert.deepEqual(d.invalidProposals, []);
        output = 'invalid-proposal';
      } else {
        assert.equal(d.invalidProposals.length, 1);
        assert.equal(d.invalidProposals[0].proposal, 'main/proposal/0');
        assert.ok(d.invalidProposals[0].reason);
        output = JSON.stringify({ action: 'stop', parent: d.history[0].hash, edits: [], hypothesis: 'No valid candidate.' });
      }
    }
    const executionId = `synthetic-${++calls}`;
    hostOperation(out, 'attach', { requestId: result.pending.requestId, executionId });
    hostOperation(out, 'receive', { requestId: result.pending.requestId, executionId, status:'completed', output });
    result = await run(file, out);
  }
  assert.equal(result.outcome, 'retain');
  assert.equal(readJson(join(out,'record.json')).decisions.filter(d=>d.status==='invalid-candidate').length,1);
});

test('exhausting every proposal with invalid responses is inconclusive', async t => {
  const root = temp(t), config = fixture(root);
  config.target = { root: './candidate', files: ['SKILL.md'] };
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec });
  let proposals = 0;
  const invoke = async req => {
    const data = promptPayload(req.prompt);
    if (!data.history) return completed('{"value":"correct"}');
    if (++proposals === 1) return completed('not a proposal');
    return completed(JSON.stringify({ action: 'candidate', parent: data.history[0].hash,
      hypothesis: 'Synthetic undeclared edit.', edits: [{ path: 'undeclared.md', content: 'OUT OF SCOPE' }] }));
  };
  let result;
  try { result = await improve(store, 'main', spec, invoke); } finally { store.close(); }
  assert.equal(proposals, config.maxCandidates);
  assert.ok(result.baseline.every(row => row.status === 'graded' && row.score === 1));
  assert.equal(store.state.decisions.filter(decision => decision.status === 'invalid-candidate').length, proposals);
  assert.equal(result.status, 'inconclusive');
  assert.equal(result.selectedHash, spec.target.hash);
});

test('invalid no-change proposals block nested method adoption despite another task improving', async t => {
  const root = temp(t), inner = fixture(root);
  inner.goal = 'Improve the synthetic target.';
  inner.cases[1].split = 'explore';
  const noChange = { ...inner, goal: 'Preserve the already correct target.',
    target: { root: './candidate', files: ['SKILL.md'] } };
  const config = { ...inner, mode: 'compare', target: inner.method, cases: undefined,
    candidates: [{ root: './candidate', files: ['SKILL.md'] }],
    tasks: [
      { id: 'improvement', group: 'improvement-task', split: 'explore', experiment: inner },
      { id: 'no-change', group: 'no-change-task', split: 'explore', experiment: noChange },
    ] };
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec });
  const invoke = async req => {
    const data = promptPayload(req.prompt);
    if (!data.history) return completed(JSON.stringify({
      value: data.task.includes('Preserve') || data.skill['SKILL.md'] === 'BETTER' ? 'correct' : 'wrong',
    }));
    if (data.method['SKILL.md'] === 'BETTER' && data.goal === noChange.goal) {
      return completed(JSON.stringify({ action: 'stop', parent: data.history[0].hash, hypothesis: 'Contradictory stop.',
        edits: [{ path: 'SKILL.md', content: 'Should not count as no change.' }] }));
    }
    const change = data.method['SKILL.md'] !== 'METHOD' && data.history.length === 1;
    return completed(JSON.stringify({ action: change ? 'candidate' : 'stop', parent: data.history[0].hash,
      hypothesis: 'Synthetic method behavior.', edits: change ? [{ path: 'SKILL.md', content: 'BETTER' }] : [] }));
  };
  let result;
  try { result = await improve(store, 'main', spec, invoke); } finally { store.close(); }
  const candidate = store.state.candidates.find(value => value.experiment === 'main' && value.hash === spec.candidates[0].hash);
  assert.equal(candidate.rows.find(row => row.id === 'improvement').score, 1);
  assert.equal(result.status, 'inconclusive');
  assert.equal(result.selectedHash, spec.target.hash);
  assert.equal(candidate.rows.find(row => row.id === 'no-change').status, 'incomplete');
});

test('stop decisions must match the declared generator schema', async t => {
  const root = temp(t), config = fixture(root, { maxCandidates: 1 });
  const file = join(root, 'experiment.json');
  saveJson(file, config);
  const valid = { action: 'stop', hypothesis: 'No useful hypothesis.', parent: snapshot(config.target, root).hash, edits: [] };
  const cases = [valid, { action: 'stop', hypothesis: 'Incomplete.' }, { ...valid, parent: 1 },
    { ...valid, edits: 'none' }, { ...valid, extra: 1 }, { ...valid, edits: [{ path: 'SKILL.md' }] },
    { ...valid, parent: '0'.repeat(64) }, { ...valid, edits: [{ path: 'SKILL.md', content: 'contradiction' }] },
    { ...valid, action: 'evaluation-invalid', edits: [{ path: 'SKILL.md', content: '', extra: true }] }];
  for (const [index, reply] of cases.entries()) {
    const invoke = async req => req.outputSchema ? completed(JSON.stringify(reply)) : completed('{"value":"correct"}');
    const out = join(root, 'schema-' + index);
    const result = await run(file, out, () => ({ identity: { synthetic: true }, invoke }));
    assert.equal(result.outcome, index === 0 ? 'retain' : 'inconclusive');
    if (index) assert.equal(result.stopReason, 'invalid-proposals');
  }
});

test('an inaccessible packet cannot settle or replace an outstanding host execution', async t => {
  const { file, out } = hostFixture(t, { mode: 'compare', diagnosticContinuation: 'Inspect remaining cases after confirmed failures.' });
  const { pending } = await run(file, out);
  const bound = { requestId: pending.requestId, executionId: 'worker' };
  hostOperation(out, 'attach', bound);
  const backup = pending.inputFile + '.backup';
  renameSync(pending.inputFile, backup);
  await assert.rejects(run(file, out), /pending host input/);
  const status = report(readRecord(out));
  assert.equal(status.reservedCalls, 1);
  assert.equal(status.pending.requestId, bound.requestId);
  assert.equal(status.pending.executionId, bound.executionId);
  renameSync(backup, pending.inputFile);
  const next = await run(file, out, undefined, { ...bound, status: 'completed', output: '{"value":"correct"}' });
  assert.equal(next.reservedCalls, 2);
  assert.notEqual(next.pending.requestId, bound.requestId);
  assert.equal(readRecord(out).trials[0].status, 'completed');
});

test('unchanged resume does not republish the ledger and host actions read it once under lock', async t => {
  const { file, out } = hostFixture(t, { mode: 'compare', cases: [cases()[0]] });
  const record = join(out, 'record.json');
  const { pending } = await run(file, out);
  const response = { requestId: pending.requestId, executionId: 'single', status: 'completed', output: '{"value":"correct"}' };
  let reads = 0, writes = 0;
  const read = fs.readFileSync, rename = fs.renameSync;
  t.mock.method(fs, 'readFileSync', (path, ...args) => {
    if (path === record) { reads++; assert.ok(existsSync(join(out, 'run.lock'))); }
    return read(path, ...args);
  });
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (to === record) writes++;
    return rename(from, to);
  });
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  assert.equal((await run(file, out)).outcome, 'needs-host-response');
  assert.deepEqual([reads, writes], [1, 0]);
  hostOperation(out, 'attach', response);
  hostOperation(out, 'attach', response);
  hostOperation(out, 'receive', response);
  assert.deepEqual([reads, writes], [4, 2]);
  const result = await run(file, out);
  assert.equal(result.outcome, 'retain');
  reads = writes = 0;
  assert.deepEqual(await run(file, out), result);
  assert.deepEqual([reads, writes], [1, 0]);
});

test('a received response survives missing host files without redispatch or a replacement receipt', async t => {
  const { root, file } = hostFixture(t, { mode: 'compare', cases: [cases()[0]] });
  for (const key of ['inputFile', 'requestFile']) {
    const out = join(root, key), { pending } = await run(file, out);
    const response = { requestId: pending.requestId, executionId: key, status: 'completed', output: '{"value":"correct"}' };
    hostOperation(out, 'attach', response);
    const path = pending[key], backup = path + '.backup';
    renameSync(path, backup);
    await assert.rejects(run(file, out, undefined, response), /pending host input/);
    assert.equal(existsSync(path), false);
    const waiting = report(readRecord(out));
    assert.equal(waiting.outcome, 'ready-to-resume');
    assert.equal(waiting.pending.requestId, response.requestId);
    assert.equal(waiting.reservedCalls, 1);
    assert.throws(() => hostOperation(out, 'receive', response), /already received/);
    renameSync(backup, path);
    const result = await run(file, out);
    assert.equal(result.outcome, 'retain');
    assert.equal(result.reservedCalls, 1);
    assert.equal(readRecord(out).trials[0].output, response.output);
  }
});

test('host checkpoints preserve the entire record and resume to a readable final result', async t => {
  const { file, out } = hostFixture(t, { mode: 'compare', cases: [cases()[0]] });
  const { pending } = await run(file, out);
  const text = () => readFileSync(join(out, 'record.json'), 'utf8');
  const active = readRecord(out);
  assert.equal(text(), JSON.stringify(active) + '\n');
  assert.equal(active.trials[0].pending.inputHash, pending.inputHash);
  const binding = { requestId: pending.requestId, executionId: 'worker' };
  hostOperation(out, 'attach', binding);
  const response = { ...binding, ...completed('{"value":"correct"}') };
  assert.equal((await run(file, out, undefined, response)).outcome, 'retain');
  const final = readRecord(out);
  assert.equal(text(), JSON.stringify(final, null, 2) + '\n');
  assert.equal(final.trials[0].requestHash, active.trials[0].requestHash);
  assert.equal(final.trials[0].output, response.output);
  assert.doesNotThrow(() => verifyHistoricalAcceptance(final));
});

test('a string containing the serialized output schema cannot replace the reserved schema', async t => {
  const { file, out } = hostFixture(t);
  // Target requests have a null schema. The generator has an object schema.
  let result = await run(file, out);
  for (let i = 0; i < 3; i++) {
    const { requestFile, requestId } = result.pending;
    const job = readJson(requestFile);
    saveJson(requestFile, { ...job, outputSchema: JSON.stringify(job.outputSchema) });
    await assert.rejects(run(file, out), { code: 'HOST_INPUT_UNAVAILABLE' });
    assert.deepEqual(report(readRecord(out)), result);
    saveJson(requestFile, job);
    if (i === 2) {
      assert.equal(job.outputSchema.type, 'object');
      assert.deepEqual(await run(file, out), result);
      break;
    }
    assert.equal(job.outputSchema, null);
    const binding = { requestId, executionId: 'worker-' + i };
    hostOperation(out, 'attach', binding);
    result = await run(file, out, undefined, { ...binding, ...completed('{"value":"correct"}') });
  }
});

test('independent host runs cannot receive each other’s otherwise identical requests', async t => {
  const { root, file } = hostFixture(t, { mode: 'compare' });
  const a = join(root, 'one'), b = join(root, 'two');
  const first = (await run(file, a)).pending, second = (await run(file, b)).pending;
  assert.equal(first.inputHash, second.inputHash);
  assert.notEqual(first.requestId, second.requestId);
  assert.throws(() => hostOperation(b, 'attach', { requestId: first.requestId, executionId: 'other' }), /No matching/);
  assert.equal((await run(file, b)).pending.requestId, second.requestId);
});

test('only a bound host receipt can settle a reservation and its recorded output survives resume', async t => {
  const { file, out } = hostFixture(t, { mode: 'compare', cases: [cases()[0]] });
  const { pending } = await run(file, out);
  const response = { requestId: pending.requestId, executionId: 'bound', status: 'completed', output: '{"value":"correct"}' };
  const stray = join(pending.requestFile, '..', 'response.json');
  saveJson(stray, { ...response, receivedAt: Date.now(), executionId: 'unattached', output: '' });
  assert.equal((await run(file, out)).outcome, 'needs-host-response');
  hostOperation(out, 'attach', response);
  hostOperation(out, 'receive', response);
  const received = report(readRecord(out));
  assert.equal(received.outcome, 'ready-to-resume');
  assert.throws(() => hostOperation(out, 'receive', response), /already received/);
  saveJson(stray, { ...response, receivedAt: Date.now(), output: '' });
  const result = await run(file, out);
  assert.equal(result.outcome, 'retain');
  const state = readRecord(out);
  assert.equal(state.trials[0].output, response.output);
  assert.equal(state.trials[0].executionId, response.executionId);
  assert.equal(state.decisions.at(-1).baseline[0].score, 1);
  assert.equal(result.attempted, 1);
});

test('a baseline-only report separates graded failures from execution and adoption', async t => {
  const root = temp(t), config = fixture(root, { mode: 'compare', repeats: 2 });
  config.cases.push({ ...cases()[0], id: 'unused', group: 'fresh', split: 'confirm' });
  const file = join(root, 'experiment.json'), out = join(root, 'out');
  saveJson(file, config);
  const result = await run(file, out, () => ({ identity: { synthetic: true }, invoke: fake().invoke }));
  assert.equal(result.outcome, 'retain');
  assert.equal(result.outcomes.completed, 4);
  assert.deepEqual(result.development, { plannedPerVersion: 4, baseline: { graded: 4, passed: 2 }, selected: { graded: 4, passed: 2 } });
});

test('resumption refuses a receipt whose execution no longer matches the reservation', async t => {
  const { file, out } = hostFixture(t, { mode: 'compare', cases: [cases()[0]] });
  const { pending } = await run(file, out);
  const response = { requestId: pending.requestId, executionId: 'worker-one', status: 'completed', output: '{"value":"correct"}' };
  hostOperation(out, 'attach', response);
  hostOperation(out, 'receive', response);
  const state = readRecord(out);
  state.trials[0].executionId = 'worker-two';
  saveJson(join(out, 'record.json'), state);
  const result = await run(file, out);
  assert.equal(result.outcome, 'inconclusive');
  assert.equal(readRecord(out).trials[0].executionId, 'worker-two');
});

test('host responses cannot extend deadlines or change the reserved prompt', async t => {
  const root = temp(t), adapter = hostInvoker({ adapter:'host', model:'host-inherited' }, root);
  const request = { trialKey:'trial', prompt:'Original', timeoutMs:1, deadline:Date.now()-1 };
  let pending;
  await assert.rejects(adapter.invoke(request), error => { pending=error.pending; return error.code==='HOST_RESPONSE_PENDING'; });
  const job = readJson(pending.requestFile);
  const receipt = { requestId: pending.requestId, executionId: 'synthetic', status: 'completed', output: 'answer', receivedAt: Date.now() };
  assert.equal((await adapter.invoke({ ...request, executionId: receipt.executionId, receipt, receiptHash: digest(receipt) })).status, 'timeout');
  const altered = { ...receipt, receivedAt: request.deadline };
  await assert.rejects(adapter.invoke({ ...request, executionId: receipt.executionId, receipt: altered, receiptHash: digest(receipt) }), /binding/);
  saveJson(pending.requestFile,{...job,prompt:'Changed'});
  await assert.rejects(adapter.invoke(request),/was changed/);
});

test('self-application also suspends and resumes through the shared host ledger', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const root = temp(t), inner = fixture(root, {runtime:{adapter:'host',model:'host-inherited'}});
  inner.cases[1].split='explore'; inner.maxCandidates=1;
  const config = { ...inner, goal:'SELF', target:inner.method, method:inner.method, cases:undefined,
    budget:{...budget,maxCalls:40}, maxCandidates:1,
    tasks:[{id:'downstream',group:'downstream-family',split:'explore',experiment:inner}] };
  const file=join(root,'experiment.json'),out=join(root,'out');saveJson(file,config);
  let result=await run(file,out),calls=0;
  while(result.pending) {
    const job=readJson(result.pending.requestFile),d=promptPayload(job.prompt);
    let output;
    if (d.history) {
      const change = d.goal === 'SELF' || d.method['SKILL.md'] === 'METHOD2';
      output = JSON.stringify({ action: change ? 'candidate' : 'stop', parent: d.history[0].hash,
        hypothesis: 'Synthetic self-application.', edits: change ? [{ path: 'SKILL.md', content: d.goal === 'SELF' ? 'METHOD2' : 'BETTER' }] : [] });
    } else output = JSON.stringify({ value: d.task.includes('Preserve') || d.skill['SKILL.md'] === 'BETTER' ? 'correct' : 'wrong' });
    const executionId=`synthetic-${++calls}`;
    hostOperation(out,'attach',{requestId:result.pending.requestId,executionId});
    hostOperation(out,'receive',{requestId:result.pending.requestId,executionId,status:'completed',output});
    result=await run(file,out);assert.ok(calls<=40);
  }
  assert.equal(result.outcome,'accept');assert.equal(result.reservedCalls,calls);
  const record=readJson(join(out,'record.json'));
  assert.equal(record.decisions.findLast(d=>d.prefix==='main'&&d.final).bundle.files['SKILL.md'],'METHOD2');
  assert.equal(new Set(record.candidates.map(c=>`${c.experiment}/${c.hash}`)).size,record.candidates.length);
});

test('target requests preserve task content without disclosing comparison or grading context', async t => {
  const root = temp(t), config = fixture(root, { mode: 'compare' });
  config.goal = 'PRIVATE COMPARISON GOAL';
  config.cases = [cases()[0]];
  config.cases[0].input = 'Explain an evaluation design.';
  config.cases[0].checks[0].value = 'PRIVATE EXPECTED ANSWER';
  config.cases[0].calibration[0].output = '{"value":"PRIVATE EXPECTED ANSWER"}';
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec });
  const requests = [];
  try {
    await improve(store, 'main', spec, async request => {
      requests.push(request);
      return completed('{"value":"wrong"}');
    });
  } finally { store.close(); }
  assert.equal(requests.length, 1);
  const { prompt } = requests[0], boundary = prompt.indexOf('\n');
  assert.doesNotMatch(prompt.slice(0, boundary), /\b(eval(?:uation)?|experiment|trial|candidate|baseline|score|rubric)\b/i);
  assert.deepEqual(JSON.parse(prompt.slice(boundary + 1)), {
    skill: { 'SKILL.md': 'BASE' }, task: config.cases[0].input,
  });
  assert.doesNotMatch(prompt, /PRIVATE/);
});

test('host delivery packet preserves long input and excludes execution metadata', async t => {
  const root=temp(t),adapter=hostInvoker({adapter:'host',model:'host-inherited'},root);
  const prompt='Read the whole frozen bundle.\n'+('長い指示の内容。'.repeat(3000));
  let pending;
  await assert.rejects(adapter.invoke({trialKey:'private-trial-identity',prompt,timeoutMs:1000,deadline:Date.now()+1000}),error=>{pending=error.pending;return error.code==='HOST_RESPONSE_PENDING';});
  const input=readHostInput(pending.inputFile,pending.inputHash);
  assert.equal(input.prompt,prompt);assert.deepEqual(Object.keys(input),['prompt','outputSchema']);
  let reconstructed='',offset=0;
  while(offset<input.prompt.length){const part=hostInputSlice(input,offset,1234);reconstructed+=part.promptChunk;offset=part.end;}
  assert.equal(reconstructed,prompt);
  assert.throws(()=>hostInputSlice(input,0,0),/slice requires/);
  assert.equal(JSON.stringify(input).includes('private-trial-identity'),false);
  writeFileSync(pending.inputFile, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), readFileSync(pending.inputFile)]));
  assert.throws(() => readHostInput(pending.inputFile, pending.inputHash), /differs/);
  writeFileSync(pending.inputFile,'{"prompt":"altered","outputSchema":null}\n');
  assert.throws(()=>readHostInput(pending.inputFile,pending.inputHash),/differs/);
});

test('proposal views reduce delivered context while keeping the complete method frozen', async t => {
  const root=temp(t), config=fixture(root);
  writeFileSync(join(root,'method','runtime.md'),'COORDINATOR ONLY');
  config.method.files.push('runtime.md'); config.proposalMethodFiles=['SKILL.md'];
  const spec=loadExperiment(config,root), store=openStore(join(root,'record'),{spec}), model=fake();
  try { await improve(store,'main',spec,model.invoke); } finally { store.close(); }
  const proposal=promptPayload(model.prompts.find(p => p.includes('"history"')));
  assert.deepEqual(proposal.method,{'SKILL.md':'METHOD'});
  assert.equal(proposal.methodView.bundleHash,spec.method.hash);
  assert.deepEqual(proposal.methodView.files,['SKILL.md']);
  assert.equal(spec.method.files['runtime.md'],'COORDINATOR ONLY');
  assert.ok(proposal.remainingMs>0);
  writeFileSync(join(root,'method','runtime.md'),'CHANGED COORDINATOR');
  assert.notEqual(loadExperiment(config,root).method.hash,spec.method.hash);
  assert.throws(()=>openStore(join(root,'record'),{spec:loadExperiment(config,root)}),/changed/);
  for (const names of [[],['SKILL.md','SKILL.md'],['missing.md']]) {
    assert.throws(()=>loadExperiment({...config,proposalMethodFiles:names},root),/proposalMethodFiles/);
  }
  const nested={...config,mode:'compare',method:undefined,proposalMethodFiles:undefined,cases:undefined,target:{root:'./method',files:['SKILL.md']},
    tasks:[{id:'inner',group:'inner',split:'explore',experiment:{...config,proposalMethodFiles:['runtime.md']}}]};
  assert.throws(()=>loadExperiment(nested,root),/proposalMethodFiles/);
});

test('a bound host response can be received and resumed in one command boundary', async t => {
  const { root, file, out } = hostFixture(t);
  let result=await run(file,out),calls=0;
  while(result.pending) {
    const input=readHostInput(result.pending.inputFile,result.pending.inputHash);
    const data=promptPayload(input.prompt),executionId=`combined-${++calls}`;
    hostOperation(out,'attach',{requestId:result.pending.requestId,executionId});
    const output=data.history?JSON.stringify({ action: 'stop', parent: data.history[0].hash, edits: [], hypothesis: 'The existing target meets the cases.' }):'{"value":"correct"}';
    result=await run(file,out,undefined,{requestId:result.pending.requestId,executionId,status:'completed',output});
  }
  assert.equal(result.outcome,'retain');assert.equal(calls,3);
  assert.deepEqual(await run(file,out),result);
  assert.equal(readFileSync(join(root,'target','SKILL.md'),'utf8'),'BASE');
});

test('a changed contract is refused before receiving a combined host response', async t => {
  const { file, out, config } = hostFixture(t);
  const result=await run(file,out),executionId='changed-contract';
  hostOperation(out,'attach',{requestId:result.pending.requestId,executionId});
  saveJson(file,{...config,goal:'Changed experiment goal.'});
  await assert.rejects(run(file,out,undefined,{requestId:result.pending.requestId,executionId,status:'completed',output:'answer'}),/changed/);
  assert.equal(readRecord(out).trials[0].receipt, undefined);
});

function semanticCases() {
  return cases().map(({ checks, ...c }) => ({ ...c, rubric: 'Pass exactly when the JSON value is correct. Extra fields are allowed.',
    calibration: [...c.calibration, { output: '{"extra":1,"value":"correct"}', pass: true }] }));
}
function batchAnswer(items) {
  return JSON.stringify({ verdicts: items.map(item => ({ id: item.id,
    pass: checkOutput(item.response, [{ kind: 'json-equals', pointer: '/value', value: 'correct' }])[0].pass,
    evidence: 'Synthetic semantic oracle.' })).reverse() });
}

test('batched calibration and result grading share a protocol, retain IDs and resume without duplicates', async t => {
  const { file, out, config } = hostFixture(t, { cases: semanticCases(), judgeBatchSize: 8 });
  let result = await run(file, out), calls = 0;
  const schemas = [], sizes = [];
  while (result.pending) {
    assert.deepEqual(await run(file, out), result);
    const input = readHostInput(result.pending.inputFile, result.pending.inputHash), data = promptPayload(input.prompt);
    let output;
    if (data.items) {
      schemas.push(input.outputSchema); sizes.push(data.items.length);
      for (const item of data.items) assert.deepEqual(Object.keys(item).sort(), ['id', 'response', 'rubric', 'task']);
      assert.deepEqual(data.items.map(x => x.id), data.items.map(x => x.id).sort());
      output = batchAnswer(data.items);
    } else output = data.history ? JSON.stringify({ action: 'stop', parent: data.history[0].hash, edits: [], hypothesis: 'No supported change.' }) : '{"value":"correct"}';
    const executionId = `batch-${++calls}`;
    hostOperation(out, 'attach', { requestId: result.pending.requestId, executionId });
    result = await run(file, out, undefined, { requestId: result.pending.requestId, executionId, status: 'completed', output });
  }
  assert.equal(result.outcome, 'retain'); assert.equal(calls, 5);
  assert.deepEqual(sizes, [6, 2]); assert.deepEqual(schemas[0], schemas[1]);
  const record = readJson(join(out, 'record.json'));
  const calibration = record.decisions.filter(d => d.phase === 'batch-calibration');
  assert.equal(calibration.length, 1); assert.equal(calibration[0].items.length, 6);
  for (const item of calibration[0].items) assert.equal(item.result.checks[0].pass, item.expected);
  for (const row of record.decisions.at(-1).baseline) { assert.equal(row.score, 1); assert.ok(row.evidence.item); }
  assert.deepEqual(await run(file, out), result);
  saveJson(file, { ...config, judgeBatchSize: 3 });
  await assert.rejects(run(file, out), /changed/);
});

test('missing, duplicate, foreign and malformed batch verdicts cannot pass calibration', async t => {
  const faults = [
    value => { value.verdicts.pop(); },
    value => { value.verdicts[0] = value.verdicts[1]; },
    value => { value.verdicts[0].id = 'foreign'; },
    value => { value.verdicts[0].pass = 'true'; },
    value => { delete value.verdicts[0].evidence; },
    value => { value.unrequested = true; },
  ];
  for (const fault of faults) {
    const root = temp(t), config = fixture(root, { mode: 'compare', cases: semanticCases(), judgeBatchSize: 8 });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0;
    try {
      const result = await improve(store, 'main', spec, async request => {
        calls++; const data = promptPayload(request.prompt);
        assert.ok(data.items); const value = JSON.parse(batchAnswer(data.items)); fault(value);
        return completed(JSON.stringify(value));
      });
      assert.equal(result.status, 'inconclusive'); assert.equal(calls, 1);
      assert.ok(store.state.decisions[0].items.every(x => x.result.status === 'grading_error'));
    } finally { store.close(); }
  }
});

test('batched wrong labels, unavailable judges and partial actual grades fail closed', async t => {
  for (const fault of ['label', 'runtime', 'actual']) {
    const root = temp(t), config = fixture(root, { mode: 'compare', cases: semanticCases(), judgeBatchSize: 8 });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0;
    try {
      const result = await improve(store, 'main', spec, async request => {
        calls++; const data = promptPayload(request.prompt);
        if (!data.items) return completed('{"value":"correct"}');
        if (fault === 'runtime') return { status: 'timeout', reason: 'Synthetic timeout.' };
        const value = JSON.parse(batchAnswer(data.items));
        if (fault === 'label') value.verdicts[0].pass = !value.verdicts[0].pass;
        if (fault === 'actual' && calls > 1) value.verdicts.pop();
        return completed(JSON.stringify(value));
      });
      assert.equal(result.status, fault === 'label' ? 'evaluation-invalid' : 'inconclusive');
      assert.equal(calls, fault === 'actual' ? 4 : 1);
      if (fault === 'actual') assert.ok(result.baseline.every(row => row.score === null));
    } finally { store.close(); }
  }
});

test('paired batches preserve version results, regression veto and confirmation', async t => {
  for (const regression of [false, true]) {
    const root = temp(t), cs = semanticCases(); cs[1].split = 'explore';
    cs.push({ ...cs[0], id: 'confirmation', group: 'unseen', split: 'confirm' });
    const config = fixture(root, { mode: 'compare', candidates: [{ root: './candidate', files: ['SKILL.md'] }], cases: cs, judgeBatchSize: 3 });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec });
    try {
      const result = await improve(store, 'main', spec, async request => {
        const data = promptPayload(request.prompt);
        if (data.items) return completed(batchAnswer(data.items));
        const candidate = data.skill['SKILL.md'] === 'BETTER', preserve = data.task.includes('Preserve');
        return completed(JSON.stringify({ value: (preserve ? !(regression && candidate) : candidate) ? 'correct' : 'wrong' }));
      });
      assert.equal(result.status, regression ? 'retain' : 'accept');
      const decision = store.state.decisions.find(d => d.candidate);
      assert.equal(decision.status, regression ? 'reject' : 'accept');
      assert.equal(result.confirmation !== null, !regression);
      if (!regression) assert.equal(result.confirmation.candidate[0].score, 1);
    } finally { store.close(); }
  }
});

test('call plans include judges, search and confirmation without requiring the full upper-bound budget', t => {
  const root = temp(t), config = fixture(root, { cases: semanticCases(), judgeBatchSize: 8 });
  config.cases.push({ ...config.cases[0], id: 'confirmation', group: 'unseen', split: 'confirm' });
  let plan = callPlan(loadExperiment(config, root));
  assert.equal(plan.calibration, 2); assert.deepEqual(plan.baseline, { target: 2, judge: 1 });
  assert.deepEqual(plan.perCandidate, { generator: 1, target: 4, judge: 1 });
  assert.deepEqual(plan.confirmation, { target: 2, judge: 1 });
  assert.equal(plan.baselineAndStop, 6); assert.equal(plan.fullSearchUpperBound, 20);
  plan = callPlan(loadExperiment({ ...config, judgeBatchSize: 1, budget: { ...budget, maxCalls: 5 } }, root));
  assert.equal(plan.calibration, 9); assert.equal(plan.fullSearchUpperBound, 35); assert.equal(plan.coversFullSearch, false);
  for (const size of [0, -1, 1.5, '2']) assert.throws(() => loadExperiment({ ...config, judgeBatchSize: size }, root), /judgeBatchSize/);
});

test('chunked semantic calibration and nested tasks share call limits; deterministic checks use no judge calls', async t => {
  const root = temp(t), inner = fixture(root, { cases: semanticCases(), judgeBatchSize: 2 });
  const config = { ...inner, mode: 'compare', judgeBatchSize: undefined, cases: undefined, target: inner.method,
    budget: { ...budget, maxCalls: 1 }, tasks: [{ id: 'inner', group: 'inner', split: 'explore', experiment: inner }] };
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0;
  try {
    const result = await improve(store, 'main', spec, async request => { calls++; return completed(batchAnswer(promptPayload(request.prompt).items)); });
    assert.equal(result.status, 'inconclusive'); assert.equal(calls, 1);
  } finally { store.close(); }
  assert.throws(() => loadExperiment({ ...config, judgeBatchSize: 2 }, root), /inner experiment/);
  const deterministic = loadExperiment({ ...inner, mode: 'compare', cases: cases() }, root);
  assert.equal(callPlan(deterministic).calibration, 0);
  const another = openStore(join(root, 'deterministic'), { deterministic });
  try {
    await improve(another, 'main', deterministic, async request => { assert.ok(promptPayload(request.prompt).skill); return completed('{"value":"correct"}'); });
    assert.equal(another.state.trials.length, 2);
  } finally { another.close(); }
});

test('CLI termination requires a successful stop request and observed close, including after restart', { skip: process.platform === 'win32' }, async t => {
  for (const scenario of [
    { name: 'accepted-no-close', requested: true, status: 'cleanup_unconfirmed' },
    { name: 'failed-no-close', requested: false, status: 'cleanup_unconfirmed' },
    { name: 'failed-with-close', requested: false, close: true, status: 'cleanup_unconfirmed' },
    { name: 'accepted-with-close', requested: true, close: true, status: 'timeout' },
    { name: 'interrupt-with-close', requested: true, close: true, interrupt: true, status: 'interrupted' },
    { name: 'error-without-close', requested: true, error: true, status: 'cleanup_unconfirmed' },
  ]) await t.test(scenario.name, async t => {
    const root = temp(t), output = join(root, 'record');
    const child = new EventEmitter(); child.pid = 999999;
    child.stdout = new PassThrough(); child.stderr = new PassThrough();
    child.stdin = new Writable({ write(chunk, encoding, done) { done(); } }); child.unref = () => {};
    t.mock.method(childProcess, 'spawnSync', () => ({ status: 0, stdout: 'synthetic-codex-test' }));
    t.mock.method(childProcess, 'spawn', (binary, args, options) => {
      assert.equal(fs.statSync(options.cwd).mode & 0o777, 0o700);
      assert.equal(fs.statSync(join(options.cwd, 'response-schema.json')).mode & 0o777, 0o600);
      return child;
    });
    const kill = t.mock.method(process, 'kill', (pid, signal) => {
      assert.equal(pid, -999999); assert.equal(signal, 'SIGKILL');
      if (!scenario.requested) throw new Error('Synthetic failed stop request.');
      return true;
    });
    syncBuiltinESMExports();
    t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const listeners = ['SIGINT', 'SIGTERM'].map(s => process.listenerCount(s));
    const adapter = codexInvoker({ model: 'synthetic', binary: process.execPath }, join(root, 'work'));
    let store = openStore(output, { synthetic: true });
    const pending = measuredCall(store, 'first', 'target', { prompt: 'Synthetic input.', outputSchema: { type: 'string' } }, adapter.invoke, { ...budget, callTimeoutMs: 1 });
    if (scenario.interrupt) process.emit('SIGINT'); else t.mock.timers.tick(1);
    assert.equal(kill.mock.callCount(), 1);
    if (scenario.close) child.emit('close', null, 'SIGKILL');
    else if (scenario.error) child.emit('error', new Error('Synthetic process error after termination.'));
    else t.mock.timers.tick(2000);
    const first = await pending;
    assert.equal(first.status, scenario.status);
    assert.deepEqual(first.termination, { requestSucceeded: scenario.requested, closeObserved: Boolean(scenario.close) });
    assert.deepEqual(['SIGINT', 'SIGTERM'].map(s => process.listenerCount(s)), listeners);
    if (!scenario.close && !scenario.error) assert.equal(first.reason, 'Termination did not complete.');
    child.emit('close', null, 'SIGKILL'); // Late evidence must not rewrite an already settled receipt.
    assert.equal(first.status, scenario.status);
    store.close(); store = openStore(output, { synthetic: true });
    let calls = 0;
    const next = await measuredCall(store, 'second', 'target', { prompt: 'Synthetic next input.' }, async () => { calls++; return completed('OK'); }, budget);
    assert.equal(calls, scenario.status === 'timeout' ? 1 : 0);
    assert.equal(next.status, scenario.status === 'timeout' ? 'completed' : 'budget_stopped');
    assert.equal(store.state.trials[0].status, scenario.status); store.close();
  });
});

test('new private records, locks, host packets and atomic temporary files use restrictive modes', { skip: process.platform === 'win32' }, async t => {
  const root = temp(t); fs.chmodSync(root, 0o755);
  const previous = process.umask(0o022); t.after(() => process.umask(previous));
  const output = join(root, 'new-parent', 'record');
  const store = openStore(output, { synthetic: true });
  const mode = path => fs.statSync(path).mode & 0o777;
  assert.equal(mode(root), 0o755); assert.equal(mode(join(root, 'new-parent')), 0o700);
  assert.equal(mode(output), 0o700); assert.equal(mode(join(output, 'record.json')), 0o600);
  assert.equal(mode(join(output, 'run.lock')), 0o600);
  const rename = fs.renameSync;
  t.mock.method(fs, 'renameSync', (source, target) => { assert.equal(mode(source), 0o600); return rename(source, target); });
  syncBuiltinESMExports(); t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  store.save();
  const adapter = hostInvoker({ adapter: 'host', model: 'host-inherited' }, join(output, 'work'));
  let pending;
  await assert.rejects(adapter.invoke({ trialKey: 'synthetic', prompt: 'Synthetic input.', timeoutMs: 1000, deadline: Date.now() + 1000 }), error => {
    pending = error.pending; return error.code === 'HOST_RESPONSE_PENDING';
  });
  assert.equal(mode(pending.requestFile), 0o600); assert.equal(mode(pending.inputFile), 0o600);
  assert.equal(mode(join(output, 'work')), 0o700); assert.equal(mode(join(output, 'work', 'requests')), 0o700);
  assert.equal(mode(join(pending.requestFile, '..')), 0o700); store.close();
});

test('existing shared output is refused without chmod or record writes and private output resumes', { skip: process.platform === 'win32' }, t => {
  const root = temp(t), shared = join(root, 'shared'); mkdirSync(shared); fs.chmodSync(shared, 0o755);
  assert.throws(() => openStore(shared, {}), /private directory/);
  assert.equal(fs.statSync(shared).mode & 0o777, 0o755); assert.deepEqual(readdirSync(shared), []);
  const out = join(root, 'private'); let store = openStore(out, { same: true }); const id = store.state.id; store.close();
  store = openStore(out, { same: true }); assert.equal(store.state.id, id); store.close();
});

test('JSON equality rejects unsafe integers and nonfinite numbers in compared values', t => {
  const root = temp(t), config = fixture(root, { mode: 'compare' });
  for (const value of [9007199254740992, -9007199254740992, Infinity, -Infinity, NaN, { nested: [9007199254740992] }]) {
    const invalid = { ...config, cases: [{ ...cases()[0], checks: [{ kind: 'json-equals', pointer: '', value }] }] };
    assert.throws(() => loadExperiment(invalid, root), /finite numbers and safe integers/);
  }
  const equal = (output, value, pointer = '') => checkOutput(output, [{ kind: 'json-equals', pointer, value }])[0].pass;
  assert.equal(equal('9007199254740993', 9007199254740992), false);
  assert.equal(equal('-9007199254740993', -9007199254740992), false);
  assert.equal(equal('1e400', Infinity), false);
  assert.equal(equal('{"nested":[9007199254740993]}', { nested: [9007199254740992] }), false);
  assert.equal(equal('{"nested":[1e400]}', { nested: [Infinity] }), false);
  for (const value of [Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER, 0, 1, -1, 0.5, 0.1, { nested: [1, 0.25] }]) {
    assert.equal(equal(JSON.stringify(value), value), true);
  }
  assert.equal(equal('1.00000000000000001', 1), true); // Deliberately documented binary64 decimal semantics.
  assert.equal(equal('1e-400', 0), true); // Underflow likewise needs a string for exact decimal claims.
  assert.equal(equal('"9007199254740993"', '9007199254740993'), true);
  assert.equal(equal('"9007199254740993"', '9007199254740992'), false);
});

test('JSON equality treats signed zero consistently with frozen JSON values', () => {
  for (const value of [0, -0]) {
    for (const output of ['0', '-0', '0.0', '-0.0', '-1e-400']) {
      for (const [text, expected, pointer] of [
        [output, value, ''],
        [`{"value":${output}}`, value, '/value'],
        [`{"nested":[${output}]}`, { nested: [value] }, ''],
      ]) {
        const check = { kind: 'json-equals', pointer, value: expected };
        const saved = JSON.parse(JSON.stringify(check));
        assert.equal(checkOutput(text, [check])[0].pass, true);
        assert.equal(checkOutput(text, [saved])[0].pass, true);
        assert.equal(digest(check), digest(saved));
      }
    }
  }
  assert.equal(checkOutput('"-0"', [{ kind: 'json-equals', pointer: '', value: '0' }])[0].pass, false);
});

test('signed-zero calibration and host resume preserve contract and grading semantics', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  for (const nested of [false, true]) await t.test(nested ? 'nested' : 'scalar', async t => {
    const root = temp(t), zeros = nested ? ['{"nested":[-0]}', '{"nested":[0]}'] : ['-0', '0'];
    const wrong = nested ? '{"nested":[1]}' : '1';
    const config = fixture(root, { mode: 'compare', runtime: { adapter: 'host', model: 'host-inherited' },
      candidates: [{ root: './candidate', files: ['SKILL.md'] }], cases: [{
        id: 'zero', group: 'zero', split: 'explore', input: 'Return numeric zero in the requested JSON structure.',
        checks: [{ kind: 'json-equals', pointer: '', value: nested ? { nested: [0] } : 0 }],
        calibration: [...zeros.map(output => ({ output, pass: true })), { output: wrong, pass: false }],
      }] });
    const file = join(root, 'experiment.json'), out = join(root, 'out');
    const positiveConfig = JSON.stringify(config);
    const negativeConfig = positiveConfig.replace(nested ? '"nested":[0]' : '"value":0', nested ? '"nested":[-0]' : '"value":-0');
    assert.notEqual(negativeConfig, positiveConfig);
    writeFileSync(file, negativeConfig);
    let result = await run(file, out), dispatches = 0;
    assert.equal(result.outcome, 'needs-host-response');
    const contractHash = result.contractHash;
    while (result.outcome === 'needs-host-response') {
      writeFileSync(file, positiveConfig);
      const resumed = await run(file, out);
      assert.equal(resumed.contractHash, contractHash);
      assert.deepEqual(resumed.pending, result.pending);
      assert.equal(resumed.reservedCalls, result.reservedCalls);
      const executionId = `synthetic-zero-${++dispatches}`;
      hostOperation(out, 'attach', { requestId: result.pending.requestId, executionId });
      const job = readJson(result.pending.requestFile), data = promptPayload(job.prompt);
      hostOperation(out, 'receive', { requestId: result.pending.requestId, executionId,
        ...completed(data.skill['SKILL.md'] === 'BASE' ? wrong : zeros[0]) });
      writeFileSync(file, negativeConfig);
      result = await run(file, out);
      assert.ok(dispatches <= 2);
    }
    assert.equal(result.outcome, 'accept');
    assert.equal(result.contractHash, contractHash);
    assert.equal(dispatches, 2);
    const record = readRecord(out), check = record.contract.experiment.cases[0].checks[0];
    assert.equal(Object.is(nested ? check.value.nested[0] : check.value, -0), false);
    assert.ok(zeros.every(output => checkOutput(output, [check])[0].pass));
    const saved = readFileSync(join(out, 'record.json'), 'utf8');
    writeFileSync(file, positiveConfig);
    assert.deepEqual(await run(file, out), result);
    assert.equal(readFileSync(join(out, 'record.json'), 'utf8'), saved);
    config.cases[0].checks[0].value = 1;
    saveJson(file, config);
    await assert.rejects(() => run(file, out), /Contract, source, model, or controller version changed/);
  });
});

test('JSON checks ignore numeric limits outside their selected values', () => {
  for (const number of ['9007199254740993', '-9007199254740993', '1e400', '-1e400']) {
    const output = `{"answer":{"text":"OK"},"metrics":[${number}]}`;
    const results = checkOutput(output, [
      { kind: 'json-equals', pointer: '/answer/text', value: 'OK' },
      { kind: 'json-equals', pointer: '/metrics/0', value: 1 },
      { kind: 'json-equals', pointer: '/answer', value: { text: 'OK' } },
      { kind: 'json-equals', pointer: '', value: { answer: { text: 'OK' }, metrics: [1] } },
      { kind: 'includes', value: 'OK' },
    ]);
    assert.deepEqual(results.map(result => result.pass), [true, false, true, false, true]);
  }
});

test('removing an unscored large identifier cannot create an improvement', async t => {
  for (const calibrateWithIdentifier of [false, true]) {
    const root = temp(t), withIdentifier = '{"answer":"OK","traceId":9007199254740993}', withoutIdentifier = '{"answer":"OK"}';
    const config = fixture(root, { mode: 'compare', candidates: [{ root: './candidate', files: ['SKILL.md'] }], cases: [{
      id: 'answer', group: 'answer', split: 'explore',
      input: 'Return a JSON object whose answer field is OK. Additional fields are permitted.',
      checks: [{ kind: 'json-equals', pointer: '/answer', value: 'OK' }],
      calibration: [{ output: calibrateWithIdentifier ? withIdentifier : withoutIdentifier, pass: true }, { output: '{"answer":"wrong"}', pass: false }],
    }] });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'out'), { spec });
    try {
      const result = await improve(store, 'main', spec, async request => {
        const data = promptPayload(request.prompt);
        return completed(data.skill['SKILL.md'] === 'BASE' ? withIdentifier : withoutIdentifier);
      });
      assert.equal(result.status, 'retain');
      assert.equal(result.selectedHash, spec.target.hash);
      assert.deepEqual(result.baseline.map(row => row.score), [1]);
      assert.deepEqual(store.state.candidates[0].rows.map(row => row.score), [1]);
      assert.equal(store.state.trials.length, 2);
    } finally { store.close(); }
  }
});

test('unsafe numeric calibration cannot start target work; supported strings remain precisely comparable', async t => {
  for (const asString of [false, true]) {
    const root = temp(t), value = asString ? '9007199254740992' : 1;
    const c = { ...cases()[0], checks: [{ kind: 'json-equals', pointer: '/id', value }],
      calibration: [{ output: asString ? '{"id":"9007199254740992"}' : '{"id":9007199254740993}', pass: true }, { output: '{"id":0}', pass: false }] };
    const config = fixture(root, { mode: 'compare', cases: [c], candidates: [{ root: './candidate', files: ['SKILL.md'] }] });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'out'), { spec }); let calls = 0;
    const result = await improve(store, 'main', spec, async () => { calls++; return completed('{"id":"9007199254740993"}'); });
    assert.equal(result.status, asString ? 'retain' : 'evaluation-invalid'); assert.equal(calls, asString ? 2 : 0);
    store.close();
  }
});

test('incomplete baseline and paired phases stop further calls by default and resume without retry', async t => {
  for (const paired of [false, true]) for (const status of ['runtime_error', 'unsupported', 'timeout']) {
    const root = temp(t), config = fixture(root, { mode: 'compare', repeats: 3, ...(paired ? { candidates: [{ root: './candidate', files: ['SKILL.md'] }] } : {}) });
    const file = join(root, 'experiment.json'), out = join(root, 'out'); saveJson(file, config); let calls = 0;
    const factory = () => ({ identity: { synthetic: true }, invoke: async () => { calls++; return { status, reason: 'Synthetic missing result.' }; } });
    const result = await run(file, out, factory);
    assert.equal(result.outcome, 'inconclusive'); assert.equal(calls, 1); assert.equal(result.attempted, 1);
    assert.deepEqual(await run(file, out, factory), result); assert.equal(calls, 1);
    const record = readRecord(out); assert.equal(record.trials[0].reason, 'Synthetic missing result.');
    assert.equal(record.trials.length, 1);
  }
});

test('failed individual grading stops subsequent target calls but a graded task failure remains valid evidence', async t => {
  for (const failure of [true, false]) {
    const root = temp(t), config = fixture(root, { mode: 'compare', cases: semanticCases() });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let targets = 0;
    const result = await improve(store, 'main', spec, async request => {
      const data = promptPayload(request.prompt);
      if (data.skill) { targets++; return completed('ACTUAL'); }
      if (data.response === 'ACTUAL') return completed(failure ? 'invalid verdict' : '{"pass":false,"evidence":"Synthetic task failure."}');
      return completed(JSON.stringify({ pass: data.response.includes('correct'), evidence: 'Synthetic calibration.' }));
    });
    assert.equal(targets, failure ? 1 : config.cases.length);
    assert.equal(result.status, failure ? 'inconclusive' : 'retain'); store.close();
  }
});

test('an incomplete target suppresses otherwise pending batched judge work', async t => {
  const root = temp(t), config = fixture(root, { mode: 'compare', cases: semanticCases(), judgeBatchSize: 8 });
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0, targets = 0;
  const result = await improve(store, 'main', spec, async request => {
    calls++; const data = promptPayload(request.prompt);
    if (data.items) return completed(batchAnswer(data.items));
    targets++; return targets === 1 ? completed('{"value":"correct"}') : { status: 'runtime_error', reason: 'Synthetic unavailable target.' };
  });
  assert.equal(result.status, 'inconclusive'); assert.equal(calls, 3); assert.equal(targets, 2);
  assert.match(result.baseline.find(row => row.status === 'grading_error').reason, /Grading skipped/);
  assert.equal(store.state.trials.filter(t => t.role === 'judge').length, 1); store.close();
});

test('explicit diagnostic continuation is frozen, bounded and cannot bypass unresolved cleanup', async t => {
  for (const status of ['runtime_error', 'cleanup_unconfirmed']) {
    const root = temp(t), config = fixture(root, { mode: 'compare', repeats: 2, diagnosticContinuation: 'Inspect whether the synthetic transport failure affects other cases.' });
    const file = join(root, 'experiment.json'), out = join(root, 'out'); saveJson(file, config); let calls = 0;
    const factory = () => ({ identity: { synthetic: true }, invoke: async () => { calls++; return { status, reason: 'Synthetic diagnostic failure.' }; } });
    const result = await run(file, out, factory);
    assert.equal(result.outcome, 'inconclusive'); assert.equal(calls, status === 'runtime_error' ? 4 : 1);
    const record = readRecord(out);
    assert.equal(record.contract.experiment.diagnosticContinuation, config.diagnosticContinuation);
    assert.equal(record.decisions.at(-1).diagnosticContinuation, config.diagnosticContinuation);
    assert.deepEqual(await run(file, out, factory), result);
    saveJson(file, { ...config, diagnosticContinuation: 'Different diagnostic purpose.' });
    await assert.rejects(run(file, out, factory), /changed/);
    for (const reason of ['', ' ', true, null]) assert.throws(() => loadExperiment({ ...config, diagnosticContinuation: reason }, root), /diagnosticContinuation/);
  }
});

test('a failed later paired result preserves earlier observations and prevents remaining cases or candidates', async t => {
  for (const failureAt of [2, 3]) {
    const root = temp(t), config = fixture(root, { mode: 'compare', repeats: 2, candidates: [{ root: './candidate', files: ['SKILL.md'] }] });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0;
    const result = await improve(store, 'main', spec, async () => ++calls === failureAt ? { status: 'runtime_error', reason: 'Synthetic partial pair.' } : completed('{"value":"correct"}'));
    assert.equal(result.status, 'inconclusive'); assert.equal(calls, failureAt);
    assert.equal(result.selectedHash, spec.target.hash);
    assert.equal(store.state.trials.filter(t => t.status === 'completed').length, failureAt - 1);
    assert.equal(store.state.trials.at(-1).reason, 'Synthetic partial pair.');
    assert.equal(store.state.candidates.length, 1); assert.equal(store.state.candidates[0].status, 'inconclusive'); store.close();
  }
});

test('diagnostic continuation remains within the original call budget and can collect pending grades', async t => {
  for (const maxCalls of [2, 10]) {
    const root = temp(t), config = fixture(root, { mode: 'compare', cases: semanticCases(), judgeBatchSize: 8,
      diagnosticContinuation: 'Inspect the successful target alongside a failed target.', budget: { ...budget, maxCalls } });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0, targets = 0;
    const result = await improve(store, 'main', spec, async request => {
      calls++; const data = promptPayload(request.prompt);
      if (data.items) return completed(batchAnswer(data.items));
      targets++; return targets === 1 ? completed('{"value":"correct"}') : { status: 'runtime_error', reason: 'Synthetic target failure.' };
    });
    assert.equal(result.status, 'inconclusive'); assert.equal(calls, maxCalls === 2 ? 2 : 4);
    if (maxCalls === 10) assert.ok(result.baseline.some(row => row.status === 'graded'));
    else assert.equal(store.state.trials.filter(t => t.attempted).length, 2);
    store.close();
  }
});

test('host-reported infrastructure failure settles the reservation and does not dispatch another worker', async t => {
  const { file, out } = hostFixture(t);
  const pending = await run(file, out);
  hostOperation(out, 'attach', { requestId: pending.pending.requestId, executionId: 'synthetic-failed-worker' });
  const result = await run(file, out, undefined, { requestId: pending.pending.requestId, executionId: 'synthetic-failed-worker', status: 'runtime_error', reason: 'Synthetic transport unavailable.' });
  assert.equal(result.outcome, 'inconclusive'); assert.equal(result.reservedCalls, 1); assert.equal(result.pending, null);
  assert.deepEqual(await run(file, out), result); assert.equal(readRecord(out).trials.length, 1);
});

test('a wrong calibration label stops later batches and preserves the observed evaluator defect', async t => {
  const root = temp(t), config = fixture(root, { mode: 'compare', cases: semanticCases(), judgeBatchSize: 2 });
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0;
  const result = await improve(store, 'main', spec, async request => {
    calls++; const value = JSON.parse(batchAnswer(promptPayload(request.prompt).items));
    value.verdicts[0].pass = !value.verdicts[0].pass; return completed(JSON.stringify(value));
  });
  assert.equal(result.status, 'evaluation-invalid'); assert.equal(calls, 1);
  const decision = store.state.decisions.find(d => d.phase === 'batch-calibration');
  assert.ok(decision.items.some(item => item.result.status === 'graded' && item.result.checks[0].pass !== item.expected));
  assert.ok(decision.items.some(item => item.result.status === 'grading_error')); store.close();
});

test('repeated grading stops at disagreement unless continued observations were explicitly requested', async t => {
  for (const diagnostics of [false, true]) {
    const root = temp(t), config = fixture(root, { mode: 'compare', cases: semanticCases(), judgeRepeats: 3,
      ...(diagnostics ? { diagnosticContinuation: 'Measure the remaining declared judgments after disagreement.' } : {}) });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let actualJudgments = 0, targets = 0;
    const result = await improve(store, 'main', spec, async request => {
      const data = promptPayload(request.prompt);
      if (data.skill) { targets++; return completed('ACTUAL'); }
      const actual = data.response === 'ACTUAL';
      if (actual) actualJudgments++;
      return completed(JSON.stringify({ pass: actual ? actualJudgments % 3 !== 2 : data.response.includes('correct'), evidence: 'Synthetic repeated judgment.' }));
    });
    assert.equal(result.status, 'inconclusive'); assert.equal(targets, diagnostics ? 2 : 1);
    assert.equal(actualJudgments, diagnostics ? 6 : 2); store.close();
  }
});

test('known-wrong repeated calibration stops at its first mismatch without leaking expected labels', async t => {
  for (const expected of [true, false]) for (const wrongAt of [1, 2, 3]) for (const diagnostics of [false, true]) {
    const cs = semanticCases();
    if (!expected) cs[0].calibration = [{ output: 'wrong', pass: false }, { output: 'correct', pass: true }];
    const root = temp(t), config = fixture(root, { mode: 'compare', cases: cs, judgeRepeats: 3,
      ...(diagnostics ? { diagnosticContinuation: 'Collect remaining diagnostic outputs.' } : {}) });
    const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0;
    const result = await improve(store, 'main', spec, async request => {
      calls++; const packet = promptPayload(request.prompt);
      assert.deepEqual(Object.keys(packet).sort(), ['response', 'rubric', 'task']);
      if (calls > wrongAt) return { status: 'runtime_error', reason: 'A forbidden later call would hide the known defect.' };
      return completed(JSON.stringify({ pass: calls === wrongAt ? !expected : expected, evidence: 'Synthetic known-label boundary.' }));
    });
    assert.equal(result.status, 'evaluation-invalid'); assert.equal(calls, wrongAt);
    const decision = store.state.decisions.find(d => d.status === 'evaluation-invalid' && !d.final);
    assert.equal(decision.result.checks[0].pass, !expected);
    assert.equal(decision.result.judgments.length, wrongAt);
    assert.equal((await improve(store, 'main', spec, () => { throw new Error('Unexpected retry.'); })).status, 'evaluation-invalid');
    store.close();
  }
});

test('outer diagnostics stop on inner invalid calibration or judge packets and keep the inner evidence', async t => {
  for (const failure of ['wrong-calibration', 'invalid-single-calibration', 'invalid-batch-calibration', 'invalid-single-actual', 'invalid-batch-actual']) {
    const root = temp(t), inner = fixture(root, { cases: semanticCases(), judgeRepeats: undefined,
      judgeBatchSize: failure.includes('batch') ? 2 : 1, diagnosticContinuation: 'Inspect remaining inner outputs.' });
    const config = { schema: 1, mode: 'compare', goal: 'Synthetic nested stop boundary.', target: inner.method, runtime: inner.runtime,
      budget: { ...budget, maxCalls: 100 }, diagnosticContinuation: 'Inspect remaining outer tasks.',
      tasks: ['first', 'second'].map(id => ({ id, group: id, split: 'explore', experiment: { ...inner, budget: { ...budget, maxCalls: 100 } } })) };
    const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0, targets = 0;
    const invoke = async request => {
      calls++; const packet = promptPayload(request.prompt);
      if (packet.skill) { targets++; return completed('ACTUAL'); }
      const actual = packet.response === 'ACTUAL' || Boolean(packet.items?.some(item => item.response === 'ACTUAL'));
      if (failure === 'wrong-calibration') return completed('{"pass":false,"evidence":"Synthetic wrong label."}');
      if (actual === failure.endsWith('actual')) return completed('invalid judge packet');
      if (packet.items) return completed(batchAnswer(packet.items));
      return completed(JSON.stringify({ pass: packet.response.includes('correct'), evidence: 'Synthetic calibration.' }));
    };
    const result = await improve(store, 'main', spec, invoke);
    assert.equal(result.status, 'inconclusive'); assert.equal(result.baseline.length, 1, failure);
    assert.equal(result.baseline[0].id, 'first');
    const innerResult = result.baseline[0].evidence.result;
    if (failure === 'wrong-calibration') assert.equal(innerResult.status, 'evaluation-invalid');
    else assert.ok(store.state.trials.some(trial => trial.invalidVerdict === true));
    assert.ok(store.state.decisions.some(decision => decision.prefix === result.baseline[0].evidence.experiment));
    assert.equal(targets, failure.endsWith('actual') ? failure.includes('batch') ? 2 : 1 : 0);
    const before = calls;
    await improve(store, 'main', spec, invoke); assert.equal(calls, before); store.close();
  }
});

test('outer diagnostics may still inspect another task after an ordinary inner transport failure', async t => {
  const root = temp(t), inner = fixture(root);
  const config = { schema: 1, mode: 'compare', goal: 'Synthetic nested diagnostic preservation.', target: inner.method,
    runtime: inner.runtime, budget, diagnosticContinuation: 'Check whether other tasks also have a transport failure.',
    tasks: ['first', 'second'].map(id => ({ id, group: id, split: 'explore', experiment: inner })) };
  const spec = loadExperiment(config, root), store = openStore(join(root, 'record'), { spec }); let calls = 0;
  const result = await improve(store, 'main', spec, async () => { calls++; return { status: 'runtime_error', reason: 'Synthetic transport failure.' }; });
  assert.equal(result.status, 'inconclusive'); assert.equal(result.baseline.length, 2); assert.equal(calls, 2);
  assert.ok(store.state.trials.every(trial => trial.reason === 'Synthetic transport failure.' && !trial.invalidVerdict)); store.close();
});

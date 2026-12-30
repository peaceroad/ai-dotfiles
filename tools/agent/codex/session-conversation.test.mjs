import test from 'node:test';
import assert from 'node:assert/strict';
import { syncBuiltinESMExports } from 'node:module';
import fs, { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { zstdCompressSync } from 'node:zlib';
import { installAgent } from '../../../scripts/install-agent.mjs';
import { parseSessionArgs, runSessions } from './manage-codex-sessions.mjs';
import { supportsZstdRuntime } from './session-rollout-io.mjs';
import { validateHistoryPrefix } from './session-lineage.mjs';

const a = 'aaaaaaaa-0000-4000-8000-000000000001';
const b = 'bbbbbbbb-0000-4000-8000-000000000002';
const c = 'cccccccc-0000-4000-8000-000000000003';
const line = record => JSON.stringify({ timestamp: '2000-01-01T00:00:00Z', ...record }) + '\n';
const meta = (id, base) => line({ type: 'session_meta', ordinal: base?.end_ordinal_exclusive ?? 0,
  payload: { id, timestamp: '2000-01-01T00:00:00Z', cwd: 'fixture', originator: 'fixture', cli_version: '0.177.3',
    history_mode: 'paginated', ...(base ? { history_base: base } : {}) } });
const msg = (text, ordinal = 1) => line({ type: 'response_item', ordinal,
  payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } });
const event = (type, message) => line({ type: 'event_msg', payload: { type, message } });
const boundary = (thread_id, raw, end_ordinal_exclusive) => ({ thread_id, end_byte_offset: Buffer.byteLength(raw), end_ordinal_exclusive });

function fixture(t) {
  const home = mkdtempSync(join(fs.realpathSync(tmpdir()), 'codex-local-conversation-'));
  for (const dir of ['sessions', 'archived_sessions']) mkdirSync(join(home, dir));
  const state = join(home, 'state_5.sqlite');
  const db = new DatabaseSync(state);
  db.exec('CREATE TABLE threads(id TEXT, rollout_path TEXT, archived INTEGER, cwd TEXT, recency_at_ms INTEGER)');
  const insert = db.prepare('INSERT INTO threads VALUES(?,?,?,?,?)');
  t.after(() => { if (db.isOpen) db.close(); rmSync(home, { recursive: true, force: true }); });
  function add(id, body, { archived = 0, cwd = home, time = 1, raw = meta(id) + body, indexed = true } = {}) {
    const path = join(home, archived ? 'archived_sessions' : 'sessions', `rollout-${id}.jsonl`);
    writeFileSync(path, raw);
    if (indexed) insert.run(id, path, archived, cwd, time);
    return path;
  }
  async function run(...args) {
    const output = [];
    const code = await runSessions([...args, '--json'], { home, interactive: true, log: s => output.push(s),
      ask: assert.fail, inspect: assert.fail, closed: assert.fail, cli: assert.fail });
    assert.equal(output.length, 1);
    return { code, ...JSON.parse(output[0]) };
  }
  return { home, state, db, add, run };
}

test('argument errors and focused help do not touch storage or start a maintenance operation', async () => {
  for (const args of [
    ['read'], ['read', 'latest'], ['read', a, '--current'], ['read', '--current', '--lines', '1001'],
    ['read', a, '--last', '2', '--from', '1'], ['read', a, '--last', '1', '--lines', '1'], ['read', a, '--from', '9007199254740992'],
    ['search', ' '], ['search', 'x', '--thread', 'current'], ['search', 'x', '--current', '--cwd', '.'],
    ['search', 'x', '--current', '--thread', b], ['search', 'x', '--thread', b, '--include-archived'],
    ['search', 'x', '--current', '--current'], ['search', 'x', '--confirm', a], ['search', 'x', '--before', '4w'],
    ['search', 'x', '--limit', '0'], ['search', 'x', '--limit', '6e2'], ['search', 'x', '--in', '.'],
  ]) assert.throws(() => parseSessionArgs(args));
  for (const action of ['read', 'search']) {
    const out = [];
    assert.equal(await runSessions([action, '--help'], { home: 'absent', inspect: assert.fail, log: x => out.push(x) }), 0);
    assert.match(out.join(''), /CODEX_THREAD_ID/);
    assert.match(out.join(''), /partial coverage/);
  }
});

test('only indexed local sessions are searched, recent sessions and hits first, with exact project and archive scopes', async t => {
  const f = fixture(t);
  f.add(a, msg('Case A'), { time: 2 });
  f.add(b, msg('CASE B\ncase B2'), { time: 3, cwd: join(f.home, 'nested') });
  f.add(c, msg('case archived'), { time: 4, archived: 1 });
  f.db.close();
  const result = await f.run('search', 'CaSe', '--limit', '2');
  assert.equal(result.code, 0);
  assert.equal(result.checked, 1);
  assert.equal(result.limitReached, true);
  assert.deepEqual(result.results.map(r => r.text), ['case B2', 'CASE B']);
  assert.deepEqual((await f.run('search', 'case', '--cwd', f.home)).results.map(r => r.threadId), [a]);
  assert.deepEqual((await f.run('search', 'case', '--include-archived')).results.map(r => r.threadId), [c, b, b, a]);
  assert.deepEqual((await f.run('search', 'case', '--thread', c)).results.map(r => r.threadId), [c]);
  assert.equal((await f.run('search', 'case.*')).results.length, 0);
});

test('skipped message parts count CR, LF and CRLF without changing the next result or hiding warnings', async t => {
  const f = fixture(t);
  f.add(a, msg('abc\rdef\r\nghi\n') + event('user_message', '次の行') +
    msg('長い行'.repeat(5000) + '\n対象') + event('agent_message', '最後\n') +
    line({ type: 'response_item', payload: { type: 'message', role: 'user', content: null } }));
  f.db.close();
  const search = await f.run('search', '対象');
  assert.equal(search.code, 3);
  assert.deepEqual(search.results.map(r => [r.line, r.text]), [[7, '対象']]);
  const first = await f.run('read', a, '--lines', '1');
  assert.equal(first.totalLines, 9);
  assert.equal(first.results[0].text, 'abc');
  assert.deepEqual(first.warnings, ['unsupported-message-content']);
});

test('a rolling window preserves line numbers, sanitizes the final hits and counts trailing blank lines', async t => {
  const f = fixture(t);
  const prefix = 'discarded hit\n'.repeat(100);
  f.add(a, msg(prefix + '🟢 hit\r\nhit\u202e終\u001b\u2028\r'));
  f.db.close();
  const read = await f.run('read', a, '--last', '3');
  assert.equal(read.totalLines, 103);
  assert.deepEqual(read.results.map(r => [r.line, r.text]), [[101, '🟢 hit'], [102, 'hit 終  '], [103, '']]);
  const hits = await f.run('search', 'HIT', '--thread', a, '--limit', '2');
  assert.deepEqual(hits.results, read.results.slice(0, 2).reverse());
  const first = await f.run('read', a, '--lines', '1');
  assert.equal(first.totalLines, read.totalLines);
  assert.equal(first.results.length, 1);
});

test('read projects message text and source lines, excluding tools, configuration, compaction and media', async t => {
  const f = fixture(t);
  const body = event('user_message', 'first\r\nsecond\rthird') +
    line({ type: 'response_item', payload: { type: 'function_call_output', output: 'PRIVATE' } }) +
    line({ type: 'response_item', payload: { type: 'message', role: 'developer', content: [{ type: 'text', text: 'PRIVATE' }] } }) +
    line({ type: 'response_item', payload: { type: 'agent_message', content: [{ type: 'input_text', text: 'PRIVATE' }] } }) +
    line({ type: 'response_item', metadata: { compaction_output: true }, payload: JSON.parse(msg('PRIVATE')).payload }) +
    line({ type: 'response_item', metadata: { harness_authored_configuration: true }, payload: JSON.parse(msg('PRIVATE')).payload }) +
    line({ type: 'compacted', payload: { message: 'PRIVATE', replacement_history: [JSON.parse(msg('PRIVATE'))] } }) +
    event('agent_reasoning', 'PRIVATE') + event('agent_message', '焦点\n\nanswer') +
    line({ type: 'response_item', payload: { type: 'message', role: 'assistant',
      content: [{ type: 'output_text', text: 'answer' }, { type: 'input_image', image_url: 'PRIVATE' }] } }) +
    line({ type: 'realtime_item', payload: { type: 'transcript_segment', role: 'user', text: 'last\x1b[0m' } });
  f.add(a, body, { raw: line({ type: 'session_meta', payload: { id: a } }) + body });
  f.db.close();
  const all = await f.run('read', a);
  assert.equal(all.code, 0);
  assert.equal(all.totalLines, 8);
  assert.deepEqual(all.results.map(r => r.text), ['first', 'second', 'third', '焦点', '', 'answer', 'answer', 'last [0m']);
  assert.doesNotMatch(JSON.stringify(all), /PRIVATE|\\u001b/);
  const hit = (await f.run('search', '焦点')).results[0];
  assert.deepEqual(hit, { threadId: a, sourceThreadId: a, rolloutId: a, line: 4, sourceLine: 10, role: 'assistant', format: 'event', text: '焦点' });
  assert.deepEqual((await f.run('read', a, '--from', '4', '--lines', '2')).results, all.results.slice(3, 5));
  assert.deepEqual((await f.run('read', a, '--last', '3')).results, all.results.slice(-3));
  assert.deepEqual((await f.run('search', 'answer')).results.map(r => r.format), ['response', 'event']);
});

test('installed agent resolves only the current ID, never guesses, never exports or changes source files', t => {
  const f = fixture(t);
  const path = f.add(a, msg('needle: chosen'));
  f.add(b, msg('needle: OTHER'), { time: 3 });
  f.add(c, msg('needle: OTHER'), { indexed: false });
  f.db.close();
  const agentsRoot = join(f.home, '.agents');
  installAgent({ agentsRoot, binDir: join(f.home, 'bin'), searchPath: '', log() {} });
  const agent = join(agentsRoot, 'ai-dotfiles', 'runtime', 'agent.mjs');
  const before = [path, f.state].map(file => readFileSync(file));
  const files = readdirSync(f.home);
  function run(current, ...args) {
    const result = spawnSync(process.execPath, [agent, 'codex', 'session', ...args, '--current', '--json'],
      { encoding: 'utf8', timeout: 15000, env: { ...process.env, CODEX_HOME: f.home, CODEX_SQLITE_HOME: '',
        CODEX_THREAD_ID: current, AGENT_CODEX_EXPORT_CONFIG: join(f.home, 'absent.json') } });
    assert.doesNotMatch(result.stdout, /OTHER/);
    return { code: result.status, ...JSON.parse(result.stdout) };
  }
  const selected = run(a.toUpperCase(), 'read', '--last', '1');
  assert.equal(selected.code, 0);
  assert.equal(selected.results[0].text, 'needle: chosen');
  assert.equal(run(a, 'search', 'needle').checked, 1);
  for (const id of ['', 'bad-id', c]) {
    const failed = run(id, 'search', 'needle');
    assert.equal(failed.code, 1);
    assert.equal(failed.error, id === c ? 'missing-indexed-session' : 'no-current-thread-id');
    assert.deepEqual(failed.results, []);
  }
  assert.deepEqual([path, f.state].map(file => readFileSync(file)), before);
  assert.deepEqual(readdirSync(f.home), files);
});

test('a bad tail invalidates a whole session even after a match, without leaking partial hits or parser errors', async t => {
  const f = fixture(t);
  const path = f.add(a, msg('needle SECRET'), { time: 3 });
  f.add(b, msg('needle visible'));
  f.db.close();
  for (const tail of ['{"PRIVATE":', 'PRIVATE\n', event('thread_rolled_back', ''), meta(a)]) {
    writeFileSync(path, meta(a) + msg('needle SECRET') + tail);
    const result = await f.run('search', 'needle', '--limit', '1');
    assert.equal(result.code, 3);
    assert.equal(result.partial, true);
    assert.equal(result.results[0].threadId, b);
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE|SECRET/);
    const read = await f.run('read', a, '--lines', '1');
    assert.equal(read.code, 1);
    assert.deepEqual(read.results, []);
    assert.doesNotMatch(JSON.stringify(read), /PRIVATE|SECRET/);
  }
  writeFileSync(path, meta(a) + msg('needle complete'));
  assert.equal((await f.run('read', a)).results[0].text, 'needle complete');
});

test('unindexed, ambiguous, foreign, misfiled or redirected data cannot become an exact hit', async t => {
  const f = fixture(t);
  const path = f.add(a, msg('hidden'));
  const outside = join(f.home, `rollout-${a}.jsonl`);
  writeFileSync(outside, meta(a) + msg('hidden'));
  const get = async () => (await f.run('read', a)).error;
  const update = f.db.prepare('UPDATE threads SET rollout_path = ?');
  update.run(outside);
  assert.equal(await get(), 'missing-indexed-rollout');
  update.run(path);
  writeFileSync(path, meta(b) + msg('hidden'));
  assert.equal(await get(), 'session-id-mismatch');
  writeFileSync(path, meta(a) + msg('hidden'));
  f.db.exec('UPDATE threads SET archived=1');
  assert.equal(await get(), 'inconsistent-archive-state');
  f.db.exec('UPDATE threads SET archived=0');
  writeFileSync(path + '.zst', 'unread');
  assert.equal(await get(), 'ambiguous-session');
  rmSync(path + '.zst');
  f.db.exec('INSERT INTO threads SELECT * FROM threads');
  assert.equal(await get(), 'ambiguous-session');
  f.db.close();
  rmSync(f.state);
  assert.equal(await get(), 'missing-session-index');
});

test('late changes to indexed activity discard provisional pages', async t => {
  const f = fixture(t);
  const path = f.add(a, msg('secret'));
  const open = fs.openSync;
  const spy = t.mock.method(fs, 'openSync', function(file, ...args) {
    if (file === path) f.db.exec('UPDATE threads SET recency_at_ms=2');
    return open.call(this, file, ...args);
  });
  syncBuiltinESMExports();
  try {
    const result = await f.run('read', a);
    assert.equal(result.error, 'session-index-changed');
    assert.deepEqual(result.results, []);
  } finally { spy.mock.restore(); syncBuiltinESMExports(); }
});

test('desktop message metadata, checkpoints and completion events verify across inherited boundaries', async t => {
  const f = fixture(t);
  const metadata = { content_item_metadata: [{ provenance: { type: 'user' } }] };
  const input = { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'question' }],
    internal_chat_message_metadata_passthrough: metadata };
  const output = { type: 'message', role: 'assistant',
    content: [{ type: 'output_text', text: 'reply', annotations: [{ start: 0 }], logprobs: [{ logprob: -0.5 }] }] };
  const completion = { type: 'raw_response_completed', response_id: 'fixture',
    guardian: { parent_turn_id: 'turn', model: 'fixture', incomplete_error: false },
    token_usage: { input_tokens: 2, cached_input_tokens: 0, output_tokens: 1, reasoning_output_tokens: 0, total_tokens: 3 },
    usage_metadata: { amount: '1', metadata: { source: 'fixture' } } };
  const checkpoint = { message: 'hidden', replacement_history: [input, output], guardian_history: [input] };
  const base = meta(b) + line({ type: 'response_item', ordinal: 1, payload: input })
    + line({ type: 'response_item', ordinal: 2, payload: output })
    + line({ type: 'event_msg', ordinal: 3, payload: completion })
    + line({ type: 'compacted', ordinal: 4, payload: checkpoint });
  const parent = f.add(b, '', { indexed: false, raw: base + msg('outside', 5) });
  const child = f.add(a, '', { raw: meta(a, boundary(b, base, 5)) + msg('child', 6) });
  f.db.close();
  const view = await f.run('read', a);
  assert.equal(view.code, 0);
  assert.deepEqual(view.results.map(r => [r.sourceThreadId, r.text]), [[b, 'question'], [b, 'reply'], [a, 'child']]);
  assert.deepEqual((await f.run('search', 'reply', '--thread', a)).results, [view.results[1]]);
  const strict = await validateHistoryPrefix(parent, { root: f.home, owner: b, endByte: Buffer.byteLength(base), endOrdinal: 5 });
  assert.equal(strict.status, 'verified');

  for (const raw of [
    base.replace('"type":"user"', '"type":"future"'),
    base.replace('"annotations":[{"start":0}]', '"annotations":{}'),
    base.replace('"total_tokens":3', '"total_tokens":3.0'),
    base.replace('"ordinal":3', '"ordinal":4'),
    base.replace('"message":"hidden"', '"message":"hidden","replacement_history_metadata":[]'),
  ]) {
    writeFileSync(parent, raw);
    writeFileSync(child, meta(a, boundary(b, raw, 5)) + msg('child', 6));
    const rejected = await f.run('read', a);
    assert.equal(rejected.error, 'unsupported-inherited-history');
    assert.deepEqual(rejected.results, []);
  }
});

test('nested inherited prefixes precede local text and never include the later parent suffix', async t => {
  const f = fixture(t);
  const root = meta(c) + msg('祖先');
  const parent = meta(b, boundary(c, root, 2)) + msg('parent', 3);
  f.add(c, '', { indexed: false, raw: root + msg('later SECRET', 2) });
  const parentPath = f.add(b, '', { indexed: false, raw: parent + msg('later SECRET', 4) });
  const base = boundary(b, parent, 4);
  const child = f.add(a, '', { raw: meta(a, base) + msg('child', 5) });
  f.db.close();
  const result = await f.run('read', a);
  assert.equal(result.code, 0, JSON.stringify(result));
  assert.deepEqual(result.results.map(r => [r.threadId, r.sourceThreadId, r.text]), [[a, c, '祖先'], [a, b, 'parent'], [a, a, 'child']]);
  assert.equal((await f.run('search', 'SECRET', '--thread', a)).results.length, 0);
  writeFileSync(child, meta(a, { ...base, end_ordinal_exclusive: 3 }) + msg('child'));
  assert.equal((await f.run('read', a)).code, 1);
  writeFileSync(child, meta(a, base).replace(`"end_byte_offset":${base.end_byte_offset}`, `"end_byte_offset":${base.end_byte_offset}e0`));
  assert.equal((await f.run('read', a)).error, 'invalid-inherited-boundary');
  writeFileSync(child, meta(a, base));
  rmSync(parentPath);
  assert.equal((await f.run('read', a)).error, 'missing-inherited-history');
});

test('compressed rollouts must be valid through the last frame', { skip: !supportsZstdRuntime() }, async t => {
  const f = fixture(t);
  const path = f.add(a, msg('gzip-free'));
  f.db.close();
  writeFileSync(path + '.zst', zstdCompressSync(readFileSync(path)));
  rmSync(path);
  assert.equal((await f.run('read', a)).results[0].text, 'gzip-free');
  appendFileSync(path + '.zst', 'bad trailing data');
  const result = await f.run('search', 'gzip', '--thread', a);
  assert.equal(result.code, 1);
  assert.deepEqual(result.results, []);
});

test('long excerpts center on the match and unsupported message shapes report partial coverage', async t => {
  const f = fixture(t);
  f.add(a, msg('x'.repeat(15000) + 'MATCH') + line({ type: 'response_item', payload: { type: 'message', role: 'user', content: 'unknown' } }));
  f.db.close();
  const result = await f.run('search', 'match');
  assert.equal(result.code, 3);
  assert.equal(result.results[0].truncated, true);
  assert.match(result.results[0].text, /MATCH/);
  assert.deepEqual(result.warnings, ['unsupported-message-content']);
  assert.equal((await f.run('read', a)).results[0].truncated, true);
});

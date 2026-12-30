import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { zstdCompressSync, constants as zstd } from 'node:zlib';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync, renameSync, existsSync, symlinkSync, linkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { MAINTENANCE_CLI_VERSIONS, inspectSessions, inspectDeletionReferences, makePlan, selectPlan, parseSessionArgs, exportSessions, runSessions, assertClientsClosed, runOfficialCodex, inspectCliCompatibility, displayText, planExportedDeletion } from './manage-codex-sessions.mjs';
import { listBundles, snapshotDigest, fingerprint, verifyBundle, HISTORY_TABLES } from './session-export-storage.mjs';
import { listBatches, readBatch, openHistoryReader } from './session-export-batches.mjs';
import { inspectSidebarRefresh } from './session-sidebar-cache.mjs';
import { runHistory } from './manage-codex-history.mjs';
import { supportsZstdRuntime, chargeRolloutBytes } from './session-rollout-io.mjs';
import { paginatedTurn, encodeTurn } from './fixtures/paginated-turn.mjs';
import { compactedTurn } from './fixtures/compacted-turn.mjs';
import { rolloutImagesFixture } from './fixtures/rollout-images.mjs';
import { boardFixture } from './fixtures/message-board.mjs';
import { openBoardReader } from './session-message-board.mjs';
import { developmentTurn } from './fixtures/development-turn.mjs';
import { persistedTurn } from './fixtures/persisted-turn.mjs';
import { attachmentMetadataFixture } from './fixtures/attachment-metadata.mjs';
import { openAttachmentMetadataReader } from './session-attachment-metadata.mjs';
import { dynamicToolsFixture } from './fixtures/dynamic-tools.mjs';
import { openDynamicToolsReader } from './session-dynamic-tools.mjs';
import { desktopTurn, sessionStateFixture } from './fixtures/session-state.mjs';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

const parent = '00000000-0000-4000-8000-000000000001';
const child = '00000000-0000-4000-8000-000000000002';
const other = '00000000-0000-4000-8000-000000000003';

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'agent-session-test-'));
  t.after(() => rmSync(home, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }));
  mkdirSync(join(home, 'sessions'));
  const path = join(home, 'state_5.sqlite');
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE threads (id TEXT PRIMARY KEY, rollout_path TEXT, name TEXT, title TEXT,
    updated_at INTEGER, updated_at_ms INTEGER, recency_at_ms INTEGER, archived INTEGER,
    is_pinned INTEGER, thread_section_id TEXT, history_mode TEXT DEFAULT 'legacy');
    CREATE TABLE _sqlx_migrations(version INTEGER PRIMARY KEY, success INTEGER NOT NULL);
    WITH RECURSIVE steps(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM steps WHERE n < 58)
      INSERT INTO _sqlx_migrations SELECT n, 1 FROM steps;
    CREATE TABLE thread_spawn_edges (parent_thread_id TEXT, child_thread_id TEXT);`);
  const insert = db.prepare("INSERT INTO threads VALUES (?, ?, NULL, ?, 100, 100000, 100000, 0, 0, NULL, 'legacy')");
  for (const id of [parent, child, other]) {
    const rollout = join(home, 'sessions', `${id}.jsonl`);
    writeFileSync(rollout, '{"fixture":true}\n');
    insert.run(id, rollout, 'Japanese 日本語 fixture');
  }
  db.prepare('INSERT INTO thread_spawn_edges VALUES (?, ?)').run(parent, child);
  db.close();
  return { home, update(sql, ...args) { const db = new DatabaseSync(path); try { db.prepare(sql).run(...args); } finally { db.close(); } } };
}

test('dynamic tool rows are preserved, rechecked, and required for deletion and retry', async t => {
  const f = renderableFixture(t), output = exportParent(t), tools = dynamicToolsFixture(f.home);
  tools.put(parent); tools.put(other);
  const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /dynamic tools/);
  assert.deepEqual(makePlan(snapshot, child).problems, []);
  const { batch } = await saveBatch(f, output);
  const bundle = listBundles(output).find(b => b.manifest.session.id === parent);
  await verifyBundle(bundle);
  const rows = readFileSync(join(bundle.folder, 'dynamic-tools.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 1); assert.equal(rows[0].row.thread_id, parent);
  assert.equal(rows[0].row.input_schema, '\ufeffopaque schema\0');
  assert.deepEqual(rows[0].row.defer_loading, { $integer: '1' });
  assert.equal(rows[0].row.namespace, null);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 2);
  tools.run('UPDATE thread_dynamic_tools SET input_schema=? WHERE thread_id=?', 'changed', parent);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 0);
  for (const id of [parent, child]) { f.update('DELETE FROM threads WHERE id=?', id); rmSync(join(f.home, 'sessions', `${id}.jsonl`)); }
  f.update('DELETE FROM thread_spawn_edges');
  const orphan = new DatabaseSync(join(f.home, 'state_5.sqlite'));
  try { orphan.exec('PRAGMA foreign_keys=OFF'); orphan.prepare('INSERT INTO thread_dynamic_tools VALUES (?, 0, ?, ?, ?, 0, NULL)').run(parent, 'orphan', '', '{}'); }
  finally { orphan.close(); }
  const absent = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.match(absent.skipped[0].problems.join('\n'), /dynamic tools remain/);
});

test('dynamic tool schema/value drift and concurrent writes fail before preservation is claimed', async t => {
  for (const change of [m => m.run('ALTER TABLE thread_dynamic_tools ADD COLUMN future TEXT'),
    m => m.run("UPDATE thread_dynamic_tools SET input_schema=CAST(x'ff' AS TEXT)"),
    m => m.run('UPDATE thread_dynamic_tools SET defer_loading=0.5')]) {
    const f = fixture(t), tools = dynamicToolsFixture(f.home); tools.put(parent); change(tools);
    await assert.rejects(async () => { const reader = await openDynamicToolsReader(f.home);
      try { [...reader.lines(parent)]; reader.check(); } finally { reader.close(); } });
  }
  const f = fixture(t), tools = dynamicToolsFixture(f.home); tools.put(parent); tools.run('PRAGMA journal_mode=WAL');
  const reader = await openDynamicToolsReader(f.home);
  try { [...reader.lines(parent)]; tools.run('UPDATE thread_dynamic_tools SET description=?', 'changed'); assert.throws(() => reader.check(), /changed during operation/); }
  finally { reader.close(); }
});

test('dynamic tools added at confirmation or left by successful CLI deletion cannot pass', async t => {
  for (const mode of ['confirmation', 'residual']) {
    const f = renderableFixture(t), output = exportParent(t), tools = dynamicToolsFixture(f.home);
    const { batch } = await saveBatch(f, output), base = deletionOptions(f), calls = [];
    const code = await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...base, ask: async prompt => { if (mode === 'confirmation') tools.put(parent); return confirmPrompt(prompt); },
      cli: args => {
        if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
        calls.push(args);
        const db = new DatabaseSync(join(f.home, 'state_5.sqlite'));
        try {
          db.exec('PRAGMA foreign_keys=OFF');
          for (const id of [parent, child]) {
            db.prepare('DELETE FROM threads WHERE id=?').run(id); rmSync(join(f.home, 'sessions', `${id}.jsonl`));
          }
          db.exec('DELETE FROM thread_spawn_edges');
          db.prepare('INSERT INTO thread_dynamic_tools VALUES (?, 0, ?, ?, ?, 0, NULL)').run(parent, 'residual', '', '{}');
        } finally { db.close(); }
        return { status: 0 };
      },
    });
    assert.equal(code, 1, mode); assert.equal(calls.length, mode === 'confirmation' ? 0 : 1);
  }
});

test('unreviewed state ownership blocks mutation without blocking raw export', async t => {
  const f = renderableFixture(t);
  f.update('CREATE TABLE future_records(id TEXT, owner TEXT REFERENCES threads(id) ON DELETE CASCADE)');
  f.update('INSERT INTO future_records VALUES (?, ?)', 'synthetic', parent);
  const snapshot = await inspectSessions(f.home);
  assert.match(snapshot.issues.join('\n'), /Unreviewed thread-owned/);
  assert.deepEqual(snapshot.exportIssues, []);
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /Unreviewed thread-owned/);
  f.update('DELETE FROM future_records');
  f.update('CREATE TRIGGER future_cleanup AFTER DELETE ON threads BEGIN DELETE FROM future_records; END');
  assert.match((await inspectSessions(f.home)).issues.join('\n'), /trigger/);
});

function currentState(f) {
  f.update('ALTER TABLE threads ADD COLUMN attached_thread_parent_id TEXT');
  f.update('INSERT INTO _sqlx_migrations VALUES (59,1),(60,1),(61,1),(62,1),(63,1),(64,1)');
  return sessionStateFixture(f.home);
}

function currentCli(args) {
  if (args[0] === '--version') return { status: 0, stdout: 'codex-cli 0.177.3' };
  assert.equal(args.at(-1), '--help');
  return { status: 0, stdout: `Usage: codex ${args[0]} [OPTIONS] <SESSION>\n  --force\n  --disable <FEATURE>\n` };
}

test('versions, migration success and actual tables must agree before mutation, independently of export', async t => {
  for (const mode of ['mismatch', 'missing', 'gap', 'incomplete', 'future', 'failed']) {
    const f = renderableFixture(t), base = deletionOptions(f);
    let called = false;
    if (mode === 'mismatch') currentState(f);
    if (mode === 'missing') f.update('DROP TABLE _sqlx_migrations');
    if (mode === 'incomplete') f.update('ALTER TABLE threads ADD COLUMN attached_thread_parent_id TEXT');
    if (mode === 'future') f.update('INSERT INTO _sqlx_migrations VALUES (59,1),(60,1)');
    if (mode === 'gap') f.update('DELETE FROM _sqlx_migrations WHERE version=15');
    if (mode === 'failed') f.update('UPDATE _sqlx_migrations SET success=0 WHERE version=37');
    const snapshot = await inspectSessions(f.home);
    assert.deepEqual(makePlan(snapshot, parent, 'export').problems, []);
    const result = await runSessions(['archive', parent], { ...base, ask: async () => { called = true; return ''; } });
    assert.equal(result, 1, mode);
    assert.equal(called, false);
  }
});

test('new rows after confirmation or residual state after apparent success prevent completed deletion', async t => {
  for (const phase of ['confirmation', 'residual']) {
    const f = renderableFixture(t), output = exportParent(t), state = currentState(f);
    const { batch } = await saveBatch(f, output), logs = [];
    let calls = 0;
    const status = await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...deletionOptions(f), log: line => logs.push(line),
      ask: async prompt => {
        if (phase === 'confirmation') state.put(child);
        return confirmPrompt(prompt);
      },
      cli: args => {
        if (args[0] === '--version' || args.at(-1) === '--help') return currentCli(args);
        calls++; state.put(child);
        for (const id of [parent, child]) {
          f.update('DELETE FROM threads WHERE id=?', id);
          rmSync(join(f.home, 'sessions', id + '.jsonl'));
        }
        f.update('DELETE FROM thread_spawn_edges');
        return { status: 0 };
      },
    });
    assert.equal(status, 1, phase);
    assert.equal(calls, phase === 'confirmation' ? 0 : 1, logs.join('\n'));
    assert.match(logs.join('\n'), phase === 'confirmation' ? /plan changed/ : /verification is incomplete/);
  }
});

test('session state is byte preserving, per owner and digest bound at deletion and retry', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  const state = currentState(f);
  state.put(parent); state.put(other);
  const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /owns session state/);
  assert.deepEqual(makePlan(snapshot, child).problems, []);
  const { batch } = await saveBatch(f, output);
  const bundle = listBundles(output).find(b => b.manifest.session.id === parent);
  await verifyBundle(bundle);
  const file = join(bundle.folder, 'session-state.jsonl');
  const raw = readFileSync(file, 'utf8');
  const rows = raw.trim().split('\n').map(JSON.parse);
  assert.deepEqual(rows.map(r => r.table), bundle.manifest.coverage.sessionState.tables);
  assert.deepEqual(rows[0].row.record, { $base64: 'AP+A' });
  assert.equal(rows[1].row.first_unread_turn, '');
  assert.equal(rows[1].row.last_published_turn, null);
  assert.equal(rows[1].row.revision, 'rev\0日本語');
  assert.deepEqual(rows[2].row.ordinal, { $integer: '9007199254740993' });
  const plan = async () => planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal((await plan()).sessions.length, 2);
  writeFileSync(file, raw.replace('AP+A', 'AP+B'));
  assert.equal((await plan()).sessions.length, 0);
  writeFileSync(file, raw);
  f.update('UPDATE guardian_review_feedback SET record=? WHERE thread_id=?', Buffer.from([1]), other);
  assert.equal((await plan()).sessions.length, 2);
  f.update('UPDATE guardian_review_feedback SET record=? WHERE thread_id=?', Buffer.from([1]), parent);
  assert.match((await plan()).skipped[0].problems.join('\n'), /Session state changed/);
  for (const id of [parent, child]) {
    f.update('DELETE FROM threads WHERE id=?', id);
    rmSync(join(f.home, 'sessions', id + '.jsonl'));
  }
  f.update('DELETE FROM thread_spawn_edges');
  assert.match((await plan()).skipped[0].problems.join('\n'), /session state remains/);
  assert.deepEqual(state.counts(other), [1, 1, 1]);
});

test('state table changes, invalid owners and malformed values cannot pass reviewed coverage', async t => {
  for (const sql of ['ALTER TABLE session_model_ids ADD COLUMN future TEXT',
    'CREATE TRIGGER future AFTER DELETE ON thread_read_receipts BEGIN SELECT 1; END',
    'UPDATE session_model_ids SET session_id=\'invalid\'',
    'UPDATE session_model_ids SET session_id=session_id || char(0)',
    'UPDATE guardian_review_feedback SET record=\'text\'',
    'UPDATE thread_read_receipts SET revision=CAST(x\'ff\' AS TEXT)']) {
    const f = renderableFixture(t), state = currentState(f);
    state.put(parent); f.update(sql);
    await assert.rejects(async () => {
      const r = await openDynamicToolsReader(f.home);
      try { r.sessionState.owners(); [...r.sessionState.lines(parent)]; } finally { r.close(); }
    }, /session state|UTF-8/i);
  }
});

test('attached forks require matching heads, separate selection and child-first deletion', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  currentState(f);
  f.update('UPDATE threads SET attached_thread_parent_id=? WHERE id=?', parent, other);
  const path = join(f.home, 'sessions', other + '.jsonl');
  const records = readFileSync(path, 'utf8').trim().split('\n').map(JSON.parse);
  Object.assign(records[0].payload, { attached_thread: true, forked_from_id: parent });
  writeFileSync(path, encodeTurn(records));
  const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /[Aa]ttached thread/);
  assert.deepEqual(makePlan(snapshot, child).problems, []);
  const saved = await saveBatch(f, output);
  const isolated = await planExportedDeletion(snapshot, output, saved.batch.id);
  assert.equal(isolated.sessions.length, 0);
  assert.match(isolated.skipped[0].problems.join('\n'), /attached thread/);
  const all = await saveBatch(f, output, ['--before', '2020-01-01']);
  assert.deepEqual((await planExportedDeletion(snapshot, output, all.batch.id)).groups.map(g => g.root), [other, parent]);
  f.update('UPDATE threads SET attached_thread_parent_id=NULL');
  const changed = await planExportedDeletion(await inspectSessions(f.home), output, all.batch.id);
  assert.equal(changed.sessions.length, 0);
});

test('unreviewed session ownership and attached parents block mutations but allow raw export', async t => {
  const f = renderableFixture(t);
  f.update('CREATE TABLE future_session_aliases(session_id TEXT NOT NULL, external_key TEXT)');
  currentState(f);
  assert.deepEqual((await inspectSessions(f.home)).issues, []);
  f.update('INSERT INTO future_session_aliases VALUES (?, ?)', parent, 'synthetic key');
  const snapshot = await inspectSessions(f.home);
  assert.match(snapshot.issues.join('\n'), /Unreviewed thread-owned/);
  assert.deepEqual(snapshot.exportIssues, []);
  const output = exportParent(t);
  const { batch } = await saveBatch(f, output);
  assert.match((await planExportedDeletion(snapshot, output, batch.id)).problems.join('\n'), /Unreviewed thread-owned/);
  f.update('DELETE FROM future_session_aliases');
  f.update('UPDATE threads SET attached_thread_parent_id=? WHERE id=?', parent, other);
  const attached = await inspectSessions(f.home);
  assert.match(makePlan(attached, parent).problems.join('\n'), /attached thread/i);
  assert.deepEqual(attached.exportIssues, []);
  f.update('UPDATE threads SET attached_thread_parent_id=NULL');
  assert.deepEqual((await inspectSessions(f.home)).issues, []);
  f.update('CREATE TRIGGER future_cleanup AFTER DELETE ON future_session_aliases BEGIN SELECT 1; END');
  assert.match((await inspectSessions(f.home)).issues.join('\n'), /trigger/);
});

test('unknown session rows added during confirmation stop exported deletion and retry', async t => {
  const f = renderableFixture(t), output = exportParent(t), base = deletionOptions(f);
  const { batch } = await saveBatch(f, output);
  let calls = 0, confirmations = 0;
  const options = { ...base,
    ask: async prompt => {
      confirmations++;
      f.update('CREATE TABLE future_state(SESSION_ID TEXT)');
      f.update('INSERT INTO future_state VALUES (?)', child);
      return confirmPrompt(prompt);
    },
    cli(args) {
      if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
      calls++;
      return { status: 0 };
    },
  };
  for (let n = 0; n < 2; n++) {
    assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], options), 1);
    assert.equal(confirmations, 1);
    assert.equal(calls, 0);
  }
});

test('an attached fork without a history base blocks deletion even outside the index', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  const { batch } = await saveBatch(f, output);
  const id = '00000000-0000-4000-8000-000000000090';
  const folder = join(f.home, 'archived_sessions');
  mkdirSync(folder);
  for (const compressed of supportsZstdRuntime() ? [false, true] : [false]) {
    const path = join(folder, id + (compressed ? '.jsonl.zst' : '.jsonl'));
    for (const attached_thread of [false, true, 'invalid']) {
      const raw = JSON.stringify({ type: 'session_meta', payload: { id, forked_from_id: parent, attached_thread } }) + '\n';
      writeFileSync(path, compressed ? zstdCompressSync(raw) : raw);
      const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
      const direct = makePlan(snapshot, parent);
      const saved = await planExportedDeletion(snapshot, output, batch.id);
      for (const plan of [direct, saved]) {
        if (attached_thread === false) assert.deepEqual(plan.problems, []);
        else assert.match([...plan.problems, ...(plan.skipped ?? []).flatMap(g => g.problems)].join('\n'), /attached thread/i);
      }
    }
    rmSync(path);
  }
});

test('attachment metadata export scopes exact rows, rechecks changes and protects direct deletion', async t => {
  const f = renderableFixture(t), output = exportParent(t), metadata = attachmentMetadataFixture(f.home);
  metadata.put(parent); metadata.put(other);
  const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /attachment metadata/);
  assert.deepEqual(makePlan(snapshot, child).problems, []);
  const { batch } = await saveBatch(f, output);
  const bundle = listBundles(output).find(b => b.manifest.session.id === parent);
  await verifyBundle(bundle);
  const rows = readFileSync(join(bundle.folder, 'attachment-metadata.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 1); assert.equal(rows[0].row.thread_id, parent);
  assert.deepEqual(rows[0].row.created_at, { $integer: '9223372036854775807' });
  assert.equal(rows[0].row.payload, '\ufeffopaque synthetic payload\0');
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 2);
  metadata.run('UPDATE thread_attachments SET payload=? WHERE thread_id=?', 'changed', parent);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 0);
  for (const id of [parent, child]) { f.update('DELETE FROM threads WHERE id=?', id); rmSync(join(f.home, 'sessions', `${id}.jsonl`)); }
  f.update('DELETE FROM thread_spawn_edges');
  const orphan = new DatabaseSync(join(f.home, 'state_5.sqlite'));
  try {
    orphan.exec('PRAGMA foreign_keys=OFF');
    orphan.prepare('INSERT INTO thread_attachments VALUES (?, ?, ?, ?, ?, ?)').run('orphan', parent, 'fixture', 'orphan', 'residual', 0);
  } finally { orphan.close(); }
  const absent = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.match(absent.skipped[0].problems.join('\n'), /attachment metadata remains/);
});

test('attachment metadata readers reject concurrent changes, unknown schemas and malformed values', async t => {
  for (const change of [
    m => m.run('ALTER TABLE thread_attachments ADD COLUMN future TEXT'),
    m => m.run("UPDATE thread_attachments SET payload=CAST(x'ff' AS TEXT)"),
    m => m.run('UPDATE thread_attachments SET created_at=0.5'),
  ]) {
    const f = fixture(t), metadata = attachmentMetadataFixture(f.home); metadata.put(parent); change(metadata);
    await assert.rejects(async () => { const reader = await openAttachmentMetadataReader(f.home);
      try { [...reader.lines(parent)]; reader.check(); } finally { reader.close(); } });
  }
  const f = fixture(t), metadata = attachmentMetadataFixture(f.home); metadata.put(parent);
  metadata.run('PRAGMA journal_mode=WAL');
  const reader = await openAttachmentMetadataReader(f.home);
  try {
    [...reader.lines(parent)]; metadata.run('UPDATE thread_attachments SET payload=?', 'changed');
    assert.throws(() => reader.check(), /changed during operation/);
  } finally { reader.close(); }
});

test('failed file synchronization publishes no snapshot and stops before official deletion', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  const original = fs.fsyncSync;
  const failSync = () => { throw Object.assign(new Error('synthetic sync failure'), { code: 'EIO' }); };
  fs.fsyncSync = failSync; syncBuiltinESMExports();
  try { await assert.rejects(saveBatch(f, output), /EIO/); }
  finally { fs.fsyncSync = original; syncBuiltinESMExports(); }
  assert.equal(listBundles(output).length, 0); assert.equal(listBatches(output).length, 0);
  const { batch } = await saveBatch(f, output), base = deletionOptions(f), calls = [];
  fs.fsyncSync = failSync; syncBuiltinESMExports();
  try {
    assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...base, ask: confirmPrompt, cli: args => {
        if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
        calls.push(args); return { status: 0 };
      },
    }), 1);
  } finally { fs.fsyncSync = original; syncBuiltinESMExports(); }
  assert.deepEqual(calls, []);
  assert.equal((await inspectSessions(f.home)).sessions.length, 3);
});

test('attachment metadata added at confirmation or left by official deletion cannot pass', async t => {
  for (const mode of ['confirmation', 'residual']) {
    const f = renderableFixture(t), output = exportParent(t), metadata = attachmentMetadataFixture(f.home);
    const { batch } = await saveBatch(f, output), base = deletionOptions(f), calls = [];
    const code = await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...base, ask: async prompt => { if (mode === 'confirmation') metadata.put(parent); return confirmPrompt(prompt); },
      cli: args => {
        if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
        calls.push(args);
        const db = new DatabaseSync(join(f.home, 'state_5.sqlite'));
        try {
          db.exec('PRAGMA foreign_keys=OFF');
          for (const id of [parent, child]) {
            db.prepare('DELETE FROM threads WHERE id=?').run(id); rmSync(join(f.home, 'sessions', `${id}.jsonl`));
          }
          db.exec('DELETE FROM thread_spawn_edges');
          db.prepare('INSERT INTO thread_attachments VALUES (?, ?, ?, ?, ?, ?)').run('residual', parent, 'fixture', 'residual', '', 0);
        } finally { db.close(); }
        return { status: 0 };
      },
    });
    assert.equal(code, 1, mode); assert.equal(calls.length, mode === 'confirmation' ? 0 : 1);
  }
});

test('read-only inventory reads metadata, includes descendants, and does not change rollouts or database', async t => {
  const f = fixture(t);
  const before = readFileSync(join(f.home, 'state_5.sqlite'));
  const snapshot = await inspectSessions(f.home);
  assert.equal(snapshot.sessions.length, 3);
  assert.deepEqual(snapshot.issues, []);
  const plan = makePlan(snapshot, parent);
  assert.deepEqual(plan.sessions.map(row => row.id), [parent, child]);
  assert.deepEqual(plan.problems, []);
  assert.equal(plan.size, 34);
  assert.deepEqual(readFileSync(join(f.home, 'state_5.sqlite')), before);
});

test('standalone fork inspection bounds cumulative reads and blocks deletion on exhaustion', async t => {
  const f = fixture(t), snapshot = await inspectSessions(f.home);
  const exhausted = await inspectDeletionReferences(snapshot, { progress(label, done) {
    if (done === 0) chargeRolloutBytes('stored', 64 * 1024 ** 3);
  } });
  assert.match(makePlan(exhausted, parent).problems.join('\n'), /OPERATION_LIMIT_EXCEEDED/);
  const fresh = await inspectDeletionReferences(snapshot);
  assert.deepEqual(fresh.deletionIssues, [], 'a new inspection receives a fresh budget');
});

test('message boards require verified export only for their owning deletion family', async t => {
  const f = renderableFixture(t), output = exportParent(t), board = boardFixture(f.home);
  board.put('posts', parent, 'Synthetic private board post');
  const before = readFileSync(board.path);
  let snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /use verified exported deletion/);
  assert.deepEqual(makePlan(snapshot, other).problems, []);
  assert.deepEqual(makePlan(snapshot, parent, 'archive').problems, []);
  const { batch } = await saveBatch(f, output);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 2);
  assert.deepEqual(readFileSync(board.path), before);
  board.run('DELETE FROM posts');
  board.put('deleted_boards', parent, 'Synthetic tombstone');
  snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.deepEqual(makePlan(snapshot, parent).problems, [], 'Deletion tombstones contain no board content');
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 0, 'Board changed since export');
  for (const table of ['channels', 'subscriptions', 'subscription_opt_outs']) {
    board.put(table, child, 'Synthetic metadata');
    snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
    assert.match(makePlan(snapshot, parent).problems.join('\n'), /use verified exported deletion/);
    board.run(`DELETE FROM ${table}`);
  }
});

test('unknown, corrupt and altered board schemas cannot establish deletion safety', async t => {
  for (const change of [
    board => board.run('DROP TABLE posts'),
    board => board.run('CREATE TABLE future_data (board TEXT)'),
    board => board.run('CREATE TRIGGER future_delete AFTER DELETE ON posts BEGIN DELETE FROM channels; END'),
    board => board.put('posts', 'invalid-owner'),
    board => board.put('posts', parent + '\0'),
    board => writeFileSync(board.path, 'not a database'),
    board => renameSync(board.path, board.path.replace('_1.sqlite', '_2.sqlite')),
  ]) {
    const f = fixture(t), board = boardFixture(f.home); change(board);
    const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
    assert.match(makePlan(snapshot, parent).problems.join('\n'), /message-board/);
  }
});

test('upgrading another board does not invalidate unchanged v1 rows or conceal new templates', async t => {
  const f = renderableFixture(t), output = exportParent(t), board = boardFixture(f.home);
  currentState(f);
  board.put('channels', parent);
  const { batch } = await saveBatch(f, output);
  board.run('CREATE TABLE board_templates (board TEXT PRIMARY KEY NOT NULL, template TEXT NOT NULL)');
  board.run('INSERT INTO board_templates VALUES (?, ?)', other, 'other');
  const plan = async () => planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal((await plan()).sessions.length, 2);
  board.run('INSERT INTO board_templates VALUES (?, ?)', parent, 'new');
  assert.equal((await plan()).sessions.length, 0);
});

test('board templates and nullable channel descriptions are preserved and rechecked per owner', async t => {
  const f = renderableFixture(t), output = exportParent(t), board = boardFixture(f.home, { templates: true });
  board.put('channels', parent); board.put('channels', child); board.put('board_templates', child, 'fixture template');
  board.run('UPDATE channels SET description=? WHERE board=?', 'description\0日本語', parent);
  const { batch } = await saveBatch(f, output);
  const bundles = listBundles(output);
  for (const bundle of bundles) {
    await verifyBundle(bundle);
    assert.equal(bundle.manifest.coverage.messageBoard.policy, 'root-board-v2');
    const rows = readFileSync(join(bundle.folder, 'message-board.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
    const isParent = bundle.manifest.session.id === parent;
    assert.equal(rows[0].row.description, isParent ? 'description\0日本語' : null);
    if (!isParent) assert.equal(rows[1].row.template, 'fixture template');
  }
  board.run('UPDATE board_templates SET template=? WHERE board=?', 'changed', child);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 0);
  board.run('DELETE FROM channels');
  const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(makePlan(snapshot, child).problems.join('\n'), /message-board/);
});

test('board exports retain scoped rows and exact integers, verify coverage, and reuse unchanged copies', async t => {
  const f = renderableFixture(t), output = exportParent(t), board = boardFixture(f.home);
  for (const table of ['channels', 'posts', 'subscriptions', 'subscription_opt_outs']) {
    board.put(table, parent); board.put(table, other, 'Unrelated synthetic post');
  }
  board.put('deleted_boards', child);
  board.run('UPDATE posts SET timestamp=? WHERE board=?', 9223372036854775807n, parent);
  const { batch } = await saveBatch(f, output);
  const bundle = listBundles(output).find(b => b.manifest.session.id === parent);
  const rows = readFileSync(join(bundle.folder, 'message-board.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 4);
  assert.ok(rows.every(record => record.row.board === parent));
  assert.deepEqual(rows.find(record => record.table === 'posts').row.timestamp, { $integer: '9223372036854775807' });
  await verifyBundle(bundle);
  const count = listBundles(output).length;
  await saveBatch(f, output);
  assert.equal(listBundles(output).length, count);
  board.run('UPDATE posts SET payload=? WHERE board=?', 'Unrelated change', other);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 2);
  const coverage = bundle.manifest.coverage.messageBoard;
  for (const change of [{ id: other }, { member: 'history.jsonl' }, { tables: ['posts'] }, { present: false }, { integers: 'number' }]) {
    bundle.manifest.coverage.messageBoard = { ...coverage, ...change };
    bundle.manifest.contentDigest = snapshotDigest(bundle.manifest);
    await assert.rejects(verifyBundle(bundle), /message-board coverage/);
  }
  bundle.manifest.coverage.messageBoard = coverage;
  bundle.manifest.contentDigest = snapshotDigest(bundle.manifest);
  writeFileSync(join(bundle.folder, 'message-board.jsonl'), 'corrupt');
  await assert.rejects(verifyBundle(bundle), /integrity verification/);
});

test('board changes and legacy exports without board coverage never authorize data loss', async t => {
  for (const table of ['channels', 'posts', 'subscriptions', 'subscription_opt_outs', 'deleted_boards']) {
    for (const action of ['insert', 'update', 'delete']) {
      const f = renderableFixture(t), output = exportParent(t), board = boardFixture(f.home);
      if (action !== 'insert') board.put(table, parent);
      const { batch } = await saveBatch(f, output);
      if (action === 'insert') board.put(table, parent);
      else if (action === 'delete') board.run(`DELETE FROM ${table} WHERE board=?`, parent);
      else board.run(`UPDATE ${table} SET board=? WHERE board=?`, child, parent);
      const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
      assert.equal(plan.sessions.length, 0);
      assert.match(plan.skipped[0].problems.join(' '), /message-board changed/);
      assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], {
        ...deletionOptions(f), ask: () => assert.fail('No deletion confirmation for changed data'),
      }), 3);
    }
  }
  for (const kind of ['messageBoard', 'attachmentMetadata', 'dynamicTools']) {
    const f = renderableFixture(t), output = exportParent(t);
    const { batch } = await saveBatch(f, output);
    // An old, otherwise valid receipt lacks the newer metadata coverage.
    for (const entry of batch.entries) {
      const bundle = listBundles(output).find(bundle => bundle.key === entry.key);
      delete bundle.manifest.coverage[kind];
      bundle.manifest.contentDigest = snapshotDigest(bundle.manifest);
      entry.digest = bundle.manifest.contentDigest;
      writeFileSync(join(bundle.folder, 'manifest.json'), JSON.stringify(bundle.manifest));
      await verifyBundle(bundle);
    }
    const { digest, ...body } = batch; batch.digest = fingerprint(body);
    writeFileSync(join(output, 'batches', `${batch.id}.json`), JSON.stringify(batch));
    assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 2);
    const earlier = await inspectDeletionReferences(await inspectSessions(f.home));
    if (kind === 'messageBoard') boardFixture(f.home).put('posts', parent);
    else if (kind === 'attachmentMetadata') attachmentMetadataFixture(f.home).put(parent);
    else dynamicToolsFixture(f.home).put(parent);
    const plan = await planExportedDeletion(earlier, output, batch.id);
    assert.equal(plan.sessions.length, 0);
    assert.match(plan.skipped[0].problems.join(' '), /lacks .* coverage/);
  }
});

test('board readers detect concurrent commits, replacement, appearance and unknown versions', async t => {
  for (const kind of ['commit', 'replace', 'appear', 'version']) {
    const f = fixture(t), board = kind === 'appear' ? null : boardFixture(f.home);
    if (board) board.run('PRAGMA journal_mode=WAL');
    const reader = await openBoardReader(f.home);
    try {
      if (kind === 'commit') board.put('posts', parent);
      if (kind === 'replace') {
        if (process.platform === 'win32') {
          assert.throws(() => renameSync(board.path, `${board.path}.old`), { code: 'EBUSY' });
          reader.check(); // Windows prevents replacing an open SQLite database.
          continue;
        }
        renameSync(board.path, `${board.path}.old`); boardFixture(f.home);
      }
      if (kind === 'appear') boardFixture(f.home);
      if (kind === 'version') writeFileSync(join(f.home, 'agent_message_board_2.sqlite'), 'synthetic');
      assert.throws(() => reader.check(), /message-board/);
    } finally { reader.close(); }
  }
});

test('board updates during export leave no completed snapshot', async t => {
  const f = renderableFixture(t), output = exportParent(t), board = boardFixture(f.home);
  board.run('PRAGMA journal_mode=WAL');
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  await assert.rejects(exportSessions(snapshot, plan, output, { log(line) {
    if (line === 'Progress: Reinspect source session metadata') board.put('posts', parent);
  } }), /message-board changed during operation/);
  assert.equal(listBundles(output).length, 0);
});

test('board text preserves BOM and NUL while invalid UTF-8 and value types stop export', async t => {
  const f = renderableFixture(t), board = boardFixture(f.home);
  board.put('posts', parent);
  board.run('UPDATE posts SET payload=?', '\uFEFFsynthetic\u0000text');
  let reader = await openBoardReader(f.home);
  try { assert.equal(JSON.parse([...reader.lines(parent)][0]).row.payload, '\uFEFFsynthetic\u0000text'); }
  finally { reader.close(); }
  for (const sql of ["UPDATE posts SET payload=CAST(x'ff' AS TEXT)", "UPDATE posts SET payload=x'00'", 'UPDATE posts SET timestamp=1.5']) {
    board.run("UPDATE posts SET payload='synthetic', timestamp=1");
    board.run(sql);
    reader = await openBoardReader(f.home);
    try { assert.throws(() => [...reader.lines(parent)], /Invalid UTF-8|value type/); }
    finally { reader.close(); }
    const output = exportParent(t);
    await assert.rejects(saveBatch(f, output), /Invalid UTF-8|value type/);
    assert.equal(listBundles(output).length, 0);
  }
});

test('rollout image ownership protects the whole family and retains opaque bytes without following references', async t => {
  const f = renderableFixture(t), output = exportParent(t), images = rolloutImagesFixture(f.home);
  images.put(other);
  const before = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.deepEqual(makePlan(before, parent).problems, []);
  const old = await saveBatch(f, output);
  images.put(child, other);
  const after = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(makePlan(after, parent).problems.join('\n'), /rollout image/i);
  assert.equal((await planExportedDeletion(after, output, old.batch.id)).groups.length, 0);
  const fresh = await saveBatch(f, output);
  assert.equal(fresh.partial, true);
  const bundle = listBundles(output).find(b => b.manifest.coverage.rolloutImages?.member);
  await verifyBundle(bundle);
  assert.equal(bundle.manifest.session.id, child);
  const row = JSON.parse(readFileSync(join(bundle.folder, 'rollout-images.jsonl'), 'utf8'));
  assert.deepEqual(row, { thread_id: child, session_id: other, digest: 'a'.repeat(64), base64: 'AP8L' });
  assert.equal((await planExportedDeletion(after, output, fresh.batch.id)).groups.length, 0);
  assert.equal(images.query('SELECT * FROM image_owners').length, 2);
});

test('rollout image protection is repeated after confirmation, after cleanup and on retry', async t => {
  for (const residual of [false, true]) {
    const f = renderableFixture(t), output = exportParent(t), base = deletionOptions(f), logs = [];
    const { batch } = await saveBatch(f, output);
    const images = rolloutImagesFixture(f.home);
    let called = 0;
    assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...base, log: line => logs.push(line),
      ask(prompt) { if (!residual) images.put(child); return confirmPrompt(prompt); },
      cli(args) {
        if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
        called++;
        f.update('DELETE FROM threads WHERE id IN (?, ?)', parent, child);
        f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id=?', parent);
        for (const id of [parent, child]) rmSync(join(f.home, 'sessions', `${id}.jsonl`));
        images.put(child);
        return { status: 0 };
      },
    }), 1, logs.join('\n'));
    assert.equal(called, residual ? 1 : 0, logs.join('\n'));
    assert.ok(!logs.some(line => line.startsWith('Verified delete:')));
    const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(plan.skipped[0].alreadyAbsent, undefined);
    assert.match(plan.skipped[0].problems.join('\n'), /rollout image/i);
  }
});

test('unknown rollout image storage, missing blobs and concurrent changes do not pass as an empty store', async t => {
  for (const scenario of ['version', 'schema', 'missing', 'change']) {
    const f = renderableFixture(t), output = exportParent(t), images = rolloutImagesFixture(f.home);
    if (scenario === 'version') renameSync(images.path, join(f.home, 'rollout-images', 'images_2.sqlite'));
    if (scenario === 'schema') images.query('ALTER TABLE image_owners ADD COLUMN extra TEXT');
    if (scenario === 'missing') { images.put(parent); images.query('DELETE FROM images'); }
    if (scenario === 'change') images.query('PRAGMA journal_mode=WAL');
    const s = await inspectSessions(f.home);
    if (scenario !== 'change') assert.match((await inspectDeletionReferences(s)).deletionIssues.join('\n'), /rollout image/i);
    await assert.rejects(exportSessions(s, selectPlan(s, parseSessionArgs(['export', parent])), output, { log(line) {
      if (scenario === 'change' && line === 'Progress: Reinspect source session metadata') images.put(child);
    } }));
    assert.equal(listBundles(output).length, 0);
  }
});

test('direct deletion checks rollout image references in descendants without an owner row', async t => {
  const f = renderableFixture(t), logs = [], options = { ...deletionOptions(f), log: line => logs.push(line) };
  const append = (id, item) => fs.appendFileSync(join(f.home, 'sessions', id + '.jsonl'), JSON.stringify(item) + '\n');
  append(child, { type: 'response_item', images: [{ digest: 'a'.repeat(64) }] });
  append(other, { type: 'event_msg', payload: { images: ['data:image/png;base64,AA=='] } });
  assert.equal(await runSessions(['plan', 'delete', parent], options), 1);
  assert.match(logs.join('\n'), new RegExp(child + '.*rollout image'));
  logs.length = 0;
  assert.equal(await runSessions(['plan', 'delete', '--before', '2026-07-01'], options), 0);
  assert.match(logs.join('\n'), /delete plan: 1 session/);
  assert.match(logs.join('\n'), new RegExp('Skipped family ' + parent + '.*rollout image'));
  assert.equal(await runSessions(['plan', 'delete', other], options), 0);
});

test('a same-size rollout image reference stops direct deletion at confirmation or between families', async t => {
  for (const between of [false, true]) {
    const f = renderableFixture(t), base = deletionOptions(f), logs = [], calls = [];
    const path = join(f.home, 'sessions', (between ? other : child) + '.jsonl');
    fs.appendFileSync(path, '{"unused":[]}\n');
    fs.utimesSync(path, 100, 100);
    const addReference = () => {
      writeFileSync(path, readFileSync(path, 'utf8').replace('"unused"', '"images"'));
      fs.utimesSync(path, 100, 100);
    };
    const args = between ? ['delete', '--before', '2026-07-01'] : ['delete', parent];
    assert.equal(await runSessions(args, {
      ...base, log: line => logs.push(line), ask: async prompt => {
        if (!between) addReference();
        return confirmPrompt(prompt);
      }, cli: args => {
        if (!args.includes('--force')) return base.cli(args);
        calls.push(args[1]);
        assert.equal(args[1], parent);
        for (const id of [parent, child]) {
          f.update('DELETE FROM threads WHERE id=?', id);
          rmSync(join(f.home, 'sessions', id + '.jsonl'));
        }
        f.update('DELETE FROM thread_spawn_edges');
        addReference();
        return { status: 0 };
      },
    }), 1);
    assert.deepEqual(calls, between ? [parent] : []);
    assert.match(logs.join('\n'), between ? /remaining family changed/ : /plan changed/);
  }
});

test('legacy rollout image envelopes never pass as inline media even with no database', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  const path = join(f.home, 'sessions', parent + '.jsonl');
  const record = { type: 'response_item', payload: { type: 'message', role: 'user', content: [] },
    images: [{ pointer: '/payload/content/0/image_url', digest: 'a'.repeat(64), prefix: 'data:image/png;base64,' }] };
  writeFileSync(path, JSON.stringify(record) + '\n');
  const saved = await saveBatch(f, output);
  assert.equal(saved.partial, true);
  const bundle = listBundles(output).find(b => b.manifest.session.id === parent);
  assert.ok(bundle.manifest.warnings.some(w => w.reason === 'external-rollout-image'));
  // An older writer could have missed the envelope. Reading remains supported.
  const m = bundle.manifest;
  m.warnings = [];
  for (const schemaVersion of [3, 2]) {
    m.schemaVersion = schemaVersion;
    if (schemaVersion === 2) { delete m.sourceArtifacts; delete m.artifactSetDigest; delete m.validation; }
    m.contentDigest = snapshotDigest(m);
    await verifyBundle(bundle);
    await assert.rejects(verifyBundle(bundle, undefined, undefined, { forDeletion: true }), /External rollout image/);
  }
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, saved.batch.id)).groups.length, 0);
});

test('board changes after confirmation stop deletion and residual boards prevent already-absent success', async t => {
  const f = renderableFixture(t), output = exportParent(t), board = boardFixture(f.home);
  const { batch } = await saveBatch(f, output);
  const logs = [];
  assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], {
    ...deletionOptions(f), log: line => logs.push(line), ask(prompt) {
      board.put('posts', parent, 'Synthetic late post');
      return confirmPrompt(prompt);
    },
  }), 1, logs.join('\n'));
  assert.ok(existsSync(join(f.home, 'sessions', `${parent}.jsonl`)));
  f.update('DELETE FROM threads WHERE id IN (?, ?)', parent, child);
  for (const id of [parent, child]) rmSync(join(f.home, 'sessions', `${id}.jsonl`));
  const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal(plan.skipped[0].alreadyAbsent, undefined);
  assert.match(plan.skipped[0].problems.join('\n'), /message-board data remains/);
});

test('official success with residual board content is not verified as complete deletion', async t => {
  const f = renderableFixture(t), board = boardFixture(f.home), base = deletionOptions(f), logs = [];
  assert.equal(await runSessions(['delete', parent], { ...base, log: line => logs.push(line), cli(args) {
    if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
    f.update('DELETE FROM threads WHERE id IN (?, ?)', parent, child);
    f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id=?', parent);
    for (const id of [parent, child]) rmSync(join(f.home, 'sessions', `${id}.jsonl`));
    board.put('posts', child, 'Synthetic residual post');
    return { status: 0 };
  } }), 1, logs.join('\n'));
  assert.match(logs.join('\n'), /descendant verification is incomplete/);
  assert.equal(logs.some(line => line.startsWith('Verified delete:')), false);
});

test('extended Windows paths use the same guarded session file', { skip: process.platform !== 'win32' }, async t => {
  const f = fixture(t);
  f.update('UPDATE threads SET rollout_path = ? WHERE id = ?', `\\\\?\\${join(f.home, 'sessions', `${parent}.jsonl`)}`, parent);
  const row = (await inspectSessions(f.home)).sessions.find(row => row.id === parent);
  assert.equal(row.path, join(f.home, 'sessions', `${parent}.jsonl`));
  assert.deepEqual(row.reasons, []);
});

test('rollover filenames retain metadata ownership and extra rollouts block deletion', async t => {
  const f = fixture(t), alias = '00000000-0000-4000-8000-000000000004';
  const original = join(f.home, 'sessions', `${parent}.jsonl`);
  const rollover = join(f.home, 'sessions', `rollout-2000-01-01T00-00-00-${parent}_${alias}.jsonl`);
  renameSync(original, rollover);
  writeFileSync(rollover, `${JSON.stringify({ type: 'session_meta', payload: { id: parent } })}\n`);
  f.update('UPDATE threads SET rollout_path = ? WHERE id = ?', rollover, parent);
  let snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.deepEqual(snapshot.sessions.find(row => row.id === parent).reasons, []);
  assert.deepEqual(makePlan(snapshot, parent).problems, []);
  writeFileSync(original, `${JSON.stringify({ type: 'session_meta', payload: { id: parent } })}\n`);
  snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /Additional rollout/);
});

test('exported deletion verifies every additional rollout owned by the session', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  const alias = '00000000-0000-4000-8000-000000000004';
  const extra = join(f.home, 'sessions', `rollout-2000-01-01T00-00-00-${parent}_${alias}.jsonl`);
  writeFileSync(extra, `${JSON.stringify({ type: 'session_meta', payload: { id: parent } })}\n`);
  const { batch } = await saveBatch(f, output);
  const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal(plan.sessions.length, 2);
  writeFileSync(extra, `${readFileSync(extra, 'utf8')}{"fixture":true}\n`);
  const changed = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal(changed.sessions.length, 0);
  assert.match(changed.skipped[0].problems[0], /physical rollout content changed/);
});

test('plain paginated targets require verified export even when compressed files are absent', async t => {
  const f = renderableFixture(t);
  for (const metadata of ['file', 'database']) {
    const path = join(f.home, 'sessions', child + '.jsonl');
    const original = readFileSync(path, 'utf8');
    if (metadata === 'file') writeFileSync(path, original.replace('"history_mode":"legacy"', '"history_mode":"paginated"'));
    else f.update("UPDATE threads SET history_mode='paginated' WHERE id=?", child);
    const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
    assert.match(makePlan(snapshot, parent).problems.join('\n'), /Paginated history requires/, metadata);
    assert.deepEqual(makePlan(snapshot, parent, 'export').problems, []);
    writeFileSync(path, original);
  }
});

test('reviewed paginated plain and compressed turns export, search and authorize verified deletion', async t => {
  for (const makeTurn of [paginatedTurn, compactedTurn, developmentTurn, persistedTurn]) for (const compressed of [false, ...(supportsZstdRuntime() ? [true] : [])]) {
    const f = fixture(t), output = exportParent(t);
    for (const id of [parent, child]) {
      const raw = encodeTurn(makeTurn(id)), path = join(f.home, 'sessions', `${id}.jsonl`);
      if (compressed) { writeFileSync(`${path}.zst`, zstdCompressSync(raw)); rmSync(path); }
      else writeFileSync(path, raw);
      f.update("UPDATE threads SET history_mode = 'paginated' WHERE id = ?", id);
    }
    historyFixture(f);
    const { batch, partial } = await saveBatch(f, output);
    assert.equal(partial, false);
    const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(plan.sessions.length, 2);
    assert.deepEqual(plan.problems, []);
    const logs = [];
    assert.equal(await runHistory(['search', 'Synthetic answer', '--in', output], { log: line => logs.push(line) }), 0);
    assert.match(logs.join('\n'), /Synthetic answer/);
    const [bundle] = listBundles(output);
    const reused = await saveBatch(f, output);
    assert.equal(reused.batch.entries.find(entry => entry.id === bundle.manifest.session.id).key, bundle.key,
      'Reviewed v2 snapshots remain reusable without a policy bump');
    const old = structuredClone(bundle.manifest);
    old.coverage.lineage.policy = 'plain-prefix-v1'; old.contentDigest = snapshotDigest(old);
    await verifyBundle({ ...bundle, manifest: old }); // Viewing old coverage remains supported.
    writeFileSync(join(bundle.folder, 'manifest.json'), JSON.stringify(old));
    batch.entries.find(entry => entry.key === bundle.key).digest = old.contentDigest;
    const { digest, ...body } = batch;
    writeFileSync(join(output, 'batches', `${batch.id}.json`), JSON.stringify({ ...body, digest: fingerprint(body) }));
    const oldPlan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(oldPlan.sessions.length, 0);
    assert.match(oldPlan.skipped[0].problems.join('\n'), /verified history boundary coverage/);
    const fresh = await saveBatch(f, output);
    assert.notEqual(fresh.batch.entries.find(entry => entry.id === old.session.id).key, bundle.key);
    assert.deepEqual(JSON.parse(readFileSync(join(bundle.folder, 'manifest.json'), 'utf8')), old, 'Re-export must preserve the old snapshot');
    assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, fresh.batch.id)).sessions.length, 2);
  }
});

test('desktop forks preserve the exact inherited prefix and recheck it before deletion', async t => {
  for (const compressed of [false, ...(supportsZstdRuntime() ? [true] : [])]) {
    const f = fixture(t), output = exportParent(t);
    const records = desktopTurn(parent), prefix = encodeTurn(records);
    const base = join(f.home, 'sessions', `${parent}.jsonl`);
    if (compressed) rmSync(base);
    const writeParent = raw => writeFileSync(compressed ? base + '.zst' : base, compressed ? zstdCompressSync(raw) : raw);
    writeParent(prefix);
    const fork = desktopTurn(other);
    fork[0].payload.history_base = { thread_id: parent, end_byte_offset: Buffer.byteLength(prefix), end_ordinal_exclusive: records.length };
    for (const record of fork) record.ordinal += records.length;
    writeFileSync(join(f.home, 'sessions', `${other}.jsonl`), encodeTurn(fork));
    f.update("UPDATE threads SET history_mode = 'paginated' WHERE id IN (?, ?)", parent, other);
    historyFixture(f);
    const { batch } = await saveBatch(f, output, [other]);
    const [bundle] = listBundles(output);
    const plan = () => inspectSessions(f.home).then(snapshot => planExportedDeletion(snapshot, output, batch.id));
    await verifyBundle(bundle);
    assert.equal(bundle.manifest.coverage.lineage.status, 'verified');
    assert.equal(readFileSync(join(bundle.folder, 'dependencies', parent + '.jsonl'), 'utf8'), prefix);
    assert.equal(readFileSync(join(bundle.folder, 'rollout.jsonl'), 'utf8'), encodeTurn(fork));
    const view = readFileSync(join(bundle.folder, 'conversation.md'), 'utf8');
    assert.match(view, /Synthetic desktop reply/);
    assert.doesNotMatch(view, /Synthetic dispatch/);
    assert.deepEqual([...new Set(bundle.manifest.warnings.map(w => w.reason))], ['multiple-record-representations']);
    const hits = [];
    assert.equal(await runHistory(['search', 'Synthetic desktop reply', '--in', output], { log: line => hits.push(line) }), 3);
    assert.match(hits.join('\n'), /Synthetic desktop reply/);
    assert.deepEqual((await plan()).sessions.map(row => row.id), [other]);
    const suffix = encodeTurn([{ ...records.at(-1), ordinal: records.length }]);
    writeParent(prefix + suffix);
    assert.equal((await plan()).sessions.length, 1, 'later parent turns are outside the fork');
    const changed = prefix.replace('desktop reply', 'desktop REPLY');
    writeParent(changed + suffix);
    assert.equal((await plan()).sessions.length, 0, 'same-length change inside the inherited prefix');
    writeParent(prefix + suffix);
    let confirmed = false;
    const result = await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...deletionOptions(f), ask: async prompt => {
        confirmed = true;
        writeParent(changed + suffix);
        return confirmPrompt(prompt);
      },
    });
    assert.ok(confirmed);
    assert.equal(result, 1);
    assert.equal((await inspectSessions(f.home)).sessions.length, 3);
  }
});

test('unsupported paginated payloads and inconsistent checkpoints never call deletion', async t => {
  for (const [type, change, makeTurn = developmentTurn] of [
    ['CommandExecution', p => p.duration.nanos = 1000000000],
    ['compacted', p => p.replacement_history_metadata.pop()],
    ['Extension', p => p.kind = 'future.extension'],
    ['FileChange', p => p.changes['new.js'].content = null],
    ['CollabAgentToolCall', p => p.agents_states = { invalid_uuid: 'running' }],
    ['inter_agent_communication', p => p.trigger_turn = 'false'],
    ['raw_response_completed', p => delete p.guardian, desktopTurn],
    ['raw_response_completed', p => p.guardian.incomplete_error = 'false', desktopTurn],
    ['raw_response_completed', p => p.usage_metadata = { amount: 1 }, desktopTurn],
    ['compacted', p => p.replacement_history[0].content[0].logprobs = {}, desktopTurn],
    ['compacted', p => p.guardian_history[0].internal_chat_message_metadata_passthrough.content_item_metadata[0].provenance.type = 'future', desktopTurn],
  ]) {
    const f = fixture(t), output = exportParent(t), records = makeTurn(parent);
    const index = records.findIndex(r => r.type === type || r.payload.type === type || r.payload.item?.type === type);
    assert.ok(index > 0, type);
    change(records[index].payload.item ?? records[index].payload);
    writeFileSync(join(f.home, 'sessions', `${parent}.jsonl`), encodeTurn(records));
    f.update("UPDATE threads SET history_mode = 'paginated' WHERE id = ?", parent);
    historyFixture(f);
    const { batch } = await saveBatch(f, output);
    const bundle = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
    assert.equal(readFileSync(join(bundle.folder, 'rollout.jsonl'), 'utf8'), encodeTurn(records));
    const warning = bundle.manifest.warnings.find(w => w.reason === 'lineage-boundary-unverified');
    assert.equal(warning.origin, `rollout.jsonl:${index + 1}`);
    assert.match(warning.message, /unsupported-record-schema/);
    const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(plan.sessions.length, 0);
    const base = deletionOptions(f), logs = [];
    assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...base, ask: confirmPrompt, log: line => logs.push(line),
      // This mock accepts only version/help; any mutation fails the test.
    }), 3, logs.join('\n'));
  }
});

test('unsupported paginated message shapes retain raw bytes and known text without permitting deletion', async t => {
  const records = [
    null, [], 42,
    { type: 'event_msg', payload: null },
    { type: 'event_msg', payload: 'future-payload' },
    { type: 'event_msg', payload: { type: 'item_completed', item: null } },
    { type: 'event_msg', payload: { type: 'item_completed', item: [] } },
    { type: 'response_item', payload: { type: 'message', role: 'user', content: [null, 42, 'future-part', [],
      { type: 'input_text', text: 'Known text beside unsupported parts' }] } },
    { type: 'response_item', payload: { type: 'message', role: 'assistant', content: 'future-content' } },
    ...['images', 'local_images', 'audio', 'local_audio'].map(field => ({ type: 'event_msg',
      payload: { type: 'user_message', message: 'Known text beside unsupported media', [field]: 'future-media' } })),
  ];
  for (const record of records) {
    const f = renderableFixture(t), output = exportParent(t), source = join(f.home, 'sessions', `${parent}.jsonl`);
    const known = paginatedTurn(parent), extra = record && !Array.isArray(record) && typeof record === 'object'
      ? { timestamp: known[0].timestamp, ordinal: known.length, ...record } : record;
    const raw = encodeTurn([...known, extra]);
    writeFileSync(source, raw);
    f.update("UPDATE threads SET history_mode = 'paginated' WHERE id = ?", parent);
    historyFixture(f);
    const logs = [];
    assert.equal(await runSessions(['export', parent, '--output', output, '--after', 'keep'], {
      ...deletionOptions(f), ask: confirmPrompt, log: line => logs.push(line),
    }), 3, logs.join('\n'));
    const bundle = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
    await verifyBundle(bundle);
    assert.equal(readFileSync(join(bundle.folder, 'rollout.jsonl'), 'utf8'), raw);
    assert.equal(readFileSync(source, 'utf8'), raw);
    assert.equal(bundle.manifest.coverage.lineage.status, 'unverified');
    assert.ok(bundle.manifest.warnings.some(w => w.reason === 'lineage-boundary-unverified'));
    assert.ok(bundle.manifest.warnings.some(w => w.kind === 'rendering' && w.reason.startsWith('unsupported-')));
    const conversation = readFileSync(join(bundle.folder, 'conversation.md'), 'utf8');
    if (record?.payload?.type === 'user_message' || Array.isArray(record?.payload?.content)) {
      assert.match(conversation, /Known text beside unsupported/);
    }
    const search = [];
    assert.equal(await runHistory(['search', 'Synthetic question', '--in', output], { log: line => search.push(line) }), 3);
    assert.match(search.join('\n'), /Synthetic question/);
    assert.equal(readdirSync(output).some(name => name.startsWith('.incomplete-')), false);
    const batch = listBatches(output)[0];
    assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 0);
    // The CLI mock accepts version/help only, so any actual deletion fails this test.
    assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...deletionOptions(f), ask: confirmPrompt,
    }), 3);
  }
});

test('pinned and sectioned descendants protect the parent plan', async t => {
  const f = fixture(t);
  f.update('UPDATE threads SET is_pinned = 1, thread_section_id = ? WHERE id = ?', 'important', child);
  const plan = makePlan(await inspectSessions(f.home), parent);
  assert.match(plan.problems.join('\n'), /pinned/);
  assert.match(plan.problems.join('\n'), /sidebar-section/);
});

test('pin migration bookkeeping is ignored while live and unknown protections remain', async t => {
  for (const protection of ['migration-only', 'db-pin', 'legacy-pin', 'queue', 'unknown-pin']) {
    const f = fixture(t);
    const state = { 'app-server-migrated-pinned-thread-ids-by-host': { 'fixture-host': [parent] } };
    if (protection === 'db-pin') f.update('UPDATE threads SET is_pinned = 1 WHERE id = ?', parent);
    if (protection === 'legacy-pin') state['pinned-thread-ids'] = [parent];
    if (protection === 'queue') state['queued-follow-ups'] = { [parent]: ['fixture input'] };
    if (protection === 'unknown-pin') state['future-pinned-records'] = [parent];
    writeFileSync(join(f.home, '.codex-global-state.json'), JSON.stringify(state));
    const plan = makePlan(await inspectSessions(f.home), parent);
    assert.equal(plan.problems.length > 0, protection !== 'migration-only', protection);
  }
});

test('unfinished goals, legacy pins, queues, and automation files protect referenced sessions', async t => {
  const f = fixture(t);
  const db = new DatabaseSync(join(f.home, 'goals_1.sqlite'));
  db.exec('CREATE TABLE thread_goals (thread_id TEXT, status TEXT)');
  db.prepare('INSERT INTO thread_goals VALUES (?, ?)').run(child, 'paused');
  db.close();
  writeFileSync(join(f.home, '.codex-global-state.json'), JSON.stringify({ 'pinned-thread-ids': [parent], 'queued-follow-ups': { [other]: [] } }));
  mkdirSync(join(f.home, 'automations', 'fixture'), { recursive: true });
  writeFileSync(join(f.home, 'automations', 'fixture', 'automation.toml'), `targetThreadId = "${child}"\n`);
  const snapshot = await inspectSessions(f.home);
  assert.ok(snapshot.sessions.every(row => row.reasons.length));
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /unfinished-goal/);
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /automation-reference/);
});

test('app database references protect sessions; an unknown schema blocks all deletion', async t => {
  const f = fixture(t);
  mkdirSync(join(f.home, 'sqlite'));
  const db = new DatabaseSync(join(f.home, 'sqlite', 'codex-dev.db'));
  db.exec('CREATE TABLE automations (target_thread_id TEXT); CREATE TABLE automation_runs (thread_id TEXT); CREATE TABLE inbox_items (thread_id TEXT)');
  db.prepare('INSERT INTO automations VALUES (?)').run(child);
  db.close();
  assert.match(makePlan(await inspectSessions(f.home), parent).problems.join('\n'), /automation-or-inbox/);
  writeFileSync(join(f.home, 'goals_2.sqlite'), 'unknown');
  assert.match(makePlan(await inspectSessions(f.home), other).problems.join('\n'), /Unknown goals/);
});

test('missing or outside rollouts, malformed protection data, cycles, and dangling descendants fail closed', async t => {
  const f = fixture(t);
  f.update('UPDATE threads SET rollout_path = ? WHERE id = ?', join(f.home, 'outside.jsonl'), parent);
  writeFileSync(join(f.home, '.codex-global-state.json'), '{');
  let snapshot = await inspectSessions(f.home);
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /unsafe/);
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /could not be inspected/);
  snapshot.edges.push({ parent: child, child: parent });
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /Cyclic/);
  snapshot.edges = [{ parent, child: '00000000-0000-4000-8000-000000000099' }];
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /missing from the index/);
});

test('list filtering, limits, help, and invalid arguments never invoke deletion', async t => {
  const f = fixture(t), output = [];
  const options = { home: f.home, platform: 'win32', log: line => output.push(line), cli: () => assert.fail('Must not run CLI') };
  assert.equal(await runSessions(['list', '--before', '1970-01-01', '--limit', '0'], options), 0);
  assert.match(output.join('\n'), /matching: 0/);
  for (const args of [['delete', '--force'], ['plan', 'a title'], ['list', '--before', '2026-02-30'], ['list', '--limit', '-1'], ['list', '--limit', '1', '--limit', '2'], ['help', 'extra']]) {
    assert.equal(await runSessions(args, options), 2);
  }
  assert.equal(await runSessions(['help'], { ...options, inspect: () => assert.fail() }), 0);
  assert.equal(await runSessions(['plan', parent], options), 0);
  assert.equal(await runSessions(['delete', parent], { ...options, interactive: false }), 1);
  assert.equal(await runSessions(['delete'], { ...options, interactive: false }), 2);
  assert.equal(await runSessions(['delete'], { ...options, interactive: true, ask: async () => '' }), 0);
});

function deletionOptions(f) {
  return { home: f.home, platform: 'win32', interactive: true, log() {}, closed() {},
    ask: async () => `DELETE ${parent}`, cli: args => {
      if (args[0] === '--version') return { status: 0, stdout: 'codex-cli 0.159.2\n' };
      assert.deepEqual(args, [args[0], '--help']);
      assert.ok(['archive', 'delete'].includes(args[0]));
      return { status: 0, stdout: `Usage: codex ${args[0]} [OPTIONS] <SESSION>\nOptions:\n      --force\n` };
    } };
}

test('cancellation, unsupported CLI interface, active clients, and new descendant changes prevent deletion', async t => {
  const f = fixture(t), base = deletionOptions(f);
  assert.equal(await runSessions(['delete', parent], { ...base, ask: async () => 'y' }), 0);
  assert.equal(await runSessions(['delete', parent], { ...base, cli: () => ({ status: 0, stdout: 'codex-cli 9.0.0' }) }), 1);
  assert.equal(await runSessions(['delete', parent], { ...base, closed: () => { throw new Error('running'); } }), 1);
  assert.equal(await runSessions(['delete', parent], { ...base, ask: async () => {
    f.update('INSERT INTO thread_spawn_edges VALUES (?, ?)', child, other);
    return `DELETE ${parent}`;
  } }), 1);
});

test('confirmation is followed by protection and rollout change rechecks', async t => {
  for (const mutation of [f => f.update('UPDATE threads SET is_pinned = 1 WHERE id = ?', child),
    f => writeFileSync(join(f.home, 'sessions', `${child}.jsonl`), 'changed')]) {
    const f = fixture(t);
    assert.equal(await runSessions(['delete', parent], { ...deletionOptions(f), ask: async () => {
      mutation(f); return `DELETE ${parent}`;
    } }), 1);
  }
});

test('official deletion is invoked once with a fixed UUID and its result is verified on fixtures only', async t => {
  const f = fixture(t), base = deletionOptions(f), calls = [];
  assert.equal(await runSessions(['delete', parent], { ...base, cli: args => {
    calls.push(args);
    if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
    assert.deepEqual(args, ['delete', parent, '--force']);
    // Simulated official command: only disposable fixture files are removed by the test.
    for (const id of [parent, child]) {
      f.update('DELETE FROM threads WHERE id = ?', id);
      rmSync(join(f.home, 'sessions', `${id}.jsonl`));
    }
    f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id = ?', parent);
    return { status: 0 };
  } }), 0);
  assert.equal(calls.length, 4);
  assert.deepEqual((await inspectSessions(f.home)).sessions.map(row => row.id), [other]);
});

test('partial failures and false success do not retry or report success', async t => {
  const f = fixture(t), base = deletionOptions(f);
  for (const status of [0, 1, null]) {
    let deletes = 0;
    assert.equal(await runSessions(['delete', parent], { ...base, cli: args => {
      if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
      deletes++; return { status };
    } }), 1);
    assert.equal(deletes, 1);
  }
});

test('process detection fails closed and never kills a process', () => {
  for (const result of [{ status: 1 }, { status: 0, stdout: '' }, { status: 0, stdout: '1\n' }]) {
    assert.throws(() => assertClientsClosed({ platform: 'win32', spawn: () => result }));
  }
  assert.doesNotThrow(() => assertClientsClosed({ platform: 'win32', spawn: (command, args, options) => {
    assert.equal(command, 'pwsh'); assert.equal(options.windowsHide, true);
    assert.match(args.at(-1), /Get-CimInstance/); assert.doesNotMatch(args.at(-1), /Stop-Process/);
    return { status: 0, stdout: '{"processes":[]}\r\n' };
  } }));
  for (const platform of ['darwin', 'linux']) assert.throws(() => assertClientsClosed({ platform, spawn: () => assert.fail() }));
});

test('unsafe terminal controls and unexpected diagnostic content are not printed', async () => {
  assert.doesNotMatch(displayText('fixture\n\x1b[2J\u202e'), /[\n\x1b\u202e]/);
  const output = [];
  assert.equal(await runSessions(['list'], { log: line => output.push(line), inspect: () => { throw new Error('PRIVATE PATH AND CONTENT'); } }), 1);
  assert.doesNotMatch(output.join('\n'), /PRIVATE PATH/);
});

test('queued input protects descendants; inactive legacy goal files do not override default storage', async t => {
  const f = fixture(t);
  const db = new DatabaseSync(join(f.home, 'queue_1.sqlite'));
  db.exec('CREATE TABLE queued_items (thread_id TEXT)');
  db.prepare('INSERT INTO queued_items VALUES (?)').run(child);
  db.close();
  mkdirSync(join(f.home, 'sqlite'));
  writeFileSync(join(f.home, 'sqlite', 'goals_1.sqlite'), 'inactive legacy data');
  const snapshot = await inspectSessions(f.home);
  assert.deepEqual(snapshot.issues, []);
  assert.match(makePlan(snapshot, parent).problems.join('\n'), /queued-input/);
});

test('official command wrapper fixes the home, passes arguments as data, and hides the helper window', () => {
  const args = ['delete', parent, '--force'];
  runOfficialCodex(args, 'fixture-home', (command, forwarded, options) => {
    assert.equal(command, 'pwsh');
    assert.equal(options.cwd, 'fixture-home');
    assert.equal(options.env.CODEX_HOME, 'fixture-home');
    assert.deepEqual(JSON.parse(options.env.AGENT_CODEX_SESSION_ARGS), ['--no-daemon', '-c', 'features.local_thread_store_compression=false', '-c', 'features.background_paginated_rollout_migration=false', ...args]);
    assert.equal(options.windowsHide, true);
    assert.doesNotMatch(forwarded.at(-1), new RegExp(parent));
    return { status: 0 };
  }, 'codex-cli 0.159.2');
});

test('every registered maintenance profile checks the interface and keeps startup overrides', () => {
  for (const version of MAINTENANCE_CLI_VERSIONS) for (const action of ['archive', 'delete']) {
    const label = `codex-cli ${version}`, calls = [];
    assert.equal(inspectCliCompatibility(action, 'fixture-home', args => {
      calls.push(args);
      return { status: 0, stdout: args[0] === '--version' ? label : `Usage: codex ${action} [OPTIONS] <SESSION>\n  --force\n  --disable <FEATURE>\n` };
    }), label);
    assert.deepEqual(calls, [['--version'], [action, '--help']]);
    runOfficialCodex([action, parent], 'fixture-home', (_command, _args, options) => {
      assert.equal(options.env.AGENT_CODEX_EXPECTED_VERSION, label);
      const overrides = ['0.177.3', '0.180.0'].includes(version)
        ? ['--disable', 'local_thread_store_compression', '--disable', 'background_paginated_rollout_migration']
        : ['-c', 'features.local_thread_store_compression=false', '-c', 'features.background_paginated_rollout_migration=false'];
      if (version === '0.180.0') overrides.push('--disable', 'rollout_image_blobs');
      assert.deepEqual(JSON.parse(options.env.AGENT_CODEX_SESSION_ARGS), ['--no-daemon', ...overrides, action, parent]);
      return { status: 0 };
    }, label);
  }
  for (const action of ['archive', 'delete']) {
    assert.throws(() => inspectCliCompatibility(action, 'fixture-home', args => {
      const reply = currentCli(args);
      return { ...reply, stdout: reply.stdout.replace('  --disable <FEATURE>', 'Help mentions --disable in prose') };
    }), /required --disable/);
  }
  for (const version of ['0.159.1', '0.159.3', '0.160.1-alpha.1', '0.177.4', '0.999.0', '1.0.0']) {
    const calls = [];
    assert.throws(() => inspectCliCompatibility('delete', 'fixture-home', args => {
      calls.push(args); return { status: 0, stdout: `codex-cli ${version}` };
    }), /startup safety/);
    assert.deepEqual(calls, [['--version']]);
  }
});

test('Windows wrapper preserves single and multiple arguments through a fake Codex executable', { skip: process.platform !== 'win32' }, t => {
  const f = fixture(t);
  writeFileSync(join(f.home, 'codex.ps1'), 'ConvertTo-Json -Compress -InputObject @($args)\nexit 0\n');
  for (const args of [['--version'], ['delete', '--help']]) {
    const result = runOfficialCodex(args, f.home, (command, forwarded, options) => spawnSync(command, forwarded, {
      ...options, env: { ...options.env, PATH: `${f.home}${delimiter}${process.env.PATH}` },
    }));
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), args);
  }
});

test('Windows combined version guard starts deletion only for the reviewed CLI', { skip: process.platform !== 'win32' }, t => {
  const f = fixture(t), marker = join(f.home, 'called.txt');
  writeFileSync(join(f.home, 'codex.ps1'), `if($args[0] -eq '--version') { Write-Output 'codex-cli 0.159.2'; exit 0 }\nSet-Content -LiteralPath (Join-Path $env:CODEX_HOME 'called.txt') -Value 'fixture'\nConvertTo-Json -Compress -InputObject @($args)\nexit 0\n`);
  const launch = (command, args, options) => spawnSync(command, args, {
    ...options, env: { ...options.env, PATH: `${f.home}${delimiter}${process.env.PATH}` },
  });
  const args = ['delete', parent, '--force'];
  assert.throws(() => runOfficialCodex(args, f.home, launch, 'codex-cli 0.159.3'), /startup safety/);
  writeFileSync(join(f.home, 'codex.ps1'), `if($args[0] -eq '--version') { Write-Output 'codex-cli 0.160.1'; exit 0 }\nSet-Content -LiteralPath (Join-Path $env:CODEX_HOME 'called.txt') -Value 'fixture'\nexit 0\n`);
  let result = runOfficialCodex(args, f.home, launch, 'codex-cli 0.159.2');
  assert.equal(result.status, 91);
  assert.match(result.stderr, /AGENT_CODEX_VERSION_GUARD/);
  assert.equal(existsSync(marker), false);
  writeFileSync(join(f.home, 'codex.ps1'), `if($args[0] -eq '--version') { Write-Output 'codex-cli 0.159.2'; exit 0 }\nConvertTo-Json -Compress -InputObject @($args)\nSet-Content -LiteralPath (Join-Path $env:CODEX_HOME 'called.txt') -Value 'fixture'\nexit 0\n`);
  result = runOfficialCodex(args, f.home, launch, 'codex-cli 0.159.2');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), ['--no-daemon', '-c', 'features.local_thread_store_compression=false', '-c', 'features.background_paginated_rollout_migration=false', ...args]);
  assert.equal(existsSync(marker), true);
});

test('unsupported deletion stops before asking for a UUID or inspecting storage', async () => {
  for (const platform of ['darwin', 'linux']) assert.equal(await runSessions(['delete'], {
    platform, interactive: true, log() {}, ask: () => assert.fail(), inspect: () => assert.fail(),
  }), 1);
});

test('date and week selectors are strict, exclusive, and fixed to the invocation time', () => {
  const now = Date.parse('2026-09-10T12:34:56Z');
  const options = parseSessionArgs(['delete', '--older-than-weeks', '4'], now);
  assert.equal(options.before, now - 28 * 86400000);
  for (const value of [['4w'], ['4weeks'], ['4', 'weeks'], ['4 weeks'], ['4W']]) {
    assert.equal(parseSessionArgs(['list', '--before', ...value, '--limit', '0'], now).before, options.before);
    assert.equal(parseSessionArgs(['list', '--before', ...value, '--limit', '0'], now).limit, 0);
  }
  assert.equal(parseSessionArgs(['plan', '--before', '1', 'week'], now).before, now - 7 * 86400000);
  for (const value of ['4wweks', '4', '0w', '-4w', '1.5w', '999999999999999999w', '4 weeks ago']) {
    assert.throws(() => parseSessionArgs(['delete', '--before', value], now), /Invalid cutoff/);
  }
  assert.throws(() => parseSessionArgs(['delete', '--before', '4', 'weeks', '--before', '2026-07-01'], now), /Repeated option/);
  assert.equal(parseSessionArgs(['plan', 'archive', '--before', '2026-07-01']).operation, 'archive');
  for (const args of [['delete', parent, '--before', '2026-07-01'], ['archive', '--older-than-weeks', '0'],
    ['export', '--older-than-weeks', '1.5'], ['list', '--before', '2026-07-01', '--older-than-weeks', '4'],
    ['delete', '--limit', '1'], ['archive', '--output', 'fixture']]) assert.throws(() => parseSessionArgs(args, now));
});

test('bulk selection deduplicates roots and skips entire protected or newer families', async t => {
  const f = fixture(t), options = parseSessionArgs(['delete', '--before', '2026-07-01']);
  let plan = selectPlan(await inspectSessions(f.home), options);
  assert.deepEqual(plan.groups.map(group => group.root), [parent, other]);
  assert.equal(plan.sessions.length, 3);
  f.update('UPDATE threads SET updated_at_ms = ? WHERE id = ?', options.before, child);
  plan = selectPlan(await inspectSessions(f.home), options);
  assert.deepEqual(plan.sessions.map(row => row.id), [other]);
  assert.match(plan.skipped[0].problems.join('\n'), /outside the selected period/);
  f.update('UPDATE threads SET updated_at_ms = 100000, is_pinned = 1 WHERE id = ?', child);
  plan = selectPlan(await inspectSessions(f.home), options);
  assert.deepEqual(plan.sessions.map(row => row.id), [other]);
  assert.match(plan.skipped[0].problems.join('\n'), /pinned/);
  f.update('INSERT INTO thread_spawn_edges VALUES (?, ?)', child, parent);
  assert.match(selectPlan(await inspectSessions(f.home), options).problems.join('\n'), /cyclic/);
});

test('archive filters already archived roots but includes children when archiving an active root', async t => {
  const f = fixture(t);
  f.update('UPDATE threads SET archived = 1 WHERE id IN (?, ?)', child, other);
  const plan = selectPlan(await inspectSessions(f.home), parseSessionArgs(['archive', '--older-than-weeks', '4']));
  assert.deepEqual(plan.sessions.map(row => row.id), [parent, child]);
  assert.deepEqual(plan.groups.map(group => group.root), [parent]);
});

const confirmPrompt = async prompt => prompt.match(/^Type (.+) to /)?.[1] ?? assert.fail('Unexpected prompt');

function forkMetadata(home, id, base, { archived = false } = {}) {
  const dir = join(home, archived ? 'archived_sessions' : 'sessions');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${id}.jsonl`), `${JSON.stringify({ type: 'session_meta', payload: {
    id, forked_from_id: base, ...(base ? { history_base: { thread_id: base, end_ordinal_exclusive: 1 } } : {}),
  } })}\n`);
}

test('eligible referencing forks are deleted before their parents in the same invocation', async t => {
  const f = fixture(t), base = deletionOptions(f), calls = [], output = [];
  forkMetadata(f.home, other, parent);
  assert.equal(await runSessions(['delete', '--before', '2026-07-01'], {
    ...base, ask: confirmPrompt, log: line => output.push(line), cli: args => {
      if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
      calls.push(args[1]);
      for (const id of args[1] === parent ? [parent, child] : [other]) {
        f.update('DELETE FROM threads WHERE id=?', id);
        rmSync(join(f.home, 'sessions', `${id}.jsonl`));
      }
      f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id=?', args[1]);
      return { status: 0 };
    },
  }), 0);
  assert.deepEqual(calls, [other, parent]);
  assert.doesNotMatch(output.join('\n'), /Retain session/);
  assert.equal((await inspectSessions(f.home)).sessions.length, 0);
});

test('newer or protected forks retain their ancestors without expanding the cutoff', async t => {
  for (const reason of ['newer', 'protected']) {
    const f = fixture(t);
    forkMetadata(f.home, other, parent);
    if (reason === 'newer') f.update('UPDATE threads SET updated_at_ms=? WHERE id=?', Date.parse('2026-10-01'), other);
    else f.update('UPDATE threads SET is_pinned=1 WHERE id=?', other);
    const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
    const plan = selectPlan(snapshot, { operation: 'delete', before: Date.parse('2026-07-01') });
    assert.equal(plan.sessions.length, 0);
    assert.match(plan.skipped.find(group => group.root === parent).problems.join('\n'), new RegExp(`fork session ${other}`));
  }
});

test('fork cycles and transitive external dependencies retain all affected ancestors', async t => {
  for (const cycle of [false, true]) {
    const f = fixture(t), orphan = '00000000-0000-4000-8000-000000000099';
    forkMetadata(f.home, other, parent);
    forkMetadata(f.home, cycle ? parent : orphan, other);
    const plan = selectPlan(await inspectDeletionReferences(await inspectSessions(f.home)), { operation: 'delete', before: Infinity });
    assert.equal(plan.sessions.length, 0);
    assert.equal(plan.skipped.length, 2);
    if (cycle) assert.ok(plan.skipped.every(group => /cyclic fork/.test(group.problems.join('\n'))));
  }
});

test('branching fork history waits for every eligible referencer and propagates exclusions through the branch', () => {
  const ids = Array.from({ length: 5 }, (_, n) => `00000000-0000-4000-8000-${String(n + 1).padStart(12, '0')}`);
  const reference = (source, target) => ({ source: ids[source], rollout: ids[source], target: ids[target] });
  for (const external of [false, true]) {
    const snapshot = { home: 'synthetic-home', issues: [], edges: [],
      sessions: ids.slice(0, 4).map(id => ({ id, reasons: [], updated: 0, size: 1 })),
      deletionReferences: [reference(1, 0), reference(2, 0), reference(3, 1), reference(2, 0),
        ...(external ? [reference(4, 3)] : [])],
    };
    const plan = selectPlan(snapshot, { operation: 'delete', before: 1 });
    if (external) {
      assert.deepEqual(plan.groups.map(group => group.root), [ids[2]]);
      assert.deepEqual(new Set(plan.skipped.map(group => group.root)), new Set([ids[0], ids[1], ids[3]]));
    } else {
      const order = plan.groups.map(group => group.root);
      assert.equal(order.length, 4);
      assert.equal(new Set(order).size, 4);
      assert.ok(order.indexOf(ids[3]) < order.indexOf(ids[1]));
      assert.ok(order.indexOf(ids[1]) < order.indexOf(ids[0]));
      assert.ok(order.indexOf(ids[2]) < order.indexOf(ids[0]));
    }
  }
});

test('internal fork references are allowed and forked_from_id alone does not protect a parent', async t => {
  const f = fixture(t);
  forkMetadata(f.home, child, parent);
  writeFileSync(join(f.home, 'sessions', `${other}.jsonl`), `${JSON.stringify({ type: 'session_meta', payload: { id: other, forked_from_id: parent } })}\n`);
  const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.deepEqual(makePlan(snapshot, parent, 'delete').problems, []);
  assert.equal(snapshot.deletionReferences.length, 1);
});

test('archived and unindexed references exclude exported deletion without invalidating the export receipt', async t => {
  const f = renderableFixture(t), output = exportParent(t), snapshot = await inspectSessions(f.home);
  const plan = selectPlan(snapshot, { id: parent, operation: 'export' });
  const result = await exportSessions(snapshot, plan, output, { log() {} });
  const orphan = '00000000-0000-4000-8000-000000000099';
  forkMetadata(f.home, orphan, parent, { archived: true });
  const deleted = await planExportedDeletion(await inspectSessions(f.home), output, result.batch.id);
  assert.equal(deleted.sessions.length, 0);
  assert.match(deleted.skipped[0].problems.join('\n'), new RegExp(`fork session ${orphan}`));
  assert.doesNotMatch(deleted.skipped[0].problems.join('\n'), /metadata or descendant membership changed/);
});

test('a fork added during confirmation stops before the official delete', async t => {
  const f = fixture(t), base = deletionOptions(f), output = [];
  assert.equal(await runSessions(['delete', parent], {
    ...base, log: line => output.push(line), ask: async prompt => {
      forkMetadata(f.home, other, parent);
      return confirmPrompt(prompt);
    }, cli: args => {
      if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
      assert.fail('New external reference must prevent deletion');
    },
  }), 1);
  assert.match(output.join('\n'), /operation plan changed/);
});

test('unreadable or compressed-only reference metadata blocks deletion globally', async t => {
  const f = fixture(t), orphan = '00000000-0000-4000-8000-000000000099';
  const path = join(f.home, 'sessions', `${orphan}.jsonl`);
  writeFileSync(path, 'invalid json\n');
  let snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(selectPlan(snapshot, { operation: 'delete', before: Infinity }).problems.join('\n'), /could not be inspected/);
  rmSync(path);
  writeFileSync(`${path}.zst`, 'compressed fixture');
  snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(makePlan(snapshot, parent, 'delete').problems.join('\n'),
    supportsZstdRuntime() ? /ZSTD_INVALID/ : /ZSTD_RUNTIME_UNSUPPORTED/);
});

test('an empty rollover or mismatched owner cannot hide a fork from deletion checks', async t => {
  const f = fixture(t), rollout = '00000000-0000-4000-8000-000000000099';
  const path = join(f.home, 'sessions', `${parent}_${rollout}.jsonl`);
  for (const raw of ['', ' \t\n', encodeTurn(desktopTurn(other))]) {
    writeFileSync(path, raw);
    const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
    assert.match(makePlan(snapshot, parent, 'delete').problems.join('\n'), /could not be inspected.*metadata/);
  }
});

test('bulk deletion calls only roots once, verifies each family, and leaves excluded sessions intact', async t => {
  const f = fixture(t), base = deletionOptions(f), calls = [];
  assert.equal(await runSessions(['delete', '--older-than-weeks', '4'], { ...base, ask: async prompt => `  ${await confirmPrompt(prompt)}  `, cli: args => {
    if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
    calls.push(args[1]);
    for (const id of args[1] === parent ? [parent, child] : [other]) {
      f.update('DELETE FROM threads WHERE id = ?', id); rmSync(join(f.home, 'sessions', `${id}.jsonl`));
    }
    f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id = ?', args[1]);
    return { status: 0 };
  } }), 0);
  assert.deepEqual(calls, [parent, other]);
});

test('confirmation trimming still rejects blank, wrong-case, and changed internal spacing before deletion', async t => {
  const f = fixture(t), base = deletionOptions(f);
  for (const change of [() => '   ', value => value.toLowerCase(), value => value.replace(' ', '  ')]) {
    const output = [];
    assert.equal(await runSessions(['delete', '--older-than-weeks', '4'], {
      ...base, log: line => output.push(line), ask: async prompt => change(await confirmPrompt(prompt)),
      cli: args => {
        if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
        assert.fail('Unmatched confirmation must not invoke deletion');
      },
    }), 0);
    assert.match(output.join('\n'), /Cancelled; nothing changed/);
  }
});

test('date deletion distinguishes all and partial exclusions from a genuinely empty selection', async t => {
  for (const kind of ['all-excluded', 'partly-excluded', 'empty']) {
    const f = fixture(t), base = deletionOptions(f), calls = [], output = [];
    if (kind === 'all-excluded') f.update('UPDATE threads SET is_pinned = 1');
    if (kind === 'partly-excluded') f.update('UPDATE threads SET is_pinned = 1 WHERE id = ?', other);
    const selection = ['--before', kind === 'empty' ? '1970-01-01' : '2026-07-01'];
    assert.equal(await runSessions(['plan', 'delete', ...selection], { ...base, cli: () => assert.fail('Preview is read-only') }), 0);
    assert.equal(await runSessions(['delete', ...selection], { ...base, log: line => output.push(line),
      ask: kind === 'partly-excluded' ? confirmPrompt : () => assert.fail('No eligible sessions to confirm'), cli(args) {
        if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
        calls.push(args[1]); assert.equal(args[1], parent);
        for (const id of [parent, child]) { f.update('DELETE FROM threads WHERE id = ?', id); rmSync(join(f.home, 'sessions', `${id}.jsonl`)); }
        f.update('DELETE FROM thread_spawn_edges');
        return { status: 0 };
      },
    }), kind === 'empty' ? 0 : 3);
    assert.deepEqual(calls, kind === 'partly-excluded' ? [parent] : []);
    assert.equal(output.some(line => line.includes('Do not substitute a new date selector')), false);
    assert.ok((await inspectSessions(f.home)).sessions.some(row => row.id === other));
  }
});

test('archive verifies actual descendant moves; partial success stops the batch', async t => {
  for (const partial of [false, true]) {
    const f = fixture(t), base = deletionOptions(f), calls = [], output = [];
    mkdirSync(join(f.home, 'archived_sessions'));
    const result = await runSessions(['archive', '--before', '2026-07-01'], { ...base, ask: confirmPrompt, log: line => output.push(line), cli: args => {
      if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
      assert.equal(args.length, 2); calls.push(args[1]);
      for (const id of args[1] === parent ? (partial ? [parent] : [parent, child]) : [other]) {
        const target = join(f.home, 'archived_sessions', `${id}.jsonl`);
        renameSync(join(f.home, 'sessions', `${id}.jsonl`), target);
        f.update('UPDATE threads SET archived = 1, rollout_path = ? WHERE id = ?', target, id);
      }
      return { status: 0 };
    } });
    assert.equal(result, partial ? 1 : 0);
    assert.deepEqual(calls, partial ? [parent] : [parent, other]);
    if (partial) assert.match(output.join('\n'), /completion may be partial/);
  }
});

for (const change of ['pinned', 'missing']) test(`a ${change} remaining family stops after already verified roots, with no retry`, async t => {
  const f = fixture(t), base = deletionOptions(f), calls = [], output = [];
  assert.equal(await runSessions(['delete', '--older-than-weeks', '4'], { ...base, ask: confirmPrompt, log: line => output.push(line), cli: args => {
    if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
    calls.push(args[1]);
    for (const id of [parent, child]) { f.update('DELETE FROM threads WHERE id = ?', id); rmSync(join(f.home, 'sessions', `${id}.jsonl`)); }
    f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id = ?', parent);
    if (change === 'pinned') f.update('UPDATE threads SET is_pinned = 1 WHERE id = ?', other);
    else f.update('DELETE FROM threads WHERE id = ?', other);
    return { status: 0 };
  } }), 1);
  assert.deepEqual(calls, [parent]);
  assert.match(output.join('\n'), new RegExp(`Verified roots: ${parent}`));
});

function exportParent(t) {
  const output = mkdtempSync(join(tmpdir(), 'agent-export-test-'));
  t.after(() => rmSync(output, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }));
  return output;
}

function historyFixture(f) {
  const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
  for (const table of ['thread_turns', 'thread_items', 'thread_realtime_items']) {
    db.exec(`CREATE TABLE ${table} (thread_id TEXT, rollout_ordinal INTEGER, item_json TEXT)`);
    for (const id of [parent, child, other]) db.prepare(`INSERT INTO ${table} VALUES (?, 1, ?)`).run(id, JSON.stringify({ text: id === other ? 'UNSELECTED PRIVATE CONTENT' : '日本語 history' }));
  }
  db.exec('CREATE TABLE thread_history_projection_state (thread_id TEXT, next_rollout_byte_offset INTEGER)');
  db.close();
  // DB preservation also applies to legacy rollouts; paginated syntax is tested separately.
}

test('indexed history preserves supported text and numeric values with unchanged JSON serialization', async t => {
  const f = fixture(t); historyFixture(f);
  const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
  try {
    db.exec('ALTER TABLE thread_items ADD COLUMN optional TEXT; ALTER TABLE thread_items ADD COLUMN score REAL');
    db.prepare('UPDATE thread_items SET item_json=?, rollout_ordinal=?, score=? WHERE thread_id=?')
      .run('\ufeff日本語\0\ufffd', Number.MAX_SAFE_INTEGER, 0.5, parent);
  } finally { db.close(); }
  const reader = await openHistoryReader(f.home, []);
  try {
    const rows = [...reader.lines([parent])];
    assert.equal(rows.find(line => JSON.parse(line).table === 'thread_items'), JSON.stringify({ table: 'thread_items',
      row: { thread_id: parent, rollout_ordinal: Number.MAX_SAFE_INTEGER, item_json: '\ufeff日本語\0\ufffd', optional: null, score: 0.5 } }) + '\n');
    assert.equal(reader.hasRows([parent]), true); reader.check();
  } finally { reader.close(); }
});

test('indexed history rejects lossy values before publishing snapshots', async t => {
  for (const value of ["CAST(x'ff' AS TEXT)", "CAST(x'fe' AS TEXT)", "x'61'", '9223372036854775807', '1e400']) {
    const f = renderableFixture(t), output = exportParent(t); historyFixture(f);
    const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
    try {
      // No type affinity: exercise SQLite storage types instead of coercing them to TEXT.
      db.exec('ALTER TABLE thread_items ADD COLUMN extra');
      db.prepare(`UPDATE thread_items SET extra=${value} WHERE thread_id=?`).run(parent);
    } finally { db.close(); }
    await assert.rejects(saveBatch(f, output), /Invalid UTF-8 in indexed history|Unsupported indexed history value/);
    assert.deepEqual(listBundles(output), []); assert.deepEqual(listBatches(output), []);
  }
});

test('old replacement-character history snapshots cannot authorize deletion of either invalid UTF-8 value', async t => {
  const f = renderableFixture(t), output = exportParent(t); historyFixture(f);
  const path = join(f.home, 'thread_history_1.sqlite');
  let db = new DatabaseSync(path);
  db.prepare('UPDATE thread_items SET item_json=? WHERE thread_id=?').run('\ufffd', parent); db.close();
  // This history row matches the old lossy reader's output for either ff or fe.
  const { batch } = await saveBatch(f, output);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 2);
  for (const hex of ['ff', 'fe']) {
    db = new DatabaseSync(path);
    try { db.prepare(`UPDATE thread_items SET item_json=CAST(x'${hex}' AS TEXT) WHERE thread_id=?`).run(parent); }
    finally { db.close(); }
    const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(plan.sessions.length, 0);
    assert.match(plan.skipped[0].problems.join(' '), /Invalid UTF-8 in indexed history/);
    assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...deletionOptions(f), ask: () => assert.fail('Invalid data must not reach confirmation'),
    }), 3);
  }
});

test('indexed history rejects unsupported encoding and generated columns', async t => {
  for (const kind of ['encoding', 'generated']) {
    const f = fixture(t), path = join(f.home, 'thread_history_1.sqlite');
    if (kind === 'encoding') { const db = new DatabaseSync(path); db.exec("PRAGMA encoding='UTF-16'; CREATE TABLE fixture (id TEXT)"); db.close(); }
    else {
      historyFixture(f); const db = new DatabaseSync(path);
      db.exec('ALTER TABLE thread_items ADD COLUMN generated TEXT AS (item_json)'); db.close();
    }
    await assert.rejects(openHistoryReader(f.home, []), /Unsupported indexed history (text encoding|columns)/);
  }
});

function rolloverHistoryFixture(t) {
  const f = renderableFixture(t);
  historyFixture(f);
  const rolloutId = '00000000-0000-4000-8000-000000000004';
  const path = join(f.home, 'sessions', `${parent}_${rolloutId}.jsonl`);
  renameSync(join(f.home, 'sessions', `${parent}.jsonl`), path);
  f.update('UPDATE threads SET rollout_path = ? WHERE id = ?', path, parent);
  const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
  for (const table of ['thread_turns', 'thread_items', 'thread_realtime_items']) {
    db.prepare(`UPDATE ${table} SET thread_id = ? WHERE thread_id = ?`).run(rolloutId, parent);
  }
  db.prepare('INSERT INTO thread_history_projection_state VALUES (?, 123)').run(rolloutId);
  db.close();
  return { ...f, rolloutId };
}

test('export preserves all four indexed history tables keyed by a distinct rollout ID', async t => {
  const f = rolloverHistoryFixture(t), output = exportParent(t);
  await saveBatch(f, output);
  const bundle = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
  const rows = readFileSync(join(bundle.folder, 'history.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  assert.deepEqual(rows.map(value => value.table).sort(), ['thread_history_projection_state', 'thread_items', 'thread_realtime_items', 'thread_turns']);
  assert.ok(rows.every(value => value.row.thread_id === f.rolloutId));
});

test('changes only to rollout-keyed DB rows block deletion for all four tables', async t => {
  for (const table of HISTORY_TABLES) for (const mutation of ['insert', 'update', 'delete']) {
    const f = rolloverHistoryFixture(t), output = exportParent(t);
    const { batch } = await saveBatch(f, output);
    const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
    if (mutation === 'insert') db.prepare(`INSERT INTO ${table} SELECT * FROM ${table} WHERE thread_id = ?`).run(f.rolloutId);
    else if (mutation === 'delete') db.prepare(`DELETE FROM ${table} WHERE thread_id = ?`).run(f.rolloutId);
    else db.prepare(`UPDATE ${table} SET ${table === 'thread_history_projection_state' ? 'next_rollout_byte_offset = 456' : "item_json = 'changed history'"} WHERE thread_id = ?`).run(f.rolloutId);
    db.close();
    const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(plan.groups.length, 0, `${table}/${mutation}`);
    assert.match(plan.skipped[0].problems[0], /Indexed history changed/);
    const base = deletionOptions(f);
    let calls = 0;
    assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], { ...base, ask: () => assert.fail('No deletion confirmation'), cli(args) {
      if (args[0] === 'delete' && args[1] !== '--help') { calls++; return { status: 1 }; }
      return base.cli(args);
    } }), 3);
    assert.equal(calls, 0);
  }
});

test('multiple owned rollout generations and legacy DB rows are saved once in deterministic order', async t => {
  const f = rolloverHistoryFixture(t), output = exportParent(t);
  const extraId = '00000000-0000-4000-8000-000000000005';
  const extra = join(f.home, 'sessions', `${parent}_${extraId}.jsonl`);
  writeFileSync(extra, `${JSON.stringify({ type: 'session_meta', payload: { id: parent } })}\n`);
  const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
  for (const table of HISTORY_TABLES) for (const id of [extraId, parent]) {
    db.prepare(`INSERT INTO ${table} SELECT ?, ${table === 'thread_history_projection_state' ? 'next_rollout_byte_offset' : 'rollout_ordinal, item_json'} FROM ${table} WHERE thread_id = ?`).run(id, f.rolloutId);
  }
  db.close();
  const { batch } = await saveBatch(f, output);
  const bundle = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
  const rows = readFileSync(join(bundle.folder, 'history.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 12);
  assert.deepEqual(rows.map(({ row }) => row.thread_id), HISTORY_TABLES.flatMap(() => [parent, f.rolloutId, extraId]));
  assert.deepEqual(bundle.manifest.coverage.indexedHistory.ids, [parent, f.rolloutId, extraId]);
  await verifyBundle(bundle);
  assert.equal((await saveBatch(f, output)).skipped.length, 2);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).groups.length, 1);
  rmSync(extra);
  const removed = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal(removed.groups.length, 0);
  assert.match(removed.skipped[0].problems[0], /owned rollout IDs changed/);
});

test('old v2 snapshots stay readable but require a new export before deletion', async t => {
  const f = renderableFixture(t), output = exportParent(t), { batch } = await saveBatch(f, output);
  const bundles = listBundles(output);
  for (const bundle of bundles) {
    delete bundle.manifest.coverage.indexedHistory;
    bundle.manifest.contentDigest = snapshotDigest(bundle.manifest);
    writeFileSync(join(bundle.folder, 'manifest.json'), JSON.stringify(bundle.manifest));
    batch.entries.find(entry => entry.key === bundle.key).digest = bundle.manifest.contentDigest;
    await verifyBundle(bundle);
    const outputLines = [];
    assert.equal(await runHistory(['read', bundle.key, '--in', output], { log: line => outputLines.push(line) }), 0);
    assert.match(outputLines.join('\n'), /Fixture conversation/);
  }
  const { digest, ...body } = batch;
  writeFileSync(join(output, 'batches', `${batch.id}.json`), JSON.stringify({ ...body, digest: fingerprint(body) }));
  const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal(plan.groups.length, 0);
  assert.match(plan.skipped[0].problems[0], /lacks owned-rollout indexed history coverage; export again/);
  const fresh = await saveBatch(f, output);
  assert.equal(fresh.folders.length, 2);
  assert.equal(fresh.skipped.length, 0);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, fresh.batch.id)).groups.length, 1);
});

test('indexed history ordering is stable for non-null, nullable, and differently collated primary keys', async t => {
  for (const mode of ['non-null', 'nullable', 'collated-key']) {
    const nonNull = mode !== 'nullable';
    const f = renderableFixture(t), output = exportParent(t);
    historyFixture(f);
    const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
    db.exec(`DROP TABLE thread_items;
      CREATE TABLE thread_items (thread_id TEXT NOT NULL, rollout_ordinal INTEGER NOT NULL,
        item_json TEXT, item_key TEXT ${mode === 'collated-key' ? 'COLLATE NOCASE' : ''} ${nonNull ? 'NOT NULL' : ''}, PRIMARY KEY (thread_id, item_key COLLATE BINARY));`);
    const insert = db.prepare('INSERT INTO thread_items VALUES (?, 1, ?, ?)');
    const values = mode === 'collated-key' ? [['A', 'a'], ['Z', 'A']] : [['A', nonNull ? 'b' : null], ['Z', nonNull ? 'a' : null]];
    for (const [text, key] of values) insert.run(parent, text, key);
    db.close();
    await saveBatch(f, output);
    const bundle = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
    const rows = readFileSync(join(bundle.folder, 'history.jsonl'), 'utf8').trim().split('\n').map(JSON.parse).filter(value => value.table === 'thread_items');
    assert.deepEqual(rows.map(value => value.row.item_json), nonNull ? ['Z', 'A'] : ['A', 'Z']);
    const writer = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
    writer.exec('DELETE FROM thread_items');
    for (const [text, key] of [...values].reverse()) writer.prepare('INSERT INTO thread_items VALUES (?, 1, ?, ?)').run(parent, text, key);
    writer.close();
    assert.equal((await saveBatch(f, output)).skipped.length, 2);
  }
});

test('indexed history coverage tampering fails integrity and semantic verification', async t => {
  const f = rolloverHistoryFixture(t), output = exportParent(t);
  await saveBatch(f, output);
  const original = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
  for (const change of [coverage => { coverage.ids = [parent]; }, coverage => { coverage.policy = 'unknown'; },
    coverage => { coverage.member = 'rollout.jsonl'; }, coverage => { coverage.present = false; }]) {
    const bundle = structuredClone(original);
    change(bundle.manifest.coverage.indexedHistory);
    await assert.rejects(verifyBundle(bundle), /metadata failed integrity/);
    bundle.manifest.contentDigest = snapshotDigest(bundle.manifest);
    await assert.rejects(verifyBundle(bundle), /Invalid indexed history coverage/);
  }
  const duplicate = structuredClone(original);
  duplicate.manifest.sources.push({ ...duplicate.manifest.sources[0] });
  duplicate.manifest.contentDigest = snapshotDigest(duplicate.manifest);
  await assert.rejects(verifyBundle(duplicate), /Invalid indexed history rollout inventory/);
});

test('export preserves raw and indexed history with verified hashes, without unrelated threads or source changes', async t => {
  const f = fixture(t), output = exportParent(t);
  historyFixture(f);
  f.update('UPDATE threads SET is_pinned = 1 WHERE id = ?', child);
  const snapshot = await inspectSessions(f.home);
  const options = parseSessionArgs(['export', parent, '--output', output]);
  const plan = selectPlan(snapshot, options);
  assert.deepEqual(plan.problems, []);
  const result = await exportSessions(snapshot, plan, output, { log() {} });
  assert.equal(result.folders.length, 2);
  const bundles = listBundles(output);
  assert.deepEqual(bundles.map(bundle => bundle.manifest.session.id).sort(), [parent, child]);
  for (const { folder, manifest } of bundles) {
    assert.equal(manifest.complete, true); assert.equal(manifest.restorable, false);
    assert.deepEqual(manifest.spawnEdges, snapshot.edges.filter(edge => edge.parent === manifest.session.id || edge.child === manifest.session.id).map(edge => ({ ...edge })));
    for (const file of manifest.files) {
      const content = readFileSync(join(folder, file.file));
      assert.equal(createHash('sha256').update(content).digest('hex'), file.sha256);
      assert.doesNotMatch(content.toString(), /UNSELECTED PRIVATE CONTENT/);
    }
    assert.ok(manifest.files.find(file => file.file === 'history.jsonl').records > 0);
  }
  assert.deepEqual(await inspectSessions(f.home), snapshot);
});

test('export works from the command on non-Windows, asks once, and never invokes the official CLI', async t => {
  const f = fixture(t), output = exportParent(t);
  assert.equal(await runSessions(['export', '--older-than-weeks', '4', '--output', output, '--after', 'keep'], {
    home: f.home, platform: 'linux', interactive: true, log() {}, ask: confirmPrompt,
    closed: () => assert.fail(), cli: () => assert.fail(),
  }), 3); // Fixture contains no recognized conversation messages: explicitly partial.
  assert.equal(listBundles(output).length, 3);
  assert.equal(listBatches(output).length, 1);
});

test('streamed export preserves large UTF-8 rollouts, many history rows, and empty history files', async t => {
  const f = fixture(t), output = exportParent(t);
  historyFixture(f);
  const raw = `${JSON.stringify({ text: '日本語🙂'.repeat(20000) })}\n`;
  writeFileSync(join(f.home, 'sessions', `${parent}.jsonl`), raw);
  const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
  const payload = JSON.stringify({ text: '日本語🙂'.repeat(100) });
  try {
    db.exec('BEGIN');
    for (const table of ['thread_turns', 'thread_items', 'thread_realtime_items']) {
      db.prepare(`DELETE FROM ${table} WHERE thread_id = ?`).run(child);
    }
    const insert = db.prepare('INSERT INTO thread_items VALUES (?, ?, ?)');
    for (let i = 2; i <= 1001; i++) insert.run(parent, i, payload);
    db.exec('COMMIT');
  } finally { db.close(); }
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  await exportSessions(snapshot, plan, output, { log() {} });
  const bundles = listBundles(output);
  const { folder, manifest } = bundles.find(bundle => bundle.manifest.session.id === parent);
  const rollout = manifest.files.find(file => file.file === 'rollout.jsonl');
  const history = manifest.files.find(file => file.file === 'history.jsonl');
  assert.equal(rollout.bytes, Buffer.byteLength(raw));
  assert.equal(readFileSync(join(folder, rollout.file), 'utf8'), raw);
  const rows = readFileSync(join(folder, history.file), 'utf8').trimEnd().split('\n').map(JSON.parse);
  assert.equal(rows.length, history.records);
  assert.equal(rows.length, 1003);
  assert.deepEqual(rows.filter(row => row.table === 'thread_items').slice(1).map(row => row.row.item_json), Array(1000).fill(payload));
  const childBundle = bundles.find(bundle => bundle.manifest.session.id === child);
  const empty = childBundle.manifest.files.find(file => file.file === 'history.jsonl');
  assert.equal(empty.records, 0);
  assert.equal(readFileSync(join(childBundle.folder, empty.file)).length, 0);
  assert.equal(empty.sha256, createHash('sha256').digest('hex'));
  assert.deepEqual(await inspectSessions(f.home), snapshot);
});

test('export rejects rollout size drift even before final metadata inspection', async t => {
  const f = fixture(t), output = exportParent(t);
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  await assert.rejects(exportSessions(snapshot, plan, output, {
    inspect: () => assert.fail('Size mismatch should stop before final inspection'),
    log(line) {
      if (line === 'Progress: Read indexed history') writeFileSync(join(f.home, 'sessions', `${parent}.jsonl`), '{"changed":true,"extra":1}\n');
    },
  }), /Source rollout size changed/);
  const [folder] = readdirSync(output);
  assert.equal(existsSync(join(output, folder, 'manifest.json')), false);
});

test('export refuses missing indexed history and unsafe destinations before creating a bundle', async t => {
  const f = fixture(t), output = exportParent(t);
  f.update("UPDATE threads SET history_mode = 'paginated' WHERE id = ?", parent);
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  await assert.rejects(exportSessions(snapshot, plan, output, { log() {} }), /Indexed history is required/);
  assert.deepEqual(readdirSync(output), []);
  await assert.rejects(exportSessions(snapshot, plan, f.home, { log() {} }), /outside CODEX_HOME/);
  mkdirSync(join(output, '.git'));
  writeFileSync(join(output, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  await assert.rejects(exportSessions(snapshot, plan, output, { log() {} }), /outside Git/);
});

test('export permits proven-empty Git marker directories and still preserves source storage', async t => {
  const f = renderableFixture(t), ancestor = exportParent(t), output = join(ancestor, 'exports');
  mkdirSync(output);
  mkdirSync(join(ancestor, '.git'));
  mkdirSync(join(output, '.git'));
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  await exportSessions(snapshot, plan, output, { log() {} });
  const bundles = listBundles(output);
  assert.equal(bundles.length, 2);
  for (const bundle of bundles) await verifyBundle(bundle);
  assert.deepEqual(readdirSync(join(ancestor, '.git')), []);
  assert.deepEqual(readdirSync(join(output, '.git')), []);
  assert.deepEqual(await inspectSessions(f.home), snapshot);
  mkdirSync(join(f.home, '.git'));
  const inside = join(f.home, 'exports'); mkdirSync(inside);
  await assert.rejects(exportSessions(snapshot, plan, inside, { log() {} }), /outside CODEX_HOME/);
  assert.deepEqual(readdirSync(inside), []);
});

test('export refuses nonempty directories and all Git marker files before writing', async t => {
  const f = renderableFixture(t);
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  for (const kind of ['repository', 'malformed-directory', 'worktree-file', 'malformed-file', 'empty-file']) {
    const output = exportParent(t), marker = join(output, '.git');
    if (kind === 'repository') {
      mkdirSync(marker); mkdirSync(join(marker, 'objects')); mkdirSync(join(marker, 'refs'));
      writeFileSync(join(marker, 'HEAD'), 'ref: refs/heads/main\n');
      writeFileSync(join(marker, 'config'), '[core]\nrepositoryformatversion = 0\nbare = false\n');
    } else if (kind === 'malformed-directory') {
      mkdirSync(marker); writeFileSync(join(marker, 'unknown'), 'synthetic malformed metadata');
    } else {
      writeFileSync(marker, kind === 'worktree-file' ? 'gitdir: ../synthetic-worktree\n' : kind === 'empty-file' ? '' : 'malformed');
    }
    await assert.rejects(exportSessions(snapshot, plan, output, { log() {} }), /outside Git/, kind);
    assert.deepEqual(readdirSync(output), ['.git']);
  }
});

test('empty inner Git markers do not hide a repository ancestor', async t => {
  const f = renderableFixture(t), ancestor = exportParent(t), output = join(ancestor, 'nested', 'exports');
  mkdirSync(output, { recursive: true });
  mkdirSync(join(output, '.git'));
  mkdirSync(join(ancestor, '.git'));
  writeFileSync(join(ancestor, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  await assert.rejects(exportSessions(snapshot, plan, output, { log() {} }), /outside Git/);
  assert.deepEqual(readdirSync(output), ['.git']);
});

test('export refuses symlink Git markers, including empty and dangling targets', async t => {
  const f = renderableFixture(t);
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  for (const dangling of [false, true]) {
    const output = exportParent(t), target = join(exportParent(t), 'metadata');
    if (!dangling) mkdirSync(target);
    try { symlinkSync(target, join(output, '.git'), 'dir'); }
    catch (error) {
      if (['EPERM', 'EACCES', 'ENOSYS'].includes(error.code)) { t.skip('Directory symlinks unavailable'); return; }
      throw error;
    }
    await assert.rejects(exportSessions(snapshot, plan, output, { log() {} }), /outside Git/);
    assert.deepEqual(readdirSync(output), ['.git']);
  }
});

test('export resolves output symlinks before checking repository ancestors', async t => {
  const f = renderableFixture(t), repository = exportParent(t), output = join(repository, 'exports');
  mkdirSync(output); mkdirSync(join(repository, '.git'));
  writeFileSync(join(repository, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  const linkParent = exportParent(t), link = join(linkParent, 'output');
  try { symlinkSync(output, link, 'dir'); }
  catch (error) {
    if (['EPERM', 'EACCES', 'ENOSYS'].includes(error.code)) { t.skip('Directory symlinks unavailable'); return; }
    throw error;
  }
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  await assert.rejects(exportSessions(snapshot, plan, link, { log() {} }), /outside Git/);
  assert.deepEqual(readdirSync(output), []);
  assert.deepEqual(readdirSync(linkParent), ['output']);
});

test('export fails closed when Git marker inspection cannot prove absence or emptiness', async t => {
  const f = renderableFixture(t), ancestor = exportParent(t), output = join(ancestor, 'exports');
  mkdirSync(output);
  const markers = [join(output, '.git'), join(ancestor, '.git')];
  for (const marker of markers) mkdirSync(marker);
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  // Inject failures so this also exercises privileged runners and Windows.
  for (const marker of markers) for (const [method, code] of [['lstatSync', 'EACCES'], ['readdirSync', 'EACCES'], ['readdirSync', 'ENOENT']]) {
    const original = fs[method];
    fs[method] = (path, ...args) => {
      if (path === marker) throw Object.assign(new Error('synthetic private path must not escape'), { code });
      return original(path, ...args);
    };
    syncBuiltinESMExports();
    try {
      await assert.rejects(exportSessions(snapshot, plan, output, { log() {} }), error => {
        assert.match(error.message, /Cannot inspect Git metadata/);
        assert.doesNotMatch(error.message, /synthetic private path/);
        return true;
      });
    } finally { fs[method] = original; syncBuiltinESMExports(); }
    assert.deepEqual(readdirSync(output), ['.git']);
    assert.deepEqual(readdirSync(ancestor).sort(), ['.git', 'exports']);
  }
});

test('export refuses Windows junction Git markers with empty, populated or dangling targets', { skip: process.platform !== 'win32' }, async t => {
  const f = renderableFixture(t);
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  for (const state of ['empty', 'populated', 'dangling']) {
    const output = exportParent(t), target = join(exportParent(t), 'metadata');
    if (state !== 'dangling') mkdirSync(target);
    if (state === 'populated') writeFileSync(join(target, 'HEAD'), 'ref: refs/heads/main\n');
    symlinkSync(target, join(output, '.git'), 'junction');
    await assert.rejects(exportSessions(snapshot, plan, output, { log() {} }), /outside Git/, state);
    assert.deepEqual(readdirSync(output), ['.git']);
  }
});

test('export checks real repository ancestry for Windows output junctions', { skip: process.platform !== 'win32' }, async t => {
  const f = renderableFixture(t), snapshot = await inspectSessions(f.home);
  const plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  for (const realRepository of [false, true]) {
    const physical = exportParent(t), logical = exportParent(t), output = join(physical, 'exports');
    mkdirSync(output);
    const repository = realRepository ? physical : logical;
    mkdirSync(join(repository, '.git'));
    writeFileSync(join(repository, '.git', 'HEAD'), 'ref: refs/heads/main\n');
    const link = join(logical, 'exports');
    symlinkSync(output, link, 'junction');
    if (realRepository) {
      await assert.rejects(exportSessions(snapshot, plan, link, { log() {} }), /outside Git/);
      assert.deepEqual(readdirSync(output), []);
    } else {
      await exportSessions(snapshot, plan, link, { log() {} });
      const bundles = listBundles(output);
      assert.equal(bundles.length, 2);
      for (const bundle of bundles) await verifyBundle(bundle);
    }
  }
});

test('agent session export checks destination Git markers independently of its working directory', async t => {
  const project = exportParent(t);
  mkdirSync(join(project, '.git'));
  writeFileSync(join(project, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  for (const empty of [true, false]) {
    const f = renderableFixture(t), output = exportParent(t);
    mkdirSync(join(output, '.git'));
    if (!empty) writeFileSync(join(output, '.git', 'HEAD'), 'ref: refs/heads/main\n');
    const snapshot = await inspectSessions(f.home);
    const sources = snapshot.sessions.map(row => [row.path, readFileSync(row.path)]);
    const run = args => spawnSync(process.execPath, [join(import.meta.dirname, '..', 'agent.mjs'), 'codex', 'session', ...args], {
      cwd: project, encoding: 'utf8', timeout: 30_000,
      env: { ...process.env, CODEX_HOME: f.home, AGENT_DEV_HOME: f.home,
        AGENT_CODEX_EXPORT_CONFIG: join(f.home, 'synthetic-export-settings.json') },
    });
    const preview = run(['plan', 'export', parent, '--output', output]);
    assert.equal(preview.status, 0, preview.stderr + preview.stdout);
    const token = preview.stdout.match(/Confirmation token: ([a-f0-9]+)/)?.[1];
    assert.ok(token, preview.stdout);
    const exported = run(['export', parent, '--output', output, '--after', 'keep', '--confirm', token]);
    assert.equal(exported.status, empty ? 0 : 1, exported.stderr + exported.stdout);
    const bundles = listBundles(output);
    assert.equal(bundles.length, empty ? 2 : 0);
    for (const bundle of bundles) await verifyBundle(bundle);
    if (!empty) {
      assert.match(exported.stdout, /outside Git/);
      assert.deepEqual(readdirSync(output), ['.git']);
    }
    assert.deepEqual(readdirSync(join(output, '.git')), empty ? [] : ['HEAD']);
    assert.deepEqual(await inspectSessions(f.home), snapshot);
    for (const [path, bytes] of sources) assert.deepEqual(readFileSync(path), bytes);
  }
});

test('failed revalidation leaves an explicitly incomplete export, with no completed manifest', async t => {
  const f = fixture(t), output = exportParent(t);
  f.update('PRAGMA journal_mode=WAL');
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  await assert.rejects(exportSessions(snapshot, plan, output, { log() {}, inspect: async () => {
    f.update('UPDATE threads SET updated_at_ms = updated_at_ms + 1 WHERE id = ?', child);
    return inspectSessions(f.home);
  } }), /changed during export/);
  const [folder] = readdirSync(output);
  assert.ok(folder);
  assert.equal(existsSync(join(output, folder, 'manifest.json')), false);
  assert.ok(existsSync(join(output, folder, 'README.txt')));
});

test('a duplicate must still have the matching manifest at reuse time', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  const { batch } = await saveBatch(f, output);
  const path = join(output, batch.entries.find(entry => entry.id === parent).key, 'manifest.json');
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  await assert.rejects(exportSessions(snapshot, plan, output, { log(line) {
    if (line === 'Progress: Read indexed history') writeFileSync(path, '{}');
  } }), /Saved export changed before reuse/);
  assert.deepEqual(listBatches(output).map(b => b.id), [batch.id]);
  assert.equal((await inspectSessions(f.home)).sessions.length, 3);
});

test('rendering rejects a valid but different staged rollout before publication', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  const original = fs.createWriteStream;
  let changed = false;
  fs.createWriteStream = (path, ...options) => {
    if (!changed && path.endsWith('conversation.md')) {
      const copy = join(path, '..', 'rollout.jsonl');
      const contents = readFileSync(copy, 'utf8');
      writeFileSync(copy, contents.replace('Fixture conversation', 'Changed conversation'));
      changed = true;
    }
    return original(path, ...options);
  };
  syncBuiltinESMExports();
  try { await assert.rejects(saveBatch(f, output), /Staged history changed/); }
  finally { fs.createWriteStream = original; syncBuiltinESMExports(); }
  assert.equal(changed, true);
  assert.deepEqual(listBundles(output), []);
  assert.deepEqual(listBatches(output), []);
});

test('a history commit to the first family while checking the second invalidates the plan', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  historyFixture(f);
  const { batch } = await saveBatch(f, output, ['--before', '4w']);
  assert.deepEqual(batch.groups.map(group => group.root), [parent, other]);
  const second = join(output, batch.entries.find(entry => entry.id === other).key, 'manifest.json');
  const writer = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
  const original = fs.readFileSync;
  try {
    writer.exec('PRAGMA journal_mode=WAL');
    fs.readFileSync = (path, ...options) => {
      if (path === second) writer.prepare('UPDATE thread_items SET item_json=? WHERE thread_id=?').run('"changed"', parent);
      return original(path, ...options);
    };
    syncBuiltinESMExports();
    await assert.rejects(planExportedDeletion(await inspectSessions(f.home), output, batch.id), /Indexed history changed during operation/);
  } finally { fs.readFileSync = original; syncBuiltinESMExports(); writer.close(); }
  const next = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.deepEqual(next.groups.map(group => group.root), [other]);
  assert.deepEqual(next.skipped.map(group => group.root), [parent]);
});

test('export detects history-only WAL commits and a newly created history database', async t => {
  for (const existing of [true, false]) {
    const f = fixture(t), output = exportParent(t);
    if (existing) historyFixture(f);
    const writer = existing ? new DatabaseSync(join(f.home, 'thread_history_1.sqlite')) : null;
    if (writer) writer.exec('PRAGMA journal_mode=WAL');
    const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
    try {
      await assert.rejects(exportSessions(snapshot, plan, output, { log(line) {
        if (line !== 'Progress: Reinspect source session metadata') return;
        if (writer) writer.prepare('UPDATE thread_items SET item_json = ? WHERE thread_id = ?').run('"changed"', parent);
        else { const created = new DatabaseSync(join(f.home, 'thread_history_1.sqlite')); created.close(); }
      } }), /Indexed history (changed|appeared) during operation/);
    } finally { writer?.close(); }
    const [folder] = readdirSync(output);
    assert.ok(folder);
    assert.equal(existsSync(join(output, folder, 'manifest.json')), false);
    assert.deepEqual(await inspectSessions(f.home), snapshot);
  }
});

test('indexed history readers recheck path identity and unknown database versions', async t => {
  for (const kind of ['replace', 'version', 'version-without-current']) {
    const f = fixture(t), path = join(f.home, 'thread_history_1.sqlite');
    if (kind !== 'version-without-current') historyFixture(f);
    const reader = await openHistoryReader(f.home, []);
    try {
      if (kind === 'replace') {
        if (process.platform === 'win32') {
          assert.throws(() => renameSync(path, `${path}.old`), { code: 'EBUSY' });
          reader.check(); continue; // The OS rejected replacement of the open database.
        }
        renameSync(path, `${path}.old`); historyFixture(f);
      } else writeFileSync(join(f.home, 'thread_history_2.sqlite'), 'synthetic unknown version');
      assert.throws(() => reader.check(), /[Ii]ndexed history/);
    } finally { reader.close(); }
  }
});

test('history database replacement during export never publishes the stale handle snapshot', { skip: process.platform === 'win32' }, async t => {
  const f = renderableFixture(t), output = exportParent(t); historyFixture(f);
  const snapshot = await inspectSessions(f.home), plan = selectPlan(snapshot, parseSessionArgs(['export', parent]));
  let replaced = false;
  await assert.rejects(exportSessions(snapshot, plan, output, { log(line) {
    if (line !== 'Progress: Reinspect source session metadata' || replaced) return;
    replaced = true;
    const path = join(f.home, 'thread_history_1.sqlite');
    renameSync(path, `${path}.old`); historyFixture(f);
    const db = new DatabaseSync(path);
    try { db.prepare('UPDATE thread_items SET item_json=? WHERE thread_id=?').run('newer unsaved history', parent); }
    finally { db.close(); }
  } }), /Indexed history changed during operation/);
  assert.equal(replaced, true);
  assert.deepEqual(listBundles(output), []); assert.deepEqual(listBatches(output), []);
});

test('interactive week and date selectors preview without running a mutation', async t => {
  const f = fixture(t);
  for (const selection of ['4w', '4weeks', '4 weeks', '2026-07-01']) {
    const output = [];
    assert.equal(await runSessions(['plan'], { home: f.home, interactive: true,
      ask: async () => selection, log: line => output.push(line), cli: () => assert.fail(),
    }), 0);
    assert.match(output.join('\n'), /delete plan: 3 session/);
  }
});

test('newly eligible families after confirmation are not silently added to a batch', async t => {
  const f = fixture(t), base = deletionOptions(f);
  f.update('UPDATE threads SET is_pinned = 1 WHERE id = ?', other);
  assert.equal(await runSessions(['delete', '--older-than-weeks', '4'], { ...base, ask: async prompt => {
    f.update('UPDATE threads SET is_pinned = 0 WHERE id = ?', other);
    return confirmPrompt(prompt);
  } }), 1);
});

test('empty bulk selections create no export directory and never prompt or invoke a mutation', async t => {
  const f = fixture(t), output = exportParent(t);
  for (const action of ['archive', 'delete', 'export']) {
    assert.equal(await runSessions([action, '--before', '1970-01-01', ...(action === 'export' ? ['--output', output] : [])], {
      ...deletionOptions(f), ask: () => assert.fail(),
    }), 0);
  }
  assert.deepEqual(readdirSync(output), []);
});

function renderableFixture(t) {
  const f = fixture(t);
  for (const id of [parent, child, other]) writeFileSync(join(f.home, 'sessions', `${id}.jsonl`),
    `${JSON.stringify({ timestamp: '2000-01-01T00:00:00Z', ordinal: 0, type: 'session_meta', payload: { id, timestamp: '2000-01-01T00:00:00Z', cwd: 'fixture', originator: 'fixture', cli_version: '0.159.2', history_mode: 'legacy' } })}\n${JSON.stringify({ timestamp: '2000-01-01T00:00:00Z', ordinal: 1, type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Fixture conversation' }] } })}\n`);
  return f;
}
test('compressed siblings prevent deletion even when plain metadata is readable', async t => {
  const f = renderableFixture(t);
  writeFileSync(join(f.home, 'sessions', `${parent}.jsonl.zst`), 'synthetic compressed sibling');
  const snapshot = await inspectDeletionReferences(await inspectSessions(f.home));
  assert.match(snapshot.deletionIssues.join('\n'), /ROLLOUT_VARIANTS_AMBIGUOUS/);
  assert.ok(makePlan(snapshot, parent).problems.length);
});

test('linked and hard-linked unindexed history blocks deletion instead of being skipped', async t => {
  for (const kind of ['junction', 'hard-link']) {
    const f = renderableFixture(t), external = join(f.home, 'external');
    mkdirSync(external);
    const original = join(external, `${other}.jsonl`);
    writeFileSync(original, readFileSync(join(f.home, 'sessions', `${other}.jsonl`)));
    if (kind === 'junction') symlinkSync(external, join(f.home, 'sessions', 'linked'), process.platform === 'win32' ? 'junction' : 'dir');
    else linkSync(original, join(f.home, 'sessions', `extra-${other}.jsonl`));
    const state = await inspectDeletionReferences(await inspectSessions(f.home));
    assert.match(state.deletionIssues.join('\n'), /Linked/);
    let mutations = 0;
    const base = deletionOptions(f);
    assert.equal(await runSessions(['delete', parent], { ...base, ask: () => assert.fail('Cannot confirm an incomplete inventory'), cli(args) {
      if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
      mutations++; return { status: 0 };
    } }), 1);
    assert.equal(mutations, 0);
  }
});

test('official success must remove indexed history for every owned ID from all four tables', async t => {
  for (const retainedTable of [...HISTORY_TABLES, null]) {
    const f = rolloverHistoryFixture(t), base = deletionOptions(f), logs = [], output = exportParent(t);
    const { batch } = await saveBatch(f, output);
    const result = await runSessions(['delete', parent], { ...base, log: line => logs.push(line), cli(args) {
      if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
      for (const id of [parent, child]) f.update('DELETE FROM threads WHERE id=?', id);
      f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id=?', parent);
      rmSync(join(f.home, 'sessions', `${parent}_${f.rolloutId}.jsonl`));
      rmSync(join(f.home, 'sessions', `${child}.jsonl`));
      const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
      try {
        for (const table of HISTORY_TABLES) for (const id of [parent, child, f.rolloutId]) {
          if (table !== retainedTable || id !== f.rolloutId) db.prepare(`DELETE FROM ${table} WHERE thread_id=?`).run(id);
        }
      } finally { db.close(); }
      return { status: 0 };
    } });
    assert.equal(result, retainedTable ? 1 : 0, logs.join('\n'));
    assert.equal(logs.some(line => line.startsWith('Verified delete:')), !retainedTable);
    if (retainedTable) assert.match(logs.join('\n'), /owned indexed history rows remain/);
    const retry = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(retry.sessions.length, 0);
    assert.equal(!!retry.skipped[0].alreadyAbsent, !retainedTable);
    if (retainedTable) assert.match(retry.skipped[0].problems[0], /owned indexed history rows remain/);
    else {
      const bundle = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
      delete bundle.manifest.coverage.indexedHistory;
      writeFileSync(join(bundle.folder, 'manifest.json'), JSON.stringify(bundle.manifest));
      const changed = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
      assert.equal(!!changed.skipped[0].alreadyAbsent, false);
      assert.match(changed.skipped[0].problems[0], /ownership metadata/);
    }
  }
});

test('absent-family DB inspection covers every family and refreshes between plans', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  historyFixture(f);
  const { batch } = await saveBatch(f, output, ['--before', '4w']);
  f.update('DELETE FROM threads'); f.update('DELETE FROM thread_spawn_edges');
  for (const id of [parent, child, other]) rmSync(join(f.home, 'sessions', `${id}.jsonl`));
  const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
  try {
    for (const table of HISTORY_TABLES) db.prepare(`DELETE FROM ${table} WHERE thread_id != ?`).run(other);
    const first = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(first.groups.length, 0);
    assert.equal(first.skipped.find(group => group.root === parent).alreadyAbsent, true);
    assert.match(first.skipped.find(group => group.root === other).problems[0], /owned indexed history rows remain/);
    for (const table of HISTORY_TABLES) db.exec(`DELETE FROM ${table}`);
    const next = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(next.groups.length, 0);
    assert.equal(next.skipped.length, 2);
    assert.ok(next.skipped.every(group => group.alreadyAbsent));
  } finally { db.close(); }
});

test('new global inspection issues prevent successful post-operation verification', async t => {
  const f = renderableFixture(t), base = deletionOptions(f), logs = [];
  assert.equal(await runSessions(['delete', parent], { ...base, log: line => logs.push(line), cli(args) {
    if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
    for (const id of [parent, child]) {
      f.update('DELETE FROM threads WHERE id=?', id);
      rmSync(join(f.home, 'sessions', `${id}.jsonl`));
    }
    f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id=?', parent);
    writeFileSync(join(f.home, 'config.toml'), 'sqlite_home = "fixture"\n');
    return { status: 0 };
  } }), 1);
  assert.match(logs.join('\n'), /session state could not be verified/);
  assert.equal(logs.some(line => line.startsWith('Verified delete:')), false);
});

test('startup feature settings are not mistaken for custom thread storage', async t => {
  const f = fixture(t), path = join(f.home, 'config.toml');
  writeFileSync(path, '[features]\nlocal_thread_store_compression = true\nbackground_paginated_rollout_migration = true\n');
  assert.ok(!(await inspectSessions(f.home)).issues.some(issue => /Custom database/.test(issue)));
  for (const key of ['sqlite_home', 'thread_store', 'experimental_thread_store', 'state_db']) {
    writeFileSync(path, `${key} = "fixture"\n`);
    assert.ok((await inspectSessions(f.home)).issues.some(issue => /Custom database/.test(issue)));
  }
});

test('unverified lineage and older coverage never authorize exported deletion', async t => {
  for (const legacyCoverage of [false, true]) {
    const f = renderableFixture(t), output = exportParent(t);
    if (!legacyCoverage) {
      const path = join(f.home, 'sessions', `${parent}.jsonl`);
      writeFileSync(path, readFileSync(path, 'utf8').replace('"history_mode":"legacy"', '"history_mode":"paginated"')
        + JSON.stringify({ timestamp: '2000-01-01T00:00:00Z', ordinal: 2, type: 'future', payload: {} }) + '\n');
    }
    const { batch } = await saveBatch(f, output);
    if (legacyCoverage) {
      const bundle = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
      delete bundle.manifest.coverage.lineage;
      bundle.manifest.contentDigest = snapshotDigest(bundle.manifest);
      writeFileSync(join(bundle.folder, 'manifest.json'), JSON.stringify(bundle.manifest));
      // Old bundles stay readable; receipt mismatch still prevents deletion.
      await verifyBundle(bundle);
    }
    const base = deletionOptions(f);
    let mutations = 0;
    assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], { ...base,
      ask: () => assert.fail('No deletion confirmation for unverified history'), cli(args) {
        if (args[0] === 'delete' && args[1] !== '--help') mutations++;
        return base.cli(args);
      } }), 3);
    assert.equal(mutations, 0);
  }
});

test('old verified snapshots are revalidated for raw JSON whitespace and hidden unsupported scalars', async t => {
  for (const schemaVersion of [2, 3]) for (const kind of ['nbsp', 'bom', 'overflow', 'duplicate-overflow', 'duplicate-surrogate']) {
    const f = renderableFixture(t), output = exportParent(t), path = join(f.home, 'sessions', `${parent}.jsonl`);
    f.update('DELETE FROM thread_spawn_edges'); historyFixture(f);
    f.update("UPDATE threads SET history_mode='paginated' WHERE id=?", parent);
    const raw = readFileSync(path, 'utf8').replace('"history_mode":"legacy"', '"history_mode":"paginated"')
      + JSON.stringify({ timestamp: '2000-01-01T00:00:00Z', ordinal: 2, type: 'world_state', payload: { full: true, state: { nested: [1] } } }) + '\n';
    writeFileSync(path, raw);
    const { batch } = await saveBatch(f, output), bundle = listBundles(output)[0], manifest = bundle.manifest;
    assert.equal(manifest.coverage.lineage.status, 'verified');
    // Reconstruct a pre-fix snapshot: bytes, hashes and source metadata agree,
    // but its recorded verified status relied on normalization or Infinity.
    const replacement = { overflow: '"nested":[1e400]', 'duplicate-overflow': '"nested":[1e400],"nested":[1]',
      'duplicate-surrogate': '"nested":"\\ud800","nested":[1]' }[kind];
    const saved = replacement ? raw.replace('"nested":[1]', replacement)
      : raw.replace('\n', `\n${kind === 'nbsp' ? '\u00a0' : '\ufeff'}`);
    writeFileSync(path, saved); writeFileSync(join(bundle.folder, 'rollout.jsonl'), saved);
    const bytes = Buffer.byteLength(saved), sha256 = createHash('sha256').update(saved).digest('hex');
    Object.assign(manifest.files.find(file => file.file === 'rollout.jsonl'), { bytes, sha256 });
    Object.assign(manifest.coverage.lineage.rollouts[0], { endByte: bytes, sha256 });
    Object.assign(manifest.sourceArtifacts[0], { storedBytes: bytes, decodedBytes: bytes, storedSha256: sha256, decodedSha256: sha256 });
    manifest.artifactSetDigest = fingerprint(manifest.sourceArtifacts);
    batch.entries[0].artifactSetDigest = manifest.artifactSetDigest;
    if (schemaVersion === 2) {
      manifest.schemaVersion = 2; delete manifest.sourceArtifacts; delete manifest.artifactSetDigest; delete manifest.validation;
      batch.schemaVersion = 1; delete batch.entries[0].artifactSetDigest; delete batch.entries[0].policy;
    }
    manifest.contentDigest = snapshotDigest(manifest); batch.entries[0].digest = manifest.contentDigest;
    const snapshot = await inspectSessions(f.home);
    batch.groups[0].fingerprint = selectPlan(snapshot, parseSessionArgs(['export', parent])).groups[0].fingerprint;
    const { digest, ...body } = batch; batch.digest = fingerprint(body);
    writeFileSync(join(bundle.folder, 'manifest.json'), JSON.stringify(manifest));
    writeFileSync(join(output, 'batches', `${batch.id}.json`), JSON.stringify(batch));
    const plan = await planExportedDeletion(snapshot, output, batch.id);
    assert.equal(plan.sessions.length, 0);
    assert.match(plan.skipped[0].problems.join(' '), replacement ? /boundary coverage does not match/ : /Invalid JSON in history record at line 2/);
    assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...deletionOptions(f), ask: () => assert.fail('Old verification must not authorize deletion'),
    }), 3);
    assert.equal(readFileSync(join(bundle.folder, 'rollout.jsonl'), 'utf8'), saved);
  }
});

test('remote environment cannot invoke official maintenance', () => {
  const prior = process.env.CODEX_EXEC_SERVER_URL;
  try {
    process.env.CODEX_EXEC_SERVER_URL = 'http://127.0.0.1:1';
    const calls = [];
    assert.throws(() => inspectCliCompatibility('delete', tmpdir(), args => {
      calls.push(args); return { status: 0, stdout: 'codex-cli 0.159.2' };
    }), /Remote execution/);
    assert.deepEqual(calls, [['--version']]);
    assert.throws(() => runOfficialCodex(['delete', parent, '--force'], tmpdir(), () => assert.fail(), 'codex-cli 0.159.2'), /Remote execution/);
  } finally {
    if (prior === undefined) delete process.env.CODEX_EXEC_SERVER_URL;
    else process.env.CODEX_EXEC_SERVER_URL = prior;
  }
});
async function saveBatch(f, output, selection = [parent]) {
  const snapshot = await inspectSessions(f.home);
  return exportSessions(snapshot, selectPlan(snapshot, parseSessionArgs(['export', ...selection])), output, { log() {} });
}

test('compressed exports bind physical inventory, reject direct deletion, and recheck changes before CLI', { skip: !supportsZstdRuntime() }, async t => {
  for (const change of ['recompress', 'plain-sibling', 'saved-bytes', 'new-generation', 'after-confirmation']) {
    const f = renderableFixture(t), output = exportParent(t), base = deletionOptions(f);
    const path = join(f.home, 'sessions', `${parent}.jsonl`), raw = readFileSync(path);
    writeFileSync(`${path}.zst`, zstdCompressSync(raw)); rmSync(path);
    const snapshot = await inspectSessions(f.home);
    assert.equal(snapshot.sessions.find(row => row.id === parent).path, `${path}.zst`, 'DB plain path resolves only its own compressed sibling');
    assert.match(makePlan(snapshot, parent).problems.join('\n'), /Compressed history requires/);
    const { batch } = await saveBatch(f, output);
    assert.equal(batch.schemaVersion, 2);
    assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).groups.length, 1);
    const mutate = () => {
      if (change === 'recompress') writeFileSync(`${path}.zst`, zstdCompressSync(raw, { params: { [zstd.ZSTD_c_checksumFlag]: 1 } }));
      if (change === 'plain-sibling' || change === 'after-confirmation') writeFileSync(path, raw);
      if (change === 'saved-bytes') {
        const b = listBundles(output).find(b => b.manifest.session.id === parent);
        writeFileSync(join(b.folder, 'rollout.jsonl.zst'), 'damaged');
      }
      if (change === 'new-generation') writeFileSync(join(f.home, 'sessions', `${parent}_00000000-0000-4000-8000-000000000055.jsonl.zst`), zstdCompressSync(raw));
    };
    if (change !== 'after-confirmation') mutate();
    let calls = 0;
    const result = await runSessions(['delete', '--exported', batch.id, '--in', output], { ...base,
      ask: async prompt => { assert.equal(change, 'after-confirmation'); mutate(); return confirmPrompt(prompt); },
      cli(args) {
        if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
        calls++; return { status: 0 };
      },
    });
    assert.ok([1, 3].includes(result), change); assert.equal(calls, 0, change);
  }
});

test('owned paginated generations can mix plain and compressed files while preserving the inherited boundary', { skip: !supportsZstdRuntime() }, async t => {
  for (const currentCompressed of [false, true]) {
    const f = renderableFixture(t), output = exportParent(t), alias = '00000000-0000-4000-8000-000000000055';
    historyFixture(f);
    const older = compactedTurn(parent), prefix = encodeTurn(older);
    const current = paginatedTurn(parent);
    current[0].payload.history_base = { thread_id: alias, end_byte_offset: Buffer.byteLength(prefix), end_ordinal_exclusive: older.length };
    for (const record of current) record.ordinal += older.length;
    const plain = join(f.home, 'sessions', `${parent}.jsonl`);
    const oldPath = join(f.home, 'sessions', `${parent}_${alias}.jsonl${currentCompressed ? '' : '.zst'}`);
    const currentPath = `${plain}${currentCompressed ? '.zst' : ''}`;
    const oldBytes = currentCompressed ? Buffer.from(prefix) : zstdCompressSync(prefix);
    const currentRaw = encodeTurn(current), currentBytes = currentCompressed ? zstdCompressSync(currentRaw) : Buffer.from(currentRaw);
    writeFileSync(oldPath, oldBytes); writeFileSync(currentPath, currentBytes);
    if (currentCompressed) rmSync(plain);
    f.update("UPDATE threads SET history_mode = 'paginated' WHERE id = ?", parent);
    const { batch } = await saveBatch(f, output);
    const bundle = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
    assert.equal(bundle.manifest.coverage.lineage.status, 'verified');
    assert.deepEqual(readFileSync(join(bundle.folder, `rollout.jsonl${currentCompressed ? '.zst' : ''}`)), currentBytes);
    assert.deepEqual(readFileSync(join(bundle.folder, `rollouts/${alias}.jsonl${currentCompressed ? '' : '.zst'}`)), oldBytes);
    const boundary = bundle.manifest.coverage.lineage.boundaries[0];
    assert.equal(boundary.endByte, Buffer.byteLength(prefix));
    assert.equal(boundary.endOrdinal, older.length);
    assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 2);
  }
});

test('compression after export or deletion confirmation requires a fresh snapshot and never calls deletion', { skip: !supportsZstdRuntime() }, async t => {
  for (const afterConfirmation of [false, true]) {
    const f = renderableFixture(t), output = exportParent(t), base = deletionOptions(f);
    const plain = join(f.home, 'sessions', `${parent}.jsonl`), raw = readFileSync(plain);
    const { batch } = await saveBatch(f, output);
    const saved = listBundles(output).find(bundle => bundle.manifest.session.id === parent);
    const compress = () => { writeFileSync(`${plain}.zst`, zstdCompressSync(raw)); rmSync(plain); };
    if (!afterConfirmation) compress();
    let calls = 0;
    const status = await runSessions(['delete', '--exported', batch.id, '--in', output], { ...base,
      ask: async prompt => { assert.ok(afterConfirmation); compress(); return confirmPrompt(prompt); },
      cli(args) {
        if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
        calls++; return { status: 0 };
      },
    });
    assert.ok([1, 3].includes(status)); assert.equal(calls, 0);
    assert.deepEqual(readFileSync(join(saved.folder, 'rollout.jsonl')), raw);
    const fresh = await saveBatch(f, output);
    assert.notEqual(fresh.batch.entries.find(entry => entry.id === parent).key, saved.key);
    assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, fresh.batch.id)).sessions.length, 2);
    assert.ok(existsSync(`${plain}.zst`));
  }
});

test('unindexed archived compressed forks protect their live ancestor and malformed records block globally', { skip: !supportsZstdRuntime() }, async t => {
  const f = renderableFixture(t), output = exportParent(t), unknown = '00000000-0000-4000-8000-000000000088';
  const { batch } = await saveBatch(f, output);
  mkdirSync(join(f.home, 'archived_sessions'));
  const path = join(f.home, 'archived_sessions', `${unknown}.jsonl.zst`);
  const raw = JSON.stringify({ type: 'session_meta', payload: { id: unknown, history_mode: 'paginated',
    history_base: { thread_id: parent, end_byte_offset: 1, end_ordinal_exclusive: 1 } } }) + '\n';
  writeFileSync(path, zstdCompressSync(raw));
  let plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal(plan.groups.length, 0);
  assert.match(plan.skipped[0].problems.join('\n'), /Retain session/);
  writeFileSync(path, zstdCompressSync(raw + '{invalid JSON}\n'));
  plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.match(plan.problems.join('\n'), /Invalid JSON/);
});

test('exported deletion verifies that every owned rollout was removed after official success', async t => {
  for (const leaveExtra of [true, false]) {
    const f = renderableFixture(t), output = exportParent(t), logs = [], base = deletionOptions(f);
    const extra = join(f.home, 'sessions', `${parent}_00000000-0000-4000-8000-000000000004.jsonl`);
    writeFileSync(extra, readFileSync(join(f.home, 'sessions', `${parent}.jsonl`)));
    const { batch } = await saveBatch(f, output);
    const result = await runSessions(['delete', '--exported', batch.id, '--in', output], {
      ...base, ask: confirmPrompt, log: line => logs.push(line), cli(args) {
        if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
        for (const id of [parent, child]) {
          f.update('DELETE FROM threads WHERE id=?', id);
          rmSync(join(f.home, 'sessions', `${id}.jsonl`));
        }
        f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id=?', parent);
        if (!leaveExtra) rmSync(extra);
        return { status: 0 };
      },
    });
    assert.equal(result, leaveExtra ? 1 : 0, logs.join('\n'));
    assert.equal(logs.some(line => line.startsWith('Verified delete:')), !leaveExtra);
    if (leaveExtra) assert.match(logs.join('\n'), /descendant verification is incomplete/);
    const retry = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(retry.sessions.length, 0);
    assert.equal(!!retry.skipped[0].alreadyAbsent, !leaveExtra);
    if (leaveExtra) assert.match(retry.skipped[0].problems[0], /owned rollout files remain/);
  }
});
async function previewToken(f, args) {
  const output = [];
  assert.equal(await runSessions(['plan', ...args], { home: f.home, interactive: false, log: line => output.push(line), cli: () => assert.fail(), ask: () => assert.fail() }), 0);
  const token = output.find(line => line.startsWith('Confirmation token: '))?.slice('Confirmation token: '.length);
  assert.match(token, /^[0-9a-f]{64}$/); return token;
}

test('export tokens support non-interactive period selection and bind the destination', async t => {
  const f = renderableFixture(t), output = exportParent(t), different = exportParent(t);
  const token = await previewToken(f, ['export', '--before', '4w', '--output', output]);
  const options = { home: f.home, interactive: false, log() {}, cli: () => assert.fail(), ask: () => assert.fail() };
  assert.equal(await runSessions(['export', '--before', '4w', '--output', different, '--confirm', token], options), 1);
  assert.deepEqual(readdirSync(different), []);
  assert.equal(await runSessions(['export', '--before', '4w', '--output', output, '--confirm', token, '--after', 'review-delete'], options), 0);
  assert.equal(listBatches(output)[0].entries.length, 3);
  assert.ok(listBatches(output)[0].selection.before.endsWith('Z'));
  assert.equal((await inspectSessions(f.home)).sessions.length, 3);
});

test('four-week export followed by deletion removes eligible fork and parent in one reviewed run', async t => {
  const f = renderableFixture(t), output = exportParent(t), base = deletionOptions(f), calls = [];
  const path = join(f.home, 'sessions', `${parent}.jsonl`);
  const raw = readFileSync(path, 'utf8').replace('"history_mode":"legacy"', '"history_mode":"paginated"');
  writeFileSync(path, raw);
  const fork = join(f.home, 'sessions', `${other}.jsonl`);
  const lines = readFileSync(fork, 'utf8').trimEnd().split('\n');
  const meta = JSON.parse(lines[0]);
  meta.payload.history_base = { thread_id: parent, end_ordinal_exclusive: 2, end_byte_offset: Buffer.byteLength(raw) };
  meta.ordinal = 2;
  lines[1] = JSON.stringify({ ...JSON.parse(lines[1]), ordinal: 3 });
  lines[0] = JSON.stringify(meta);
  writeFileSync(fork, `${lines.join('\n')}\n`);
  assert.equal(await runSessions(['export', '--before', '4w', '--output', output, '--after', 'review-delete'], {
    ...base, ask: confirmPrompt, cli: args => {
      if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
      calls.push(args[1]);
      const batch = listBatches(output)[0];
      assert.ok(batch.entries.some(entry => entry.id === args[1]), 'Every deletion must have a published export');
      for (const id of args[1] === parent ? [parent, child] : [other]) {
        f.update('DELETE FROM threads WHERE id=?', id);
        rmSync(join(f.home, 'sessions', `${id}.jsonl`));
      }
      f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id=?', args[1]);
      return { status: 0 };
    },
  }), 0);
  assert.deepEqual(calls, [other, parent]);
  assert.equal((await inspectSessions(f.home)).sessions.length, 0);
  assert.equal(listBatches(output)[0].entries.length, 3);
});

test('incompletely exported forks also retain their otherwise fully exported parents', async t => {
  const f = renderableFixture(t), output = exportParent(t);
  writeFileSync(join(f.home, 'external.png'), 'uncollected fixture');
  const path = join(f.home, 'sessions', `${parent}.jsonl`);
  const raw = readFileSync(path, 'utf8').replace('"history_mode":"legacy"', '"history_mode":"paginated"');
  writeFileSync(path, raw);
  const meta = { type: 'session_meta', payload: { id: other, history_mode: 'legacy', history_base: {
    thread_id: parent, end_ordinal_exclusive: 2, end_byte_offset: Buffer.byteLength(raw),
  } } };
  writeFileSync(join(f.home, 'sessions', `${other}.jsonl`), `${JSON.stringify(meta)}\n${JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'local_image', path: join(f.home, 'external.png') }] } })}\n`);
  const { batch } = await saveBatch(f, output, ['--before', '4w']);
  const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal(plan.sessions.length, 0);
  assert.match(plan.skipped.find(group => group.root === other).problems.join('\n'), /attachment warnings/);
  assert.match(plan.skipped.find(group => group.root === parent).problems.join('\n'), new RegExp(`fork session ${other}`));
});

test('a portable export receipt deletes exactly its original family, never newly eligible sessions', async t => {
  const f = renderableFixture(t), output = exportParent(t), { batch } = await saveBatch(f, output);
  const moved = join(exportParent(t), 'relocated'); renameSync(output, moved);
  assert.equal(readBatch(moved, batch.id).digest, batch.digest);
  const selection = ['delete', '--exported', batch.id, '--in', moved];
  const token = await previewToken(f, selection), base = deletionOptions(f), calls = [];
  assert.equal(await runSessions([...selection, '--confirm', token], { ...base, interactive: false, ask: () => assert.fail(), cli: args => {
    if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
    assert.deepEqual(args, ['delete', parent, '--force']); calls.push(args[1]);
    for (const id of [parent, child]) { f.update('DELETE FROM threads WHERE id = ?', id); rmSync(join(f.home, 'sessions', `${id}.jsonl`)); }
    f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id = ?', parent);
    return { status: 0 };
  } }), 0);
  assert.deepEqual(calls, [parent]);
  assert.deepEqual((await inspectSessions(f.home)).sessions.map(row => row.id), [other]);
  const after = await planExportedDeletion(await inspectSessions(f.home), moved, batch.id);
  assert.equal(after.sessions.length, 0); assert.match(after.skipped[0].problems[0], /Already absent/);
});

test('exported deletion blocks changed content, new descendants, protections, missing files and warnings', async t => {
  for (const change of ['bytes', 'descendant', 'pin', 'missing', 'warning']) {
    const f = renderableFixture(t), output = exportParent(t);
    if (change === 'warning') writeFileSync(join(f.home, 'external.png'), 'uncollected fixture');
    if (change === 'warning') writeFileSync(join(f.home, 'sessions', `${child}.jsonl`), `${JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'local_image', path: join(f.home, 'external.png') }] } })}\n`);
    const { batch } = await saveBatch(f, output), snapshot = await inspectSessions(f.home);
    if (change === 'bytes') {
      const path = join(f.home, 'sessions', `${child}.jsonl`);
      writeFileSync(path, `${readFileSync(path, 'utf8')}${JSON.stringify({ type: 'event_msg', payload: { type: 'fixture_changed_content' } })}\n`);
    }
    if (change === 'descendant') f.update('INSERT INTO thread_spawn_edges VALUES (?, ?)', child, other);
    if (change === 'pin') f.update('UPDATE threads SET is_pinned = 1 WHERE id = ?', child);
    if (change === 'missing') rmSync(join(output, batch.entries[0].key, 'conversation.md'));
    const plan = await planExportedDeletion(change === 'bytes' ? snapshot : await inspectSessions(f.home), output, batch.id);
    assert.equal(plan.sessions.length, 0, change); assert.equal(plan.skipped.length, 1, change);
    if (change === 'bytes') assert.match(plan.skipped[0].problems[0], /content changed/);
  }
});

test('embedded media limitations permit deletion only after full raw history verification', async t => {
  for (const data of ['', 'Zh==']) {
    const f = renderableFixture(t), output = exportParent(t);
    const raw = `${JSON.stringify({ type: 'session_meta', payload: { id: child, history_mode: 'legacy' } })}\n`
      + `${JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [
        { type: 'input_image', image_url: `data:image/png;base64,${data}` },
      ] } })}\n`;
    writeFileSync(join(f.home, 'sessions', `${child}.jsonl`), raw);
    const args = ['export', '--before', '4w', '--output', output], logs = [];
    const token = await previewToken(f, args);
    assert.equal(await runSessions([...args, '--confirm', token], {
      home: f.home, interactive: false, log: text => logs.push(text),
      cli: () => assert.fail(), closed: () => assert.fail(), ask: () => assert.fail(),
    }), 3);
    assert.ok(logs.some(text => text.startsWith('Warning:') && text.includes('embedded-media')));
    assert.ok(logs.some(text => text.startsWith('Export complete:')));
    const [batch] = listBatches(output); assert.equal(batch.entries.length, 3);
    const eligible = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.equal(eligible.sessions.length, 3);
    // Raw history must still be present and fully verified despite rendering warnings.
    const childEntry = batch.entries.find(entry => entry.id === child);
    rmSync(join(output, childEntry.key, 'rollout.jsonl'));
    const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
    assert.deepEqual(plan.sessions.map(row => row.id), [other]);
    assert.equal(plan.skipped.length, 1); assert.equal(plan.skipped[0].root, parent);
    assert.match(plan.skipped[0].problems[0], /verification failed|ENOENT/);
    assert.equal(readFileSync(join(f.home, 'sessions', `${child}.jsonl`), 'utf8'), raw);
  }
});

test('absent local attachments are recorded and a reappearing file stops deletion', async t => {
  const f = renderableFixture(t), output = exportParent(t), missing = join(f.home, 'missing.png');
  const raw = `${JSON.stringify({ type: 'session_meta', payload: { id: child, history_mode: 'legacy' } })}\n`
    + `${JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'local_image', path: missing }] } })}\n`;
  writeFileSync(join(f.home, 'sessions', `${child}.jsonl`), raw);
  const { batch } = await saveBatch(f, output);
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 2);
  writeFileSync(missing, 'new fixture attachment');
  const changed = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal(changed.sessions.length, 0);
  assert.match(changed.skipped[0].problems[0], /previously absent attachment/);
});

test('CLI export failures include safe source diagnostics and never announce completion', async t => {
  const f = renderableFixture(t), output = exportParent(t), logs = [];
  const path = join(f.home, 'sessions', `${parent}.jsonl`);
  writeFileSync(path, readFileSync(path, 'utf8') + 'SYNTHETIC SECRET RECORD\n');
  const args = ['export', parent, '--output', output], token = await previewToken(f, args);
  assert.equal(await runSessions([...args, '--confirm', token], {
    home: f.home, interactive: false, log: text => logs.push(text),
    cli: () => assert.fail(), closed: () => assert.fail(), ask: () => assert.fail(),
  }), 1);
  const error = logs.find(text => text.startsWith('Error:'));
  assert.match(error, new RegExp(`session ${parent}; phase render conversation and attachments; source rollout\\.jsonl`));
  assert.match(error, /Invalid JSON in history record at line 3/);
  assert.doesNotMatch(logs.join('\n'), /SYNTHETIC SECRET RECORD/);
  assert.deepEqual(listBundles(output), []); assert.deepEqual(listBatches(output), []);
  assert.ok(logs.some(text => text.startsWith('Incomplete export retained:')));
  assert.ok(!logs.some(text => text.startsWith('Export complete:')));
});

test('history-only changes invalidate exported deletion and stale confirmation never runs the CLI delete', async t => {
  const f = renderableFixture(t), output = exportParent(t); historyFixture(f);
  const { batch } = await saveBatch(f, output);
  const args = ['delete', '--exported', batch.id, '--in', output], token = await previewToken(f, args);
  const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
  db.prepare('UPDATE thread_items SET item_json = ? WHERE thread_id = ?').run('changed', child); db.close();
  const plan = await planExportedDeletion(await inspectSessions(f.home), output, batch.id);
  assert.equal(plan.groups.length, 0); assert.match(plan.skipped[0].problems[0], /Indexed history changed/);
  const base = deletionOptions(f);
  assert.equal(await runSessions([...args, '--confirm', token], { ...base, interactive: false }), 1);
  assert.equal(await runSessions(args, { ...base, ask: () => assert.fail() }), 3);
  assert.equal((await inspectSessions(f.home)).sessions.length, 3);
});

test('exported deletion rechecks saved files immediately after confirmation', async t => {
  const f = renderableFixture(t), output = exportParent(t), { batch } = await saveBatch(f, output);
  const base = deletionOptions(f);
  assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], { ...base, ask: async prompt => {
    rmSync(join(output, batch.entries[0].key, 'rollout.jsonl'));
    return confirmPrompt(prompt);
  } }), 1);
  assert.equal((await inspectSessions(f.home)).sessions.length, 3);
});

test('receipts cannot cross Codex homes or escape their export folder', async t => {
  const f = renderableFixture(t), different = renderableFixture(t), output = exportParent(t), { batch } = await saveBatch(f, output);
  await assert.rejects(planExportedDeletion(await inspectSessions(different.home), output, batch.id), /different Codex home/);
  assert.throws(() => readBatch(output, '../other'), /not a path/);
  const path = join(output, 'batches', `${batch.id}.json`);
  const receipt = JSON.parse(readFileSync(path, 'utf8')); receipt.entries[0].key = 'changed'; writeFileSync(path, JSON.stringify(receipt));
  assert.throws(() => readBatch(output, batch.id), /Invalid or incomplete/);
});

test('interactive export defaults to keeping originals and can hand off to a cancellable deletion review', async t => {
  for (const review of [false, true]) {
    const f = renderableFixture(t), output = exportParent(t), base = deletionOptions(f), prompts = [];
    assert.equal(await runSessions(['export', parent, '--output', output], { ...base, ask: async prompt => {
      prompts.push(prompt);
      if (prompt.startsWith('Type EXPORT')) return confirmPrompt(prompt);
      if (prompt.startsWith('Next:')) return review ? '2' : '';
      if (review && prompt.startsWith('Type DELETE')) return '';
      assert.fail('Unexpected prompt');
    } }), 0);
    assert.equal(prompts.some(prompt => prompt.startsWith('Type DELETE')), review);
    assert.equal((await inspectSessions(f.home)).sessions.length, 3);
  }
});

test('batch and confirmation arguments never silently combine with another selector', () => {
  for (const args of [ ['delete', parent, '--exported', 'batch'], ['delete', '--before', '4w', '--exported', 'batch'],
    ['delete', '--in', 'fixture'], ['delete', '--exported', '--confirm', 'a'.repeat(64)],
    ['export', parent, '--after', 'delete'], ['plan', 'delete', '--confirm', 'a'.repeat(64)], ['config', '--output', '--confirm'] ]) assert.throws(() => parseSessionArgs(args));
});

test('export batch selection is interactive, cancellable, and does not inspect unrelated saved bodies', async t => {
  const f = renderableFixture(t), output = exportParent(t), { batch } = await saveBatch(f, output);
  const unrelated = join(output, 'unrelated'); mkdirSync(unrelated); writeFileSync(join(unrelated, 'manifest.json'), 'not json');
  assert.equal((await planExportedDeletion(await inspectSessions(f.home), output, batch.id)).sessions.length, 2);
  const base = deletionOptions(f), prompts = [];
  assert.equal(await runSessions(['delete', '--exported', '--in', output], { ...base, ask: async prompt => {
    prompts.push(prompt); return prompt.startsWith('Export batch number') ? '1' : '';
  } }), 0);
  assert.ok(prompts.some(prompt => prompt.startsWith('Type DELETE')));
  assert.equal(await runSessions(['delete', '--exported', '--in', output], { ...base, interactive: false, ask: () => assert.fail() }), 1);
});

test('batch deletion stops when a remaining family history changes after the first verified deletion', async t => {
  const f = renderableFixture(t), output = exportParent(t); historyFixture(f);
  const { batch } = await saveBatch(f, output, ['--before', '4w']), base = deletionOptions(f), calls = [];
  const args = ['delete', '--exported', batch.id, '--in', output], token = await previewToken(f, args);
  assert.equal(await runSessions([...args, '--confirm', token], { ...base, interactive: false, ask: () => assert.fail(), cli: args => {
    if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
    assert.deepEqual(args, ['delete', parent, '--force']); calls.push(args[1]);
    for (const id of [parent, child]) { f.update('DELETE FROM threads WHERE id = ?', id); rmSync(join(f.home, 'sessions', `${id}.jsonl`)); }
    f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id = ?', parent);
    const db = new DatabaseSync(join(f.home, 'thread_history_1.sqlite'));
    for (const table of HISTORY_TABLES) for (const id of [parent, child]) db.prepare(`DELETE FROM ${table} WHERE thread_id=?`).run(id);
    db.prepare('UPDATE thread_items SET item_json = ? WHERE thread_id = ?').run('changed remaining history', other); db.close();
    return { status: 0 };
  } }), 1);
  assert.deepEqual(calls, [parent]);
  assert.deepEqual((await inspectSessions(f.home)).sessions.map(row => row.id), [other]);
});

test('verified deletion schedules the sidebar scan, including before a later family fails', async t => {
  for (const mode of ['complete', 'later-failure', 'unknown-cache']) {
    const f = fixture(t), base = deletionOptions(f), output = [];
    mkdirSync(join(f.home, 'sqlite'));
    const db = new DatabaseSync(join(f.home, 'sqlite', 'codex-dev.db'));
    db.exec(`CREATE TABLE automations (target_thread_id TEXT);
      CREATE TABLE automation_runs (thread_id TEXT); CREATE TABLE inbox_items (thread_id TEXT);
      CREATE TABLE local_thread_catalog_hosts (host_id TEXT PRIMARY KEY, host_kind TEXT);
      CREATE TABLE local_thread_catalog_sync_state (host_id TEXT PRIMARY KEY, watermark_updated_at INTEGER, initial_build_complete INTEGER, observation_sequence INTEGER, last_full_reconciled_at INTEGER);
      CREATE TABLE local_thread_catalog_scan_checkpoints (host_id TEXT PRIMARY KEY, checkpoint TEXT, failed_at INTEGER);
      INSERT INTO local_thread_catalog_hosts VALUES ('local', 'local');
      INSERT INTO local_thread_catalog_sync_state VALUES ('local', 123, 1, 5, 456);`);
    if (mode === 'unknown-cache') db.exec('ALTER TABLE local_thread_catalog_sync_state ADD COLUMN unknown TEXT');
    db.close();
    let mutations = 0;
    const status = await runSessions(['delete', '--before', '2026-07-01'], { ...base, ask: confirmPrompt, log: s => output.push(s), cli: args => {
      if (args[0] === '--version' || args.at(-1) === '--help') return base.cli(args);
      if (++mutations === 2 && mode === 'later-failure') return { status: 1 };
      for (const id of args[1] === parent ? [parent, child] : [other]) {
        f.update('DELETE FROM threads WHERE id=?', id);
        rmSync(join(f.home, 'sessions', `${id}.jsonl`));
      }
      f.update('DELETE FROM thread_spawn_edges WHERE parent_thread_id=?', args[1]);
      return { status: 0 };
    } });
    assert.equal(status, mode === 'complete' ? 0 : mode === 'unknown-cache' ? 3 : 1);
    assert.match(output.join('\n'), /Verified delete/);
    if (mode === 'unknown-cache') {
      assert.match(output.join('\n'), /deletion was verified, but Unsupported sidebar cache/);
      assert.equal(existsSync(join(f.home, 'backups')), false);
    } else {
      assert.equal((await inspectSidebarRefresh(f.home)).pending, true);
      assert.equal(readdirSync(join(f.home, 'backups', 'sidebar-refresh')).length, 1);
    }
  }
});

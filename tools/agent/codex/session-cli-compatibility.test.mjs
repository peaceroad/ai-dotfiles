// Opt-in: invokes the installed official CLI only in disposable synthetic homes.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, utimesSync, rmSync, cpSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import * as productionRuntime from './manage-codex-sessions.mjs';
import { supportsZstdRuntime, rolloutChunks } from './session-rollout-io.mjs';
import { DatabaseSync } from 'node:sqlite';
import { createInterface } from 'node:readline';
import { zstdCompressSync } from 'node:zlib';
import { paginatedTurn, encodeTurn } from './fixtures/paginated-turn.mjs';
import { compactedTurn } from './fixtures/compacted-turn.mjs';
import { developmentTurn } from './fixtures/development-turn.mjs';
import { persistedTurn } from './fixtures/persisted-turn.mjs';
import { compatibilityTurn } from './fixtures/compatibility-turn.mjs';
import { currentTurn, desktopTurn, messageEnvironmentTurn, sessionStateFixture } from './fixtures/session-state.mjs';
import { dynamicToolsFixture } from './fixtures/dynamic-tools.mjs';
import { attachmentMetadataFixture } from './fixtures/attachment-metadata.mjs';
import { rolloutImagesFixture } from './fixtures/rollout-images.mjs';
import { boardFixture } from './fixtures/message-board.mjs';
import { listBundles, verifyBundle } from './session-export-storage.mjs';

// Windows can briefly retain WAL handles after the last subprocess exits.
const removeTestHome = root => rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });

// Candidate admission is confined to a disposable copy used by this opt-in test.
// No production command honors this environment variable or weakens its guard.
let runtime = productionRuntime;
const candidate = process.env.AGENT_TEST_CODEX_CANDIDATE;
if (candidate) {
  assert.equal(process.env.AGENT_TEST_CODEX_COMPAT, '1');
  assert.equal(candidate, '0.180.0', 'Review the candidate source before changing this test allowlist');
  const root = mkdtempSync(join(tmpdir(), 'agent-candidate-runtime-'));
  after(() => removeTestHome(root));
  cpSync(fileURLToPath(new URL('.', import.meta.url)), root, { recursive: true });
  const path = join(root, 'manage-codex-sessions.mjs');
  const source = readFileSync(path, 'utf8');
  const declaration = /const CLI_PROFILES = Object\.freeze\(\{/g;
  assert.equal([...source.matchAll(declaration)].length, 1);
  if (!productionRuntime.MAINTENANCE_CLI_VERSIONS.includes(candidate)) {
    writeFileSync(path, source.replace(declaration, match => `${match}\n  '${candidate}': { migration: 64, overrides: [...featureOverrides, '--disable', 'rollout_image_blobs'] },`));
  }
  runtime = await import(pathToFileURL(path));
}
const { MAINTENANCE_CLI_VERSIONS, runOfficialCodex, inspectSessions, exportSessions, selectPlan, parseSessionArgs, runSessions } = runtime;

const hasMigration64 = version => ['codex-cli 0.177.3', 'codex-cli 0.180.0'].includes(version);

function indexSyntheticThread(home, path, id) {
  const db = new DatabaseSync(join(home, 'state_5.sqlite'));
  try {
    const values = { id, rollout_path: path, created_at: 946684800, updated_at: 946684800,
      source: 'cli', model_provider: 'openai', cwd: home, title: 'Synthetic fixture',
      sandbox_policy: '"read-only"', approval_mode: 'never', history_mode: 'legacy' };
    for (const column of db.prepare('PRAGMA table_info(threads)').all()) {
      if (column.notnull && column.dflt_value === null && !(column.name in values)) {
        assert.match(column.name, /^[a-z_]+$/);
        values[column.name] = /INT|REAL/.test(column.type) ? 0 : '';
      }
    }
    const names = Object.keys(values);
    db.prepare(`INSERT OR REPLACE INTO threads (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`).run(...Object.values(values));
  } finally { db.close(); }
}

test('official maintenance startup overrides suppress synthetic history rewrites', {
  skip: process.platform !== 'win32' || process.env.AGENT_TEST_CODEX_COMPAT !== '1',
}, async t => {
  assert.ok(!process.env.CODEX_EXEC_SERVER_URL, 'Run this fixture in a local environment');
  assert.ok(!process.env.CODEX_SQLITE_HOME, 'The fixture must not use an external database');
  const root = mkdtempSync(join(tmpdir(), 'agent-cli-compat-'));
  t.after(() => removeTestHome(root));
  const version = runOfficialCodex(['--version'], root).stdout?.trim();
  assert.ok(MAINTENANCE_CLI_VERSIONS.some(candidate => version === `codex-cli ${candidate}`), 'Review and register the candidate startup profile before acceptance testing');
  if (candidate) assert.equal(version, 'codex-cli ' + candidate);
  t.diagnostic(`Official CLI under test: ${version}`);
  const id = '00000000-0000-4000-8000-000000000101';
  const missing = '00000000-0000-4000-8000-000000000199';
  for (const action of ['delete', 'archive']) for (const feature of ['local_thread_store_compression', 'background_paginated_rollout_migration']) {
    for (const suppressed of [false, true]) {
      const home = join(root, `${action}-${feature}-${suppressed}`);
      mkdirSync(join(home, 'sessions'), { recursive: true });
      const config = '[features]\nlocal_thread_store_compression = true\nbackground_paginated_rollout_migration = true\n';
      writeFileSync(join(home, 'config.toml'), config);
      const path = join(home, 'sessions', `rollout-2000-01-01T00-00-00-${id}.jsonl`);
      const timestamp = '2000-01-01T00:00:00Z';
      const raw = [{ timestamp, type: 'session_meta', payload: { id, session_id: id, timestamp, cwd: home,
        originator: 'fixture', cli_version: '0.159.2', source: 'cli', history_mode: 'legacy', model_provider: 'openai' } },
        { timestamp, type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Synthetic fixture' }] } },
      ].map(value => JSON.stringify(value) + '\n').join('');
      writeFileSync(path, raw); utimesSync(path, new Date(timestamp), new Date(timestamp));
      const args = [action, missing, ...(action === 'delete' ? ['--force'] : [])];
      // Initialize the official schema with workers disabled, then index only this fixture.
      assert.equal(runOfficialCodex(args, home, spawnSync, version).status, 1);
      indexSyntheticThread(home, path, id);
      if (feature === 'background_paginated_rollout_migration') {
        // The short-lived delete/archive error can exit before migration's first await.
        // Keep an isolated app-server alive to exercise that worker without
        // relying on a reusable daemon for the disposable fixture.
        const serverArgs = suppressed ? [...runtime.maintenanceStartupArgs(version), 'app-server']
          : ['--no-daemon', '-c', 'features.local_thread_store_compression=false',
            '-c', 'features.background_paginated_rollout_migration=true', 'app-server'];
        const server = runOfficialCodex(serverArgs, home, spawn);
        const reader = createInterface({ input: server.stdout });
        const initialized = new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Startup control initialization timed out.')), 30000);
          reader.on('line', line => {
            let message;
            try { message = JSON.parse(line); } catch { return; }
            if (message.id !== 1) return;
            clearTimeout(timer);
            if (message.result) resolve();
            else reject(new Error('Startup control failed to initialize.'));
          });
          reader.once('close', () => { clearTimeout(timer); reject(new Error('Startup control closed before initialization.')); });
        });
        server.stderr.resume();
        const closed = new Promise((resolve, reject) => { server.once('error', reject); server.once('close', resolve); });
        try {
          server.stdin.write(JSON.stringify({ id: 1, method: 'initialize', params: { clientInfo: { name: 'fixture', version: '1' } } }) + '\n');
          await initialized;
          server.stdin.write(JSON.stringify({ method: 'initialized' }) + '\n');
          for (let i = 0; i < 30; i++) {
            await delay(200);
            if (!suppressed && JSON.parse(readFileSync(path, 'utf8').split('\n')[0]).payload.history_mode === 'paginated') break;
          }
        } finally { reader.close(); server.stdin.end(); assert.equal(await closed, 0); }
      }
      let result;
      if (suppressed) result = runOfficialCodex(args, home, spawnSync, version);
      else {
        // One feature enabled per positive control, so both workers are observable separately.
        const other = feature === 'local_thread_store_compression' ? 'background_paginated_rollout_migration' : 'local_thread_store_compression';
        result = runOfficialCodex(['--no-daemon', '-c', `features.${other}=false`, ...args], home);
      }
      assert.equal(result.error, undefined);
      assert.equal(result.status, 1, 'The synthetic target must remain nonexistent');
      assert.equal(readFileSync(join(home, 'config.toml'), 'utf8'), config, 'Overrides must not persist');
      if (suppressed) {
        assert.equal(existsSync(`${path}.zst`), false);
        assert.equal(readFileSync(path, 'utf8'), raw, 'Suppressed startup must preserve every source byte');
      } else if (feature === 'local_thread_store_compression') {
        assert.equal(existsSync(`${path}.zst`), true, 'Positive control must actually compress');
        assert.equal(existsSync(path), false);
        // Independent encoder: the installed official Codex worker produced this
        // frame from known synthetic bytes, not Node's own compression routine.
        const chunks = [];
        for await (const chunk of rolloutChunks(`${path}.zst`)) chunks.push(chunk);
        assert.equal(Buffer.concat(chunks).toString('utf8'), raw);
        if (action === 'delete') {
          const output = join(root, 'compressed-export'); mkdirSync(output);
          const snapshot = await inspectSessions(home);
          assert.deepEqual(snapshot.issues, []);
          const exported = await exportSessions(snapshot, selectPlan(snapshot, parseSessionArgs(['export', id])), output, { log() {} });
          const logs = [];
          const status = await runSessions(['delete', '--exported', exported.batch.id, '--in', output], {
            home, interactive: true, log: text => logs.push(text),
            // Only this disposable home is affected. The live app uses a different home.
            closed() {}, ask: async prompt => /^Type (.+) to /.exec(prompt)?.[1] ?? '',
          });
          assert.equal(status, 0, logs.join('\n'));
          assert.equal(existsSync(`${path}.zst`), false, 'Official deletion must remove compressed physical bytes');
          assert.equal((await inspectSessions(home)).sessions.length, 0);
        }
      } else {
        assert.equal(JSON.parse(readFileSync(path, 'utf8').split('\n')[0]).payload.history_mode, 'paginated', 'Positive control must actually migrate');
      }
    }
  }
});

const projectionOptions = {
  skip: process.platform !== 'win32' || process.env.AGENT_TEST_CODEX_COMPAT !== '1' || !supportsZstdRuntime(),
};
test('official projection reads reviewed paginated fixtures before verified export and deletion',
  projectionOptions, t => verifyProjections(t, false));
test('official projection preserves message origins and classified function outputs',
  projectionOptions, t => verifyProjections(t, true));

async function verifyProjections(t, withOrigins) {
  assert.ok(!process.env.CODEX_EXEC_SERVER_URL && !process.env.CODEX_SQLITE_HOME);
  const root = mkdtempSync(join(tmpdir(), 'agent-paginated-compat-'));
  t.after(() => removeTestHome(root));
  const version = runOfficialCodex(['--version'], root).stdout?.trim();
  assert.ok(MAINTENANCE_CLI_VERSIONS.some(candidate => version === `codex-cli ${candidate}`), 'Review and register the candidate startup profile before acceptance testing');
  t.diagnostic(`Official CLI under test: ${version}`);
  const id = '00000000-0000-4000-8000-000000000101', missing = '00000000-0000-4000-8000-000000000199';
  if (withOrigins && version !== 'codex-cli 0.180.0') return t.skip('Requires message environment support.');
  const fixtures = withOrigins ? [currentTurn] : [paginatedTurn, compactedTurn, developmentTurn, persistedTurn,
    ...(hasMigration64(version) ? [currentTurn] : []),
    ...(version === 'codex-cli 0.162.1' || hasMigration64(version) ? [compatibilityTurn] : [])];
  for (const makeTurn of fixtures) for (const compressed of [false, true]) {
    const variant = `${makeTurn.name}-${compressed ? 'zstd' : 'plain'}`;
    const home = join(root, variant), output = join(root, `saved-${variant}`);
    mkdirSync(join(home, 'sessions'), { recursive: true }); mkdirSync(output);
    assert.equal(runOfficialCodex(['delete', missing, '--force'], home, spawnSync, version).status, 1);
    const plain = join(home, 'sessions', `rollout-2000-01-01T00-00-00-${id}.jsonl`), path = `${plain}${compressed ? '.zst' : ''}`;
    // Let the official migration build both the paginated file and its projection.
    // An empty manually created projection is not a valid paginated fixture.
    const records = withOrigins ? desktopTurn(id, home) : makeTurn(id, home);
    if (makeTurn === currentTurn) {
      // A replay warning describes projection. Check the rollout and the
      // projected turn independently, then verify export preserves all bytes.
      const orphan = structuredClone(records.find(r => r.payload.item?.type === 'CommandExecution'));
      orphan.payload.turn_id = 'missing-turn';
      orphan.payload.item.id = 'unmatched-command';
      records.splice(-1, 0, orphan);
    }
    records[0].payload.history_mode = 'legacy';
    for (const record of records) delete record.ordinal;
    writeFileSync(plain, encodeTurn(records)); indexSyntheticThread(home, plain, id);
    const server = runOfficialCodex(['--no-daemon', '-c', 'features.local_thread_store_compression=false',
      '-c', 'features.background_paginated_rollout_migration=true', 'app-server'], home, spawn);
    let stderr = '';
    server.stderr.on('data', data => { stderr = (stderr + data).slice(-4000); });
    const closed = new Promise((resolve, reject) => { server.once('error', reject); server.once('close', resolve); });
    const reader = createInterface({ input: server.stdout }), pending = new Map();
    reader.on('line', line => {
      let message; try { message = JSON.parse(line); } catch { return; }
      pending.get(message.id)?.(message);
    });
    let next = 0;
    const request = (method, params) => new Promise((resolve, reject) => {
      const id = ++next;
      // initialize includes the PowerShell launcher and server cold start. Other
      // RPCs keep the shorter deadline; this is compatibility, not a startup benchmark.
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Fixture RPC timed out: ${variant} ${method}; ${stderr}`)); }, method === 'initialize' ? 30000 : 10000);
      pending.set(id, message => { clearTimeout(timer); pending.delete(id); message.error ? reject(new Error(`${variant} ${method}: ${JSON.stringify(message.error)}`)) : resolve(message.result); });
      server.stdin.write(JSON.stringify({ id, method, params }) + '\n');
    });
    try {
      await request('initialize', { clientInfo: { name: 'fixture', version: '1' }, capabilities: { experimentalApi: true } });
      server.stdin.write(JSON.stringify({ method: 'initialized' }) + '\n');
      // The file rewrite precedes the metadata commit. Official list_turns gates
      // on state DB history_mode, so wait for both instead of racing migration.
      const metadata = new DatabaseSync(join(home, 'state_5.sqlite'), { readOnly: true });
      try {
        const mode = metadata.prepare('SELECT history_mode FROM threads WHERE id=?');
        let ready = false;
        for (let i = 0; i < 30; i++) {
          if (JSON.parse(readFileSync(plain, 'utf8').split('\n')[0]).payload.history_mode === 'paginated'
            && mode.get(id)?.history_mode === 'paginated') { ready = true; break; }
          await delay(200);
        }
        assert.ok(ready, `${variant}: official migration did not finish its file and metadata updates; ${stderr}`);
      } finally { metadata.close(); }
      if (makeTurn === currentTurn) {
        const migrated = readFileSync(plain, 'utf8').trim().split('\n').map(JSON.parse);
        if (withOrigins) {
          for (const type of ['message', 'agent_message', 'raw_response_completed']) {
            const payload = rows => rows.find(r => r.payload.type === type)?.payload;
            assert.ok(payload(records));
            assert.deepEqual(payload(migrated), payload(records), 'Official migration must preserve ' + type);
          }
          for (const field of ['replacement_history', 'guardian_history']) {
            const first = rows => rows.find(r => r.type === 'compacted')?.payload[field]?.[0];
            assert.deepEqual(first(migrated), first(records), 'Official migration must preserve ' + field);
          }
          for (const type of ['AgentMessage', 'FunctionCallOutput']) {
            const item = rows => rows.find(r => r.payload.item?.type === type)?.payload.item;
            assert.deepEqual(item(migrated), item(records), 'Official migration must preserve ' + type);
          }
        }
        assert.equal(migrated[0].payload.account_scoped, true);
        assert.equal(migrated[0].payload.dynamic_tools[0].outputSchema.type, 'object');
        assert.ok(migrated.some(r => r.payload.item?.id === 'unmatched-command'));
        assert.equal(migrated.find(r => r.type === 'dynamic_tools_updated').payload.tools.length, 1);
        assert.equal(migrated.find(r => r.metadata?.history_sequence === 1).metadata.retain_in_children, true);
        assert.equal(migrated.find(r => r.payload.id === 'fc_test1').payload.id_allocation.ordinal, 0);
        assert.deepEqual(migrated.find(r => r.type === 'turn_context').payload.direct_only_tool_namespaces, ['fixture']);
        assert.equal(migrated.find(r => r.payload.type === 'task_started').payload.client_turn_id, 'fixture-client');
        assert.equal(migrated.find(r => r.payload.item?.type === 'AgentMessage').payload.content_token_count, 3);
      }
      if (makeTurn === compatibilityTurn) {
        const migrated = readFileSync(plain, 'utf8').trim().split('\n').map(JSON.parse);
        const started = migrated.find(r => r.payload.type === 'task_started');
        assert.deepEqual(started.payload.turn_attribution, records.find(r => r.payload.type === 'task_started').payload.turn_attribution);
        assert.ok(migrated.some(r => r.payload.rate_limits?.plan_type === 'prolite'));
        assert.ok(migrated.some(r => r.metadata?.guardian_review_ids?.includes('synthetic-review')));
        assert.deepEqual(migrated.find(r => r.type === 'compacted').payload.resume_metadata.turn_attribution, started.payload.turn_attribution);
        assert.deepEqual(migrated.find(r => r.payload.type === 'task_complete').payload.error, records.at(-1).payload.error);
      }
      if (makeTurn === persistedTurn) {
        const migrated = readFileSync(plain, 'utf8').trim().split('\n').map(line => JSON.parse(line));
        for (const original of records.filter(record => ['realtime_item', 'security_risk_score'].includes(record.type)
          || record.type === 'response_item' && ['agent_message', 'local_shell_call', 'web_search_call', 'image_generation_call', 'configuration_update'].includes(record.payload.type))) {
          const decoded = migrated.find(record => record.type === original.type && record.payload.type === original.payload.type
            && record.payload.id === original.payload.id);
          assert.ok(decoded, `Official migration must retain ${original.payload.type ?? original.type}`);
          for (const [key, value] of Object.entries(original.payload)) assert.deepEqual(decoded.payload[key], value, `${original.type}.${key}`);
        }
        const timeline = await request('thread/timeline/list', { threadId: id, limit: 100 });
        assert.equal(timeline.data.filter(entry => entry.type === 'realtime').length, 7);
      }
      const page = await request('thread/turns/list', { threadId: id, itemsView: 'full', limit: 10 });
      assert.equal(page.data.length, 1, 'Official typed projection must recover the synthetic turn');
      const items = page.data[0].items;
      if (makeTurn === currentTurn) assert.equal(items.some(item => item.id === 'unmatched-command'), false);
      for (const type of ['userMessage', 'agentMessage', 'commandExecution']) assert.ok(items.some(item => item.type === type), `Missing projected ${type}`);
      if (makeTurn !== paginatedTurn && makeTurn !== currentTurn) for (const type of ['mcpToolCall', 'sleep', 'webSearch', 'imageGeneration', 'contextCompaction']) {
        assert.ok(items.some(item => item.type === type), `Missing projected ${type}`);
      }
      if (makeTurn === developmentTurn) for (const type of ['fileChange', 'enteredReviewMode', 'exitedReviewMode', 'collabAgentToolCall', 'subAgentActivity', 'imageView']) {
        assert.ok(items.some(item => item.type === type), `Missing projected ${type}`);
      }
    } finally { reader.close(); server.stdin.end(); await closed; }
    if (compressed) { writeFileSync(path, zstdCompressSync(readFileSync(plain))); rmSync(plain); }
    const bytes = readFileSync(path);
    if (makeTurn === persistedTurn) attachmentMetadataFixture(home).put(id);
    let dynamicTools, state;
    if (makeTurn === compatibilityTurn || makeTurn === currentTurn) {
      dynamicTools = dynamicToolsFixture(home);
      indexSyntheticThread(home, join(home, 'sessions', `${missing}.jsonl`), missing);
      writeFileSync(join(home, 'sessions', `${missing}.jsonl`), encodeTurn(paginatedTurn(missing, home)));
      dynamicTools.put(id); dynamicTools.put(missing);
      if (makeTurn === currentTurn) {
        state = sessionStateFixture(home, { initialize: false });
        state.put(id); state.put(missing);
      }
    }
    let board;
    const boardTables = ['channels', 'posts', 'subscriptions', 'subscription_opt_outs'];
    if (makeTurn === developmentTurn) {
      // Exercise both upgrade-on-delete and a board already opened by the new writer.
      const templates = hasMigration64(version) && compressed;
      board = boardFixture(home, { templates });
      if (templates) boardTables.push('board_templates');
      for (const table of boardTables) {
        board.put(table, id); board.put(table, missing, 'Unrelated synthetic board');
      }
      if (templates) board.run('UPDATE channels SET description=? WHERE board=?', 'Synthetic description', id);
    }
    const snapshot = await inspectSessions(home);
    const exportLogs = [];
    const exported = await exportSessions(snapshot, selectPlan(snapshot, parseSessionArgs(['export', id])), output, { log: line => exportLogs.push(line) });
    assert.equal(exported.partial, withOrigins, `${variant}: ${exportLogs.join('\n')} ${JSON.stringify(listBundles(output).map(bundle => bundle.manifest.coverage))}`);
    assert.deepEqual(readFileSync(path), bytes, 'Export must preserve original rollout bytes');
    if (makeTurn === currentTurn) {
      const [bundle] = listBundles(output);
      const retained = bundle.manifest.sourceArtifacts.find(a => a.threadId === id).retainedFile;
      assert.deepEqual(readFileSync(join(bundle.folder, retained)), bytes);
      if (withOrigins) {
        assert.equal(bundle.manifest.coverage.lineage.status, 'verified');
        assert.deepEqual(bundle.manifest.warnings.map(w => w.reason), ['multiple-record-representations']);
        const view = readFileSync(join(bundle.folder, 'conversation.md'), 'utf8');
        assert.match(view, /Synthetic desktop reply/);
        assert.doesNotMatch(view, /Synthetic dispatch/);
      }
    }
    if (state) {
      const [bundle] = listBundles(output);
      await verifyBundle(bundle);
      assert.equal(bundle.manifest.files.find(file => file.file === 'session-state.jsonl').records, 3);
    }
    if (board) {
      const [bundle] = listBundles(output);
      await verifyBundle(bundle);
      assert.equal(bundle.manifest.files.find(file => file.file === 'message-board.jsonl').records, boardTables.length);
    }
    const logs = [];
    assert.equal(await runSessions(['delete', '--exported', exported.batch.id, '--in', output], {
      home, interactive: true, log: line => logs.push(line), closed() {}, ask: async prompt => /^Type (.+) to /.exec(prompt)?.[1] ?? '',
    }), 0, logs.join('\n'));
    assert.equal(existsSync(path), false);
    assert.equal((await inspectSessions(home)).sessions.length, dynamicTools ? 1 : 0);
    if (state) {
      assert.deepEqual(state.counts(id), [0, 0, 0]);
      assert.deepEqual(state.counts(missing), [1, 1, 1]);
    }
    if (dynamicTools) {
      const db = new DatabaseSync(join(home, 'state_5.sqlite'), { readOnly: true });
      try {
        assert.equal(db.prepare('SELECT count(*) AS n FROM thread_dynamic_tools WHERE thread_id=?').get(id).n, 0);
        assert.equal(db.prepare('SELECT count(*) AS n FROM thread_dynamic_tools WHERE thread_id=?').get(missing).n, 1);
      } finally { db.close(); }
    }
    if (board) {
      const db = new DatabaseSync(board.path, { readOnly: true });
      try {
        for (const table of boardTables) {
          assert.equal(db.prepare(`SELECT count(*) AS n FROM ${table} WHERE board=?`).get(id).n, 0);
          assert.equal(db.prepare(`SELECT count(*) AS n FROM ${table} WHERE board=?`).get(missing).n, 1);
        }
        assert.equal(db.prepare('SELECT count(*) AS n FROM deleted_boards WHERE board=?').get(id).n, 1);
      } finally { db.close(); }
    }
  }
}

test('official deletion respects attached forks without a history base and deletes child first', {
  skip: process.platform !== 'win32' || process.env.AGENT_TEST_CODEX_COMPAT !== '1',
}, async t => {
  assert.ok(!process.env.CODEX_EXEC_SERVER_URL && !process.env.CODEX_SQLITE_HOME);
  const root = mkdtempSync(join(tmpdir(), 'agent-attached-compat-'));
  t.after(() => removeTestHome(root));
  const home = join(root, 'home'), output = join(root, 'exports');
  mkdirSync(join(home, 'sessions'), { recursive: true }); mkdirSync(output);
  const version = runOfficialCodex(['--version'], home).stdout?.trim();
  if (!hasMigration64(version)) return t.skip('Requires the reviewed attached-thread schema.');
  const parent = '00000000-0000-4000-8000-000000000101', child = '00000000-0000-4000-8000-000000000102';
  assert.equal(runOfficialCodex(['delete', parent, '--force'], home, spawnSync, version).status, 1);
  for (const id of [parent, child]) {
    const path = join(home, 'sessions', `rollout-2000-01-01T00-00-00-${id}.jsonl`);
    const records = currentTurn(id, home);
    for (const record of records) delete record.ordinal;
    records[0].payload.history_mode = 'legacy';
    if (id === child) Object.assign(records[0].payload, { attached_thread: true, forked_from_id: parent });
    writeFileSync(path, encodeTurn(records)); indexSyntheticThread(home, path, id);
  }
  const db = new DatabaseSync(join(home, 'state_5.sqlite'));
  try { db.prepare('UPDATE threads SET attached_thread_parent_id=? WHERE id=?').run(parent, child); }
  finally { db.close(); }
  const initial = await inspectSessions(home);
  const originals = initial.sessions.map(row => [row.path, readFileSync(row.path)]);
  // The real CLI must reject parent-only deletion before any cleanup.
  const rejected = runOfficialCodex(['delete', parent, '--force'], home, spawnSync, version);
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /failed to delete session/i);
  for (const [path, bytes] of originals) assert.deepEqual(readFileSync(path), bytes);
  // The first delete upgrades an old board DB. The second owner's saved rows
  // must still compare byte-for-byte, including any new templates.
  const board = boardFixture(home);
  board.put('channels', parent); board.put('channels', child);
  const snapshot = await inspectSessions(home);
  assert.equal(snapshot.sessions.length, 2);
  const selection = selectPlan(snapshot, parseSessionArgs(['export', '--before', '2020-01-01']));
  const { batch } = await exportSessions(snapshot, selection, output, { log() {} });
  const logs = [];
  assert.equal(await runSessions(['delete', '--exported', batch.id, '--in', output], {
    home, interactive: true, log: line => logs.push(line), closed() {},
    ask: async prompt => /^Type (.+) to /.exec(prompt)?.[1] ?? '',
  }), 0, logs.join('\n'));
  assert.deepEqual(logs.filter(line => line.startsWith('Verified delete:')), [child, parent].map(id => 'Verified delete: ' + id));
  assert.equal((await inspectSessions(home)).sessions.length, 0);
  const afterDelete = new DatabaseSync(board.path, { readOnly: true });
  try {
    assert.equal(afterDelete.prepare('SELECT count(*) AS n FROM board_templates').get().n, 0);
    assert.equal(afterDelete.prepare('SELECT count(*) AS n FROM channels').get().n, 0);
    assert.equal(afterDelete.prepare('SELECT count(*) AS n FROM deleted_boards').get().n, 2);
  } finally { afterDelete.close(); }
});

test('official image cleanup removes the last owner even when new blob writes are disabled', {
  skip: process.platform !== 'win32' || process.env.AGENT_TEST_CODEX_COMPAT !== '1',
}, async t => {
  assert.ok(!process.env.CODEX_EXEC_SERVER_URL && !process.env.CODEX_SQLITE_HOME);
  const root = mkdtempSync(join(tmpdir(), 'agent-image-compat-'));
  t.after(() => removeTestHome(root));
  const home = join(root, 'home'), output = join(root, 'exports');
  mkdirSync(join(home, 'sessions'), { recursive: true }); mkdirSync(output);
  const version = runOfficialCodex(['--version'], home).stdout?.trim();
  if (version !== 'codex-cli 0.180.0') return t.skip('Requires the reviewed image store.');
  const first = '00000000-0000-4000-8000-000000000101', second = '00000000-0000-4000-8000-000000000102';
  assert.equal(runOfficialCodex(['delete', first, '--force'], home, spawnSync, version).status, 1);
  // The official private store requires protected, user-only ACLs on both
  // objects. Create them new inside this fixture. Never change existing ACLs.
  const created = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', `
    $ErrorActionPreference = 'Stop'
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    $dir = [IO.DirectoryInfo]::new((Join-Path (Get-Location) 'rollout-images'))
    if ($dir.Exists) { throw 'Expected a fresh synthetic image directory' }
    $acl = [Security.AccessControl.DirectorySecurity]::new()
    $acl.SetSecurityDescriptorSddlForm("O:$($sid)D:P(A;OICI;FA;;;$sid)")
    [IO.FileSystemAclExtensions]::Create($dir, $acl)
    $file = [IO.FileInfo]::new((Join-Path $dir.FullName 'images_1.sqlite'))
    $acl = [Security.AccessControl.FileSecurity]::new()
    $acl.SetSecurityDescriptorSddlForm("O:$($sid)D:P(A;;FA;;;$sid)")
    [IO.FileSystemAclExtensions]::Create($file, 'CreateNew', 'Read,Write', 'None', 4096, 'None', $acl).Dispose()
  `], { cwd: home, encoding: 'utf8', windowsHide: true });
  assert.equal(created.status, 0, created.stderr);
  const images = rolloutImagesFixture(home);
  const seed = id => {
    const path = join(home, 'sessions', `rollout-2000-01-01T00-00-00-${id}.jsonl`);
    const records = messageEnvironmentTurn(id, home);
    records[0].payload.history_mode = 'legacy';
    for (const record of records) delete record.ordinal;
    writeFileSync(path, encodeTurn(records)); indexSyntheticThread(home, path, id);
    return { path, records };
  };
  for (const id of [first, second]) {
    seed(id);
    images.put(id);
  }
  const snapshot = await inspectSessions(home);
  const exported = await exportSessions(snapshot, selectPlan(snapshot, parseSessionArgs(['export', first])), output, { log() {} });
  assert.equal(exported.partial, true);
  await verifyBundle(listBundles(output)[0]);
  const plan = await runtime.planExportedDeletion(snapshot, output, exported.batch.id);
  assert.equal(plan.groups.length, 0);
  assert.match(plan.skipped[0].problems.join(' '), /rollout image/i);
  // Archive moves the rollout without releasing either owner's image.
  const logs = [];
  assert.equal(await runSessions(['archive', first], {
    home, interactive: true, closed() {}, log: line => logs.push(line),
    ask: async prompt => /^Type (.+) to /.exec(prompt)?.[1] ?? '',
  }), 0, logs.join('\n'));
  assert.equal(images.query('SELECT * FROM image_owners').length, 2);
  assert.deepEqual([...images.query('SELECT bytes FROM images')[0].bytes], [0, 255, 11]);
  // Positive control only. Bypass our policy in this disposable synthetic home
  // to prove the official cleanup is destructive independently of the flag.
  for (const [id, remaining] of [[first, 1], [second, 0]]) {
    const result = runOfficialCodex(['delete', id, '--force'], home, spawnSync, version);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(images.query('SELECT * FROM image_owners').length, remaining);
    assert.equal(images.query('SELECT * FROM images').length, remaining);
    assert.deepEqual((await runtime.inspectDeletionReferences(await inspectSessions(home))).deletionIssues, []);
  }
  // Missing ownership must not make a surviving external reference deletable.
  const third = '00000000-0000-4000-8000-000000000103';
  const { path, records } = seed(third), plain = readFileSync(path);
  records.find(record => record.type === 'response_item').images = [{ digest: 'a'.repeat(64) }];
  writeFileSync(path, encodeTurn(records));
  const options = { home, interactive: true, closed() {}, log: line => logs.push(line) };
  logs.length = 0;
  assert.equal(await runSessions(['delete', third], { ...options, ask: () => assert.fail('Unexpected confirmation') }), 1);
  assert.match(logs.join('\n'), /external rollout image/);
  assert.deepEqual(readFileSync(path), Buffer.from(encodeTurn(records)));
  // An ordinary, image-free history remains directly deletable via the wrapper.
  writeFileSync(path, plain);
  assert.equal(await runSessions(['delete', third], {
    ...options, ask: async prompt => /^Type (.+) to /.exec(prompt)?.[1] ?? '',
  }), 0, logs.join('\n'));
  assert.equal(existsSync(path), false);
  assert.equal((await inspectSessions(home)).sessions.some(row => row.id === third), false);
});

test('official archive moves a real synthetic target and retains its bytes and owned tools', {
  skip: process.platform !== 'win32' || process.env.AGENT_TEST_CODEX_COMPAT !== '1',
}, async t => {
  assert.ok(!process.env.CODEX_EXEC_SERVER_URL && !process.env.CODEX_SQLITE_HOME);
  const home = mkdtempSync(join(tmpdir(), 'agent-archive-compat-'));
  t.after(() => removeTestHome(home));
  mkdirSync(join(home, 'sessions'));
  const id = '00000000-0000-4000-8000-000000000101';
  const version = runOfficialCodex(['--version'], home).stdout?.trim();
  assert.equal(runOfficialCodex(['archive', id], home, spawnSync, version).status, 1);
  const path = join(home, 'sessions', `rollout-2000-01-01T00-00-00-${id}.jsonl`);
  const records = paginatedTurn(id, home);
  records[0].payload.history_mode = 'legacy';
  for (const record of records) delete record.ordinal;
  const raw = encodeTurn(records); writeFileSync(path, raw);
  indexSyntheticThread(home, path, id); dynamicToolsFixture(home).put(id);
  const state = hasMigration64(version) ? sessionStateFixture(home, { initialize: false }) : null;
  state?.put(id);
  const logs = [];
  assert.equal(await runSessions(['archive', id], {
    home, interactive: true, log: line => logs.push(line), closed() {},
    ask: async prompt => /^Type (.+) to /.exec(prompt)?.[1] ?? '',
  }), 0, logs.join('\n'));
  assert.equal(existsSync(path), false);
  if (state) assert.deepEqual(state.counts(id), [1, 1, 1]);
  const db = new DatabaseSync(join(home, 'state_5.sqlite'), { readOnly: true });
  try {
    const row = db.prepare('SELECT archived, rollout_path FROM threads WHERE id=?').get(id);
    assert.equal(row.archived, 1);
    assert.equal(readFileSync(row.rollout_path, 'utf8'), raw);
    assert.equal(db.prepare('SELECT count(*) AS n FROM thread_dynamic_tools WHERE thread_id=?').get(id).n, 1);
  } finally { db.close(); }
});

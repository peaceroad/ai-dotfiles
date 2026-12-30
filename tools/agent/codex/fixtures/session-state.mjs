// Synthetic rust-v0.177.3 fixture. See state/migrations/0060, 0061 and 0063.
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { paginatedTurn } from './paginated-turn.mjs';

export function currentTurn(id, cwd) {
  const records = paginatedTurn(id, cwd);
  const meta = records[0].payload;
  meta.cli_version = '0.177.3';
  meta.account_scoped = true;
  meta.dynamic_tools[0].outputSchema = { type: 'object' };
  for (const { type, payload } of records) {
    if (type === 'turn_context') {
      delete payload.sandbox_policy;
      payload.direct_only_tool_namespaces = ['fixture'];
    }
    if (type === 'token_usage_record') payload.model = 'fixture-model';
    if (['task_started', 'task_complete'].includes(payload.type)) payload.client_turn_id = 'fixture-client';
    if (payload.type === 'token_count') payload.info.last_usage_includes_reasoning = true;
    if (payload.item?.type === 'AgentMessage') payload.content_token_count = 3;
    if (payload.type === 'thread_settings_applied') Object.assign(payload.thread_settings, {
      spawn_environment_ids: ['fixture'], spawn_service_tier_override: { inherited_service_tier: 'fixture' },
      requested_approvals_reviewer: 'user', guardian_retention: { assistant_record_bytes: 1024 },
    });
  }
  records[5].metadata = { history_sequence: 1, sampled_through_sequence: 1, retain_in_children: true };
  Object.assign(records[6].payload, { status: 'completed', id: 'fc_test1',
    id_allocation: { prefix: 'fc', salt: 'test', ordinal: 0, value: 1 } });
  records.splice(-1, 0, { type: 'dynamic_tools_updated', timestamp: meta.timestamp,
    payload: { thread_id: meta.id, tools: meta.dynamic_tools } });
  return records.map((record, ordinal) => ({ ...record, ordinal }));
}

// rust-v0.180.0 protocol/src/items.rs. Paths describe a different computer.
export function messageEnvironmentTurn(id, cwd) {
  const records = currentTurn(id, cwd);
  records[0].payload.cli_version = '0.180.0';
  const answer = records.find(r => r.payload.item?.type === 'AgentMessage');
  answer.payload.item.file_environment = { environmentId: 'fixture', cwd: '/synthetic/app', workspaceRoots: ['/synthetic'] };
  const output = structuredClone(answer);
  output.payload.item = { type: 'FunctionCallOutput', id: 'output-1', name: 'fixture',
    kind: 'delegation', is_steer: true, output: 'Synthetic output' };
  records.splice(records.indexOf(answer), 0, output);
  return records.map((record, ordinal) => ({ ...record, ordinal }));
}

// Synthetic rust-v0.180.0 message parts and Guardian usage. See protocol/src/
// models.rs, models/item_metadata.rs, protocol.rs and response_usage.rs.
export function desktopTurn(id, cwd) {
  const records = messageEnvironmentTurn(id, cwd);
  const { timestamp } = records[0];
  const message = { type: 'message', role: 'assistant', content: [
    { type: 'output_text', text: 'Synthetic desktop reply', annotations: [], logprobs: [] },
  ], internal_chat_message_metadata_passthrough: {
    content_item_metadata: [{ provenance: { type: 'harness', hook: false } }],
  } };
  const agent = { type: 'agent_message', author: '/root', recipient: '/root/worker',
    content: [{ type: 'input_text', text: 'Synthetic dispatch' }],
    internal_chat_message_metadata_passthrough: {
      content_item_metadata: [{ provenance: { type: 'tool', namespace: 'fixture' } }],
    } };
  const completion = { type: 'raw_response_completed', response_id: 'synthetic-response',
    guardian: { parent_turn_id: records[1].payload.turn_id, model: 'fixture', incomplete_error: false },
    token_usage: { ...records.find(r => r.type === 'token_usage_record').payload.usage, cache_write_input_tokens: 0 },
    usage_metadata: null };
  records.splice(-1, 0,
    { timestamp, type: 'response_item', payload: message },
    { timestamp, type: 'response_item', payload: agent },
    { timestamp, type: 'event_msg', payload: completion },
    { timestamp, type: 'compacted', payload: { message: 'Synthetic checkpoint',
      replacement_history: [structuredClone(message)], guardian_history: [structuredClone(agent)] } });
  return records.map((record, ordinal) => ({ ...record, ordinal }));
}

export function sessionStateFixture(home, { initialize = true } = {}) {
  const path = join(home, 'state_5.sqlite');
  const withDatabase = fn => {
    const db = new DatabaseSync(path);
    try { return fn(db); } finally { db.close(); }
  };
  if (initialize) withDatabase(db => db.exec(`
    CREATE TABLE guardian_review_feedback(id TEXT PRIMARY KEY NOT NULL,
      thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE, record BLOB NOT NULL);
    CREATE TABLE thread_read_receipts(thread_id TEXT PRIMARY KEY NOT NULL,
      first_unread_turn TEXT, revision TEXT NOT NULL, last_published_turn TEXT);
    CREATE TABLE session_model_ids(session_id TEXT NOT NULL, kind TEXT NOT NULL,
      external_key TEXT NOT NULL, ordinal INTEGER NOT NULL CHECK (ordinal >= 0), initial_state TEXT,
      PRIMARY KEY (session_id, kind, external_key), UNIQUE(session_id, kind, ordinal),
      CHECK ((ordinal = 0) = (initial_state IS NOT NULL)));
  `));
  return {
    put: id => withDatabase(db => {
      db.prepare('INSERT INTO guardian_review_feedback VALUES (?, ?, ?)').run(id, id, Buffer.from([0, 255, 128]));
      db.prepare('INSERT INTO thread_read_receipts VALUES (?, ?, ?, NULL)').run(id, '', 'rev\0日本語');
      db.prepare('INSERT INTO session_model_ids VALUES (?, ?, ?, ?, NULL)').run(id, 'fixture', 'opaque', 9007199254740993n);
    }),
    counts: id => withDatabase(db => [
      db.prepare('SELECT count(*) n FROM guardian_review_feedback WHERE thread_id=?').get(id).n,
      db.prepare('SELECT count(*) n FROM thread_read_receipts WHERE thread_id=?').get(id).n,
      db.prepare('SELECT count(*) n FROM session_model_ids WHERE session_id=?').get(id).n,
    ]),
  };
}

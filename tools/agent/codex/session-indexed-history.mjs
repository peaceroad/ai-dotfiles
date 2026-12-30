// @ai-dotfiles agent-dev-runtime managed
// Shared read-only access to the local thread index and its selected rollout.
import { readFileSync, readdirSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { ownedRollouts } from './session-export-content.mjs';
import { exists, regularFile, filesystemPath, rolloutIdentity, UUID, jsonLines } from './session-export-storage.mjs';
import { validateConversationPrefix, validateHistoryPrefix } from './session-lineage.mjs';

export function pathKey(path) {
  const native = filesystemPath(String(path));
  return (process.platform === 'win32' ? native.replaceAll('\\', '/').toLowerCase() : native).replace(/\/$/, '');
}
export const recency = row => row.recency_at_ms ?? row.updated_at_ms ?? row.updated_at * 1000;
export function sameIndexedRow(before, after, id) {
  if (!before || !after) return before === after;
  const [original] = before.get(id), current = after.get(id);
  return current?.length === 1 && Object.keys(original).every(key => original[key] === current[0][key]);
}
export const reject = reason => { throw Object.assign(new Error(reason), { reason }); };
export function historyFailureReason(error) {
  if (error.reason) return error.reason;
  if (['EACCES', 'EPERM'].includes(error.code)) return 'access-denied';
  // Never forward raw SQLite or parser diagnostics containing paths or text.
  const code = /^([A-Z_]+):/.exec(error.message ?? '')?.[1];
  return code ? code.toLowerCase().replaceAll('_', '-') : 'invalid-or-incomplete-history';
}

export async function indexedRows(home, thread, { titles = false } = {}) {
  const names = readdirSync(home);
  if (process.env.CODEX_SQLITE_HOME || names.some(n => /^state_\d+\.sqlite$/.test(n) && n !== 'state_5.sqlite')) reject('unsupported-database-layout');
  for (const file of ['config.toml', 'requirements.toml']) {
    const config = join(home, file);
    if (!exists(config)) continue;
    if (regularFile(config, home).size > 1024 * 1024) reject('unsupported-config-size');
    if (/\b(?:sqlite_home|(?:experimental_)?thread_store|state_db)\b/.test(readFileSync(config, 'utf8'))) reject('unsupported-database-layout');
  }
  const path = join(home, 'state_5.sqlite');
  if (!exists(path)) return null;
  regularFile(path, home);
  for (const suffix of ['-wal', '-shm', '-journal']) if (exists(path + suffix)) regularFile(path + suffix, home);
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    db.exec('BEGIN');
    const columns = new Set(db.prepare('PRAGMA table_info(threads)').all().map(c => c.name));
    if (['id', 'rollout_path', 'archived'].some(c => !columns.has(c))) reject('unsupported-state-schema');
    const fields = ['cwd', 'updated_at_ms', 'updated_at', 'recency_at_ms'];
    if (titles) fields.push('title');
    const optional = fields.map(c => columns.has(c) ? c : `NULL AS ${c}`);
    const query = db.prepare(`SELECT id, rollout_path, archived, ${optional.join(',')} FROM threads${thread ? ' WHERE id = ? COLLATE BINARY' : ''}`);
    const byId = new Map();
    for (const row of thread ? query.iterate(thread) : query.iterate()) {
      const group = byId.get(row.id);
      if (group) group.push(row);
      else byId.set(row.id, [row]);
    }
    db.exec('COMMIT');
    return byId;
  } finally { db.close(); }
}

// Resolve only against inventoried paths. Readers check the physical file when
// opening it. A metadata-only picker must perform its own regularFile check.
export function selectedPath(id, rows, index) {
  if (rows) {
    const matching = rows.get(id) ?? [];
    if (matching.length !== 1) reject(matching.length ? 'ambiguous-session' : 'missing-indexed-session');
    const stored = matching[0].rollout_path;
    if (typeof stored !== 'string' || !stored) reject('missing-indexed-rollout');
    const path = filesystemPath(stored);
    if (!isAbsolute(path)) reject('missing-indexed-rollout');
    const identity = rolloutIdentity(path);
    const candidates = index.get(identity?.rollout) ?? [];
    if (identity?.thread !== id || !candidates.length) reject('missing-indexed-rollout');
    if (candidates.length !== 1) reject('ambiguous-session');
    const actual = candidates[0];
    const actualKey = pathKey(actual), storedKey = pathKey(path);
    if (actualKey !== storedKey && !(path.endsWith('.jsonl') && actualKey === storedKey + '.zst')) {
      reject('missing-indexed-rollout');
    }
    return actual;
  }
  const candidates = ownedRollouts(index, id);
  if (candidates.length !== 1) reject(candidates.length ? 'ambiguous-session' : 'missing-session');
  return candidates[0];
}

// Visit ancestors first, in the same pass that verifies their exact byte and
// ordinal boundaries. No callback output is final before this promise resolves.
export async function visitThreadHistory(home, path, index, visit, { includeTurnTokens = false, conversation = false } = {}) {
  const validatePrefix = conversation ? validateConversationPrefix : validateHistoryPrefix;
  const numberTokens = value => value?.type === 'session_meta' || (includeTurnTokens && value?.type === 'turn_context');
  const seen = new Set();
  async function readChain(file, boundary) {
    const identity = rolloutIdentity(file);
    if (!identity || seen.has(identity.rollout) || seen.size >= 128) reject('cyclic-or-deep-history');
    seen.add(identity.rollout);
    let meta;
    async function inherit(record) {
      const { value } = record, payload = value?.payload;
      if (value?.type !== 'session_meta' || typeof payload?.id !== 'string' || !UUID.test(payload.id) || payload.id.toLowerCase() !== identity.thread) reject('session-id-mismatch');
      meta = payload;
      if (meta.history_mode != null && !['legacy', 'paginated'].includes(meta.history_mode)) reject('unsupported-history-mode');
      const base = meta.history_base;
      if (base == null) return;
      if (typeof base.thread_id !== 'string' || !UUID.test(base.thread_id) || ['end_byte_offset', 'end_ordinal_exclusive'].some(key =>
        !Number.isSafeInteger(base[key]) || base[key] <= 0 || !/^[1-9]\d*$/.test(record.numberTokens?.get(base)?.[key] ?? ''))) reject('invalid-inherited-boundary');
      const sources = index.get(base.thread_id.toLowerCase());
      if (sources?.length !== 1) reject(sources?.length ? 'ambiguous-inherited-history' : 'missing-inherited-history');
      await readChain(sources[0], base);
    }
    function inspect(record) {
      const value = record.value;
      if (value?.type === 'session_meta') reject('duplicate-session-meta');
      if (value?.type === 'event_msg' && value.payload?.type === 'thread_rolled_back') reject('rollback-history-needs-projection');
      visit(record, identity, file);
    }
    if (boundary) {
      const checked = await validatePrefix(file, { root: home, owner: identity.thread,
        endByte: boundary.end_byte_offset, endOrdinal: boundary.end_ordinal_exclusive,
        onMetadata: inherit, onRecord: record => { if (record.value?.type !== 'session_meta') inspect(record); } });
      if (checked.status !== 'verified') reject('unsupported-inherited-history');
    } else {
      for await (const record of jsonLines(file, { root: home, numberTokens })) {
        if (!meta) await inherit(record);
        else inspect(record);
      }
    }
    if (!meta) reject('session-id-mismatch');
    return meta;
  }
  return readChain(path);
}

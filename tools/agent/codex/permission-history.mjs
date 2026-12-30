// @ai-dotfiles agent-dev-runtime managed
// Read-only history evidence shared by the Python TOML inspector and Node CLI.
import { realpathSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createRolloutIndex } from './session-export-content.mjs';
import { filesystemPath, regularFile, UUID } from './session-export-storage.mjs';
import { withRolloutBudget } from './session-rollout-io.mjs';
import { historyFailureReason, indexedRows, reject, pathKey, selectedPath, visitThreadHistory, recency, sameIndexedRow } from './session-indexed-history.mjs';
import { knownPermissionContext } from './session-record-schema.mjs';

const pick = (v, keys) => Object.fromEntries(keys.filter(k => Object.hasOwn(v ?? {}, k)).map(k => [k, v[k]]));
const contextKeys = ['turn_id', 'cwd', 'approval_policy', 'approvals_reviewer', 'sandbox_policy', 'permission_profile'];
function failure(error) {
  if (error.reason) return { status: error.reason === 'session-id-mismatch' || error.reason === 'duplicate-session-meta' ? 'invalid' : 'unavailable', reason: error.reason };
  if (['EACCES', 'EPERM'].includes(error.code)) return { status: 'denied', reason: 'history-read' };
  return { status: 'invalid', reason: historyFailureReason(error) };
}
export const permissionSessionEvidence = options => withRolloutBudget(() => sessionEvidence(options));
async function sessionEvidence({ home, thread, turn, project }) {
  if (!thread) return { status: 'unavailable', reason: 'no-thread-id' };
  if (!UUID.test(thread) || turn && !UUID.test(turn)) return { status: 'unavailable', reason: 'invalid-identity' };
  thread = thread.toLowerCase(); turn = turn?.toLowerCase();
  try {
    home = realpathSync(filesystemPath(home));
    const rows = await indexedRows(home, thread);
    if (rows && !rows.has(thread)) reject('missing-indexed-session');
    const index = createRolloutIndex(home)();
    const path = selectedPath(thread, rows, index);
    let contextCount = 0, contextBytes = 0, selected, matches = 0, foreignContext = false;
    const meta = await visitThreadHistory(home, path, index, (record, identity, source) => {
      const { value } = record, payload = value?.payload;
      if (value?.type !== 'turn_context') return;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) reject('unsupported-turn-context');
      const projected = pick(payload, contextKeys);
      if (!knownPermissionContext(projected, record.numberTokens, payload)) reject('unsupported-turn-context');
      const bytes = Buffer.byteLength(JSON.stringify(projected));
      contextCount++; contextBytes += bytes;
      if (contextCount > 10000 || bytes > 65536 || contextBytes > 16 * 1024 * 1024) reject('permission-evidence-limit');
      if (identity.thread !== thread) foreignContext = true;
      else if (!turn || projected.turn_id?.toLowerCase() === turn) {
        matches++;
        selected = { path: source, turn: { line: record.line, timestamp: value.timestamp, ...projected } };
      }
    }, { includeTurnTokens: true });
    if (!sameIndexedRow(rows, await indexedRows(home, thread), thread)) reject('session-index-changed');
    // Parent permissions do not describe the child's execution. An inherited
    // generation with the same logical owner may still supply its recorded turn.
    if (turn && matches > 1) reject('ambiguous-turn');
    return { path, status: selected ? 'read' : 'unavailable',
      ...(!selected ? { reason: foreignContext ? 'inherited-context-only' : 'missing-turn-context' } : {}),
      selection: turn ? 'exact-turn' : 'latest-recorded-turn', session: pick(meta, ['id', 'cwd', 'cli_version', 'originator']),
      turn: selected?.turn ?? null, ...(selected && selected.path !== path ? { evidencePath: selected.path } : {}),
      projectMatches: pathKey(selected?.turn.cwd ?? meta.cwd ?? '') === pathKey(project) };
  } catch (error) { return failure(error); }
}

export const recentPermissionSessions = options => withRolloutBudget(() => recentSessions(options));
async function recentSessions({ home, limit = 12 }) {
  try {
    home = realpathSync(filesystemPath(home));
    const rows = await indexedRows(home, undefined, { titles: true });
    if (!rows) return { sessions: [], notes: ['State index is unavailable; use manual entry.'], activitySource: 'state-index' };
    const index = createRolloutIndex(home)();
    const active = [...rows.values()].flat().filter(r => r.archived === 0 && UUID.test(r.id ?? '') && typeof r.cwd === 'string' && r.cwd)
      .sort((a, b) => recency(b) - recency(a));
    const sessions = []; let skipped = 0;
    for (const row of active) {
      try {
        const path = selectedPath(row.id, rows, index);
        if (relative(join(home, 'sessions'), path).startsWith(`..${sep}`)) reject('not-active-rollout');
        regularFile(path, home);
        const stamp = recency(row);
        if (!Number.isFinite(stamp) || stamp <= 0) reject('missing-recency');
        sessions.push({ id: row.id, project: row.cwd, title: row.title || '(untitled)', updatedAt: new Date(stamp).toISOString() });
        if (sessions.length === limit) break;
      } catch { skipped++; }
    }
    return { sessions, notes: skipped ? [`${skipped} unsupported indexed sessions skipped.`] : [], activitySource: 'state-index', sourceDirectory: 'sessions' };
  } catch { return { sessions: [], notes: ['Session index discovery failed; use manual entry.'], activitySource: 'state-index' }; }
}

if (import.meta.main === undefined) throw new Error('Update Node.js to a release with import.meta.main support.');
if (import.meta.main) {
  try {
    let input = '';
    for await (const chunk of process.stdin) { input += chunk; if (input.length > 65536) reject('input-too-large'); }
    const options = JSON.parse(input);
    const result = options.recent ? await recentPermissionSessions(options) : await permissionSessionEvidence(options);
    console.log(JSON.stringify(result));
  } catch { console.log(JSON.stringify({ status: 'unavailable', reason: 'history-helper-failed' })); process.exitCode = 1; }
}

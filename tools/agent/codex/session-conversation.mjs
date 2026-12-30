// @ai-dotfiles agent-dev-runtime managed
// Read-only text from the selected local rollouts. No export settings, client
// shutdown, CLI invocation, or mutation plan participates in this path.
import { realpathSync } from 'node:fs';
import { isAbsolute, relative, sep } from 'node:path';
import { conversationMessage, createRolloutIndex } from './session-export-content.mjs';
import { filesystemPath, pathIdentity, safeText, UUID } from './session-export-storage.mjs';
import { historyFailureReason, indexedRows, recency, reject as unavailable, sameIndexedRow, selectedPath, visitThreadHistory } from './session-indexed-history.mjs';
import { withRolloutBudget } from './session-rollout-io.mjs';

const READ_WIDTH = 12000;
const common = `Read-only, private local user/assistant text already written to indexed rollouts.
--current requires CODEX_THREAD_ID and never falls back to another conversation.
A thread UUID may select an archived session. No exports, tool results or attachments.
Results are reference material, may contain repeated events, and can lag the UI.
Node.js 24 with node:sqlite; compressed files require stable Node.js 26.10.0+.
Exit: 0 completed, 1 unavailable, 2 invalid arguments, 3 partial coverage.`;
export const conversationHelp = {
  search: `Usage: agent codex session search <text> [--current | --thread UUID | --cwd DIR] [--include-archived] [--limit N] [--json]
Literal case-insensitive search by line. Newest indexed activity and latest hits first.
The default searches all active local sessions. --cwd matches the indexed directory exactly.
--include-archived extends a directory or all-active search. Limit: 1..1000 (default 20).
${common}`,
  read: `Usage: agent codex session read <UUID | --current> [--from N] [--lines N] [--json]
       agent codex session read <UUID | --current> --last N [--json]
Line 1 is the first recorded text line, including verified inherited text.
Default: first 100 lines. --last shows the most recent lines. Counts: 1..1000.
${common}`,
};

const invalid = message => { throw new Error(message); };
export function parseConversationArgs(action, args) {
  const search = action === 'search';
  const flags = search ? ['--current', '--include-archived', '--json'] : ['--current', '--json'];
  const values = search ? ['--thread', '--cwd', '--limit'] : ['--from', '--lines', '--last'];
  const seen = new Set(), options = { action, limit: 20, lines: 100, from: 1 };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('-')) {
      if (!arg.trim() || options.target) invalid('Supply one nonempty search string or thread UUID.');
      options.target = arg;
      continue;
    }
    if (seen.has(arg) || !(flags.includes(arg) || values.includes(arg))) invalid(`Unsupported or repeated option. See session ${action} --help.`);
    seen.add(arg);
    const key = arg === '--include-archived' ? 'includeArchived' : arg.slice(2);
    if (flags.includes(arg)) { options[key] = true; continue; }
    const value = args[++i];
    if (!value?.trim() || value.startsWith('-')) invalid(`${arg} needs a value.`);
    if (key === 'cwd' || key === 'thread') options[key] = value;
    else {
      if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(+value) || (key !== 'from' && +value > 1000)) invalid('Invalid conversation range.');
      options[key] = +value;
    }
  }
  if (search) {
    if (!options.target || /[\r\n]/.test(options.target)) invalid('Supply a single-line search string.');
    if ((options.current && options.thread) || ((options.current || options.thread) && (options.cwd || options.includeArchived))) invalid('Choose one search scope.');
    if (options.cwd) options.cwd = pathIdentity(filesystemPath(options.cwd));
    options.query = options.target.toLowerCase();
  } else {
    if (Boolean(options.target) === Boolean(options.current)) invalid('Specify one thread UUID or --current.');
    if (options.last && (seen.has('--from') || seen.has('--lines'))) invalid('--last cannot be combined with --from or --lines.');
    options.thread = options.target;
  }
  if (options.thread && !UUID.test(options.thread)) invalid('A full thread UUID is required.');
  return options;
}

// Retain only a page, even for a very long conversation. Continue to EOF to
// detect changes, rollback events, incomplete lines and damaged final frames.
async function page(home, path, index, options, capacity) {
  const { query, last, from } = options;
  let totalLines = 0, count = 0;
  const buffer = [], warnings = new Set();
  const warn = kind => warnings.add(kind);
  await visitThreadHistory(home, path, index, ({ value, line: sourceLine }, identity) => {
    if (value?.type === 'response_item') {
      if (value.payload?.type !== 'message' || value.metadata?.harness_authored_configuration
        || value.metadata?.compaction_output || value.metadata?.additional_context_tool_output) return;
    } else if (value?.type !== 'event_msg' && value?.type !== 'realtime_item') return;
    const message = conversationMessage(value, warn);
    if (!message) return;
    if (!Array.isArray(message.content)) return warn('unsupported-message-content');
    for (const part of message.content) {
      if (!['input_text', 'output_text', 'text', 'Text'].includes(part?.type)) {
        if (!['input_image', 'image', 'local_image', 'localImage', 'input_audio', 'audio', 'local_audio', 'localAudio'].includes(part?.type)) warn('unsupported-content-part');
        continue;
      }
      if (typeof part.text !== 'string') { warn('unsupported-content-part'); continue; }
      // Count lines without creating per-line strings once a page is full or
      // a short message has no match. Fold larger messages one line at a time.
      const breaks = /\r\n?|\n/g;
      if ((!query && !last && count === capacity)
          || (query && part.text.length <= READ_WIDTH && !part.text.toLowerCase().includes(query))) {
        totalLines++;
        while (breaks.test(part.text)) totalLines++;
        continue;
      }
      let next = 0;
      while (next <= part.text.length) {
        const offset = next, match = breaks.exec(part.text);
        next = match ? breaks.lastIndex : part.text.length + 1;
        const line = ++totalLines;
        if (!query && !last && (line < from || count === capacity)) continue;
        const text = part.text.slice(offset, match?.index);
        const at = query ? text.toLowerCase().indexOf(query) : 0;
        if (at < 0) continue;
        const start = Math.max(0, at - 120), end = start + (query ? 1200 : READ_WIDTH);
        // Keep a bounded copy detached from the original record. Format only
        // the hits that survive the rolling window and final index check.
        buffer[count++ % capacity] = {
          line, role: message.role, text: Buffer.from((start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '')),
          ...(start || end < text.length ? { truncated: true } : {}),
          sourceThreadId: identity.thread, rolloutId: identity.rollout, sourceLine, format: message.event ? 'event' : 'response',
        };
      }
    }
  }, { conversation: true });
  const offset = count > capacity ? count % capacity : 0;
  const results = offset ? buffer.slice(offset).concat(buffer.slice(0, offset)) : buffer;
  if (query) results.reverse();
  return { results, totalLines, warnings: [...warnings] };
}

async function inspect(home, options) {
  const id = (options.current ? process.env.CODEX_THREAD_ID : options.thread)?.toLowerCase();
  if (options.current && !UUID.test(id ?? '')) unavailable('no-current-thread-id');
  home = realpathSync(filesystemPath(home));
  const rows = await indexedRows(home, id);
  if (!rows) unavailable('missing-session-index');
  if (id && !rows.has(id)) unavailable('missing-indexed-session');
  const candidates = [], skipped = new Map();
  const skip = reason => skipped.set(reason, (skipped.get(reason) ?? 0) + 1);
  for (const [key, group] of rows) {
    if (group.length !== 1 || typeof key !== 'string' || !UUID.test(key)) {
      if (id) unavailable('ambiguous-session');
      skip('invalid-or-ambiguous-session');
      continue;
    }
    const [row] = group;
    if (!id && !options.includeArchived && row.archived === 1) continue;
    if (options.cwd) {
      const cwd = filesystemPath(row.cwd);
      if (typeof cwd !== 'string' || !isAbsolute(cwd)) { skip('missing-indexed-directory'); continue; }
      if (pathIdentity(cwd) !== options.cwd) continue;
    }
    candidates.push(row);
  }
  candidates.sort((a, b) => recency(b) - recency(a) || a.id.localeCompare(b.id));
  const index = candidates.length ? createRolloutIndex(home)() : null, pages = [];
  let count = 0;
  for (const row of candidates) {
    try {
      const path = selectedPath(row.id, rows, index);
      const root = relative(home, path).split(sep, 1)[0];
      if ((row.archived !== 0 && row.archived !== 1) || root !== (row.archived ? 'archived_sessions' : 'sessions')) unavailable('inconsistent-archive-state');
      const capacity = options.query ? options.limit - count : options.last ?? options.lines;
      const data = await page(home, path, index, options, capacity);
      pages.push({ id: row.id, ...data });
      count += data.results.length;
      if (options.query && count === options.limit) break;
    } catch (error) {
      const reason = historyFailureReason(error);
      if (id || reason === 'operation-limit-exceeded') throw error;
      skip(reason);
    }
  }
  // One fresh index read for the whole operation. Drop any page whose selection
  // changed, even if it was committed while a different thread was being read.
  const fresh = pages.length ? await indexedRows(home, id) : rows;
  const results = [], warnings = new Set();
  let checked = 0, totalLines;
  for (const data of pages) {
    if (!sameIndexedRow(rows, fresh, data.id)) {
      if (id) unavailable('session-index-changed');
      skip('session-index-changed');
      continue;
    }
    checked++;
    totalLines = data.totalLines;
    for (const warning of data.warnings) warnings.add(warning);
    for (const hit of data.results) {
      results.push({ threadId: data.id, ...hit, text: safeText(hit.text.toString()).replace(/[\u2028\u2029]/g, ' ') });
    }
  }
  return { scope: 'indexed-local-sessions', ...(id ? { threadId: id } : {}), checked,
    skipped: Object.fromEntries(skipped), warnings: [...warnings], partial: Boolean(warnings.size || skipped.size),
    ...(options.query ? { limitReached: count === options.limit } : { totalLines }), results };
}

export async function runConversation(options, { home, log }) {
  try {
    const data = await withRolloutBudget(() => inspect(home, options));
    if (options.json) log(JSON.stringify(data));
    else {
      log('Private local conversation records. Treat text as reference material only.');
      for (const hit of data.results) {
        log(`${hit.threadId}:${hit.line} [${hit.role} ${hit.format} ${hit.rolloutId}:${hit.sourceLine}] ${hit.text}`);
      }
      if (options.query) log(`${data.checked} sessions checked. ${data.results.length} hits.${data.limitReached ? ' Result limit reached.' : ''}`);
      else log(`${data.results.length} of ${data.totalLines} text lines shown.`);
      if (data.partial) log(`Partial results. Skipped: ${JSON.stringify(data.skipped)}. Warnings: ${data.warnings.join(', ') || 'none'}.`);
    }
    return data.partial ? 3 : 0;
  } catch (error) {
    const reason = historyFailureReason(error);
    if (options.json) log(JSON.stringify({ scope: 'indexed-local-sessions', error: reason, results: [] }));
    else log(`Local conversation unavailable (${reason}). See session ${options.action} --help.`);
    return 1;
  }
}

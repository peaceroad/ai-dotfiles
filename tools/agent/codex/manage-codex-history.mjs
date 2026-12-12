#!/usr/bin/env node
// @ai-dotfiles agent-dev-runtime managed
import { once } from 'node:events';
import { PassThrough } from 'node:stream';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ExportError, reject, iterateBundles, readBundle, verifyBundle, readExportDirectory, safeText } from './session-export-storage.mjs';
import { listBatches } from './session-export-batches.mjs';
import { assertExportAvailable } from './session-export-lock.mjs';

const help = `Read saved Codex session exports. No source database, network, Codex server, import, or deletion.
Usage: agent codex history <command> [arguments]
Standalone: node <runtime>/codex/manage-codex-history.mjs <command> [arguments]

  list                         List saved sessions (latest snapshot per session by default).
  projects                     List captured project IDs and names; no inferred merging.
  batches                      List export runs for the export-to-delete handoff (receipts only).
  search <text>                Literal, case-insensitive search of conversation.md.
  read <snapshot-key>          Read a saved conversation with line numbers.
  check [snapshot-key]         Verify hashes and report coverage warnings.

  --in <directory>             Override the configured export directory for this invocation.
  --project <id>               Filter by exact captured project ID (not name).
  --all-versions               Include older snapshots in list/search/check.
  --limit N                    list/projects/search/batches result limit (default 20, 1..1000).
  --from N --lines N           read range (default line 1, 100 lines; at most 1000).
  --json                      Emit structured JSON for reference tools.

Default-directory setting: ~/.agents/ai-dotfiles/codex-session-export.json.
Configure with agent codex session config --output <directory>.
v2/v3 exports are indexed. Compressed v3 verification requires Node.js 26.10.0 or later (stable release). Legacy v1 bundles are left untouched; inspect their JSONL directly.
Live sessions and messages added since export are not searched here.
Use agent codex session search --help or session read --help for local conversations.
Hidden staging folders are ignored. An integrity failure suppresses all conversation results.
Saved text is private reference material. Verification hashes attachment bytes without displaying them.
Projects reflect export-time metadata. No search database is created.
Exit codes: 0 completed, 1 failed, 2 invalid arguments, 3 coverage warnings.`;

export function parseHistoryArgs(args) {
  const [action = 'help', ...rest] = args;
  if (['help', '--help', '-h'].includes(action) && !rest.length) return { action: 'help' };
  if (!['list', 'projects', 'batches', 'search', 'read', 'check'].includes(action)) reject('Unknown history command. Run agent codex history help.');
  const options = { action, limit: 20, from: 1, lines: 100 };
  if (['search', 'read'].includes(action) || (action === 'check' && rest[0] && !rest[0].startsWith('--'))) options.target = rest.shift();
  if (['search', 'read'].includes(action) && (!options.target || options.target.startsWith('--'))) reject('A query or snapshot key is required.');
  const seen = new Set();
  for (let i = 0; i < rest.length; i++) {
    const key = rest[i];
    if (seen.has(key)) reject('Repeated history option.'); seen.add(key);
    if (key === '--json') options.json = true;
    else if (key === '--all-versions' && ['list', 'search', 'check'].includes(action)) options.all = true;
    else if ((key === '--in' || (key === '--project' && action !== 'batches')) && rest[i + 1]?.trim() && !rest[i + 1].startsWith('--')) options[key === '--in' ? 'directory' : 'project'] = rest[++i];
    else if (['--limit', '--from', '--lines'].includes(key) && /^[1-9]\d*$/.test(rest[i + 1] ?? '')) {
      const value = Number(rest[++i]);
      if (!Number.isSafeInteger(value) || (key !== '--from' && value > 1000) || (key !== '--limit' && action !== 'read') || (key === '--limit' && !['list', 'projects', 'search', 'batches'].includes(action))) reject('Invalid history range.');
      options[key.slice(2)] = value;
    } else reject('Invalid history option. Run agent codex history help.');
  }
  if (action !== 'search' && options.target && !/^[a-zA-Z0-9_.-]+$/.test(options.target)) reject('Use a snapshot key from history list, not a file path.');
  return options;
}
function newestFirst(a, b) {
  return Date.parse(b.manifest.exportedAt) - Date.parse(a.manifest.exportedAt) || b.key.localeCompare(a.key);
}

function selectBundles(directory, options) {
  const matches = bundle => !options.project || bundle.manifest.session.project?.id === options.project;
  if (options.target && options.action !== 'search') {
    const bundle = readBundle(directory, options.target);
    if (!bundle || !matches(bundle)) reject('Saved snapshot key not found.');
    return [bundle];
  }
  // Discard superseded manifests as we go. Keep distinct project/CWD identities.
  const latest = new Map(), bundles = [];
  for (const bundle of iterateBundles(directory)) {
    if (!matches(bundle)) continue;
    if (options.all) { bundles.push(bundle); continue; }
    const session = bundle.manifest.session;
    const key = JSON.stringify([session.id, session.project?.id, session.cwd]);
    const previous = latest.get(key);
    if (!previous || newestFirst(bundle, previous) < 0) latest.set(key, bundle);
  }
  return (options.all ? bundles : [...latest.values()]).sort(newestFirst);
}

async function scanConversation(bundle, options, query, results) {
  const input = new PassThrough();
  const reader = createInterface({ input, crlfDelay: Infinity });
  const closed = once(reader, 'close');
  const reading = options.action === 'read';
  const limit = reading ? options.lines : options.limit;
  let line = 0;
  reader.on('line', text => {
    if (results.length >= limit) return;
    line++;
    if (reading) {
      if (line >= options.from) results.push({ line, text: safeText(text).slice(0, 12000), ...(text.length > 12000 ? { truncated: true } : {}) });
    } else {
      const match = text.toLowerCase().indexOf(query);
      if (match < 0) return;
      const start = Math.max(0, match - 200), end = start + 1200;
      results.push({ key: bundle.key, line, text: `${start ? '…' : ''}${safeText(text.slice(start, end))}${end < text.length ? '…' : ''}`, warnings: bundle.manifest.warnings });
    }
  });
  try {
    // Stop decoding at the result limit, but always hash to EOF. Nothing is
    // emitted to the caller until every inspected snapshot has verified.
    await verifyBundle(bundle, undefined, chunk => {
      if (results.length < limit) input.write(chunk);
    });
    input.end();
    await closed;
  } finally { reader.close(); input.destroy(); }
}

export async function runHistory(args, { log = console.log } = {}) {
  let options;
  try { options = parseHistoryArgs(args); } catch (error) { log(`Error: ${safeText(error.message)}`); return 2; }
  if (options.action === 'help') { log(help); return 0; }
  try {
    const directory = options.directory ?? readExportDirectory();
    if (!directory) reject('Export directory is not configured; use --in or session config.');
    assertExportAvailable(directory);
    if (options.action === 'batches') {
      const batches = listBatches(directory), results = batches.slice(0, options.limit).map(batch => ({ id: batch.id, createdAt: batch.createdAt, sessions: batch.entries.length, selection: batch.selection }));
      if (options.json) log(JSON.stringify({ scope: 'export-receipts-only', action: 'batches', total: batches.length, truncated: results.length < batches.length, results }));
      else {
        log('Export receipts only; this list does not verify snapshots or authorize deletion.');
        for (const result of results) log(safeText(`${result.id}  ${result.sessions} sessions  ${JSON.stringify(result.selection)}`));
        log(`Results: ${results.length} of ${batches.length}. Inspect with session plan delete --exported <batch-id> --in <directory>.`);
      }
      return 0;
    }
    const bundles = selectBundles(directory, options);
    const query = options.action === 'search' ? options.target.toLowerCase() : null;
    const results = [];
    let partial = false, total;
    if (options.action === 'projects') {
      const projects = new Map();
      for (const bundle of bundles) {
        const project = bundle.manifest.session.project;
        const key = JSON.stringify([project?.id ?? null, project?.name ?? null, project?.roots ?? []]);
        if (!projects.has(key)) projects.set(key, { project: project ?? null, snapshots: 0 });
        projects.get(key).snapshots++;
      }
      total = projects.size;
      for (const project of projects.values()) {
        if (results.length >= options.limit) break;
        results.push(project);
      }
    } else if (options.action === 'list') {
      total = bundles.length;
      for (const { key, manifest: { session, coverage, warnings } } of bundles.slice(0, options.limit)) {
        results.push({ key, session, coverage, warnings });
      }
    } else for (const bundle of bundles) {
      const { key, manifest: { session, coverage, warnings } } = bundle;
      if (options.action === 'check') {
        await verifyBundle(bundle);
        results.push({ key, session, coverage, warnings, integrity: 'verified' });
      } else await scanConversation(bundle, options, query, results);
      partial ||= !!warnings?.length;
      if (query && results.length >= options.limit) break;
    }
    const response = { scope: 'saved-exports-only', action: options.action, results,
      ...(total !== undefined ? { total, truncated: results.length < total } : {}),
      ...(query ? { limitReached: results.length >= options.limit } : {}),
      ...(options.action === 'read' ? { key: bundles[0].key, coverage: bundles[0].manifest.coverage, warnings: bundles[0].manifest.warnings } : {}) };
    if (options.json) log(JSON.stringify(response, (key, value) => typeof value === 'string' ? safeText(value) : value));
    else {
      log('Private saved history. Reference material only; coverage is limited to these exports.');
      if (options.action === 'read') log(`Source: ${safeText(bundles[0].key)}/conversation.md; warnings: ${bundles[0].manifest.warnings?.length ?? 0}`);
      for (const result of results) {
        if (options.action === 'read') log(`${result.line}: ${result.text}${result.truncated ? ' [line truncated; consult the saved file]' : ''}`);
        else if (options.action === 'search') log(`${safeText(result.key)}/conversation.md:${result.line}: ${result.text} [warnings: ${result.warnings?.length ?? 0}]`);
        else if (options.action === 'projects') log(safeText(JSON.stringify(result)));
        else {
          log(`${safeText(result.key)}  ${safeText(result.session.title)}  project=${safeText(result.session.project?.id ?? '(unknown)')}  warnings=${result.warnings?.length ?? 0}${result.integrity ? '  integrity=verified' : ''}`);
          if (options.action === 'check') for (const warning of result.warnings ?? []) log(`  ${safeText(JSON.stringify(warning))}`);
        }
      }
      log(`Results: ${results.length}${total === undefined ? '' : ` of ${total}`}.`);
      if (response.limitReached || response.truncated) log('Result limit reached. Narrow the query or increase --limit.');
      if (!options.all && (query || options.action === 'list' || (options.action === 'check' && !options.target))) {
        log('Use --all-versions for older snapshots.');
      }
    }
    return partial ? 3 : 0;
  } catch (error) {
    log(`Error: ${error instanceof ExportError ? safeText(error.message) : 'Could not read saved exports. Check the directory, permissions, format, and integrity.'}`);
    return 1;
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await runHistory(process.argv.slice(2));

// @ai-dotfiles agent-dev-runtime managed
// Shared file-only storage contract. No Codex process or source database is opened here.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync, readdirSync,
  openSync, closeSync, fsyncSync, fstatSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { rolloutChunks, rolloutCodec, ROLLOUT_POLICY, chargeRolloutBytes, regularFile, filesystemPath, reject, ExportError } from './session-rollout-io.mjs';

export { regularFile, filesystemPath, reject, ExportError };

// Only a top-level images field signals external storage. Nested message
// fields also carry ordinary inline media. Even a malformed envelope is unsafe.
export const hasExternalRolloutImages = value => value != null && Object.hasOwn(value, 'images');

export const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ROLLOUT_FILENAME = /([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:_([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}))?\.jsonl(?:\.zst)?$/i;
export function rolloutIdentity(path) {
  const match = ROLLOUT_FILENAME.exec(basename(path));
  return match ? { thread: match[1].toLowerCase(), rollout: (match[2] ?? match[1]).toLowerCase() } : null;
}
export const FORMAT = 'ai-dotfiles/codex-session-export';
export const MAX_MANIFEST_BYTES = 8 * 1024 * 1024;
const MAX_CONFIG_BYTES = 64 * 1024;
export function exists(path) { try { lstatSync(path); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } }
export const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function snapshotDigest(manifest) {
  const { session, files, warnings, attachments, spawnEdges, sources, coverage } = manifest;
  if (manifest.schemaVersion === 3) return fingerprint({ format: manifest.format, schemaVersion: 3,
    session, files, warnings, attachments, spawnEdges, sources, coverage,
    sourceArtifacts: manifest.sourceArtifacts, artifactSetDigest: manifest.artifactSetDigest, validation: manifest.validation });
  return fingerprint({ session, files, warnings, attachments, spawnEdges, sources, coverage });
}
export const HISTORY_TABLES = ['thread_turns', 'thread_items', 'thread_realtime_items', 'thread_history_projection_state'];
export const BOARD_TABLES = ['channels', 'posts', 'subscriptions', 'subscription_opt_outs', 'deleted_boards'];
export const boardCoverage = (id, present, templates = false) => ({
  policy: templates ? 'root-board-v2' : 'root-board-v1', id, tables: templates ? [...BOARD_TABLES, 'board_templates'] : BOARD_TABLES,
  integers: 'tagged-decimal', present, member: present ? 'message-board.jsonl' : null });
export function verifyBoardCoverage(manifest) {
  const coverage = manifest.coverage?.messageBoard;
  if (coverage === undefined) return; // Legacy exports remain readable.
  const file = manifest.files.find(file => file.file === 'message-board.jsonl');
  if (fingerprint(coverage) !== fingerprint(boardCoverage(manifest.session.id, !!file, !!file && coverage?.policy === 'root-board-v2'))
    || (file && (!Number.isSafeInteger(file.records) || file.records < 0))) reject('Invalid agent message-board coverage.');
}
export const attachmentMetadataCoverage = (id, present) => ({ policy: 'thread-attachments-v1', id,
  tables: ['thread_attachments'], integers: 'tagged-decimal', present, member: present ? 'attachment-metadata.jsonl' : null });
export function verifyAttachmentMetadataCoverage(manifest) {
  const coverage = manifest.coverage?.attachmentMetadata;
  if (coverage === undefined) return;
  const file = manifest.files.find(file => file.file === 'attachment-metadata.jsonl');
  if (fingerprint(coverage) !== fingerprint(attachmentMetadataCoverage(manifest.session.id, !!file))
    || (file && (!Number.isSafeInteger(file.records) || file.records < 0))) reject('Invalid attachment metadata coverage.');
}
export const rolloutImageCoverage = id => ({ policy: 'thread-images-raw-v1', id,
  member: 'rollout-images.jsonl', verified: false });
function verifyRolloutImageCoverage(manifest) {
  const coverage = manifest.coverage?.rolloutImages;
  const file = manifest.files.find(file => file.file === 'rollout-images.jsonl');
  if (coverage === undefined && !file) return;
  if (fingerprint(coverage) !== fingerprint(rolloutImageCoverage(manifest.session.id))
    || !Number.isSafeInteger(file?.records) || file.records < 1
    || !manifest.warnings?.some(w => w.kind === 'history' && w.reason === 'rollout-images-unverified')) {
    reject('Invalid rollout image coverage.');
  }
}
export const dynamicToolsCoverage = (id, present) => ({ policy: 'thread-dynamic-tools-v1', id,
  tables: ['thread_dynamic_tools'], integers: 'tagged-decimal', present, member: present ? 'dynamic-tools.jsonl' : null });
export function verifyDynamicToolsCoverage(manifest) {
  const coverage = manifest.coverage?.dynamicTools;
  if (coverage === undefined) return;
  const file = manifest.files.find(file => file.file === 'dynamic-tools.jsonl');
  if (fingerprint(coverage) !== fingerprint(dynamicToolsCoverage(manifest.session.id, !!file))
    || (file && (!Number.isSafeInteger(file.records) || file.records < 0))) reject('Invalid dynamic tool coverage.');
}
export const SESSION_STATE_TABLES = Object.freeze(['guardian_review_feedback', 'thread_read_receipts', 'session_model_ids']);
export const sessionStateCoverage = (id, tables) => ({ policy: 'session-state-v1', id, tables,
  integers: 'tagged-decimal', blobs: 'tagged-base64', member: tables.length ? 'session-state.jsonl' : null });
function verifySessionStateCoverage(manifest) {
  const coverage = manifest.coverage?.sessionState;
  const file = manifest.files.find(file => file.file === 'session-state.jsonl');
  if (coverage === undefined && !file) return; // Older exports remain readable.
  const tables = SESSION_STATE_TABLES.filter(name => Array.isArray(coverage?.tables) && coverage.tables.includes(name));
  if (!coverage || fingerprint(coverage) !== fingerprint(sessionStateCoverage(manifest.session.id, tables))
    || Boolean(file) !== Boolean(tables.length) || (file && (!Number.isSafeInteger(file.records) || file.records < 0))) {
    reject('Invalid session state coverage.');
  }
}

export function indexedHistoryCoverage(ids, present) {
  return { policy: 'owned-rollout-ids-v1', ids, tables: HISTORY_TABLES, present, member: present ? 'history.jsonl' : null };
}

export function verifyIndexedHistory(manifest) {
  const coverage = manifest.coverage?.indexedHistory;
  // Older v2 snapshots remain readable, but cannot authorize exported deletion.
  if (coverage === undefined) return;
  const history = manifest.files.find(file => file.file === 'history.jsonl');
  const ownedFiles = manifest.files.filter(file => /^rollout\.jsonl(?:\.zst)?$/.test(file.file) || file.file.startsWith('rollouts/'));
  const ids = new Set([manifest.session.id.toLowerCase()]);
  if (!Array.isArray(manifest.sources)) reject('Invalid indexed history coverage.');
  const sources = new Map();
  for (const source of manifest.sources) {
    if (!source || typeof source.file !== 'string' || sources.has(source.file)) reject('Invalid indexed history rollout inventory.');
    sources.set(source.file, source);
  }
  for (const file of ownedFiles) {
    const source = sources.get(file.file);
    if (!UUID.test(source?.id ?? '')
      || ![ 'rollout.jsonl', 'rollout.jsonl.zst', `rollouts/${source.id}.jsonl`, `rollouts/${source.id}.jsonl.zst` ].includes(file.file)) reject('Invalid indexed history rollout inventory.');
    ids.add(source.id.toLowerCase());
  }
  if (fingerprint(coverage) !== fingerprint(indexedHistoryCoverage([...ids].sort(), !!history))
    || (history && (!Number.isSafeInteger(history.records) || history.records < 0))) reject('Invalid indexed history coverage; export again before deletion.');
}
export const configPath = () => resolve(process.env.AGENT_CODEX_EXPORT_CONFIG || join(homedir(), '.agents', 'ai-dotfiles', 'codex-session-export.json'));
export function safeText(value) {
  const home = homedir();
  let text = String(value).replaceAll(home, '~');
  if (home.includes('\\')) text = text.replaceAll(home.replaceAll('\\', '/'), '~');
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ');
}
export function readExportSettings(path = configPath()) {
  if (!exists(path)) return { directory: null, previousDirectories: [] };
  if (regularFile(path).size > MAX_CONFIG_BYTES) reject('Export configuration exceeds the supported size.');
  const config = JSON.parse(readFileSync(path, 'utf8'));
  if (!config || config.schemaVersion !== 1 || typeof config.directory !== 'string' || !isAbsolute(config.directory) ||
      Object.keys(config).some(key => !['schemaVersion', 'directory', 'previousDirectories'].includes(key)) ||
      (config.previousDirectories !== undefined && (!Array.isArray(config.previousDirectories) || config.previousDirectories.some(p => typeof p !== 'string' || !isAbsolute(p))))) reject('Unsupported codex-session-export.json configuration.');
  return { directory: config.directory, previousDirectories: config.previousDirectories ?? [] };
}
export const readExportDirectory = (path = configPath()) => readExportSettings(path).directory;
export const pathIdentity = path => process.platform === 'win32' ? resolve(path).toLowerCase() : resolve(path);
export function writeExportDirectory(directory, path = configPath(), expected) {
  directory = realpathSync(directory);
  if (!lstatSync(directory).isDirectory()) reject('Export destination must be an existing directory.');
  // Never replace an unrelated config or follow redirected parent directories.
  const current = readExportSettings(path);
  if (expected !== undefined && fingerprint(current) !== expected) reject('Export settings changed; review the new configuration.');
  const previousDirectories = [...new Map([current.directory, ...current.previousDirectories].filter(p => p && pathIdentity(p) !== pathIdentity(directory)).map(p => [pathIdentity(p), p])).values()];
  for (let parent = dirname(path); ; parent = dirname(parent)) {
    if (exists(parent) && (!lstatSync(parent).isDirectory() || lstatSync(parent).isSymbolicLink())) reject('Configuration parent is not a regular directory.');
    if (dirname(parent) === parent) break;
  }
  if (current.directory === directory && JSON.stringify(current.previousDirectories) === JSON.stringify(previousDirectories)) return false;
  const text = `${JSON.stringify({ schemaVersion: 1, directory, ...(previousDirectories.length ? { previousDirectories } : {}) }, null, 2)}\n`;
  if (Buffer.byteLength(text) > MAX_CONFIG_BYTES) reject('Export configuration exceeds the supported size.');
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  writeFileSync(temp, text, { flag: 'wx', mode: 0o600 });
  renameSync(temp, path);
  return true;
}
function bundleMember(folder, name) {
  if (typeof name !== 'string' || !/^[a-zA-Z0-9_.\/-]+$/.test(name) || name.split('/').some(p => !p || p === '.' || p === '..')) reject('Unsafe bundle member name.');
  const path = resolve(folder, name);
  return { path, stat: regularFile(path, folder) };
}
export const bundleFile = (folder, name) => bundleMember(folder, name).path;
export function syncExportFile(path, root) {
  syncCheckedExportFile(path, regularFile(path, root));
}
function syncCheckedExportFile(path, before) {
  // Windows FlushFileBuffers requires a writable handle, without changing bytes.
  const fd = openSync(path, 'r+');
  try {
    const opened = fstatSync(fd);
    if (opened.dev !== before.dev || opened.ino !== before.ino || opened.size !== before.size
      || opened.mtimeMs !== before.mtimeMs || opened.ctimeMs !== before.ctimeMs || opened.nlink !== 1
      || !opened.isFile()) reject('Saved export changed before synchronization.');
    fsyncSync(fd);
  } finally { closeSync(fd); }
}
export function syncExportDirectory(path) {
  // Node cannot open Windows directory handles for FlushFileBuffers. File flush
  // is still required there; directory/drive power-loss durability is not claimed.
  if (process.platform === 'win32') return;
  const fd = openSync(path, 'r');
  try { fsyncSync(fd); } finally { closeSync(fd); }
}
export function syncExportBundle(bundle) {
  const folder = resolve(bundle.folder);
  const directories = process.platform === 'win32' ? null : new Set([folder]);
  for (const name of [...bundle.manifest.files.map(file => file.file), 'manifest.json',
    ...(exists(join(folder, 'README.txt')) ? ['README.txt'] : [])]) {
    const { path, stat } = bundleMember(folder, name);
    syncCheckedExportFile(path, stat);
    if (directories) {
      let directory = dirname(path);
      while (directory !== folder) { directories.add(directory); directory = dirname(directory); }
    }
  }
  if (directories) {
    for (const directory of [...directories].sort((a, b) => b.length - a.length)) syncExportDirectory(directory);
    syncExportDirectory(dirname(folder));
  }
}
export async function digestFile(path, progress) {
  return digestChunks(createReadStream(path), progress);
}
export async function digestChunks(chunks, progress, onChunk) {
  const digest = createHash('sha256');
  let bytes = 0;
  for await (const chunk of chunks) {
    digest.update(chunk);
    if (progress) { bytes += Buffer.byteLength(chunk); progress(bytes); }
    onChunk?.(chunk);
  }
  return digest.digest('hex');
}
export async function writeVerifiedFile(source, path, progress) {
  const digest = createHash('sha256'); let bytes = 0;
  await pipeline(source, new Transform({ transform(chunk, encoding, callback) {
    try {
      chargeRolloutBytes('written', chunk.length);
      digest.update(chunk); bytes += chunk.length; progress?.(bytes); callback(null, chunk);
    } catch (error) { callback(error); }
  } }), createWriteStream(path, { flags: 'wx', mode: 0o600 }));
  const sha256 = digest.digest('hex');
  if (await digestFile(path, progress) !== sha256) reject('Export copy verification failed.');
  return { file: basename(path), bytes, sha256 };
}
// JSON.parse must validate syntax first. Scan raw scalar tokens iteratively so
// duplicate properties cannot hide overflow or escaped lone surrogates from the
// reviver. Valid duplicate keys retain JSON.parse's normal last-value semantics.
function rawJsonScalars(text) {
  let scalarStrings = true, finiteNumbers = true;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') {
      const start = i;
      let unicodeEscape = false;
      while (++i < text.length && text[i] !== '"') {
        if (text[i] === '\\') { if (text[i + 1] === 'u') unicodeEscape = true; i++; }
      }
      // Strict UTF-8 already guarantees literal characters are scalar strings.
      if (scalarStrings && unicodeEscape && !JSON.parse(text.slice(start, i + 1)).isWellFormed()) scalarStrings = false;
    } else if (text[i] === '-' || (text[i] >= '0' && text[i] <= '9')) {
      const start = i;
      while (i + 1 < text.length && /[0-9eE+.-]/.test(text[i + 1])) i++;
      if (finiteNumbers && !Number.isFinite(Number(text.slice(start, i + 1)))) finiteNumbers = false;
    }
  }
  return { scalarStrings, finiteNumbers };
}

// Lineage validation needs raw tokens for every record. A read-only projection
// can request them by record type, without a reviver walk over every message.
// Always choose on parsed JSON, including escaped keys and duplicate fields.
function parseHistoryRecord(text, numberTokens, line, end) {
  if (numberTokens !== true) {
    const value = JSON.parse(text);
    if (!numberTokens || !numberTokens(value)) return { value, line, end };
  }
  const tokens = new WeakMap();
  const value = JSON.parse(text, function(key, value, context) {
    if (typeof value === 'number') {
      let fields = tokens.get(this);
      if (!fields) tokens.set(this, fields = {});
      fields[key] = context?.source;
    }
    return value;
  });
  return { value, line, end, numberTokens: tokens, ...rawJsonScalars(text) };
}

// Bounded line parsing preserves byte offsets; never silently drop malformed records.
export async function* jsonLines(path, { maxLine = 128 * 1024 * 1024, progress, endByte, numberTokens = false, onChunk, expectedOwner, ...io } = {}) {
  const pieces = [];
  let length = 0, offset = 0, line = 0;
  let first = true;
  const compressedOwner = expectedOwner && rolloutCodec(path) === 'zstd';
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let read = 0;
  for await (const chunk of rolloutChunks(path, { ...io, endByte })) {
    onChunk?.(chunk);
    read += chunk.length; progress?.(read);
    let start = 0, end;
    while ((end = chunk.indexOf(10, start)) !== -1) {
      if (length + end - start > maxLine) reject(`A history record exceeds the supported size at line ${line + 1}.`);
      let bytes = chunk.subarray(start, end + 1);
      if (pieces.length) {
        pieces.push(bytes);
        bytes = Buffer.concat(pieces, length + bytes.length);
        pieces.length = length = 0;
      }
      offset += bytes.length; line++;
      let text, record;
      try { text = decoder.decode(bytes); }
      catch { reject(`Invalid UTF-8 in history record at line ${line}.`); }
      // Only JSON whitespace may form a blank line. Preserve BOM/NBSP and all
      // other bytes for JSON.parse instead of normalizing malformed records.
      if (!/^[ \t\r\n]*$/.test(text)) {
        // JSON.parse diagnostics can quote private record contents. Report only the location.
        try { record = parseHistoryRecord(text, numberTokens, line, offset); }
        catch { reject(`Invalid JSON in history record at line ${line}.`); }
        if (first && expectedOwner) {
          const { value } = record;
          if (compressedOwner && (value?.type !== 'session_meta' || !UUID.test(value.payload?.id ?? ''))) reject('Compressed history has no valid session metadata.');
          if (value?.type === 'session_meta' && (typeof value.payload?.id !== 'string' || value.payload.id.toLowerCase() !== expectedOwner.toLowerCase())) reject('Rollout metadata does not match its owner.');
        }
        first = false;
        yield record;
      }
      start = end + 1;
    }
    if (start < chunk.length) { pieces.push(chunk.subarray(start)); length += chunk.length - start; }
    if (length > maxLine) reject(`A history record exceeds the supported size at line ${line + 1}.`);
  }
  if (length) reject(`History ends in an incomplete record at line ${line + 1}; close writers and retry.`);
  if (first && compressedOwner) reject('Compressed history has no session metadata.');
}
export function readBundle(directory, key) {
  return readBundleAtRoot(realpathSync(directory), key);
}
function readBundleAtRoot(root, key, manifestPresent = false) {
  if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(key ?? '')) reject('Use a snapshot key, not a file path.');
  const folder = join(root, key), path = join(folder, 'manifest.json');
  if (!manifestPresent && !exists(path)) return null;
  if (regularFile(path, root).size > MAX_MANIFEST_BYTES) reject('Export manifest exceeds the supported size.');
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  if (manifest.format === FORMAT && Number.isInteger(manifest.schemaVersion) && manifest.schemaVersion > 3) reject('Unsupported export schema; update agent before reading this snapshot.');
  if (manifest.format !== FORMAT || ![2, 3].includes(manifest.schemaVersion) || manifest.complete !== true) return null;
  if (!UUID.test(manifest.session?.id ?? '') || !Array.isArray(manifest.files) || !Number.isFinite(Date.parse(manifest.exportedAt))) reject('Invalid session export manifest.');
  return { folder, key, manifest };
}
export function* iterateBundles(directory) {
  const root = realpathSync(directory);
  for (const entry of readdirSync(root, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
    if (!exists(join(root, entry.name, 'manifest.json'))) continue;
    const bundle = readBundleAtRoot(root, entry.name, true);
    if (bundle) yield bundle;
  }
}
export const listBundles = directory => [...iterateBundles(directory)];
// The optional history reader sees the very bytes being hashed. Its results
// are provisional until every member, including the final chunk, passes.
export async function verifyBundle(bundle, progress, onConversationChunk, { forDeletion = false } = {}) {
  if (snapshotDigest(bundle.manifest) !== bundle.manifest.contentDigest) reject('Saved export metadata failed integrity verification.');
  const names = new Set();
  const members = [];
  for (const file of bundle.manifest.files) {
    if (!file || !/^[0-9a-f]{64}$/.test(file.sha256 ?? '') || !Number.isSafeInteger(file.bytes) || file.bytes < 0 || names.has(file.file)) reject('Invalid export file inventory.');
    names.add(file.file);
    const { path, stat } = bundleMember(bundle.folder, file.file);
    if (stat.size !== file.bytes) reject('Saved export failed integrity verification.');
    members.push({ path, file });
  }
  if (!names.has('conversation.md') || !(names.has('rollout.jsonl') !== names.has('rollout.jsonl.zst'))) reject('Required export files are missing or ambiguous.');
  if (bundle.manifest.schemaVersion === 2 && [...names].some(name => name.endsWith('.zst'))) reject('Compressed history requires export schema v3.');
  verifyIndexedHistory(bundle.manifest);
  verifyBoardCoverage(bundle.manifest);
  verifyAttachmentMetadataCoverage(bundle.manifest);
  verifyDynamicToolsCoverage(bundle.manifest);
  verifySessionStateCoverage(bundle.manifest);
  verifyRolloutImageCoverage(bundle.manifest);
  const verified = bundle.manifest.schemaVersion === 3 ? await verifyArtifacts(bundle, progress, forDeletion) : new Set();
  // Bound disk pressure and await both workers even if one fails. No background
  // verification can continue after this function returns or throws.
  let next = 0, failed = false;
  const worker = async () => {
    while (!failed && next < members.length) {
      const { path, file } = members[next++];
      if (verified.has(file.file)) continue; // Decoder pass already verified physical SHA as well.
      try {
        const report = progress && (read => progress(read, file.bytes));
        // V2 has no separate artifact pass. Recheck the envelopes during the
        // hash pass for deletion, even when an older writer omitted warnings.
        if (forDeletion && (file.file === 'rollout.jsonl' || file.file.startsWith('rollouts/'))) {
          const decoded = await inspectRollout(path, bundle.folder, report, bundle.manifest.session.id, true);
          if (decoded.storedSha256 !== file.sha256) reject('Saved export failed integrity verification.');
          continue;
        }
        const observe = file.file === 'conversation.md' ? onConversationChunk : undefined;
        if (await digestChunks(createReadStream(path), report, observe) !== file.sha256) reject('Saved export failed integrity verification.');
      } catch (error) { failed = true; throw error; }
    }
  };
  const results = await Promise.allSettled(Array.from({ length: Math.min(2, members.length) }, worker));
  const error = results.find(result => result.status === 'rejected');
  if (error) throw error.reason;
}

async function inspectRollout(path, root, progress, expectedOwner, forDeletion) {
  const info = {};
  // Consume through EOF even when only the first record identifies the owner.
  for await (const { value } of jsonLines(path, { root, info, progress, expectedOwner })) {
    if (forDeletion && hasExternalRolloutImages(value)) reject('External rollout image references cannot be verified for deletion.');
  }
  return info;
}

export async function verifyArtifacts(bundle, progress, forDeletion = false) {
  const m = bundle.manifest, artifacts = m.sourceArtifacts;
  if (m.validation?.policy !== ROLLOUT_POLICY || m.validation.decoder !== 'node-zstd-strict'
    || typeof m.validation.node !== 'string' || Object.keys(m.validation).some(key => !['policy', 'decoder', 'node'].includes(key))
    || !Array.isArray(artifacts) || !artifacts.length || !Array.isArray(m.sources)
    || m.artifactSetDigest !== fingerprint(artifacts)) reject('Invalid physical rollout coverage.');
  const seen = new Set(), paths = new Set();
  const members = new Map(m.files.map(file => [file.file, file]));
  const sources = new Map();
  for (const source of m.sources) {
    if (!source || typeof source.file !== 'string' || sources.has(source.file)) reject('Invalid physical rollout source inventory.');
    sources.set(source.file, source);
  }
  for (const artifact of artifacts) {
    if (!artifact || typeof artifact !== 'object') reject('Invalid physical rollout inventory.');
    const { retainedFile, retention, codec, storedBytes, storedSha256, decodedBytes, decodedSha256 } = artifact;
    const member = members.get(retainedFile);
    const source = sources.get(retainedFile);
    if (seen.has(retainedFile) || !member || retention !== 'full-physical' || !UUID.test(artifact.rolloutId ?? '') || source?.id !== artifact.rolloutId
      || artifact.threadId !== m.session.id || typeof artifact.sourcePath !== 'string'
      || /[\\:\u0000-\u001f]/.test(artifact.sourcePath) || artifact.sourcePath.split('/').some(p => !p || p === '..' || p === '.')
      || !/^(sessions|archived_sessions)\//i.test(artifact.sourcePath)
      || !['identity', 'zstd'].includes(codec) || codec !== rolloutCodec(retainedFile)
      || storedBytes !== member.bytes || storedSha256 !== member.sha256
      || !Number.isSafeInteger(decodedBytes) || decodedBytes < 0 || !/^[0-9a-f]{64}$/.test(decodedSha256 ?? '')) reject('Invalid physical rollout inventory.');
    const sourceId = rolloutIdentity(artifact.sourcePath);
    if (sourceId?.thread !== artifact.threadId || sourceId?.rollout !== artifact.rolloutId
      || rolloutCodec(artifact.sourcePath) !== codec || paths.has(artifact.sourcePath.toLowerCase())) reject('Invalid physical rollout identity.');
    seen.add(retainedFile); paths.add(artifact.sourcePath.toLowerCase());
    const decoded = await inspectRollout(bundleFile(bundle.folder, retainedFile), bundle.folder, read => progress?.(read, decodedBytes), artifact.threadId, forDeletion);
    if (decoded.storedBytes !== storedBytes || decoded.storedSha256 !== storedSha256
      || decoded.decodedBytes !== decodedBytes || decoded.decodedSha256 !== decodedSha256) reject('Saved decoded history failed integrity verification.');
  }
  const owned = m.files.filter(f => /^rollout\.jsonl(?:\.zst)?$/.test(f.file) || f.file.startsWith('rollouts/'));
  if (owned.length !== seen.size || owned.some(f => !seen.has(f.file))) reject('Incomplete physical rollout inventory.');
  return seen;
}

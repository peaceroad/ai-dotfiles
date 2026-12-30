import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, renameSync, statSync, lstatSync, realpathSync, openSync, closeSync, unlinkSync, chmodSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const recordRetryDelays = [10, 20, 40, 80, 160];
let recordRetrySignal;

export const digest = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
export const readJson = file => JSON.parse(readFileSync(file, 'utf8'));
export function readRecord(root) {
  const state = readJson(join(root, 'record.json'));
  if (state.schema !== 1 || !state.contract || state.contractHash !== digest(state.contract)) {
    throw new Error('Recorded contract is missing or its hash changed; inspect the evidence before continuing.');
  }
  return state;
}
export const jsonText = (value, indent = 2) => `${JSON.stringify(value, null, indent)}\n`;
export function saveJson(file, value) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const text = jsonText(value);
  replaceFile(file, text);
  return text;
}

// Source replacements preserve permissions. Only JSON publication retries
// sharing conflicts, since a source replacement requires a fresh preflight.
function replaceFile(file, content, sourceMode) {
  const temp = `${file}.${randomUUID()}.tmp`;
  const fd = openSync(temp, 'wx', 0o600); // Only clean up a file this save created.
  let published = false;
  try {
    try { writeFileSync(fd, content); }
    finally { closeSync(fd); }
    if (sourceMode !== undefined) chmodSync(temp, sourceMode);
    for (let attempt = 0; ; attempt++) {
      try { renameSync(temp, file); published = true; break; }
      catch (error) {
        if (sourceMode !== undefined || process.platform !== 'win32' || attempt >= recordRetryDelays.length
          || (error.code !== 'EPERM' && error.code !== 'EBUSY')) throw error;
        // Windows can briefly deny replacement even when both files are writable.
        // Retry only publication of this staged value; never delete the old record
        // or repeat model work. Keep this synchronous store's total wait bounded.
        recordRetrySignal ??= new Int32Array(new SharedArrayBuffer(4));
        Atomics.wait(recordRetrySignal, 0, 0, recordRetryDelays[attempt]);
      }
    }
  } finally { if (!published && existsSync(temp)) unlinkSync(temp); }
}

export function portablePath(value) {
  if (typeof value !== 'string' || !value || value.includes('\\') || value.includes(':') || value.startsWith('/') || value.split('/').some(p => !p || p === '.' || p === '..') || /[\x00-\x1f]/.test(value)) {
    throw new Error('Expected a portable, non-traversing relative file path.');
  }
  return value;
}

export function inside(root, path) {
  const rel = relative(root, path);
  return !isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`);
}

export function safeFile(root, name, { existing = true } = {}) {
  portablePath(name);
  const base = realpathSync(root);
  const parts = name.split('/');
  let path = base;
  for (let i = 0; i < parts.length; i++) {
    path = join(path, parts[i]);
    const metadata = lstatSync(path, { throwIfNoEntry: false });
    if (!metadata) {
      if (existing) throw new Error(`Missing bundle file: ${name}`);
      continue;
    }
    if (metadata.isSymbolicLink() || !inside(base, realpathSync(path))) throw new Error('Symlink or path escape in bundle.');
    if (i < parts.length - 1 && !metadata.isDirectory()) throw new Error('Bundle parent is not a directory.');
    if (i === parts.length - 1 && !metadata.isFile()) throw new Error('Bundle entries must be files.');
  }
  return path;
}

export function snapshot(spec, base = process.cwd()) {
  if (!spec || typeof spec.root !== 'string' || !Array.isArray(spec.files) || !spec.files.length) throw new Error('A bundle needs root and a nonempty files array.');
  const root = resolve(base, spec.root);
  const files = Object.create(null);
  for (const name of [...spec.files].sort()) {
    if (Object.hasOwn(files, name)) throw new Error('Duplicate bundle file.');
    const bytes = readFileSync(safeFile(root, name));
    if (bytes.length > 512 * 1024 || bytes.includes(0)) throw new Error('Only bounded text files are supported.');
    // Treat a leading BOM as content, matching UTF-8 application and rollback.
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    files[name] = text;
  }
  return { hash: digest(files), files };
}

const validReplacementText = content => typeof content === 'string' && content.isWellFormed() && !content.includes('\0') && Buffer.byteLength(content) <= 512 * 1024;

export function editBundle(parent, edits, editable) {
  if (!Array.isArray(edits) || !edits.length) throw new Error('A candidate needs at least one edit.');
  const files = { ...parent.files }, touched = new Set();
  for (const edit of edits) {
    const path = portablePath(edit.path);
    if (!editable.includes(path) || !Object.hasOwn(files, path) || touched.has(path)) throw new Error('Edit outside declared files or duplicate edit.');
    if (!/\.(md|txt|json)$/.test(path)) throw new Error('This runner supports text/data candidates only, not executable helper changes.');
    if (!validReplacementText(edit.content)) throw new Error('Invalid replacement text.');
    files[path] = edit.content.replace(/\r\n?/g, '\n');
    touched.add(path);
  }
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  return { hash: digest(sorted), files: sorted };
}

export function outsideRepositories(path) {
  let ancestor = resolve(path);
  while (!existsSync(ancestor)) {
    const parent = dirname(ancestor);
    if (parent === ancestor) throw new Error('Cannot locate an accessible parent of the experiment directory.');
    ancestor = parent;
  }
  ancestor = realpathSync(ancestor);
  while (true) {
    const marker = join(ancestor, '.git');
    const metadata = lstatSync(marker, { throwIfNoEntry: false });
    // An empty directory alone is not a Git worktree. Still reject gitfiles,
    // symlinks, nonempty/incomplete metadata and unreadable markers; keep
    // checking ancestors so an empty nested placeholder cannot hide a repo.
    if (metadata && (!metadata.isDirectory() || readdirSync(marker).length > 0)) {
      throw new Error('Experiment records must be outside a Git working tree, including ignored directories.');
    }
    if (dirname(ancestor) === ancestor) break;
    ancestor = dirname(ancestor);
  }
}

export function openStore(root, contract, { now = Date.now } = {}) {
  outsideRepositories(root);
  // Without a supplied contract the caller can only open an existing record.
  if (contract !== undefined) mkdirSync(root, { recursive: true, mode: 0o700 });
  else if (!existsSync(root)) throw new Error('Experiment directory does not exist.');
  // Never silently chmod a caller-owned or shared directory. POSIX modes do
  // not verify Windows ACLs; those require an owner-controlled location.
  if (process.platform !== 'win32' && (statSync(root).mode & 0o077)) {
    throw new Error('Experiment directory permits group or other access. Choose a private directory or review its permissions before continuing.');
  }
  const lock = join(root, 'run.lock');
  let fd;
  try { fd = openSync(lock, 'wx', 0o600); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error('Experiment is locked. Verify the prior runner has stopped before removing run.lock.');
  }
  const file = join(root, 'record.json');
  const close = () => { closeSync(fd); unlinkSync(lock); };
  try {
    writeFileSync(fd, `${JSON.stringify({ pid: process.pid })}\n`);
    const fresh = contract !== undefined && !existsSync(file);
    const state = fresh ? {
      schema: 1, id: randomUUID(), contractHash: digest(contract), contract, started: now(),
      trials: [], candidates: [], decisions: [], observations: [], application: null,
    } : readRecord(root);
    if (!fresh && contract !== undefined && state.contractHash !== digest(contract)) throw new Error('Contract, source, model, or controller version changed. Start a new experiment.');
    // Omit indentation only during a running experiment. Keep every atomic
    // checkpoint and the usual readable layout for completed and older records.
    const save = () => replaceFile(file, jsonText(state, state.contract.evidenceVersion === 1 && !state.evidenceHash ? 0 : 2));
    let changed = fresh;
    if (contract !== undefined) for (const trial of state.trials) {
      if (trial.status !== 'running') continue;
      trial.status = 'interrupted';
      trial.reason = 'Runner stopped without a terminal record; inspect before any retry.';
      changed = true;
    }
    if (changed) save();
    return { root, state, now, save, close };
  } catch (error) { close(); throw error; }
}

export const validUsage = usage => Number.isSafeInteger(usage?.input_tokens) && usage.input_tokens >= 0
  && Number.isSafeInteger(usage.output_tokens) && usage.output_tokens >= 0;
export const terminalStatus = status => ['completed', 'runtime_error', 'timeout', 'interrupted', 'unsupported', 'cleanup_unconfirmed'].includes(status);

export function usageTotals(trials) {
  let input = 0, output = 0, unknown = 0;
  for (const t of trials) {
    if (validUsage(t.usage)) {
      input += t.usage.input_tokens; output += t.usage.output_tokens;
    } else unknown++;
  }
  return { input_tokens: input, output_tokens: output, unknown_trials: unknown };
}

export const reservedCalls = trials => trials.reduce((n, t) => t.reserved || t.attempted ? n + 1 : n, 0);

// Trials are append-only within an open store. Rebuild this transient index
// from the locked record on each new invocation, without serializing it.
export function trialByKey(store, key) {
  if (!store.trialsByKey) {
    const index = new Map();
    for (const trial of store.state.trials) {
      if (index.has(trial.key)) throw new Error('Duplicate trial key in the recorded experiment.');
      index.set(trial.key, trial);
    }
    store.trialsByKey = index;
  }
  return store.trialsByKey.get(key);
}

// Pending reservations count against the shared budget, including nested calls.
export async function measuredCall(store, key, role, request, invoke, budget) {
  let trial = trialByKey(store, key);
  const requestHash = digest(request);
  if (trial) {
    if (trial.requestHash !== requestHash || trial.role !== role) throw new Error('Trial key reused with a different request.');
    if (trial.status !== 'awaiting_response') return trial;
  } else {
    const { trials, started } = store.state;
    const now = store.now(), elapsed = now - started;
    let stop = null;
    if (trials.some(t => ['cleanup_unconfirmed', 'interrupted', 'not_dispatched'].includes(t.status))) stop = 'Prior execution needs reconciliation or was cancelled.';
    else if (reservedCalls(trials) >= budget.maxCalls) stop = 'Call budget reached.';
    else if (elapsed >= budget.maxMs) stop = 'Elapsed-time budget reached.';
    else if (budget.maxTokens) {
      const used = usageTotals(trials.filter(t => t.attempted));
      if (used.input_tokens + used.output_tokens >= budget.maxTokens || used.unknown_trials > 0) stop = 'Token accounting cannot allow another call.';
    }
    trial = { key, role, requestHash, started: now, status: stop ? 'budget_stopped' : 'running',
      attempted: !stop && !invoke.deferred, reserved: !stop, timeoutMs: Math.min(budget.callTimeoutMs, budget.maxMs - elapsed), request };
    if (stop) trial.reason = stop;
    trials.push(trial);
    store.trialsByKey.set(key, trial);
    store.save(); // Never start paid work before its reservation is durable.
    if (stop) return trial;
  }
  try {
    const binding = invoke.deferred ? { runId: store.state.id, pending: trial.pending, executionId: trial.executionId,
      receipt: trial.receipt, receiptHash: trial.receiptHash } : {};
    const result = await invoke({ ...request, ...binding, trialKey: key, timeoutMs: trial.timeoutMs, deadline: trial.started + trial.timeoutMs });
    Object.assign(trial, result);
    trial.attempted = true; delete trial.pending; delete trial.receipt;
    if (!terminalStatus(trial.status)) {
      trial.status = 'runtime_error'; trial.reason = 'Invalid adapter terminal status.';
    }
    if (trial.status === 'completed' && typeof trial.output !== 'string') {
      trial.status = 'runtime_error'; trial.reason = 'Adapter completed without a text result.';
    }
  } catch (e) {
    if (e.code === 'HOST_RESPONSE_PENDING') {
      if (trial.status !== 'awaiting_response') {
        trial.status = 'awaiting_response'; trial.pending = e.pending; store.save();
      }
      throw e;
    }
    if (e.code === 'HOST_INPUT_UNAVAILABLE') throw e;
    trial.status = 'runtime_error'; trial.reason = e.message;
  }
  trial.ended = store.now();
  trial.elapsedMs = trial.ended - trial.started;
  store.save();
  return trial;
}

export function sameFileNames(a, b) {
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every(name => Object.hasOwn(b, name));
}

export function verifySelection(state, final) {
  const start = state.contract.experiment.target, selected = final.bundle;
  if (!selected?.files || !sameFileNames(start.files, selected.files)) throw new Error('Selected bundle changed the declared files.');
  if (!Object.values(selected.files).every(validReplacementText)) throw new Error('Invalid replacement text.');
  const accepted = state.candidates.findLast(c => c.experiment === 'main' && c.status === 'accept');
  if (digest(start.files) !== start.hash || digest(selected.files) !== selected.hash || selected.hash !== final.selectedHash
    || accepted?.hash !== selected.hash || digest(accepted.files) !== selected.hash) throw new Error('Selected bundle differs from the accepted candidate.');
}

export function applyBundle(root, baseline, candidate) {
  // Lossy UTF-8 decoding would hide byte changes that become replacement characters.
  const hasContent = (file, content) => readFileSync(file).equals(Buffer.from(content, 'utf8'));
  if (!sameFileNames(baseline.files, candidate.files)) throw new Error('Adding or removing source files is not supported by this applicator.');
  // Check the entire relevant bundle before writing any file; never reset a tree.
  for (const [name, content] of Object.entries(baseline.files)) {
    if (!hasContent(safeFile(root, name), content)) throw new Error(`Intervening edit in ${name}; application refused.`);
  }
  const changed = Object.keys(candidate.files).filter(n => candidate.files[n] !== baseline.files[n]);
  for (const name of changed) {
    // Retained candidates can bypass editBundle; validate all replacements before writing.
    if (!validReplacementText(candidate.files[name])) throw new Error('Invalid replacement text.');
  }
  const written = [];
  const replace = (file, content) => replaceFile(file, content, lstatSync(file).mode);
  try {
    for (const name of changed) {
      const file = safeFile(root, name);
      // Catch common concurrent edits again immediately before each replacement.
      if (!hasContent(file, baseline.files[name])) throw new Error(`Concurrent edit in ${name}.`);
      replace(file, candidate.files[name]); written.push(name);
    }
  } catch (e) {
    for (const name of written.reverse()) {
      const file = safeFile(root, name);
      if (hasContent(file, candidate.files[name])) replace(file, baseline.files[name]);
    }
    throw e;
  }
  return changed;
}

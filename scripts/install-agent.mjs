#!/usr/bin/env node
// Repository-owned installer; no external dependencies.
import * as fs from 'node:fs';
import { dirname, join, resolve, relative, isAbsolute, delimiter } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { runtimePayload } from '../tools/agent/agent-info.mjs';
import { CODEX_TOOLS } from '../tools/agent/codex/codex.mjs';

const installer = fileURLToPath(import.meta.url);
const repository = resolve(dirname(installer), '..');
const marker = '@ai-dotfiles agent-dev-runtime managed';
const coreMarkers = [marker, '@ai-dotfiles agent-command v1'];
const stat = path => { try { return fs.lstatSync(path); } catch (error) { if (error.code === 'ENOENT') return null; throw error; } };
const hasMarker = (content, markers) => content.toString('utf8').split(/\r?\n/, 8).some(line => markers.some(value => line.includes(value)));
const same = (a, b) => process.platform === 'win32' ? resolve(a).toLowerCase() === resolve(b).toLowerCase() : resolve(a) === resolve(b);
export function displayPath(path) {
  const suffix = relative(homedir(), resolve(path));
  if (!suffix) return '~';
  if (!isAbsolute(suffix) && suffix !== '..' && !suffix.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`)) return `~/${suffix.replaceAll('\\', '/')}`;
  return `[custom]/${resolve(path).split(/[\\/]/).at(-1)}`;
}

function assertParents(path, checked) {
  // Refuse redirected destinations, including Windows junctions, even with --force.
  for (let parent = dirname(path); ; parent = dirname(parent)) {
    if (checked.has(parent)) break;
    const info = stat(parent);
    if (info && (!info.isDirectory() || info.isSymbolicLink())) throw new Error(`Installation parent must be a real directory: ${displayPath(parent)}`);
    checked.add(parent);
    if (dirname(parent) === parent) break;
  }
}

// macOS can accept a case alias but only native realpath returns the stored spelling.
// Keep Windows short paths intact for the installer's home-relative display policy.
const installationPath = process.platform === 'darwin' ? fs.realpathSync.native : fs.realpathSync;

function canonicalRoot(value) {
  const root = resolve(value);
  const info = stat(root);
  if (info && !info.isDirectory()) throw new Error(`Installation root must be a real directory: ${displayPath(root)}`);
  if (info) return installationPath(root);
  // Resolve existing ancestors, including macOS /tmp -> /private/tmp, once.
  let ancestor = dirname(root);
  while (!stat(ancestor)) {
    const parent = dirname(ancestor);
    if (parent === ancestor) throw new Error('Installation filesystem root is unavailable.');
    ancestor = parent;
  }
  return resolve(installationPath(ancestor), relative(ancestor, root));
}

const sha256 = content => createHash('sha256').update(content).digest('hex');

function readTarget(target) {
  const info = stat(target);
  if (!info) return null;
  if (!info.isFile()) throw new Error(`Installation target must be a regular file: ${displayPath(target)}`);
  return fs.readFileSync(target);
}

function checkUnchanged(target, previous, checked = new Set()) {
  assertParents(target, checked);
  const current = readTarget(target);
  if (previous === null ? current !== null : !current?.equals(previous)) {
    throw new Error(`File changed during installation: ${displayPath(target)}. Review before retrying.`);
  }
}

function readReceipt(bytes, target) {
  if (bytes === null) return {};
  let record;
  try { record = JSON.parse(bytes); } catch { /* Reject unreadable installer state below. */ }
  if (record?.schemaVersion !== 1 || record.managedBy !== 'ai-dotfiles/install-agent'
      || !record.files || typeof record.files !== 'object' || Array.isArray(record.files)
      || !Object.keys(record.files).length
      || Object.values(record.files).some(value => typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value))) {
    throw new Error(`Invalid installation receipt: ${displayPath(target)}. Preserve the file and review it before retrying.`);
  }
  return record.files;
}

// Preserve unknown legacy bytes and any explicitly authorized replacements.
// Destination paths come only from this checkout, never from a previous receipt.
function preserveOriginals(items, state, dryRun, log) {
  if (!items.length) return;
  let root;
  if (!dryRun) {
    assertParents(join(state, 'agent-install.json'), new Set());
    fs.mkdirSync(state, { recursive: true, mode: 0o700 });
    root = fs.mkdtempSync(join(state, 'agent-install-backup-'));
    log(`Backup directory: ${displayPath(root)}`);
  }
  for (const item of items) {
    if (!dryRun) {
      const target = join(root, item.key);
      assertParents(target, new Set());
      fs.mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      fs.writeFileSync(target, item.previous, { flag: 'wx', mode: 0o600 });
      checkUnchanged(target, item.previous);
    }
    log(`${dryRun ? 'Would back up' : 'Backed up'}: ${displayPath(item.target)}`);
  }
}

function replaceFile(target, content, previous, mode = 0o644) {
  assertParents(target, new Set());
  fs.mkdirSync(dirname(target), { recursive: true });
  const temporary = join(dirname(target), `.agent-install-${randomUUID()}.tmp`);
  // Acquire ownership before cleanup: an EEXIST collision belongs to someone else.
  const fd = fs.openSync(temporary, 'wx', mode);
  let primaryError;
  let renamed = false;
  try {
    try { fs.writeFileSync(fd, content); }
    catch (error) { primaryError = error; throw error; }
    finally {
      try { fs.closeSync(fd); }
      catch (error) {
        if (!primaryError) throw error;
        primaryError.message += `\nAdditionally, closing the temporary file failed (${error.code}).`;
      }
    }
    checkUnchanged(target, previous);
    fs.renameSync(temporary, target);
    renamed = true;
  } catch (error) { primaryError = error; throw error; }
  finally {
    if (!renamed) {
      try { fs.unlinkSync(temporary); }
      catch (error) {
        if (error.code !== 'ENOENT') {
          if (!primaryError) throw error;
          primaryError.temporaryCleanupFailed = true;
          primaryError.message += `\nAdditionally, temporary file cleanup failed (${error.code}).`;
        }
      }
    }
  }
}

export function installAgent({ agentsRoot = join(homedir(), '.agents'), binDir = join(homedir(), '.local', 'bin'), platform = process.platform, force = false, dryRun = false, searchPath = process.env.PATH ?? '', log = console.log } = {}) {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Node.js 24 or later is required.');
  if (!['win32', 'linux', 'darwin'].includes(platform)) throw new Error('Supported installer platforms are Windows, Linux, and macOS.');
  agentsRoot = canonicalRoot(agentsRoot);
  binDir = platform === 'win32' ? resolve(binDir) : canonicalRoot(binDir);
  const checkedParents = new Set();
  const runtime = join(agentsRoot, 'ai-dotfiles', 'runtime');
  const state = join(agentsRoot, 'ai-dotfiles', 'state');
  const receipt = join(state, 'agent-install.json');
  assertParents(receipt, checkedParents);
  const previousReceipt = readTarget(receipt);
  const previousHashes = readReceipt(previousReceipt, receipt);
  const payload = [], backups = [], modified = [];
  const add = (source, target, markers = coreMarkers) => payload.push({ source: join(repository, source), target: join(agentsRoot, target), markers });
  for (const item of runtimePayload(CODEX_TOOLS)) add(item.source, `ai-dotfiles/runtime/${item.target}`, item.markers);
  if (platform === 'win32') add('tools/agent/agent.cmd', 'scripts/agent.cmd');
  for (const item of payload) {
    assertParents(item.target, checkedParents);
    item.content = fs.readFileSync(item.source);
    if (!hasMarker(item.content, item.markers)) throw new Error(`Source is missing its managed marker: ${displayPath(item.source)}`);
    item.key = relative(agentsRoot, item.target).replaceAll('\\', '/');
    item.previous = readTarget(item.target);
    item.current = item.previous !== null && item.content.equals(item.previous);
    if (item.previous === null || item.current) continue;
    const managed = hasMarker(item.previous, item.markers);
    if (!force && !managed) {
      throw new Error(`Refusing to replace an unmanaged file: ${displayPath(item.target)}. Review it before using --force.`);
    }
    const last = previousHashes[item.key];
    if (!managed || last !== sha256(item.previous)) {
      if (last !== undefined) modified.push(displayPath(item.target));
      backups.push(item);
    }
  }
  if (modified.length && !force) {
    throw new Error(`Local changes since the last installation: ${modified.join(', ')}. Review and preserve edits before using --force.`);
  }
  const nextReceipt = Buffer.from(JSON.stringify({
    schemaVersion: 1, managedBy: 'ai-dotfiles/install-agent',
    files: Object.fromEntries(payload.map(item => [item.key, sha256(item.content)])),
  }, null, 2) + '\n');
  const entry = join(binDir, 'agent');
  const implementation = join(runtime, 'agent.mjs');
  let linkExists = false;
  if (platform !== 'win32') {
    assertParents(entry, checkedParents);
    const info = stat(entry);
    linkExists = !!info;
    if (info && (!info.isSymbolicLink() || !same(resolve(binDir, fs.readlinkSync(entry)), implementation))) throw new Error('Another file or link occupies the agent command. Resolve the collision before installing.');
    for (const directory of new Set(searchPath.split(delimiter))) {
      const candidate = resolve(directory, 'agent');
      if (same(candidate, entry) || !stat(candidate)) continue;
      // PATH can retain an alias such as macOS /tmp after the install root is canonicalized.
      if (same(join(installationPath(dirname(candidate)), 'agent'), entry)) continue;
      try { if (!fs.statSync(candidate).isFile()) continue; } catch (error) { if (error.code === 'ENOENT') continue; throw error; }
      try { fs.accessSync(candidate, fs.constants.X_OK); } catch { continue; }
      throw new Error('Another command named agent is already on PATH. Resolve the collision before installing.');
    }
  }
  // A retry accepts both the last completed version and already replaced files.
  checkUnchanged(receipt, previousReceipt);
  preserveOriginals(backups, state, dryRun, log);
  for (const item of payload) {
    if (dryRun || item.current) {
      log(`${item.current ? 'Current' : 'Would install/update'}: ${displayPath(item.target)}`);
      continue;
    }
    replaceFile(item.target, item.content, item.previous);
    log(`${item.previous === null ? 'Installed' : 'Updated'}: ${displayPath(item.target)}`);
  }
  if (platform !== 'win32') {
    if (!dryRun) {
      const mode = fs.statSync(implementation).mode;
      if ((mode & 0o111) !== 0o111) fs.chmodSync(implementation, mode | 0o111);
      if (!linkExists) {
        fs.mkdirSync(binDir, { recursive: true });
        fs.symlinkSync(relative(binDir, implementation), entry);
      }
    }
    log(`${dryRun ? 'Would ensure' : 'Ready'}: ${displayPath(entry)}`);
    if (!searchPath.split(delimiter).some(path => path && same(path, binDir))) log(`Add ${displayPath(binDir)} to your shell PATH, then run agent --help. Shell startup files were not modified.`);
  }
  // Publish the new baseline only after all files and the launcher are in place.
  if (!dryRun) {
    const verified = new Set();
    for (const item of payload) checkUnchanged(item.target, item.content, verified);
    if (!previousReceipt?.equals(nextReceipt)) replaceFile(receipt, nextReceipt, previousReceipt, 0o600);
  } else if (!previousReceipt?.equals(nextReceipt)) {
    log(`Would record installed hashes: ${displayPath(receipt)}`);
  }
}

function main(args) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/install-agent.mjs [--agents-root PATH] [--bin-dir PATH] [--dry-run] [--force]\nRequires Node.js 24 or later. Installs the shared runtime; Linux/macOS also create an agent link in ~/.local/bin.\nSkills are installed separately through the ai-dotfiles-cli plugin or as standalone Skills. Existing Skills are never updated or removed here.\nSettings remain untouched. Installer hashes and private backups live under ~/.agents/ai-dotfiles/state/.\nLocal edits stop updates. Review before using --force to back up and replace edited or unmanaged regular files.\nUnverified managed legacy files are backed up before updating. Redirected paths and command link conflicts always stop installation.\nWindows PATH registration is available through install-agent.ps1.');
      return;
    }
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--force') options.force = true;
    else if (arg === '--agents-root' || arg === '--bin-dir') {
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error('A path option requires a value.');
      options[arg === '--agents-root' ? 'agentsRoot' : 'binDir'] = args[++i];
    } else throw new Error('Unknown installer option. Use --help.');
  }
  if (process.platform === 'win32' && options.binDir) throw new Error('--bin-dir is only available on Linux and macOS.');
  installAgent(options);
}

// Node 24.0 and 24.1 lack import.meta.main. The entry path can still contain
// a junction or symlink that Node already resolved in the module URL.
function isInstallerEntry() {
  if (import.meta.main !== undefined) return import.meta.main;
  const entry = process.argv[1];
  if (!entry) return false;
  if (same(entry, installer)) return true;
  try { return same(fs.realpathSync(entry), installer); }
  catch { return false; } // Imports from stdin or eval may have no file entry.
}

if (isInstallerEntry()) {
  try { main(process.argv.slice(2)); } catch (error) {
    // Node filesystem errors embed absolute paths. Do not expose local paths.
    console.error(error.code ? `Installation failed (${error.code}); check destination permissions and file types.` : error.message);
    if (error.code && error.temporaryCleanupFailed) {
      console.error('Temporary file cleanup also failed; inspect .agent-install-*.tmp in the installation destination before retrying.');
    }
    process.exitCode = 1;
  }
}

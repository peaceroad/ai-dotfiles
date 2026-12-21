// Shared, read-only primitives. No network, installation, repair, or YAML parsing.
import fs from 'node:fs';
import path from 'node:path';

export const CODEX = 'codex';
export const AGENTS = 'agents';
export const INDEX = `${AGENTS}/skills-state/INDEX.md`;
export const MANIFESTS = `${AGENTS}/skills-state/manifests`;
export const SKILLS = `${AGENTS}/skills`;
export const PLUGINS = `${AGENTS}/plugins`;
export const PLUGIN_MANIFESTS = `${AGENTS}/plugins-state/manifests`;
export const validPluginName = value => typeof value === 'string' && value.length <= 64 && /^(?!.*--)(?!.*\.\.)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/u.test(value);
export function selectionTarget(name) {
  const parts = name.split(':');
  if (parts.length === 1 && validName(name)) return { kind: 'skill', name, packageRelative: 'SKILL.md', path: `${SKILLS}/${name}/SKILL.md`, manifest: `${MANIFESTS}/${name}.json`, link: `../skills/${name}/SKILL.md` };
  if (parts.length === 2 && validPluginName(parts[0]) && validName(parts[1])) {
    const [plugin, skill] = parts;
    return { kind: 'plugin', name: plugin, packageRelative: `skills/${skill}/SKILL.md`, path: `${PLUGINS}/${plugin}/skills/${skill}/SKILL.md`, manifest: `${PLUGIN_MANIFESTS}/${plugin}.json`, link: `../plugins/${plugin}/skills/${skill}/SKILL.md` };
  }
  return null;
}
const NAME = /^(?!.*--)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/u;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
export const validName = value => typeof value === 'string' && value.length <= 64 && NAME.test(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const safeString = value => typeof value === 'string' && value.isWellFormed() && value.trim().length > 0 && !CONTROL.test(value);
export function validRelative(value) {
  return safeString(value) && !value.includes('\\') && !value.includes(':') &&
    !value.startsWith('/') && value.split('/').every(part => part !== '' && part !== '.' && part !== '..');
}
export const supportedNode = version => /^\d+\./u.test(version) && Number(version.split('.')[0]) >= 24;
const display = target => target === '' ? '<root>' : validRelative(target) ? `<root>/${target}` : '<invalid-target>';

export function report(command) {
  return { schemaVersion: 1, command, status: 'verified', scope: { root: '<root>' }, data: {}, findings: [] };
}
export function finding(result, severity, code, target = '', detail) {
  const value = { severity, code, target: display(target) };
  if (detail !== undefined) value.detail = detail;
  result.findings.push(value);
}
export function finish(result, successfulStatus = 'verified') {
  const exitCode = result.findings.some(item => item.severity === 'unverified') ? 2 :
    result.findings.some(item => item.severity === 'mismatch') ? 1 : 0;
  result.status = exitCode === 2 ? 'unverified' : exitCode === 1 ? 'mismatch' : successfulStatus;
  return exitCode;
}
function usage(command) {
  return `node ${command}.mjs --managed-root <absolute-managed-root>${command === 'verify-skill-files' ? ' (--skill <name> | --plugin <name>) --against <absolute-package-tree>' : command === 'inspect-computer' ? '' : ' [--records [--direct <standalone-skill>]...]'}`;
}
function absoluteArgument(value, label) {
  if (!value || !path.isAbsolute(value) || (process.platform === 'win32' && path.parse(value).root.length === 1)) throw new Error(`absolute_${label}_required`);
  const components = value.slice(path.parse(value).root.length).split(path.sep === '\\' ? /[\\/]/u : '/');
  if (!value.isWellFormed() || components.some(part => part === '.' || part === '..') || CONTROL.test(value)) throw new Error(`invalid_${label}`);
  return path.normalize(value);
}
export function parseArgs(command, argv) {
  if (argv.length === 1 && ['--help', '-h'].includes(argv[0])) return { help: true };
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--managed-root' && options.root === undefined && argv[index + 1] && !argv[index + 1].startsWith('--')) {
      options.root = argv[++index];
    } else if (command === 'check-skill-index' && arg === '--records' && !options.records) {
      options.records = true;
    } else if (command === 'check-skill-index' && arg === '--direct' && validName(argv[index + 1])) {
      options.direct ??= new Set();
      const name = argv[++index];
      if (options.direct.has(name)) throw new Error('invalid_arguments');
      options.direct.add(name);
    } else if (command === 'verify-skill-files' && !options.name &&
      ((arg === '--skill' && validName(argv[index + 1])) || (arg === '--plugin' && validPluginName(argv[index + 1])))) {
      options.kind = arg === '--plugin' ? 'plugin' : 'skill';
      options.name = argv[++index];
    } else if (command === 'verify-skill-files' && arg === '--against' && options.against === undefined && argv[index + 1] && !argv[index + 1].startsWith('--')) {
      options.against = argv[++index];
    } else throw new Error('invalid_arguments');
  }
  if (options.direct && !options.records) throw new Error('invalid_arguments');
  options.root = absoluteArgument(options.root, 'root');
  if (command === 'verify-skill-files') {
    if (!options.name) throw new Error('explicit_scope_required');
    options.against = absoluteArgument(options.against, 'reference');
  }
  return options;
}
export function run(command, argv, action, successfulStatus = 'verified') {
  const result = report(command);
  if (!supportedNode(process.versions.node)) {
    finding(result, 'unverified', 'node_version_unsupported', '', 'Node.js >=24 is required; no runtime was installed.');
  } else {
    let options;
    try { options = parseArgs(command, argv); }
    catch (error) {
      finding(result, 'unverified', error.message, '', usage(command));
    }
    if (options?.help) {
      result.data = { usage: usage(command), nodeRequirement: '>=24', readOnly: true,
        exitCodes: { 0: 'verified or inspection complete (also help)', 1: 'confirmed mismatch', 2: 'unverified, read, runtime, or usage error' } };
      successfulStatus = 'help';
    } else if (options) {
      try {
        const access = new ReadOnlyRoot(options.root);
        access.stat('', 'directory');
        action(options, result, access);
      } catch (error) {
        addAccessFailure(result, error, '', 'unverified', error.target === '' ? 'management_root_missing' : 'missing');
      }
    }
  }
  const exitCode = finish(result, successfulStatus);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  process.exitCode = exitCode;
}

class AccessFailure extends Error {
  constructor(code, target, missing = false) {
    super(code);
    this.code = code;
    this.target = target;
    this.missing = missing;
  }
}
function accessFailure(error, target) {
  if (error instanceof AccessFailure) return error;
  // Do not expose native error messages: they contain absolute/private paths.
  const code = error?.code === 'ENOENT' ? 'missing' :
    ['EACCES', 'EPERM'].includes(error?.code) ? 'read_denied' : 'read_failed';
  return new AccessFailure(code, target, code === 'missing');
}
export function addAccessFailure(result, error, fallback, missingSeverity = 'unverified', missingCode = 'missing') {
  const failure = accessFailure(error, fallback);
  finding(result, failure.missing ? missingSeverity : 'unverified', failure.missing ? missingCode : failure.code, failure.target);
}
const sameIdentity = (a, b) => a.dev === b.dev && a.ino === b.ino && a.mode === b.mode && a.nlink === b.nlink;
const sameVersion = (a, b) => sameIdentity(a, b) && a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;

export class ReadOnlyRoot {
  constructor(root) { this.root = root; }
  absolute(relative) {
    if (relative !== '' && !validRelative(relative)) throw new AccessFailure('unsafe_path', relative);
    const absolute = path.join(this.root, ...relative.split('/'));
    const within = path.relative(this.root, absolute);
    if (within === '..' || within.startsWith(`..${path.sep}`) || path.isAbsolute(within)) throw new AccessFailure('outside_root', relative);
    return absolute;
  }
  stat(relative, expected) {
    const absolute = this.absolute(relative);
    const parsed = path.parse(absolute);
    const components = absolute.slice(parsed.root.length).split(path.sep).filter(Boolean);
    let cursor = parsed.root;
    let stat;
    // lstat every ancestor, including ancestors of --managed-root; never follow a known link.
    for (let index = -1; index < components.length; index++) {
      if (index >= 0) cursor = path.join(cursor, components[index]);
      try { stat = fs.lstatSync(cursor, { bigint: true }); }
      catch (error) { throw accessFailure(error, relative); }
      if (stat.isSymbolicLink()) throw new AccessFailure('unsupported_symlink', relative);
      if (index < components.length - 1 && !stat.isDirectory()) throw new AccessFailure('unsupported_ancestor_type', relative);
    }
    if (!stat.isFile() && !stat.isDirectory()) throw new AccessFailure('unsupported_file_type', relative);
    if (stat.isFile() && stat.nlink !== 1n) throw new AccessFailure('unsupported_hardlink', relative);
    if (expected === 'file' && !stat.isFile() || expected === 'directory' && !stat.isDirectory()) {
      throw new AccessFailure('unexpected_file_type', relative);
    }
    return stat;
  }
  read(relative) {
    const before = this.stat(relative, 'file');
    let fd;
    try {
      fd = fs.openSync(this.absolute(relative), fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
      const opened = fs.fstatSync(fd, { bigint: true });
      if (!opened.isFile() || opened.nlink !== 1n || !sameVersion(before, opened)) throw new AccessFailure('changed_during_read', relative);
      // Recheck ancestry after opening and after reading. This is not an atomic snapshot
      // or a hostile-concurrent-writer sandbox; maintenance must exclude parallel edits.
      if (!sameVersion(before, this.stat(relative, 'file'))) throw new AccessFailure('changed_during_read', relative);
      const bytes = fs.readFileSync(fd);
      if (!sameVersion(opened, fs.fstatSync(fd, { bigint: true })) || !sameVersion(before, this.stat(relative, 'file'))) {
        throw new AccessFailure('changed_during_read', relative);
      }
      return bytes;
    } catch (error) { throw accessFailure(error, relative); }
    finally { if (fd !== undefined) fs.closeSync(fd); }
  }
  list(relative) {
    const before = this.stat(relative, 'directory');
    try {
      const rawEntries = fs.readdirSync(this.absolute(relative), { encoding: 'buffer' });
      let entries;
      try { entries = rawEntries.map(entry => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(entry)); }
      catch { throw new AccessFailure('unsupported_path_encoding', relative); }
      if (!sameVersion(before, this.stat(relative, 'directory'))) throw new AccessFailure('changed_during_read', relative);
      return entries.sort();
    } catch (error) { throw accessFailure(error, relative); }
  }
}

export function parseIndex(bytes) {
  let source;
  try { source = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
  catch { return { error: 'index_encoding_invalid' }; }
  const lines = source.replaceAll('\r\n', '\n').split('\n');
  if (lines[0] !== '# Skills') return { error: 'index_title_invalid', line: 1 };
  let index = 1;
  const entries = [];
  const names = new Set();
  function blanks() { const start = index; while (lines[index] === '') index++; return index > start; }
  if (index === lines.length) return { entries };
  if (!blanks()) return { error: 'index_blank_required', line: index + 1 };
  while (index < lines.length) {
    const heading = /^## \[([^\]]+)\]\(([^)]+)\)$/u.exec(lines[index]);
    if (!heading) return { error: 'index_entry_invalid', line: index + 1 };
    const [, name, link] = heading;
    const target = selectionTarget(name);
    if (!target) return { error: 'index_name_invalid', line: index + 1 };
    if (names.has(name)) return { error: 'index_duplicate_name', line: index + 1 };
    if (link !== target.link) return { error: 'index_link_invalid', line: index + 1 };
    names.add(name);
    index++;
    if (!blanks()) return { error: 'index_blank_required', line: index + 1 };
    const description = [];
    while (index < lines.length && (lines[index] === '>' || (lines[index].startsWith('> ') && lines[index].length > 2))) {
      description.push(lines[index] === '>' ? '' : lines[index].slice(2));
      index++;
    }
    if (!description.some(line => line.trim().length > 0)) return { error: 'index_description_required', line: index + 1 };
    if (!blanks() || lines[index] !== '---') return { error: 'index_separator_required', line: index + 1 };
    index++;
    entries.push({ name, link, description: description.join('\n'), descriptionLines: description.length });
    if (index < lines.length && !blanks()) return { error: 'index_blank_required', line: index + 1 };
  }
  return { entries };
}

function validSource(source) {
  if (!object(source)) return false;
  const fields = ['repository', 'path', 'ref', 'commit'];
  return Object.keys(source).every(key => fields.includes(key)) && fields.every(key => safeString(source[key])) &&
    (source.path === '.' || validRelative(source.path)) && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u.test(source.commit);
}

export function validateManifest(value, name, kind = 'skill') {
  const plugin = kind === 'plugin';
  if (!object(value)) return 'manifest_object_required';
  if (![1, 3].includes(value.schemaVersion)) return 'manifest_schema_unsupported';
  const legacy = value.schemaVersion === 1;
  if (Object.keys(value).some(key => ![...(plugin ? ['kind'] : []), 'schemaVersion', 'name', 'source', 'localChanges', ...(legacy ? ['files', 'verification'] : [])].includes(key))) return 'manifest_unknown_field';
  if (plugin && value.kind !== 'plugin') return 'manifest_kind_invalid';
  if (!(plugin ? validPluginName(value.name) : validName(value.name)) || value.name !== name) return 'manifest_name_mismatch';
  if (!validSource(value.source)) return 'manifest_source_invalid';
  if (legacy) {
    if (!Array.isArray(value.files) || !value.files.length) return 'manifest_files_required';
    const paths = new Set();
    for (const item of value.files) {
      if (!object(item) || Object.keys(item).some(key => !['path', 'sha256'].includes(key)) || !validRelative(item.path) ||
        typeof item.sha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(item.sha256)) return 'manifest_file_invalid';
      if (paths.has(item.path)) return 'manifest_duplicate_path';
      paths.add(item.path);
    }
    if (!paths.has(plugin ? 'plugin.json' : 'SKILL.md')) return plugin ? 'manifest_plugin_file_required' : 'manifest_skill_file_required';
    for (const file of paths) {
      const parts = file.split('/');
      for (let length = 1; length < parts.length; length++) if (paths.has(parts.slice(0, length).join('/'))) return 'manifest_path_conflict';
    }
  }
  if ('localChanges' in value && !safeString(value.localChanges)) return 'manifest_local_changes_invalid';
  if ('verification' in value && (!object(value.verification) ||
    Object.keys(value.verification).some(key => key !== 'summary') || !safeString(value.verification.summary))) return 'manifest_verification_invalid';
  // Informational metadata never changes expected bytes, source identity,
  // selection, or the computed verdict.
  return null;
}

// Native parsing already checked the grammar but kept only the last value per key.
// Scan whole strings in the original JSON so braces inside values cannot affect scope.
function hasDuplicateKeys(text) {
  const objects = [];
  for (const [token] of text.matchAll(/[{}]|"(?:[^"\\]|\\.)*"\s*:?/gu)) {
    if (token === '{') objects.push(new Set());
    else if (token === '}') objects.pop();
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1));
      const keys = objects.at(-1);
      if (keys.has(key)) return true;
      keys.add(key);
    }
  }
  return false;
}

export function readManifest(access, result, name, kind = 'skill') {
  const target = `${kind === 'plugin' ? PLUGIN_MANIFESTS : MANIFESTS}/${name}.json`;
  let bytes;
  try { bytes = access.read(target); }
  catch (error) { addAccessFailure(result, error, target, 'mismatch', 'manifest_missing'); return null; }
  let value;
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    value = JSON.parse(text);
    if (hasDuplicateKeys(text)) {
      finding(result, 'mismatch', 'manifest_duplicate_key', target);
      return null;
    }
  } catch { finding(result, 'mismatch', 'manifest_json_invalid', target); return null; }
  const error = validateManifest(value, name, kind);
  if (error) { finding(result, 'mismatch', error, target); return null; }
  return value;
}
export function parsePluginMetadata(bytes) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const metadata = JSON.parse(text);
  if (hasDuplicateKeys(text)) throw new SyntaxError('duplicate plugin key');
  return metadata;
}

export function checkPluginIdentity(access, result, name) {
  const target = `${PLUGINS}/${name}/plugin.json`;
  let bytes;
  try { bytes = access.read(target); }
  catch (error) { addAccessFailure(result, error, target, 'mismatch', 'plugin_file_missing'); return; }
  let value;
  try { value = parsePluginMetadata(bytes); }
  catch { finding(result, 'mismatch', 'plugin_json_invalid', target); return; }
  if (!object(value) || value.name !== name) finding(result, 'mismatch', 'plugin_identity_mismatch', target);
}

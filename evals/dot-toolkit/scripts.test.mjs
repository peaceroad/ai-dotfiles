// All fixtures are invented, disposable inputs. No actual cloud configuration is read.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AGENTS, CODEX, selectionTarget, parseArgs, parseIndex, supportedNode, validName, validRelative, validateManifest } from '../../plugins/dot-toolkit/skills/dot-guidelines/scripts/lib.mjs';
import { createHash } from 'node:crypto';

const scripts = path.resolve(import.meta.dirname, '../../plugins/dot-toolkit/skills/dot-guidelines/scripts');
const commands = ['inspect-computer', 'check-skill-index', 'verify-skill-files'];
const digest = value => createHash('sha256').update(value).digest('hex');
const state = 'agents/skills-state';
function temporary(t) {
  // Canonicalize the test framework's temp parent, not the helper's requested root.
  const root = fs.mkdtempSync(path.join(fs.realpathSync(tmpdir()), 'dot-synthetic-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
function write(root, relative, content) {
  const absolute = path.join(root, relative);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, content);
}
function record(name = 'sample', files = { 'SKILL.md': '---\nname: sample\ndescription: |\n  Synthetic description.\n---\n' }) {
  return { schemaVersion: 1, name, source: { repository: 'https://example.invalid/repository', path: `skills/${name}`,
    ref: 'synthetic-ref', commit: 'a'.repeat(40) }, files: Object.entries(files).map(([name, content]) => ({ path: name, sha256: digest(content) })) };
}
function putSkill(root, name = 'sample', files = { 'SKILL.md': 'Synthetic skill; YAML semantics intentionally unchecked.\n' }, manifest = lightRecord(name)) {
  for (const [relative, content] of Object.entries(files)) write(root, `agents/skills/${name}/${relative}`, content);
  for (const [relative, content] of Object.entries(files)) write(root, `comparison/skill/${name}/${relative}`, content);
  write(root, `${state}/manifests/${name}.json`, JSON.stringify(manifest));
  return manifest;
}
function entry(name, description = 'Synthetic description.') {
  return `## [${name}](../skills/${name}/SKILL.md)\n\n${description.split('\n').map(line => line ? `> ${line}` : '>').join('\n')}\n\n---\n`;
}
function index(root, entries = [entry('sample')]) { write(root, `${state}/INDEX.md`, `# Skills\n\n${entries.join('\n')}`); }
function execute(command, args, options = {}) {
  const child = spawnSync(process.execPath, [path.join(scripts, `${command}.mjs`), ...args], { encoding: 'utf8', ...options });
  assert.equal(child.signal, null, child.stderr);
  assert.equal(child.stderr, '', child.stderr);
  let output;
  try { output = JSON.parse(child.stdout); }
  catch { assert.fail(`Expected JSON, got ${child.stdout}`); }
  assert.deepEqual(Object.keys(output), ['schemaVersion', 'command', 'status', 'scope', 'data', 'findings']);
  assert.equal(output.schemaVersion, 1);
  assert.equal(output.command, command);
  assert.equal(output.scope.root, '<root>');
  return { code: child.status, output, text: child.stdout };
}
function comparisonArgs(command, root, extra) {
  if (command !== 'verify-skill-files' || extra.includes('--against')) return extra;
  const flag = extra.includes('--plugin') ? '--plugin' : '--skill';
  const name = extra[extra.indexOf(flag) + 1];
  return name ? [...extra, '--against', path.join(root, 'comparison', flag.slice(2), name)] : extra;
}
function run(command, root, extra = [], options) { return execute(command, ['--managed-root', root, ...comparisonArgs(command, root, extra)], options); }
function lightRecord(name = 'sample') {
  const { files, ...value } = record(name);
  return { ...value, schemaVersion: 3 };
}
function codes(result) { return result.output.findings.map(item => item.code); }
function snapshot(root) {
  const records = [];
  function visit(relative = '') {
    const absolute = path.join(root, relative);
    const stat = fs.lstatSync(absolute, { bigint: true });
    records.push({ path: relative, mode: String(stat.mode), size: String(stat.size), mtime: String(stat.mtimeNs),
      content: stat.isSymbolicLink() ? fs.readlinkSync(absolute) : stat.isFile() ? fs.readFileSync(absolute).toString('base64') : null });
    if (stat.isDirectory()) for (const entry of fs.readdirSync(absolute).sort()) visit(path.join(relative, entry));
  }
  visit();
  return records;
}
function boot(command, root, code, extra = []) {
  extra = comparisonArgs(command, root, extra);
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', `
    import fs from 'node:fs';
    import path from 'node:path';
    ${code}
    process.argv = [process.execPath, ${JSON.stringify(path.join(scripts, `${command}.mjs`))}, '--managed-root', ${JSON.stringify(root)}, ...${JSON.stringify(extra)}];
    await import(${JSON.stringify(pathToFileURL(path.join(scripts, `${command}.mjs`)).href)});
  `], { encoding: 'utf8' });
  assert.equal(child.stderr, '');
  return { code: child.status, output: JSON.parse(child.stdout) };
}

function putPlugin(root, name = 'sample.plugin', extra = {}) {
  const files = {
    'plugin.json': JSON.stringify({ $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json', name }),
    'skills/sample/SKILL.md': '---\nname: sample\ndescription: Synthetic description.\n---\nRead ../../shared.txt.\n',
    'shared.txt': 'Package root resource.\n',
    'mcp.json': '{"mcpServers":{}}\n',
    'com.example.client/data.json': '{}\n',
    ...extra,
  };
  for (const [file, bytes] of Object.entries(files)) write(root, `agents/plugins/${name}/${file}`, bytes);
  for (const [file, bytes] of Object.entries(files)) write(root, `comparison/plugin/${name}/${file}`, bytes);
  const manifest = { ...lightRecord(name), kind: 'plugin' };
  manifest.source.path = `plugins/${name}`;
  write(root, `agents/plugins-state/manifests/${name}.json`, JSON.stringify(manifest));
  return manifest;
}
function pluginEntry(name = 'sample.plugin', skill = 'sample') {
  return entry(`${name}:${skill}`).replace(`../skills/${name}:${skill}/SKILL.md`, `../plugins/${name}/skills/${skill}/SKILL.md`);
}

test('every helper has stable JSON help, requires explicit absolute root, and refuses unknown flags', () => {
  for (const command of commands) {
    const help = execute(command, ['--help']);
    assert.equal(help.code, 0);
    assert.equal(help.output.status, 'help');
    assert.equal(help.output.data.nodeRequirement, '>=24');
    assert.equal(help.output.data.readOnly, true);
    assert.match(help.output.data.usage, /--managed-root /u);
    assert.doesNotMatch(help.output.data.usage, /--root|--migration-source/u);
    for (const args of [[], ['--managed-root', 'relative'], ['--managed-root', '/synthetic', '--write'], ['--help', '--write'], ['--managed-root', '/synthetic', '--managed-root', '/another']]) {
      assert.equal(execute(command, args).code, 2);
    }
  }
});


test('root arguments reject dot components before normalization using every native separator', () => {
  const windows = path.sep === '\\';
  const prefixes = windows
    ? ['C:\\synthetic', 'C:/synthetic', '\\\\server\\share\\synthetic', '//server/share/synthetic']
    : ['/synthetic', '/synthetic/literal\\..\\name', '/synthetic/literal\\.\\name'];
  const separators = windows ? ['\\', '/'] : ['/'];
  for (const command of commands) {
    const scope = command === 'verify-skill-files' ? ['--skill', 'sample', '--against', path.resolve('reference')] : [];
    for (const prefix of prefixes) {
      for (const separator of separators) {
        const root = `${prefix}${separator}cloud`;
        assert.equal(parseArgs(command, ['--managed-root', root, ...scope]).root, path.normalize(root));
        for (const dot of ['.', '..']) {
          const invalid = `${prefix}${separator}${dot}`;
          assert.throws(() => parseArgs(command, ['--managed-root', invalid, ...scope]), { message: 'invalid_root' });
          for (const nextSeparator of separators) {
            assert.throws(() => parseArgs(command, ['--managed-root', `${invalid}${nextSeparator}cloud`, ...scope]), { message: 'invalid_root' });
          }
        }
      }
    }
  }
});


test('Node >=24 is checked, including before help, without automatic installation', t => {
  assert.equal(supportedNode('23.9.0'), false);
  assert.equal(supportedNode('24.0.0'), true);
  assert.equal(supportedNode('26.0.0'), true);
  const root = temporary(t);
  for (const command of commands) {
    const result = boot(command, root, `Object.defineProperty(process.versions, 'node', { value: '23.9.0' });`);
    assert.equal(result.code, 2);
    assert.deepEqual(codes(result), ['node_version_unsupported']);
  }
});


test('fresh root inspection only reports fixed locations and never reads private or legacy contents', t => {
  const root = temporary(t);
  const fresh = run('inspect-computer', root);
  assert.equal(fresh.code, 0);
  assert.equal(fresh.output.status, 'complete');
  assert.ok(fresh.output.data.locations.every(item => item.state === 'missing'));
  const secret = 'SYNTHETIC_PRIVATE_CONTENT_MUST_NOT_APPEAR';
  write(root, `${CODEX}/AGENTS-private.md`, secret);
  const before = snapshot(root);
  const result = boot('inspect-computer', root, `
    const original = fs.readFileSync;
    fs.readFileSync = function (target, ...args) {
      if (typeof target === 'string' && target.startsWith(${JSON.stringify(root)})) throw new Error('Private content was opened');
      return original.call(this, target, ...args);
    };
    const originalStat = fs.lstatSync;
    fs.lstatSync = function (target, ...args) {
      if (path.resolve(String(target)) === path.join(${JSON.stringify(root)}, ${JSON.stringify(CODEX)}, 'AGENTS-private.md')) {
        throw Object.assign(new Error('Retired router must not be probed'), { code: 'EACCES' });
      }
      return originalStat.call(this, target, ...args);
    };
    fs.readdirSync = () => { throw new Error('Unexpected inventory'); };
  `);
  assert.equal(result.code, 0);
  assert.equal(result.output.data.privateContents, 'not_read');
  assert.equal(result.output.data.writable, 'not_tested');
  assert.equal(result.output.scope.mode, 'normal_layout_presence');
  assert.ok(result.output.data.locations.every(item => /^(agents|codex)(\/|$)/u.test(item.path)));
  assert.ok(result.output.data.locations.every(item => !item.path.endsWith('/AGENTS-private.md')));
  assert.ok(!JSON.stringify(result.output).includes(secret));
  assert.deepEqual(snapshot(root), before);
});


test('missing root and missing INDEX are unverified, never empty selection', t => {
  const root = temporary(t);
  for (const command of commands) assert.equal(run(command, path.join(root, 'missing'), command === 'verify-skill-files' ? ['--skill', 'sample'] : []).code, 2);
  const result = run('check-skill-index', root);
  assert.equal(result.code, 2);
  assert.deepEqual(codes(result), ['index_missing']);
  assert.equal(fs.existsSync(path.join(root, 'agents')), false);
});


test('title-only index is intentional empty selection and does not enumerate manifests', t => {
  const root = temporary(t);
  putSkill(root, 'unselected');
  for (const text of ['# Skills', '# Skills\n', '# Skills\n\n', '# Skills\r\n\r\n']) {
    write(root, `${state}/INDEX.md`, text);
    const result = boot('check-skill-index', root, `fs.readdirSync = () => { throw new Error('No scans permitted'); };`);
    assert.equal(result.code, 0);
    assert.deepEqual(result.output.data.entries, []);
  }
});


test('multiline descriptions preserve all lines, blank lines, headings, separators and nested quote prefixes', t => {
  const description = 'First line\n\n## [decoy](../skills/decoy/SKILL.md)\n---\n> quoted\nlast line  ';
  const text = `# Skills\n\n${entry('sample', description)}`;
  const parsed = parseIndex(Buffer.from(text));
  assert.equal(parsed.entries[0].description, description);
  const root = temporary(t);
  putSkill(root);
  index(root, [entry('sample', description)]);
  const result = run('check-skill-index', root);
  assert.equal(result.code, 0);
  assert.deepEqual(result.output.data.entries.map(item => item.name), ['sample']);
  assert.equal(result.output.data.descriptionSemantics, 'not_checked');
  assert.equal(result.output.data.fileContents, 'not_checked');
});


test('malformed INDEX grammar, duplicate/escape names, wrong links and unquoted descriptions are mismatches', t => {
  const root = temporary(t);
  putSkill(root);
  const good = `# Skills\n\n${entry('sample')}`;
  const bad = ['', '# Other\n', good.replace('> Synthetic', 'Synthetic'), good.replace('../skills/sample/', '../skills/other/'),
    good.replace('sample', '../escape'), good.replaceAll('sample', 'bad--name'), good + `\n${entry('sample')}`,
    good.replace('> Synthetic description.', '>Synthetic description.'), good.replace('\n\n---', '\n---'),
    good.replace('\n\n> ', '\n> '), good.replace('---\n', ''), good.replace('> Synthetic description.', '> '), good.replace('> Synthetic description.', '>'),
    good + '\nUnexpected prose\n', good.replace('> Synthetic description.', '> first\n\n> second'), '\ufeff' + good];
  for (const value of bad) {
    write(root, `${state}/INDEX.md`, value);
    const result = run('check-skill-index', root);
    assert.equal(result.code, 1, value);
  }
  write(root, `${state}/INDEX.md`, Buffer.from([0xff, 0xfe]));
  assert.deepEqual(codes(run('check-skill-index', root)), ['index_encoding_invalid']);
  assert.equal(validName('a'.repeat(64)), true);
  for (const name of ['a'.repeat(65), '', '..', '-sample', 'sample-', 'UPPER', 'bad--name', 'a/b']) assert.equal(validName(name), false);
});


test('verifier detects extra, missing and raw-byte modified files and undeclared empty directories', t => {
  const root = temporary(t);
  putSkill(root, 'sample', { 'SKILL.md': 'original', 'reference/keep.md': 'keep', 'reference/missing.md': 'missing' });
  write(root, 'agents/skills/sample/SKILL.md', 'modified');
  fs.unlinkSync(path.join(root, 'agents/skills/sample/reference/missing.md'));
  write(root, 'agents/skills/sample/extra.txt', 'extra');
  fs.mkdirSync(path.join(root, 'agents/skills/sample/empty'));
  const before = snapshot(root);
  const result = run('verify-skill-files', root, ['--skill', 'sample']);
  assert.equal(result.code, 1);
  assert.deepEqual(codes(result).sort(), ['extra_directory', 'extra_file', 'missing_file', 'modified_file']);
  assert.deepEqual(snapshot(root), before);
});


test('symlinked skills, files, state ancestors, root, and ancestors above root are rejected without following', t => {
  if (process.platform === 'win32') { t.skip('Symlink creation needs Windows privileges.'); return; }
  const parent = temporary(t);
  const root = path.join(parent, 'root');
  const outside = path.join(parent, 'outside');
  fs.mkdirSync(root);
  fs.mkdirSync(outside);
  putSkill(root);
  index(root);
  write(outside, 'SKILL.md', 'external bytes');
  const target = path.join(root, 'agents/skills/sample/SKILL.md');
  fs.unlinkSync(target);
  fs.symlinkSync(path.join(outside, 'SKILL.md'), target);
  for (const command of ['check-skill-index', 'verify-skill-files']) {
    const result = run(command, root, command === 'verify-skill-files' ? ['--skill', 'sample'] : []);
    assert.equal(result.code, 2);
    assert.ok(codes(result).includes('unsupported_symlink'));
    assert.ok(!result.text.includes(parent));
    assert.ok(!result.text.includes('external bytes'));
  }
  fs.unlinkSync(target);
  fs.rmdirSync(path.dirname(target));
  fs.symlinkSync(outside, path.dirname(target), 'dir');
  assert.equal(run('verify-skill-files', root, ['--skill', 'sample']).code, 2);
  fs.renameSync(path.join(root, state), path.join(outside, 'state'));
  fs.symlinkSync(path.join(outside, 'state'), path.join(root, state), 'dir');
  assert.equal(run('check-skill-index', root).code, 2);
  assert.equal(run('inspect-computer', root).code, 2);
  const rootLink = path.join(parent, 'root-link');
  fs.symlinkSync(root, rootLink, 'dir');
  assert.deepEqual(codes(run('inspect-computer', rootLink)), ['unsupported_symlink']);
  const parentLink = path.join(parent, 'ancestor-link');
  fs.symlinkSync(outside, parentLink, 'dir');
  fs.mkdirSync(path.join(outside, 'nested'));
  assert.deepEqual(codes(run('inspect-computer', path.join(parentLink, 'nested'))), ['unsupported_symlink']);
});


test('hardlinked skill files, manifests and INDEX are unsupported', t => {
  const root = temporary(t);
  putSkill(root);
  index(root);
  for (const [relative, command, args] of [['agents/skills/sample/SKILL.md', 'verify-skill-files', ['--skill', 'sample']],
    [`${state}/manifests/sample.json`, 'check-skill-index', ['--records']], [`${state}/INDEX.md`, 'check-skill-index', []]]) {
    const link = path.join(root, 'extra-link');
    fs.linkSync(path.join(root, relative), link);
    const result = run(command, root, args);
    assert.equal(result.code, 2);
    assert.ok(codes(result).includes('unsupported_hardlink'));
    fs.unlinkSync(link);
  }
});


test('special filesystem entries are rejected without opening or blocking', t => {
  if (process.platform === 'win32') { t.skip('POSIX FIFO fixture.'); return; }
  const root = temporary(t);
  putSkill(root);
  const fifo = path.join(root, 'agents/skills/sample/pipe');
  const mkfifo = spawnSync('mkfifo', [fifo], { encoding: 'utf8' });
  if (mkfifo.error?.code === 'ENOENT') { t.skip('mkfifo is unavailable for fixture construction.'); return; }
  assert.equal(mkfifo.status, 0, mkfifo.stderr);
  const result = run('verify-skill-files', root, ['--skill', 'sample'], { timeout: 5000 });
  assert.equal(result.code, 2);
  assert.ok(codes(result).includes('unsupported_file_type'));
});


test('confirmed read-denied is distinct from missing, including mixed mismatch precedence', t => {
  const root = temporary(t);
  putSkill(root);
  index(root);
  // Deterministic fault injection works even when this test process runs as root.
  const denied = boot('check-skill-index', root, `
    const original = fs.openSync;
    fs.openSync = function (target, ...args) {
      if (path.basename(String(target)) === 'INDEX.md') { const error = new Error('private path'); error.code = 'EACCES'; throw error; }
      return original.call(this, target, ...args);
    };
  `);
  assert.equal(denied.code, 2);
  assert.deepEqual(codes(denied), ['read_denied']);
  const failed = boot('check-skill-index', root, `
    const original = fs.openSync;
    fs.openSync = function (target, ...args) {
      if (path.basename(String(target)) === 'INDEX.md') { const error = new Error('private path'); error.code = 'EIO'; throw error; }
      return original.call(this, target, ...args);
    };
  `);
  assert.equal(failed.code, 2);
  assert.deepEqual(codes(failed), ['read_failed']);
  write(root, 'agents/skills/sample/extra', 'extra');
  const mixed = boot('verify-skill-files', root, `
    const original = fs.openSync;
    fs.openSync = function (target, ...args) {
      if (path.basename(String(target)) === 'SKILL.md') { const error = new Error('private path'); error.code = 'EACCES'; throw error; }
      return original.call(this, target, ...args);
    };
  `, ['--skill', 'sample']);
  assert.equal(mixed.code, 2);
  assert.ok(codes(mixed).includes('extra_file'));
  assert.ok(codes(mixed).includes('read_denied'));
});


test('non-root scratch checks reject inaccessible inputs and recover after permissions are restored', t => {
  if (process.platform === 'win32' || process.getuid() === 0) return t.skip('Requires a non-root POSIX user');
  // In the Debian job TMPDIR is /workspace/scratch. Never use a live WORKSPACE_BASE.
  const base = temporary(t);
  const root = path.join(base, 'ai-dotfiles');
  const check = (command, directory = root) => run(command, directory,
    command === 'verify-skill-files' ? ['--skill', 'sample', '--against', path.join(root, 'comparison/skill/sample')] : []);
  function unverified(result, reason) {
    assert.equal(result.code, 2, result.text);
    assert.equal(result.output.status, 'unverified');
    assert.ok(codes(result).includes(reason), result.text);
  }
  function ready() {
    for (const command of commands) {
      const result = check(command);
      assert.equal(result.code, 0, result.text);
    }
  }
  putSkill(root, 'sample', { 'SKILL.md': 'Synthetic skill', 'references/guide.md': 'Synthetic guide' });
  index(root);
  ready();

  const alias = path.join(base, 'alias');
  fs.symlinkSync(root, alias, 'dir');
  for (const command of commands) {
    unverified(check(command, path.join(base, 'absent')), 'management_root_missing');
    unverified(check(command, alias), 'unsupported_symlink');
  }

  const references = path.join(root, 'agents/skills/sample/references');
  const guide = path.join(references, 'guide.md');
  const link = path.join(references, 'alias.md');
  fs.symlinkSync(guide, link);
  unverified(check('verify-skill-files'), 'unsupported_symlink');
  fs.unlinkSync(link);

  for (const [target, mode, command] of [
    [path.join(root, state, 'INDEX.md'), 0, 'check-skill-index'],
    [guide, 0, 'verify-skill-files'],
    [references, 0o600, 'verify-skill-files'],
  ]) {
    const previous = fs.statSync(target).mode & 0o777;
    fs.chmodSync(target, mode);
    try {
      unverified(check(command), 'read_denied');
    } finally {
      fs.chmodSync(target, previous);
    }
    assert.equal(check(command).code, 0);
  }
  ready();
});

test('OS permission denial is not silently treated as missing when enforceable', t => {
  if (process.platform === 'win32') { t.skip('POSIX permission fixture.'); return; }
  const root = temporary(t);
  putSkill(root);
  index(root);
  const target = path.join(root, `${state}/INDEX.md`);
  fs.chmodSync(root, 0o755);
  fs.chmodSync(target, 0);
  t.after(() => { if (fs.existsSync(target)) fs.chmodSync(target, 0o600); });
  const options = process.getuid?.() === 0 ? { uid: 65534, gid: 65534 } : {};
  const child = spawnSync(process.execPath, [path.join(scripts, 'check-skill-index.mjs'), '--managed-root', root], { encoding: 'utf8', ...options });
  if (!child.stdout || child.error || child.stderr) { t.skip('Cannot execute a lower-privilege test child here; deterministic denial test still covers classification.'); return; }
  const result = { code: child.status, output: JSON.parse(child.stdout) };
  assert.equal(result.code, 2);
  assert.deepEqual(codes(result), ['read_denied']);
});


test('executable and read-only regular files are supported, not mistaken for metadata equivalence', t => {
  const root = temporary(t);
  putSkill(root, 'sample', { 'SKILL.md': 'sample', 'scripts/task.mjs': 'process.stdout.write("sample");' });
  fs.chmodSync(path.join(root, 'agents/skills/sample/SKILL.md'), 0o444);
  fs.chmodSync(path.join(root, 'agents/skills/sample/scripts/task.mjs'), 0o755);
  const before = snapshot(root);
  const result = run('verify-skill-files', root, ['--skill', 'sample']);
  assert.equal(result.code, 0);
  assert.equal(result.output.data.fileMetadata, 'not_compared');
  assert.deepEqual(snapshot(root), before);
});


test('installed-side concurrent replacement is unverified rather than a comparison verdict', t => {
  const root = temporary(t);
  putSkill(root);
  const result = boot('verify-skill-files', root, `
    const original = fs.openSync;
    fs.openSync = function (target, ...args) {
      if (String(target) === ${JSON.stringify(path.join(root, AGENTS, 'skills/sample/SKILL.md'))}) fs.writeFileSync(target, 'changed while opening');
      return original.call(this, target, ...args);
    };
  `, ['--skill', 'sample']);
  assert.equal(result.code, 2);
  assert.ok(codes(result).includes('changed_during_read'));
});


test('successful checks are read-only, do not need PATH and redact absolute roots and provenance', t => {
  const root = temporary(t);
  const value = putSkill(root);
  value.source.repository = 'https://example.invalid/PRIVATE_SYNTHETIC_PROVENANCE';
  write(root, `${state}/manifests/sample.json`, JSON.stringify(value));
  index(root);
  const before = snapshot(root);
  const env = { ...process.env, PATH: '' };
  for (const command of commands) {
    const result = run(command, root, command === 'verify-skill-files' ? ['--skill', 'sample'] : [], { env });
    assert.equal(result.code, 0);
    assert.ok(!result.text.includes(root));
    assert.ok(!result.text.includes('PRIVATE_SYNTHETIC_PROVENANCE'));
  }
  assert.deepEqual(snapshot(root), before);
});


test('non-UTF-8 directory names cannot alias a valid replacement-character filename', t => {
  if (process.platform === 'win32') { t.skip('Byte-level POSIX filename fixture.'); return; }
  const root = temporary(t);
  const files = { 'SKILL.md': 'sample', '\ufffd': 'declared unicode name' };
  putSkill(root, 'sample', files);
  const badPath = Buffer.concat([Buffer.from(path.join(root, 'agents/skills/sample') + '/'), Buffer.from([0xff])]);
  fs.writeFileSync(badPath, 'undeclared invalid-UTF-8 name');
  const result = run('verify-skill-files', root, ['--skill', 'sample']);
  assert.equal(result.code, 2);
  assert.ok(codes(result).includes('unsupported_path_encoding'));
});


test('ill-formed Unicode is rejected in roots, relative paths and provenance metadata', t => {
  const root = temporary(t);
  for (const value of ['\ud800', '\udfff', 'before\ud800after', '\udfff\ud800']) {
    assert.equal(validRelative(value), false);
    assert.throws(() => parseArgs('inspect-computer', ['--managed-root', path.join(root, value)]), /invalid_root/u);
    for (const field of ['repository', 'path', 'ref']) {
      const manifest = record();
      manifest.source[field] = value;
      assert.equal(validateManifest(manifest, 'sample'), 'manifest_source_invalid');
    }
    const changes = record();
    changes.localChanges = value;
    assert.equal(validateManifest(changes, 'sample'), 'manifest_local_changes_invalid');
    const verification = record();
    verification.verification = { summary: value };
    assert.equal(validateManifest(verification, 'sample'), 'manifest_verification_invalid');
  }
  assert.equal(validRelative('well-formed-\ud83d\ude00'), true);
  assert.equal(validRelative('\ufffd'), true);
});


test('description quote-prefix parsing preserves Unicode line and paragraph separators', t => {
  const root = temporary(t);
  putSkill(root);
  for (const separator of ['\u2028', '\u2029']) {
    const description = `first${separator}second`;
    const source = `# Skills\n\n${entry('sample', description)}`;
    const parsed = parseIndex(Buffer.from(source));
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.entries[0].description, description);
    assert.equal(parsed.entries[0].descriptionLines, 1);
    write(root, `${state}/INDEX.md`, source);
    const before = snapshot(root);
    assert.equal(run('check-skill-index', root).code, 0);
    assert.deepEqual(snapshot(root), before);
  }
});


test('mixed INDEX distinguishes standalone and qualified copies without rewriting source names', t => {
  const root = temporary(t);
  putSkill(root); putPlugin(root); putPlugin(root, 'other');
  index(root, [entry('sample'), pluginEntry(), pluginEntry('other')]);
  const before = snapshot(root);
  const result = run('check-skill-index', root);
  assert.equal(result.code, 0, result.text);
  assert.deepEqual(result.output.data.entries.map(e => e.name), ['sample', 'sample.plugin:sample', 'other:sample']);
  assert.equal(run('verify-skill-files', root, ['--plugin', 'sample.plugin']).code, 0);
  assert.deepEqual(snapshot(root), before);
});


test('qualified selection rejects duplicate keys, traversal, malformed qualification and mismatched links', () => {
  for (const name of ['p:s:extra', '../p:s', 'p:../s', 'p..q:s', 'p--q:s', 'P:s', 'p:s.name', ':s', 'p:']) {
    assert.ok(parseIndex(Buffer.from(`# Skills\n\n${pluginEntry().replaceAll('sample.plugin:sample', name)}`)).error, name);
  }
  assert.equal(parseIndex(Buffer.from(`# Skills\n\n${pluginEntry()}\n${pluginEntry()}`)).error, 'index_duplicate_name');
  assert.equal(parseIndex(Buffer.from(`# Skills\n\n${pluginEntry().replace('../plugins/', '../skills/')}`)).error, 'index_link_invalid');
  const long = `${'p'.repeat(64)}:${'s'.repeat(64)}`;
  assert.equal(parseIndex(Buffer.from(`# Skills\n\n${pluginEntry(...long.split(':'))}`)).error, undefined);
});


test('plugin missing and extra files are discrepancies, not adoption', t => {
  const root = temporary(t); putPlugin(root);
  const target = path.join(root, 'agents/plugins/sample.plugin/shared.txt');
  fs.unlinkSync(target);
  assert.ok(codes(run('verify-skill-files', root, ['--plugin', 'sample.plugin'])).includes('missing_file'));
  write(root, 'agents/plugins/sample.plugin/unrecorded.txt', 'Do not adopt me.');
  assert.ok(codes(run('verify-skill-files', root, ['--plugin', 'sample.plugin'])).includes('extra_file'));
});


test('plugin symlinks are discrepancies, not adoption', t => {
  const root = temporary(t); putPlugin(root);
  const target = path.join(root, 'agents/plugins/sample.plugin/shared.txt');
  fs.unlinkSync(target);
  const outside = path.join(root, 'outside'); fs.writeFileSync(outside, 'Not followed.');
  try {
    fs.symlinkSync(outside, target);
  } catch (error) {
    if (!['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) throw error;
    t.skip('Symlink creation is unavailable for this fixture');
    return;
  }
  assert.ok(codes(run('verify-skill-files', root, ['--plugin', 'sample.plugin'])).includes('unsupported_symlink'));
});


test('plugin hardlinks are discrepancies, not adoption', t => {
  const root = temporary(t); putPlugin(root);
  const target = path.join(root, 'agents/plugins/sample.plugin/shared.txt');
  fs.unlinkSync(target);
  const outside = path.join(root, 'outside'); fs.writeFileSync(outside, 'Not followed.');
  fs.linkSync(outside, target);
  assert.ok(codes(run('verify-skill-files', root, ['--plugin', 'sample.plugin'])).includes('unsupported_hardlink'));
});


test('retired location options are rejected even with valid input and a valid scope', t => {
  const root = temporary(t);
  putSkill(root); index(root);
  for (const command of commands) {
    const tail = command === 'verify-skill-files' ? ['--skill', 'sample', '--against', path.join(root, 'comparison/skill/sample')] : [];
    for (const args of [
      ['--root', root], ['--root', root, '--managed-root', root],
      ['--managed-root', root, '--root', root], ['--managed-root', root, '--migration-source'],
      ['--managed-root', root, '--layout', 'legacy'],
    ]) {
      const result = execute(command, [...args, ...tail]);
      assert.equal(result.code, 2);
      assert.deepEqual(codes(result), ['invalid_arguments']);
      assert.ok(!result.text.includes(root));
    }
  }
});

test('one explicit managed root wins across working directories, unrelated workspaces and old backups', t => {
  const workspace = temporary(t);
  const chosen = path.join(workspace, 'scratch', 'chosen', 'ai-dotfiles');
  const other = path.join(workspace, 'scratch', 'other', 'ai-dotfiles');
  const old = path.join(workspace, 'shared', 'ai-dotfiles');
  for (const dir of [other, old, path.join(chosen, 'shared', 'ai-dotfiles')]) {
    putSkill(dir, 'wrong'); index(dir, [entry('wrong')]);
  }
  putSkill(chosen); index(chosen);
  const before = snapshot(workspace);
  for (const cwd of [old, other]) {
    const checked = run('check-skill-index', chosen, ['--records'], { cwd });
    assert.equal(checked.code, 0);
    assert.deepEqual(checked.output.data.entries.map(e => e.name), ['sample']);
    const inspection = run('inspect-computer', chosen, [], { cwd });
    assert.equal(inspection.output.data.locations.find(e => e.path === state + '/INDEX.md').state, 'present');
    const compared = run('verify-skill-files', chosen, ['--skill', 'sample'], { cwd });
    assert.equal(compared.code, 0);
    for (const result of [checked, inspection, compared]) assert.ok(!result.text.includes('chosen'));
  }
  assert.deepEqual(snapshot(workspace), before);
  fs.unlinkSync(path.join(chosen, state, 'INDEX.md'));
  assert.deepEqual(codes(run('check-skill-index', chosen, [], { cwd: old })), ['index_missing']);
  write(chosen, state + '/INDEX.md', 'broken');
  assert.deepEqual(codes(run('check-skill-index', chosen, [], { cwd: other })), ['index_title_invalid']);
});

test('a passing INDEX check on a stale task path cannot verify the assigned workspace', t => {
  const workspace = temporary(t);
  const base = path.join(workspace, 'scratch', 'assigned');
  const expected = path.join(base, 'ai-dotfiles');
  const template = fs.readFileSync(path.resolve(scripts,
    '../../dot-configuration/assets/templates/automations/cloud-maintenance.md'), 'utf8');
  const rendered = template.replaceAll('{{WORKSPACE_BASE}}', () => base);
  const root = rendered.match(/`([^`\n]+\/ai-dotfiles\/)`/u)?.[1];
  assert.ok(root);
  assert.equal(path.resolve(root), expected);

  for (const [location, name] of [
    [expected, 'current'],
    [path.join(workspace, 'shared', 'ai-dotfiles'), 'previous'],
    [path.join(workspace, 'scratch', 'other', 'ai-dotfiles'), 'other'],
  ]) {
    putSkill(location, name);
    index(location, [entry(name)]);
    const before = snapshot(location);
    const check = run('check-skill-index', location);
    assert.equal(check.code, 0);
    assert.deepEqual(check.output.data.entries.map(item => item.name), [name]);
    // The configuration comparison uses the assignment, independently of the
    // validity of each tree. The CLI deliberately checks only its argument.
    assert.equal(path.resolve(root) === location, name === 'current');
    assert.deepEqual(snapshot(location), before);
  }
});

test('a copied 0.7 tree preserves selection, records and local edits, including non-entry resources', t => {
  const workspace = temporary(t);
  const prior = path.join(workspace, 'shared', 'ai-dotfiles');
  const next = path.join(workspace, 'scratch', 'assigned', 'ai-dotfiles');
  const files = { 'SKILL.md': 'Adopted contents.\n', 'notes.md': 'Local change.\n' };
  putSkill(prior, 'sample', files, record('sample', files));
  putSkill(prior, 'unselected');
  putPlugin(prior, 'sample.plugin', { 'resources/local.txt': 'Private synthetic edit.\n' });
  write(prior, 'codex/docs/example.md', 'Local notes.\n');
  index(prior, [entry('sample'), pluginEntry()]);
  const backup = path.join(workspace, 'preserved');
  write(next, 'codex/docs/example.md', 'Earlier backup.\n');
  fs.renameSync(next, backup);
  for (const part of ['agents', 'codex']) {
    fs.cpSync(path.join(prior, part), path.join(next, part), { recursive: true });
  }
  const compare = () => run('verify-skill-files', next,
    ['--plugin', 'sample.plugin', '--against', path.join(prior, 'comparison/plugin/sample.plugin')], { cwd: prior });
  const saved = snapshot(workspace);
  const selected = run('check-skill-index', next, ['--records'], { cwd: prior });
  assert.equal(selected.code, 0);
  assert.deepEqual(selected.output.data.entries.map(entry => entry.name), ['sample', 'sample.plugin:sample']);
  assert.equal(run('verify-skill-files', next,
    ['--skill', 'sample', '--against', path.join(prior, 'comparison/skill/sample')]).code, 0);
  assert.equal(compare().code, 0);
  assert.deepEqual(snapshot(workspace), saved);

  // A partial copy can pass both existence and selection checks.
  fs.unlinkSync(path.join(next, 'agents/plugins/sample.plugin/resources/local.txt'));
  const partial = snapshot(workspace);
  assert.equal(run('inspect-computer', next).code, 0);
  assert.equal(run('check-skill-index', next, ['--records']).code, 0);
  assert.deepEqual(codes(compare()), ['missing_file']);
  assert.deepEqual(snapshot(workspace), partial);
});

test('managed layout retains package-relative plugin entrypoint and unchanged INDEX grammar', () => {
  assert.equal(selectionTarget('sample').packageRelative, 'SKILL.md');
  const selected = selectionTarget('sample.plugin:sample');
  assert.equal(selected.packageRelative, 'skills/sample/SKILL.md');
  assert.equal(selected.path, `${AGENTS}/plugins/sample.plugin/skills/sample/SKILL.md`);
  assert.equal(selected.link, '../plugins/sample.plugin/skills/sample/SKILL.md');
});


test('linked new-root ancestors are rejected even with intact legacy data', t => {
  const root = temporary(t);
  putSkill(root); index(root);
  fs.renameSync(path.join(root, AGENTS), path.join(root, '.agents'));
  try {
    fs.symlinkSync(path.join(root, '.agents'), path.join(root, AGENTS), 'dir');
  } catch (error) {
    if (!['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) throw error;
    t.skip('Directory symlink creation is unavailable for this fixture');
    return;
  }
  const before = snapshot(root);
  for (const [command, args] of [['check-skill-index', []], ['verify-skill-files', ['--skill', 'sample']], ['inspect-computer', []]]) {
    const result = run(command, root, args);
    assert.equal(result.code, 2);
    assert.ok(codes(result).includes('unsupported_symlink'));
  }
  assert.deepEqual(snapshot(root), before);
});


test('INDEX use and tree comparison do not depend on adoption records or hash lists', t => {
  const root = temporary(t); putSkill(root); index(root);
  fs.unlinkSync(path.join(root, `${state}/manifests/sample.json`));
  assert.equal(run('check-skill-index', root).code, 0);
  assert.equal(run('verify-skill-files', root, ['--skill', 'sample']).code, 0);
  assert.deepEqual(codes(run('check-skill-index', root, ['--records'])), ['manifest_missing']);
  write(root, `${state}/manifests/sample.json`, '{');
  assert.equal(run('check-skill-index', root).code, 0);
  assert.deepEqual(codes(run('check-skill-index', root, ['--records'])), ['manifest_json_invalid']);
  assert.equal(run('verify-skill-files', root, ['--skill', 'sample']).output.data.records, 'not_read');
});

test('schema 3 records keep source identity without files, selection or stale verification state', t => {
  const root = temporary(t); const value = putSkill(root); index(root);
  assert.equal(value.schemaVersion, 3);
  assert.equal(validateManifest(value, 'sample'), null);
  assert.equal(run('check-skill-index', root, ['--records']).code, 0);
  for (const change of [m => m.files = [], m => m.verification = { summary: 'ok' }, m => m.selected = true,
    m => m.source.commit = 'main', m => m.source.path = '../outside', m => m.name = 'other',
    m => m.schemaVersion = 2, m => m.schemaVersion = 4, m => delete m.source, m => m.source.ref = 'bad\nref', m => m.localChanges = '']) {
    const bad = structuredClone(value); change(bad);
    assert.ok(validateManifest(bad, 'sample'));
    write(root, `${state}/manifests/sample.json`, JSON.stringify(bad));
    assert.equal(run('check-skill-index', root, ['--records']).code, 1);
  }
  const good = lightRecord(); good.localChanges = 'Retained customization; content kept separately.';
  good.source.commit = 'b'.repeat(64); good.source.path = '.';
  assert.equal(validateManifest(good, 'sample'), null);
  const plugin = putPlugin(root);
  assert.equal(validateManifest(plugin, 'sample.plugin', 'plugin'), null);
  delete plugin.kind;
  assert.equal(validateManifest(plugin, 'sample.plugin', 'plugin'), 'manifest_kind_invalid');
});

test('direct skills coexist with Git records without reclassifying missing or conflicting records', t => {
  const root = temporary(t);
  putSkill(root, 'tracked'); putPlugin(root);
  for (const name of ['alpha', 'beta']) write(root, AGENTS + '/skills/' + name + '/SKILL.md', 'Local instructions.\n');
  index(root, [entry('alpha'), entry('tracked'), pluginEntry(), entry('beta')]);
  const check = (...extra) => run('check-skill-index', root, extra);
  const mixed = () => check('--records', '--direct', 'alpha', '--direct', 'beta');
  const before = snapshot(root);
  assert.equal(check().code, 0);
  assert.deepEqual(codes(check('--records')), ['manifest_missing', 'manifest_missing']);
  const result = mixed();
  assert.equal(result.code, 0);
  assert.deepEqual(result.output.scope.direct, ['alpha', 'beta']);
  assert.equal(result.output.data.entries.length, 4);
  assert.deepEqual(snapshot(root), before);
  assert.deepEqual(codes(check('--records', '--direct', 'alpha')), ['manifest_missing']);
  for (const args of [['--direct', 'alpha'], ['--records', '--direct'], ['--records', '--direct', '../alpha'],
    ['--records', '--direct', 'sample.plugin:sample'], ['--records', '--direct', 'alpha', '--direct', 'alpha']]) {
    assert.equal(check(...args).code, 2);
  }
  assert.ok(codes(check('--records', '--direct', 'unknown')).includes('direct_skill_not_selected'));
  const manifest = state + '/manifests/alpha.json';
  write(root, manifest, JSON.stringify(lightRecord('alpha')));
  assert.deepEqual(codes(mixed()), ['direct_skill_record_conflict']);
  write(root, manifest, '{');
  assert.deepEqual(codes(mixed()), ['direct_skill_record_conflict']);
  fs.unlinkSync(path.join(root, manifest));
  fs.unlinkSync(path.join(root, state, 'manifests/tracked.json'));
  assert.deepEqual(codes(mixed()), ['manifest_missing']);
  fs.unlinkSync(path.join(root, AGENTS, 'plugins-state/manifests/sample.plugin.json'));
  assert.deepEqual(codes(mixed()), ['manifest_missing', 'manifest_missing']);
  fs.unlinkSync(path.join(root, AGENTS, 'skills/beta/SKILL.md'));
  assert.equal(mixed().output.findings.at(-1).code, 'skill_file_missing');
});

test('direct skills need no manifest directory and do not accept an unusable parent as absence', t => {
  const root = temporary(t);
  write(root, AGENTS + '/skills/sample/SKILL.md', 'Local instructions.\n');
  index(root);
  const check = () => run('check-skill-index', root, ['--direct', 'sample', '--records']);
  assert.equal(check().code, 0);
  write(root, state + '/manifests', 'not a directory');
  assert.equal(check().code, 2);
});

test('duplicate adoption record keys are rejected in each object regardless of order or spelling', t => {
  const root = temporary(t); putSkill(root); index(root);
  const file = state + '/manifests/sample.json';
  const git = JSON.stringify(lightRecord());
  const old = JSON.stringify(record());
  const check = () => run('check-skill-index', root, ['--records']);
  for (const text of [
    git.replace('"name"', '"name":"sample","name"'),
    git.replace('"commit"', '"commit":"bad","commit"'),
    git.replace('"commit"', '"commit":"' + 'b'.repeat(40) + '", "co\\u006dmit" \n'),
    git.replace('a'.repeat(40) + '"', 'a'.repeat(40) + '","commit":"bad"'),
    git.replace('"source"', '"source":{}, "source"'),
    old.replace('"path":"SKILL.md"', '"path":"private-value", "path":"SKILL.md"'),
    old.slice(0, -1) + ',"verification":{"summary":"a","summary":"b"}}',
    git.replace('"schemaVersion"', '"schemaVersion":1,"schemaVersion"'),
  ]) {
    write(root, file, text);
    const result = check();
    assert.equal(result.code, 1);
    assert.deepEqual(codes(result), ['manifest_duplicate_key']);
    assert.ok(!result.text.includes('private-value'));
    assert.equal(run('check-skill-index', root).code, 0);
  }
  const distinct = record('sample', { 'SKILL.md': 'ok', 'extra.md': 'ok' });
  distinct.localChanges = 'Literal } { "source": "source": \\ and "commit": in text';
  write(root, file, JSON.stringify(distinct, null, 2));
  assert.equal(check().code, 0);
  const plugin = putPlugin(root); index(root, [pluginEntry()]);
  write(root, AGENTS + '/plugins-state/manifests/sample.plugin.json',
    JSON.stringify(plugin).replace('"kind"', '"kind":"private-value","kind"'));
  assert.deepEqual(codes(check()), ['manifest_duplicate_key']);
  assert.equal(run('check-skill-index', root).code, 0);
});

test('legacy records are checked only when requested and never rewritten or promoted to clean content', t => {
  const root = temporary(t); const legacy = record(); putSkill(root, 'sample', { 'SKILL.md': 'sample' }, legacy); index(root);
  const before = snapshot(root);
  assert.equal(run('check-skill-index', root, ['--records']).code, 0);
  assert.deepEqual(snapshot(root), before);
  for (const mutate of [m => m.files = [], m => m.files[0].sha256 = 'bad', m => m.files[0].path = '../escape',
    m => m.files.push(m.files[0]), m => m.verification = { selected: true }, m => m.files[0].path = '\ud800']) {
    const bad = structuredClone(legacy); mutate(bad);
    assert.ok(validateManifest(bad, 'sample'));
  }
  write(root, `${AGENTS}/skills/sample/SKILL.md`, 'local edit');
  // Even a valid old hash inventory cannot replace the actual comparison base.
  assert.equal(run('check-skill-index', root, ['--records']).code, 0);
  assert.ok(codes(run('verify-skill-files', root, ['--skill', 'sample'])).includes('modified_file'));
});

test('comparison requires one explicit target and a separate absolute reference tree', t => {
  const root = temporary(t); putSkill(root); putPlugin(root);
  for (const args of [[], ['--all'], ['--all-plugins'], ['--skill', 'sample'],
    ['--skill', 'sample', '--against', 'relative'], ['--skill', '../escape'],
    ['--skill', 'sample', '--plugin', 'sample.plugin'], ['--skill', 'sample', '--skill', 'sample']]) {
    assert.equal(execute('verify-skill-files', ['--managed-root', root, ...args]).code, 2);
  }
  const actual = path.join(root, AGENTS, 'skills/sample');
  for (const against of [actual, path.dirname(actual), path.join(actual, 'subtree')]) {
    assert.deepEqual(codes(run('verify-skill-files', root, ['--skill', 'sample', '--against', against])), ['overlapping_comparison_roots']);
  }
  const missing = path.join(root, 'missing');
  assert.equal(run('verify-skill-files', root, ['--skill', 'sample', '--against', missing]).code, 2);
  fs.mkdirSync(missing);
  assert.equal(run('verify-skill-files', root, ['--skill', 'sample', '--against', missing]).code, 2);
  for (const against of [path.join(root, '.') + path.sep + '..', path.join(root, 'bad\ud800')]) {
    assert.throws(() => parseArgs('verify-skill-files', ['--managed-root', root, '--skill', 'sample', '--against', against]));
  }
});

test('source baseline, main candidate and merged candidate expose different local-change decisions', t => {
  const root = temporary(t);
  putSkill(root, 'sample', { 'SKILL.md': 'v1\n', 'settings.txt': 'upstream settings\n', 'obsolete.txt': 'old\n' });
  write(root, `${AGENTS}/skills/sample/settings.txt`, 'private local edit\n');
  write(root, `${AGENTS}/skills/sample/local.txt`, 'retained extra\n');
  fs.unlinkSync(path.join(root, AGENTS, 'skills/sample/obsolete.txt'));
  const before = snapshot(root);
  const differences = run('verify-skill-files', root, ['--skill', 'sample']);
  assert.deepEqual(codes(differences).sort(), ['extra_file', 'missing_file', 'modified_file']);
  assert.deepEqual(snapshot(root), before);
  // A prepared candidate incorporates the agreed local changes, including deletion.
  const candidate = path.join(root, 'candidate');
  write(candidate, 'SKILL.md', 'v2\n'); write(candidate, 'settings.txt', 'private local edit\n'); write(candidate, 'local.txt', 'retained extra\n');
  write(root, `${AGENTS}/skills/sample/SKILL.md`, 'v2\n');
  const checked = run('verify-skill-files', root, ['--skill', 'sample', '--against', candidate]);
  assert.equal(checked.code, 0);
  assert.equal(checked.output.data.checkedFiles, 3);
  assert.equal(checked.output.data.sourceIdentity, 'not_verified');
  assert.ok(!checked.text.includes('private local edit'));
  assert.ok(!checked.text.includes(candidate));
  assert.equal(run('verify-skill-files', root, ['--skill', 'sample']).code, 1, 'Old source is still distinct; no baseline was regenerated');
});

test('comparison detects binary, BOM, line-ending, file type and exact path differences', t => {
  const root = temporary(t);
  putSkill(root, 'sample', { 'SKILL.md': '\ufeffsample\r\n', 'asset.bin': Buffer.from([0, 255, 1]), 'name.txt': 'case' });
  write(root, `${AGENTS}/skills/sample/SKILL.md`, 'sample\n');
  write(root, `${AGENTS}/skills/sample/asset.bin`, Buffer.from([0, 254, 1]));
  fs.renameSync(path.join(root, AGENTS, 'skills/sample/name.txt'), path.join(root, AGENTS, 'skills/sample/NAME.txt'));
  const result = run('verify-skill-files', root, ['--skill', 'sample']);
  assert.deepEqual(codes(result).sort(), ['extra_file', 'missing_file', 'modified_file', 'modified_file']);
  fs.unlinkSync(path.join(root, AGENTS, 'skills/sample/asset.bin'));
  fs.mkdirSync(path.join(root, AGENTS, 'skills/sample/asset.bin'));
  assert.ok(codes(run('verify-skill-files', root, ['--skill', 'sample'])).includes('file_type_mismatch'));
});

test('reference-side denial, hardlinks and changes remain unverified rather than missing installed files', t => {
  const root = temporary(t); putSkill(root);
  const source = path.join(root, 'comparison/skill/sample/SKILL.md');
  const link = path.join(root, 'source-link'); fs.linkSync(source, link);
  assert.equal(run('verify-skill-files', root, ['--skill', 'sample']).code, 2);
  fs.unlinkSync(link);
  const denied = boot('verify-skill-files', root, `
    const original = fs.openSync;
    fs.openSync = (target, ...args) => {
      if (String(target) === ${JSON.stringify(source)}) { const error = new Error('private'); error.code = 'EACCES'; throw error; }
      return original.call(fs, target, ...args);
    };
  `, ['--skill', 'sample']);
  assert.equal(denied.code, 2);
  assert.ok(denied.output.findings.some(f => f.code === 'read_denied' && f.side === 'reference'));
  assert.ok(denied.output.findings.every(f => f.target.startsWith('<reference>')));
  const changed = boot('verify-skill-files', root, `
    const original = fs.openSync;
    fs.openSync = (target, ...args) => {
      if (String(target) === ${JSON.stringify(source)}) fs.writeFileSync(target, 'changed while opening');
      return original.call(fs, target, ...args);
    };
  `, ['--skill', 'sample']);
  assert.equal(changed.code, 2);
  assert.ok(changed.output.findings.some(f => f.code === 'changed_during_read' && f.side === 'reference'));
});

test('reference root, its ancestors and nested directories cannot be links', t => {
  const root = temporary(t); putSkill(root);
  const reference = path.join(root, 'comparison/skill/sample');
  const alias = path.join(root, 'reference-alias');
  try { fs.symlinkSync(reference, alias, process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) { t.skip('Directory links unavailable'); return; }
    throw error;
  }
  for (const against of [alias, path.join(alias, 'child')]) {
    const result = run('verify-skill-files', root, ['--skill', 'sample', '--against', against]);
    assert.equal(result.code, 2);
    assert.ok(result.output.findings.some(f => f.code === 'unsupported_symlink' && f.side === 'reference'));
  }
  const outside = path.join(root, 'outside-reference'); fs.mkdirSync(outside);
  fs.symlinkSync(outside, path.join(reference, 'nested'), process.platform === 'win32' ? 'junction' : 'dir');
  const result = run('verify-skill-files', root, ['--skill', 'sample']);
  assert.equal(result.code, 2);
  assert.ok(result.output.findings.some(f => f.code === 'unsupported_symlink' && f.side === 'reference'));
  assert.ok(!codes(result).includes('missing_directory'));
});

test('empty selected entrypoints fail without treating other zero-byte resources as missing', t => {
  const root = temporary(t);
  putSkill(root);
  putPlugin(root, 'sample.plugin', { 'empty.txt': '' });
  index(root, [entry('sample'), pluginEntry()]);
  assert.equal(run('check-skill-index', root).code, 0);
  for (const file of ['skills/sample/SKILL.md', 'plugins/sample.plugin/skills/sample/SKILL.md']) {
    write(root, 'agents/' + file, '');
  }
  const before = snapshot(root);
  const result = run('check-skill-index', root, ['--records']);
  assert.equal(result.code, 1);
  assert.deepEqual(codes(result), ['skill_file_empty', 'skill_file_empty']);
  assert.deepEqual(snapshot(root), before);
});

test('ambiguous plugin.json is rejected on either side, even when the bytes agree', t => {
  const root = temporary(t);
  index(root, [pluginEntry()]);
  for (const metadata of [
    '{"name":"other","name":"sample.plugin"}',
    '{"name":"sample.plugin","name":"other"}',
    '{"name":"sample.plugin","\\u006eame":"sample.plugin"}',
    '{"name":"sample.plugin","meta":[{"flag":true,"flag":false}]}',
  ]) {
    putPlugin(root);
    write(root, 'agents/plugins/sample.plugin/plugin.json', metadata);
    const installed = run('check-skill-index', root, ['--records']);
    assert.equal(installed.code, 1);
    assert.deepEqual(codes(installed), ['plugin_json_invalid']);
    const mismatch = run('verify-skill-files', root, ['--plugin', 'sample.plugin']);
    assert.equal(mismatch.code, 1);
    assert.ok(codes(mismatch).includes('plugin_json_invalid'));
    write(root, 'comparison/plugin/sample.plugin/plugin.json', metadata);
    const before = snapshot(root);
    const invalid = run('verify-skill-files', root, ['--plugin', 'sample.plugin']);
    assert.equal(invalid.code, 2);
    assert.deepEqual(codes(invalid), ['reference_identity_invalid']);
    assert.equal(invalid.output.findings[0].side, 'reference');
    assert.deepEqual(snapshot(root), before);
  }
});

test('whole-plugin comparison includes root resources and rejects wrong reference identity', t => {
  const root = temporary(t); putPlugin(root); index(root, [pluginEntry()]);
  for (const file of ['shared.txt', 'mcp.json', 'com.example.client/data.json']) {
    const target = path.join(root, AGENTS, 'plugins/sample.plugin', file);
    const saved = fs.readFileSync(target); fs.writeFileSync(target, 'changed');
    assert.ok(codes(run('verify-skill-files', root, ['--plugin', 'sample.plugin'])).includes('modified_file'));
    fs.writeFileSync(target, saved);
  }
  write(root, 'comparison/plugin/sample.plugin/plugin.json', '{"name":"other"}');
  assert.deepEqual(codes(run('verify-skill-files', root, ['--plugin', 'sample.plugin'])), ['reference_identity_invalid']);
  write(root, `${AGENTS}/plugins/sample.plugin/plugin.json`, '{"name":"other"}');
  assert.ok(codes(run('check-skill-index', root)).includes('plugin_identity_mismatch'));
});

test('missing current layout never falls back to an intact legacy layout or replaces records', t => {
  const root = temporary(t); putSkill(root); index(root);
  fs.cpSync(path.join(root, AGENTS), path.join(root, '.agents'), { recursive: true });
  fs.rmSync(path.join(root, AGENTS), { recursive: true });
  const before = snapshot(root);
  assert.deepEqual(codes(run('check-skill-index', root)), ['index_missing']);
  assert.ok(codes(run('verify-skill-files', root, ['--skill', 'sample'])).includes('directory_missing'));
  assert.deepEqual(snapshot(root), before);
});

test('unavailable management root is unverified while a missing package is a mismatch', t => {
  const parent = temporary(t);
  const root = path.join(parent, 'ai-dotfiles');
  putSkill(root);
  const held = path.join(parent, 'held-management');
  fs.renameSync(root, held);
  const before = snapshot(parent);
  const unavailable = run('verify-skill-files', root, ['--skill', 'sample']);
  assert.equal(unavailable.code, 2);
  assert.deepEqual(codes(unavailable), ['management_root_missing']);
  assert.deepEqual(unavailable.output.data, {});
  assert.deepEqual(snapshot(parent), before);
  fs.renameSync(held, root);
  const target = path.join(root, AGENTS, 'skills/sample');
  fs.renameSync(target, path.join(root, 'held-package'));
  const missing = run('verify-skill-files', root, ['--skill', 'sample']);
  assert.equal(missing.code, 1);
  assert.ok(codes(missing).includes('directory_missing'));
});

test('a returned old tree and valid old record cannot satisfy a newer supplied baseline', t => {
  const parent = temporary(t);
  const root = path.join(parent, 'ai-dotfiles');
  putSkill(root, 'sample', { 'SKILL.md': 'old content\n' }); index(root);
  const held = path.join(parent, 'temporarily-unavailable');
  fs.renameSync(root, held);
  assert.equal(run('verify-skill-files', root, ['--skill', 'sample']).code, 2);
  fs.renameSync(held, root);
  write(root, 'comparison/skill/sample/SKILL.md', 'new adopted content\n');
  const before = snapshot(root);
  assert.equal(run('check-skill-index', root, ['--records']).code, 0);
  const compared = run('verify-skill-files', root, ['--skill', 'sample']);
  assert.equal(compared.code, 1);
  assert.deepEqual(codes(compared), ['modified_file']);
  assert.equal(compared.output.data.records, 'not_read');
  assert.deepEqual(snapshot(root), before);
});

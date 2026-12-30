import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { displayPath, installAgent } from './install-agent.mjs';
import { CODEX_TOOLS } from '../tools/agent/codex/codex.mjs';

function fixture(t) {
  const root = fs.mkdtempSync(join(fs.realpathSync(tmpdir()), 'agent-install-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { agentsRoot: join(root, 'space and 日本語', '.agents'), binDir: join(root, 'bin'), searchPath: '', log() {} };
}

function verifyInstalledDefaults(options) {
  const data = join(options.agentsRoot, 'ai-dotfiles');
  assert.equal(fs.existsSync(join(data, 'development.schema.json')), true);
  assert.equal(fs.existsSync(join(options.agentsRoot, 'development.schema.json')), false);
  const config = join(data, 'development.json');
  fs.writeFileSync(join(data, 'skill-links.json'), '{"schemaVersion":1,"linkRoot":"~/.agents/skills","skills":{"sample-skill":"~/repos/sample-skill"}}\n');
  const source = join(options.agentsRoot, '..', 'plugin-source');
  fs.mkdirSync(source);
  fs.writeFileSync(join(source, 'plugin.json'), JSON.stringify({ $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json', name: 'sample-plugin', version: '1.0.0', description: 'Test plugin.' }));
  fs.writeFileSync(config, JSON.stringify({ schemaVersion: 2,
    plugins: { sample: { repository: source, pluginRoot: '.' } },
    marketplaces: { team: { root: join(options.agentsRoot, '..', 'shared'), name: 'test-team', displayName: 'Test Team', mode: 'authoritative', plugins: [{ target: 'sample', category: 'Tools' }] } },
  }));
  for (const args of [['dev'], ['dev', 'skill', 'status'], ['dev', 'plugin', 'check', 'sample'], ['dev', 'marketplace', 'sync', 'team'], ['dev', 'marketplace', 'check', 'team']]) {
    const result = spawnSync(process.execPath, [join(options.agentsRoot, 'ai-dotfiles', 'runtime', 'agent.mjs'), ...args], {
      encoding: 'utf8',
      env: { ...process.env, AGENT_DEV_HOME: join(options.agentsRoot, '..'), AGENT_DEV_CONFIG: '', AGENT_DEV_SKILL_LINKS: '', AGENT_DEV_SKILL_MANAGER: '', AGENT_DEV_LOCAL_PLUGIN_MANAGER: '', AGENT_DEV_MARKETPLACE_MANAGER: '' },
    });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
  assert.equal(fs.existsSync(join(options.agentsRoot, 'scripts', 'agent.mjs')), false);
  assert.equal(fs.existsSync(join(options.agentsRoot, 'scripts', 'manage-skill-links.mjs')), false);
  assert.equal(fs.existsSync(join(options.agentsRoot, 'scripts', 'agent-runtime')), false);
}

test('dry run creates nothing for each supported platform', t => {
  const options = fixture(t);
  for (const platform of ['win32', 'linux', 'darwin']) {
    const output = [];
    installAgent({ ...options, platform, dryRun: true, log: line => output.push(line) });
    assert.ok(output.includes(`Would install/update: ${displayPath(join(options.agentsRoot, 'ai-dotfiles', 'development.schema.json'))}`));
  }
  assert.equal(fs.existsSync(options.agentsRoot), false);
  assert.equal(fs.existsSync(options.binDir), false);
});

test('the installer runs through a checkout alias and stays inert when imported', t => {
  const { agentsRoot, binDir } = fixture(t);
  const alias = join(binDir, '..', 'checkout alias');
  const win = process.platform === 'win32';
  try { fs.symlinkSync(fileURLToPath(new URL('../', import.meta.url)), alias, win ? 'junction' : 'dir'); }
  catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) return t.skip('Directory links not supported');
    throw error;
  }
  try {
    const entry = join(alias, 'scripts', 'install-agent.mjs');
    const args = ['--agents-root', agentsRoot, ...(win ? [] : ['--bin-dir', binDir])];
    const run = (...argv) => spawnSync(process.execPath, argv, {
      encoding: 'utf8', cwd: alias, env: { ...process.env, HOME: agentsRoot, USERPROFILE: agentsRoot, PATH: '' },
    });
    const imported = run('--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(entry).href)})`);
    assert.equal(imported.status, 0, imported.stderr);
    assert.equal(imported.stdout, '');
    const preview = run(entry, ...args, '--dry-run');
    assert.equal(preview.status, 0, preview.stderr);
    assert.match(preview.stdout, /Would install\/update:/);
    assert.equal(fs.existsSync(agentsRoot), false);
    assert.equal(fs.existsSync(binDir), false);
    const installed = run(entry, ...args);
    assert.equal(installed.status, 0, installed.stderr);
    const receipt = JSON.parse(fs.readFileSync(join(agentsRoot, 'ai-dotfiles', 'state', 'agent-install.json')));
    assert.equal(receipt.managedBy, 'ai-dotfiles/install-agent');
    if (win) {
      assert.deepEqual(fs.readFileSync(join(agentsRoot, 'scripts', 'agent.cmd')),
        fs.readFileSync(new URL('../tools/agent/agent.cmd', import.meta.url)));
    } else {
      assert.equal(fs.realpathSync(join(binDir, 'agent')), fs.realpathSync(join(agentsRoot, 'ai-dotfiles/runtime/agent.mjs')));
    }
  } finally {
    fs.unlinkSync(alias);
  }
});

test('installed catalog runtime works alone with no checkout, settings, or plugin cache', t => {
  const options = { ...fixture(t), platform: process.platform };
  installAgent(options);
  const runtime = join(options.agentsRoot, 'ai-dotfiles', 'runtime');
  const isolated = join(options.agentsRoot, '..', 'isolated');
  fs.mkdirSync(isolated);
  fs.cpSync(runtime, join(isolated, 'runtime'), { recursive: true });
  fs.copyFileSync(join(runtime, '..', 'development.schema.json'), join(isolated, 'development.schema.json'));
  const helper = join(isolated, 'runtime', 'plugin-tools', 'scripts', 'manage-marketplace-catalog.mjs');
  assert.equal(fs.existsSync(helper), true);
  assert.equal(fs.readFileSync(helper, 'utf8'), fs.readFileSync(new URL('../plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins/scripts/manage-marketplace-catalog.mjs', import.meta.url), 'utf8'));
  const env = { ...process.env, PATH: '', NODE_PATH: '', NODE_OPTIONS: '', HOME: isolated,
    AGENT_DEV_HOME: isolated, AGENT_DEV_CONFIG: join(isolated, 'malformed.json') };
  fs.writeFileSync(env.AGENT_DEV_CONFIG, '{ malformed synthetic settings');
  const run = args => spawnSync(process.execPath, [join(isolated, 'runtime', 'agent.mjs'), ...args], { cwd: isolated, env, encoding: 'utf8' });
  const target = join(isolated, 'catalog');
  fs.mkdirSync(target);
  for (const args of [
    ['--help'], ['init', target, '--format', 'claude', '--name', 'sample', '--owner', 'Sample Owner', '--yes'],
    ['add', target, 'sample-plugin', '--format', 'claude', '--repo', 'sample-owner/sample-plugin', '--ref', 'main', '--yes'],
    ['list', target, '--format', 'claude'], ['check', target, '--format', 'claude'],
  ]) {
    const result = run(['dev', 'marketplace', 'catalog', ...args]);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
  assert.equal(fs.existsSync(join(isolated, '.agents')), false);
  const before = run(['info', '--json']);
  assert.equal(before.status, 0, before.stdout + before.stderr);
  const info = JSON.parse(before.stdout);
  assert.equal(info.mode, 'installed');
  assert.equal(info.inventoryComplete, true);
  assert.ok(info.runtimeId);
  fs.appendFileSync(helper, '\n// Synthetic identity test.\n');
  const changed = run(['info', '--json']);
  assert.equal(changed.status, 0, changed.stderr);
  assert.notEqual(JSON.parse(changed.stdout).runtimeId, info.runtimeId);
  fs.unlinkSync(helper);
  const missing = run(['info', '--json']);
  assert.equal(missing.status, 1);
  assert.ok(JSON.parse(missing.stdout).unavailableFiles.includes('plugin-tools/scripts/manage-marketplace-catalog.mjs'));
});

test('catalog loader failures hide custom installation paths without hiding operation errors', t => {
  const options = { ...fixture(t), platform: process.platform };
  installAgent(options);
  const runtime = join(options.agentsRoot, 'ai-dotfiles', 'runtime');
  const helper = join(runtime, 'plugin-tools', 'scripts', 'manage-marketplace-catalog.mjs');
  const original = fs.readFileSync(helper);
  const home = join(options.agentsRoot, '..', 'separate-home');
  fs.mkdirSync(home);
  const env = { ...process.env, PATH: '', NODE_PATH: '', NODE_OPTIONS: '', HOME: home,
    USERPROFILE: home, AGENT_DEV_HOME: home, AGENT_DEV_CONFIG: join(home, 'development.json') };
  const run = args => spawnSync(process.execPath, [join(runtime, 'agent.mjs'), 'dev', 'marketplace', 'catalog', ...args], { cwd: home, env, encoding: 'utf8' });
  for (const content of [null, 'export const = ;', 'export {};', 'export const runCatalogCli = 1;']) {
    if (content === null) fs.unlinkSync(helper); else fs.writeFileSync(helper, content);
    const result = run(['--help']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Catalog runtime helper.*reinstall the complete runtime/);
    assert.equal(result.stderr.includes(options.agentsRoot), false);
    assert.equal(result.stderr.includes(pathToFileURL(runtime).href), false);
    assert.equal(result.stdout, '');
  }
  fs.writeFileSync(helper, original);
  const operationError = run(['init', home, '--format', 'invalid', '--name', 'sample', '--yes']);
  assert.equal(operationError.status, 1);
  assert.match(operationError.stderr, /Specify --format codex or --format claude/);
  assert.doesNotMatch(operationError.stderr, /reinstall/);
});

test('shared installation preserves configuration, is idempotent, and preflights all collisions', t => {
  const options = { ...fixture(t), platform: 'win32' };
  fs.mkdirSync(options.agentsRoot, { recursive: true });
  const config = join(options.agentsRoot, 'ai-dotfiles', 'development.json');
  fs.mkdirSync(join(options.agentsRoot, 'ai-dotfiles'));
  fs.writeFileSync(config, '{"schemaVersion":2,"plugins":{},"marketplaces":{}}\n');
  installAgent(options);
  const implementation = join(options.agentsRoot, 'ai-dotfiles', 'runtime', 'agent.mjs');
  const timestamp = fs.statSync(implementation).mtimeMs;
  installAgent(options);
  assert.equal(fs.statSync(implementation).mtimeMs, timestamp);
  assert.equal(fs.readFileSync(config, 'utf8'), '{"schemaVersion":2,"plugins":{},"marketplaces":{}}\n');
  const command = join(options.agentsRoot, 'scripts', 'agent.cmd');
  fs.writeFileSync(command, 'rem @ai-dotfiles agent-dev-runtime managed\nstale');
  fs.writeFileSync(implementation, 'unmanaged');
  assert.throws(() => installAgent(options), /unmanaged/);
  assert.match(fs.readFileSync(command, 'utf8'), /stale/);
  installAgent({ ...options, force: true });
  const result = spawnSync(process.execPath, [implementation, '--help'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  verifyInstalledDefaults(options);
});

function installedFixture(t) {
  const options = { ...fixture(t), platform: 'win32' };
  installAgent(options);
  const root = join(options.agentsRoot, 'ai-dotfiles');
  const state = join(root, 'state'), receipt = join(state, 'agent-install.json');
  const key = 'ai-dotfiles/runtime/agent.mjs';
  const file = join(options.agentsRoot, key);
  const original = fs.readFileSync(file);
  const edited = Buffer.concat([original, Buffer.from('// Synthetic customization\n')]);
  const backups = () => fs.readdirSync(state).filter(name => name.startsWith('agent-install-backup-'));
  return { options, state, receipt, file, key, original, edited, backups };
}

test('local edits with valid markers stop before mutations, and force preserves the original bytes', t => {
  const { options, state, receipt, file, key, original, edited, backups } = installedFixture(t);
  const before = fs.readFileSync(receipt);
  assert.equal(JSON.parse(before).files[key], createHash('sha256').update(original).digest('hex'));
  assert.equal(before.includes(options.agentsRoot), false);
  const missing = join(options.agentsRoot, 'ai-dotfiles/runtime/codex/codex.mjs');
  fs.unlinkSync(missing);
  fs.writeFileSync(file, edited);
  for (const dryRun of [true, false]) assert.throws(() => installAgent({ ...options, dryRun }), /Local changes/);
  const output = [];
  installAgent({ ...options, force: true, dryRun: true, log: s => output.push(s) });
  assert.ok(output.some(s => s.startsWith('Would back up:')));
  assert.deepEqual(backups(), []);
  assert.equal(fs.existsSync(missing), false);
  assert.deepEqual(fs.readFileSync(receipt), before);
  assert.deepEqual(fs.readFileSync(file), edited);
  installAgent({ ...options, force: true });
  assert.equal(backups().length, 1);
  assert.deepEqual(fs.readFileSync(join(state, backups()[0], key)), edited);
  assert.deepEqual(fs.readFileSync(file), original);
  installAgent(options);
  assert.equal(backups().length, 1);
});

test('unknown legacy files are backed up, known prior contents update without a backup', t => {
  const { options, state, receipt, file, key, original, edited, backups } = installedFixture(t);
  fs.unlinkSync(receipt);
  fs.writeFileSync(file, edited);
  installAgent(options);
  assert.equal(backups().length, 1);
  assert.deepEqual(fs.readFileSync(join(state, backups()[0], key)), edited);
  const previous = JSON.parse(fs.readFileSync(receipt));
  previous.files[key] = createHash('sha256').update(edited).digest('hex');
  fs.writeFileSync(receipt, JSON.stringify(previous));
  fs.writeFileSync(file, edited);
  installAgent(options);
  assert.equal(backups().length, 1);
  assert.deepEqual(fs.readFileSync(file), original);
  assert.equal(JSON.parse(fs.readFileSync(receipt)).files[key], createHash('sha256').update(original).digest('hex'));
});

test('invalid or non-file receipts cannot be overwritten with force', t => {
  const { options, receipt, file, edited, backups } = installedFixture(t);
  fs.writeFileSync(file, edited);
  for (const data of ['{', '{}', '{"schemaVersion":1,"managedBy":"ai-dotfiles/install-agent","files":{"x":"invalid"}}']) {
    fs.writeFileSync(receipt, data);
    assert.throws(() => installAgent({ ...options, force: true }), /Invalid installation receipt/);
    assert.equal(fs.readFileSync(receipt, 'utf8'), data);
    assert.deepEqual(fs.readFileSync(file), edited);
    assert.deepEqual(backups(), []);
  }
  fs.unlinkSync(receipt);
  fs.mkdirSync(receipt);
  assert.throws(() => installAgent({ ...options, force: true }), /regular file/);
  assert.deepEqual(fs.readFileSync(file), edited);
});

test('a redirected installer state directory blocks even a forced update', t => {
  const { options, state, file, edited } = installedFixture(t);
  const original = state + '-original';
  fs.renameSync(state, original);
  try { fs.symlinkSync(original, state, process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) return t.skip('Directory links not supported');
    throw error;
  }
  fs.writeFileSync(file, edited);
  assert.throws(() => installAgent({ ...options, force: true }), /real directory/);
  assert.deepEqual(fs.readdirSync(original), ['agent-install.json']);
  assert.deepEqual(fs.readFileSync(file), edited);
});

test('a failed backup prevents replacement of every destination', t => {
  const { options, receipt, file, edited } = installedFixture(t);
  const before = fs.readFileSync(receipt);
  const command = join(options.agentsRoot, 'scripts/agent.cmd');
  fs.writeFileSync(file, edited);
  fs.writeFileSync(command, 'custom launcher');
  assert.throws(() => installAgent({ ...options, force: true, log(line) {
    if (line.startsWith('Backup directory:')) {
      const parent = join(options.agentsRoot, 'ai-dotfiles/state');
      const backup = fs.readdirSync(parent).find(name => name.startsWith('agent-install-backup-'));
      fs.writeFileSync(join(parent, backup, 'scripts'), 'conflict');
    }
  } }), /real directory/);
  assert.deepEqual(fs.readFileSync(file), edited);
  assert.equal(fs.readFileSync(command, 'utf8'), 'custom launcher');
  assert.deepEqual(fs.readFileSync(receipt), before);
});

test('a changed destination interrupts the update and a retry accepts already replaced files', t => {
  const { options, receipt, file, key, edited, original, backups } = installedFixture(t);
  const first = join(options.agentsRoot, 'ai-dotfiles/runtime/codex', CODEX_TOOLS[0].file);
  const prior = JSON.parse(fs.readFileSync(receipt));
  prior.files[key] = createHash('sha256').update(edited).digest('hex');
  fs.writeFileSync(receipt, JSON.stringify(prior));
  fs.writeFileSync(file, edited);
  fs.unlinkSync(first);
  assert.throws(() => installAgent({ ...options, log(line) {
    if (line.startsWith('Installed:')) fs.appendFileSync(file, '// changed after preflight\n');
  } }), /changed during installation/);
  assert.ok(fs.existsSync(first));
  assert.match(fs.readFileSync(file, 'utf8'), /changed after preflight/);
  assert.deepEqual(JSON.parse(fs.readFileSync(receipt)), prior);
  assert.throws(() => installAgent(options), /Local changes/);
  fs.writeFileSync(file, edited);
  installAgent(options);
  assert.deepEqual(fs.readFileSync(file), original);
  assert.deepEqual(backups(), []);
});

test('Codex payload is self-contained and collisions are checked before updates', t => {
  const options = { ...fixture(t), platform: 'win32' };
  installAgent(options);
  const runtime = join(options.agentsRoot, 'ai-dotfiles', 'runtime');
  assert.equal(fs.existsSync(join(options.agentsRoot, 'skills')), false);
  assert.equal(fs.existsSync(join(options.agentsRoot, 'ai-dotfiles', 'codex-session-export.json')), false);
  assert.deepEqual(fs.readdirSync(join(runtime, 'codex')).sort(), [...new Set(['codex.mjs', ...CODEX_TOOLS.flatMap(tool => [tool.file, ...(tool.supportFiles ?? [])])])].sort());
  const env = { ...process.env, AGENT_DEV_CONFIG: join(options.agentsRoot, 'missing.json') };
  for (const entry of ['agent.mjs', 'codex/codex.mjs']) {
    const result = spawnSync(process.execPath, [join(runtime, entry), ...(entry === 'agent.mjs' ? ['codex'] : []), '--help'], { encoding: 'utf8', env });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Codex diagnostics/);
  }
  for (const tool of CODEX_TOOLS.filter(tool => tool.file.endsWith('.mjs'))) {
    const result = spawnSync(process.execPath, [join(runtime, 'codex', tool.file), 'help'], { encoding: 'utf8', env });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
  const command = join(options.agentsRoot, 'scripts', 'agent.cmd');
  fs.writeFileSync(command, 'rem @ai-dotfiles agent-dev-runtime managed\nstale');
  const helper = join(runtime, 'codex', CODEX_TOOLS[0].file);
  fs.writeFileSync(helper, 'unmanaged helper');
  assert.throws(() => installAgent(options), /unmanaged/);
  assert.match(fs.readFileSync(command, 'utf8'), /stale/);
  assert.equal(fs.readFileSync(helper, 'utf8'), 'unmanaged helper');
});

test('runtime updates preserve separately managed skills, including legacy installer copies', t => {
  const options = { ...fixture(t), platform: 'win32' };
  const skills = join(options.agentsRoot, 'skills');
  const legacy = join(skills, 'codex-history', 'SKILL.md');
  const custom = join(skills, 'ai-dotfiles-cli', 'SKILL.md');
  fs.mkdirSync(join(skills, 'codex-history'), { recursive: true });
  fs.mkdirSync(join(skills, 'ai-dotfiles-cli'));
  fs.writeFileSync(legacy, '<!-- @ai-dotfiles agent-dev-runtime managed -->\nLegacy user-edited copy.\n');
  fs.writeFileSync(custom, 'Independently managed skill.\n');
  const before = [legacy, custom].map(path => fs.readFileSync(path));
  installAgent(options);
  installAgent({ ...options, force: true });
  assert.deepEqual([legacy, custom].map(path => fs.readFileSync(path)), before);
  assert.deepEqual(fs.readdirSync(skills).sort(), ['ai-dotfiles-cli', 'codex-history']);
});

test('ownership stays within the first eight lines and late collisions prevent all writes', t => {
  const options = { ...fixture(t), platform: 'win32' };
  const command = join(options.agentsRoot, 'scripts', 'agent.cmd');
  fs.mkdirSync(join(options.agentsRoot, 'scripts'), { recursive: true });
  const ninthLineMarker = '\r\n'.repeat(8) + 'rem @ai-dotfiles agent-dev-runtime managed\r\n';
  fs.writeFileSync(command, ninthLineMarker);
  assert.throws(() => installAgent(options), /unmanaged/);
  assert.equal(fs.existsSync(join(options.agentsRoot, 'ai-dotfiles')), false);
  assert.equal(fs.readFileSync(command, 'utf8'), ninthLineMarker);
  fs.writeFileSync(command, '\r\n'.repeat(7) + 'rem @ai-dotfiles agent-dev-runtime managed\r\n');
  const installed = [];
  installAgent({ ...options, log: line => installed.push(line) });
  const implementation = join(options.agentsRoot, 'ai-dotfiles', 'runtime', 'agent.mjs');
  assert.equal(installed.at(-2), `Installed: ${displayPath(implementation)}`);
  assert.equal(installed.at(-1), `Updated: ${displayPath(command)}`);
  assert.deepEqual(fs.readFileSync(implementation), fs.readFileSync(new URL('../tools/agent/agent.mjs', import.meta.url)));
  assert.deepEqual(fs.readFileSync(command), fs.readFileSync(new URL('../tools/agent/agent.cmd', import.meta.url)));
});

test('Unix command collisions reject even force before writing runtime', t => {
  const options = fixture(t);
  fs.mkdirSync(options.binDir);
  fs.writeFileSync(join(options.binDir, 'agent'), 'another command');
  for (const platform of ['linux', 'darwin']) {
    assert.throws(() => installAgent({ ...options, platform, force: true }), /collision/);
    assert.equal(fs.existsSync(options.agentsRoot), false);
  }
});

test('directory targets reject even force', t => {
  const options = { ...fixture(t), platform: 'win32', force: true };
  fs.mkdirSync(join(options.agentsRoot, 'ai-dotfiles', 'runtime', 'agent.mjs'), { recursive: true });
  assert.throws(() => installAgent(options), /regular file/);
  assert.equal(fs.existsSync(join(options.agentsRoot, 'scripts', 'agent.cmd')), false);
});

test('native Unix entry executes with its runtime and repairs execute permission', { skip: process.platform === 'win32' }, t => {
  const options = fixture(t);
  installAgent(options);
  verifyInstalledDefaults(options);
  const entry = join(options.binDir, 'agent');
  assert.equal(fs.lstatSync(entry).isSymbolicLink(), true);
  assert.equal(fs.existsSync(join(options.agentsRoot, 'scripts', 'agent.cmd')), false);
  const result = spawnSync(entry, ['--help'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  fs.chmodSync(join(options.agentsRoot, 'ai-dotfiles', 'runtime', 'agent.mjs'), 0o644);
  installAgent(options);
  assert.notEqual(fs.statSync(entry).mode & 0o111, 0);
  fs.unlinkSync(entry);
  fs.symlinkSync('unrelated-missing-target', entry);
  assert.throws(() => installAgent({ ...options, force: true }), /collision/);
});

test('native Unix refuses redirected runtime directories', { skip: process.platform === 'win32' }, t => {
  const options = fixture(t);
  fs.mkdirSync(options.agentsRoot, { recursive: true });
  fs.mkdirSync(options.binDir);
  fs.symlinkSync(options.binDir, join(options.agentsRoot, 'ai-dotfiles'));
  assert.throws(() => installAgent({ ...options, force: true }), /real directory/);
  assert.deepEqual(fs.readdirSync(options.binDir), []);
});


test('Unix PATH collision is detected before runtime writes', t => {
  const options = fixture(t);
  const otherBin = join(options.binDir, 'other');
  fs.mkdirSync(otherBin, { recursive: true });
  fs.writeFileSync(join(otherBin, 'agent'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  assert.throws(() => installAgent({ ...options, platform: 'linux', searchPath: otherBin }), /already on PATH/);
  assert.equal(fs.existsSync(options.agentsRoot), false);
});


test('Unix reinstall accepts its own command through an aliased parent', { skip: process.platform === 'win32' }, t => {
  const options = fixture(t);
  const actual = join(options.binDir, 'actual');
  const alias = join(options.binDir, 'alias');
  fs.mkdirSync(actual, { recursive: true });
  fs.symlinkSync(actual, alias);
  const throughAlias = { ...options, agentsRoot: join(alias, '.agents'), binDir: join(alias, 'bin') };
  installAgent(throughAlias);
  installAgent({ ...throughAlias, searchPath: throughAlias.binDir });
  const result = spawnSync(join(throughAlias.binDir, 'agent'), ['--help'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

test('macOS zsh finds and launches agent through PATH', { skip: process.platform !== 'darwin' }, t => {
  const options = fixture(t);
  installAgent(options);
  const result = spawnSync('/bin/zsh', ['-f', '-c', 'agent --help'], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${options.binDir}:${process.env.PATH ?? ''}` },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Usage: agent <command>/);
});


test('Node versions below the CLI minimum are rejected before installation', t => {
  const options = fixture(t);
  const descriptor = Object.getOwnPropertyDescriptor(process.versions, 'node');
  try {
    for (const value of ['22.12.0', '24.0.0', '24.1.0']) {
      Object.defineProperty(process.versions, 'node', { ...descriptor, value });
      assert.throws(() => installAgent(options), /Node\.js 24\.2 or later/);
    }
    assert.equal(fs.existsSync(options.agentsRoot), false);
  } finally { Object.defineProperty(process.versions, 'node', descriptor); }
});


test('empty PATH entry still detects a command in the current directory', t => {
  const options = fixture(t);
  fs.mkdirSync(options.binDir, { recursive: true });
  fs.writeFileSync(join(options.binDir, 'agent'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  const previousDirectory = process.cwd();
  try {
    process.chdir(options.binDir);
    assert.throws(() => installAgent({ ...options, binDir: join(options.binDir, 'new-bin'), platform: 'linux', searchPath: '' }), /already on PATH/);
    assert.equal(fs.existsSync(options.agentsRoot), false);
  } finally { process.chdir(previousDirectory); }
});

test('Unix reinstalls accept case aliases but reject distinct installation roots', { skip: process.platform === 'win32' }, t => {
  const options = fixture(t);
  const root = join(options.binDir, 'MixedCase');
  fs.mkdirSync(root, { recursive: true });
  const otherSpelling = join(options.binDir, 'mixedcase');
  installAgent({ ...options, agentsRoot: root });
  const entry = join(options.binDir, 'agent');
  const link = fs.readlinkSync(entry);
  if (fs.existsSync(otherSpelling)) {
    installAgent({ ...options, agentsRoot: otherSpelling });
  } else {
    fs.mkdirSync(otherSpelling);
    assert.throws(() => installAgent({ ...options, agentsRoot: otherSpelling, force: true }), /collision/);
    assert.deepEqual(fs.readdirSync(otherSpelling), []);
  }
  assert.equal(fs.readlinkSync(entry), link);
  assert.equal(fs.realpathSync(entry), join(fs.realpathSync(root), 'ai-dotfiles', 'runtime', 'agent.mjs'));
});


test('display paths retain home-relative details and redact custom parents', t => {
  const root = fs.mkdtempSync(join(fs.realpathSync(tmpdir()), 'agent-display-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = join(root, 'synthetic-home');
  const paths = [home, join(home, 'runtime', 'agent.mjs'), join(root, 'custom', 'runtime', 'agent.mjs'),
    join(root, 'synthetic-home-sibling', 'runtime', 'agent.mjs')];
  const script = `import { displayPath } from ${JSON.stringify(new URL('./install-agent.mjs', import.meta.url).href)};
    console.log(JSON.stringify(${JSON.stringify(paths)}.map(displayPath)));`;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home },
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), ['~', '~/runtime/agent.mjs', '[custom]/agent.mjs', '[custom]/agent.mjs']);
  assert.equal(result.stdout.includes(root), false);
});

test('runtime identity matches checkout and reports missing payloads without loading the broken registry', async t => {
  const { runtimePayload } = await import('../tools/agent/agent-info.mjs');
  const options = { ...fixture(t), platform: 'win32' };
  installAgent(options);
  const runtime = join(options.agentsRoot, 'ai-dotfiles', 'runtime');
  const command = join(runtime, 'agent.mjs');
  const inspect = path => spawnSync(process.execPath, [path, 'info', '--json'], { encoding: 'utf8' });
  const checkout = inspect(fileURLToPath(new URL('../tools/agent/agent.mjs', import.meta.url)));
  const installed = inspect(command);
  assert.equal(checkout.status, 0, checkout.stderr);
  assert.equal(installed.status, 0, installed.stderr);
  assert.equal(JSON.parse(checkout.stdout).runtimeId, JSON.parse(installed.stdout).runtimeId);
  assert.equal(JSON.parse(installed.stdout).inventoryComplete, true);
  // The CLI and diagnostic entrypoints must themselves be runnable. Every other
  // payload entry is inspected without requiring that entry to load successfully.
  for (const item of runtimePayload(CODEX_TOOLS).filter(item => !['agent.mjs', 'agent-info.mjs'].includes(item.target))) {
    const path = join(runtime, item.target);
    const bytes = fs.readFileSync(path);
    fs.unlinkSync(path);
    try {
      const result = inspect(command);
      assert.equal(result.status, 1, item.target + result.stdout + result.stderr);
      const info = JSON.parse(result.stdout);
      assert.equal(info.runtimeId, null);
      assert.ok(info.unavailableFiles.includes(item.target), item.target);
      assert.equal(info.inventoryComplete, item.target !== 'codex/codex.mjs');
    } finally { fs.writeFileSync(path, bytes); }
  }
  fs.writeFileSync(join(runtime, 'codex', 'codex.mjs'), 'not valid JavaScript {');
  fs.unlinkSync(join(runtime, 'manage-skill-links.mjs'));
  const broken = inspect(command);
  assert.equal(broken.status, 1, broken.stderr);
  const info = JSON.parse(broken.stdout);
  assert.equal(info.runtimeId, null);
  assert.equal(info.inventoryComplete, false);
  assert.deepEqual(info.unavailableFiles.sort(), ['codex/codex.mjs', 'manage-skill-links.mjs']);
});

test('installer preserves colliding temporary files and the primary failure when cleanup also fails', async t => {
  const crypto = (await import('node:crypto')).default;
  const mutableFs = (await import('node:fs')).default;
  const { syncBuiltinESMExports } = await import('node:module');
  const originalUUID = crypto.randomUUID;
  const originalRename = mutableFs.renameSync;
  const originalUnlink = mutableFs.unlinkSync;
  const options = { ...fixture(t), platform: 'win32' };
  const directory = join(options.agentsRoot, 'ai-dotfiles', 'runtime', 'codex');
  fs.mkdirSync(directory, { recursive: true });
  const temporary = join(directory, '.agent-install-fixed.tmp');
  const sentinel = 'Another writer owns this file.';
  fs.writeFileSync(temporary, sentinel);
  try {
    crypto.randomUUID = () => 'fixed';
    syncBuiltinESMExports();
    assert.throws(() => installAgent(options), { code: 'EEXIST' });
    assert.equal(fs.readFileSync(temporary, 'utf8'), sentinel);
    assert.equal(fs.existsSync(join(directory, CODEX_TOOLS[0].file)), false);
    fs.unlinkSync(temporary);
    mutableFs.renameSync = () => { throw Object.assign(new Error('Synthetic rename failure'), { code: 'EIO' }); };
    mutableFs.unlinkSync = () => { throw Object.assign(new Error('Synthetic cleanup failure'), { code: 'EACCES' }); };
    syncBuiltinESMExports();
    assert.throws(() => installAgent(options), error => error.code === 'EIO' && /cleanup failed \(EACCES\)/u.test(error.message));
    assert.equal(fs.existsSync(temporary), true);
    assert.equal(fs.existsSync(join(directory, CODEX_TOOLS[0].file)), false);
  } finally {
    crypto.randomUUID = originalUUID;
    mutableFs.renameSync = originalRename;
    mutableFs.unlinkSync = originalUnlink;
    syncBuiltinESMExports();
  }
});

test('runtime diagnostics keep the base inventory when registry exports are missing or malformed', t => {
  const options = { ...fixture(t), platform: 'win32' };
  installAgent(options);
  const runtime = join(options.agentsRoot, 'ai-dotfiles', 'runtime');
  fs.unlinkSync(join(runtime, 'manage-skill-links.mjs'));
  for (const source of [
    '',
    'export const OTHER = [];',
    'export const CODEX_TOOLS = {};',
    'export const CODEX_TOOLS = [null];',
    'export const CODEX_TOOLS = [{}];',
    'export const CODEX_TOOLS = [{ file: "" }];',
    'export const CODEX_TOOLS = [{ file: "tool.mjs", supportFiles: "extra.mjs" }];',
    'export const CODEX_TOOLS = [{ file: "tool.mjs", supportFiles: [null] }];',
  ]) {
    fs.writeFileSync(join(runtime, 'codex', 'codex.mjs'), source);
    const result = spawnSync(process.execPath, [join(runtime, 'agent.mjs'), 'info', '--json'], { encoding: 'utf8' });
    assert.equal(result.status, 1, source + result.stdout + result.stderr);
    assert.equal(result.stderr, '', source);
    const info = JSON.parse(result.stdout);
    assert.equal(info.runtimeId, null, source);
    assert.equal(info.inventoryComplete, false, source);
    assert.deepEqual(info.unavailableFiles.sort(), ['codex/codex.mjs', 'manage-skill-links.mjs'], source);
  }
});

test('installer CLI reports a secondary cleanup failure without exposing local paths', t => {
  const options = fixture(t);
  fs.mkdirSync(options.agentsRoot, { recursive: true });
  const preload = join(options.agentsRoot, 'fault.mjs');
  fs.writeFileSync(preload, `import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
fs.renameSync = () => { throw Object.assign(new Error('Synthetic rename failure at ' + process.env.HOME), { code: 'EIO' }); };
fs.unlinkSync = () => { throw Object.assign(new Error('Synthetic cleanup failure at ' + process.env.HOME), { code: 'EACCES' }); };
syncBuiltinESMExports();\n`);
  const args = ['--import', pathToFileURL(preload).href, fileURLToPath(new URL('./install-agent.mjs', import.meta.url)), '--agents-root', options.agentsRoot];
  if (process.platform !== 'win32') args.push('--bin-dir', options.binDir);
  const result = spawnSync(process.execPath, args, {
    encoding: 'utf8', env: { ...process.env, HOME: options.agentsRoot, USERPROFILE: options.agentsRoot, PATH: '' },
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /Installation failed \(EIO\)/u);
  assert.match(result.stderr, /Temporary file cleanup also failed/u);
  assert.match(result.stderr, /\.agent-install-\*\.tmp/u);
  assert.equal(result.stderr.includes(options.agentsRoot), false);
  const directory = join(options.agentsRoot, 'ai-dotfiles', 'runtime', 'codex');
  assert.equal(fs.readdirSync(directory).filter(name => name.startsWith('.agent-install-')).length, 1);
  assert.equal(fs.existsSync(join(directory, CODEX_TOOLS[0].file)), false);
});

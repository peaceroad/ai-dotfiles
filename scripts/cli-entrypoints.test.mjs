import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const repo = resolve(import.meta.dirname, '..');
const catalog = 'plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins/scripts/manage-marketplace-catalog.mjs';
const links = 'tools/agent/manage-skill-links.mjs';

test('CLI entry points run through a linked checkout and remain inert on import', async t => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'cli-entry-'));
  const alias = join(root, 'linked checkout');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  symlinkSync(repo, alias, process.platform === 'win32' ? 'junction' : 'dir');
  const env = { ...process.env, HOME: root, USERPROFILE: root, CODEX_HOME: join(root, '.codex'),
    AGENT_DEV_HOME: root, AGENT_DEV_CONFIG: join(root, 'development.json'), AGENT_DEV_SKILL_LINKS: join(root, 'links.json') };
  const record = join(root, 'record.json');
  const source = join(root, 'sample-skill');
  const target = join(root, 'catalog');
  mkdirSync(target);
  mkdirSync(source);
  writeFileSync(join(source, 'SKILL.md'), '---\nname: sample-skill\ndescription: A test skill.\n---\n');
  writeFileSync(env.AGENT_DEV_SKILL_LINKS, JSON.stringify({
    schemaVersion: 1, linkRoot: '~/.agents/skills', skills: { 'sample-skill': '~/sample-skill' },
  }));
  writeFileSync(record, JSON.stringify({
    start: 'v1', required: ['retained'], rounds: [{ parent: 'v1', candidate: 'v2', decision: 'pending',
      evidence: 'test', checks: [['retained', true, false], ['new', false, true]] }],
  }));

  const cases = [
    ['examples/agent-improvement/check-preservation.mjs', [record], 1, /"lost":\s*\[\s*"retained"/],
    ['evals/dot-toolkit/suite.mjs', ['validate-record', record], 1, /Unknown evidence stage/],
    ['scripts/check-dot-sources.mjs', ['--related-root', join(root, 'absent')], 1, /source root is missing/],
    ['scripts/inspect-codex-session-compatibility.mjs', ['--source-only'], 1, /AUDIT_SCOPE_AND_REPORT_REQUIRED/],
    [links, ['check'], 1, /missing\s+sample-skill/],
    [catalog, ['init', target, '--format', 'codex', '--name', 'example', '--dry-run'], 0, /preview: init: example/],
    ['tools/agent/codex/permission-history.mjs', [], 1, /history-helper-failed/],
    ...['codex', 'manage-codex-history', 'manage-codex-permissions', 'manage-codex-processes',
      'manage-codex-scrollbar', 'manage-codex-sessions', 'manage-marketplace-staging']
      .map(name => [`tools/agent/codex/${name}.mjs`, ['--help'], 0, /Usage: agent codex/i]),
  ];
  function run(args, environment = env) {
    const result = spawnSync(process.execPath, args, {
      cwd: root, env: environment, encoding: 'utf8', input: '', timeout: 30000,
    });
    assert.ifError(result.error);
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  }
  try {
    for (const [file, args, status, message] of cases) {
      await t.test(file, () => {
        const direct = run([join(repo, file), ...args]);
        assert.equal(direct.status, status, direct.stderr);
        assert.match(direct.stdout + direct.stderr, message);
        assert.deepEqual(run([join(alias, file), ...args]), direct);
      });
    }
    assert.deepEqual(readdirSync(target), []);
    const urls = cases.map(([file]) => pathToFileURL(join(alias, file)).href);
    const imports = `for (const url of ${JSON.stringify(urls)}) await import(url);`;
    assert.deepEqual(run(['--input-type=module', '-e', imports]), { status: 0, stdout: '', stderr: '' });

    const override = { ...env, AGENT_DEV_SKILL_MANAGER: join(alias, links) };
    const check = run([join(repo, 'tools/agent/agent.mjs'), 'dev', 'skill', 'link', 'check'], override);
    assert.equal(check.status, 1, check.stderr);
    assert.match(check.stdout + check.stderr, /missing\s+sample-skill/);
  } finally {
    unlinkSync(alias);
  }
});

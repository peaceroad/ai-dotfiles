import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { anchors, checkSources, destinations, publicPlugins } from './check-dot-sources.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'dot-source-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const publicRoot = join(root, 'public'), relatedRoot = join(root, 'related');
  const put = (path, body) => { mkdirSync(join(root, path, '..'), { recursive: true }); writeFileSync(join(root, path), body); };
  const plugin = (path, name) => {
    put(`${path}/plugin.json`, JSON.stringify({ $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json', name, version: '1.0.0' }));
    put(`${path}/skills/example/SKILL.md`, '---\nname: example\ndescription: "Use for synthetic work."\n---\n# Example\n');
  };
  for (const name of publicPlugins) plugin(`public/plugins/${name}`, name);
  plugin('related/plugins/sample', 'sample');
  const dot = 'related/dots/dot-a';
  plugin(`${dot}/ai-dotfiles/agents/plugins/dot-private`, 'dot-private');
  put(`${dot}/custom-instructions.md`, '# Instructions\n');
  put(`${dot}/custom-instructions.ja.md`, '# 指示\n');
  const entry = '## [dot-private:example](../plugins/dot-private/skills/example/SKILL.md)\n\n> Use for synthetic work.\n\n---\n';
  put(`${dot}/skill-selection.md`, '# Candidates\n\n```markdown\n' + entry + '```\n');
  const check = extra => checkSources({ publicRoot, relatedRoot, validatePackages: false, ...extra });
  return { root, put, plugin, dot, entry, check, publicRoot, relatedRoot };
}

test('current sources pass without Git metadata; checks do not change a source', t => {
  const f = fixture(t);
  const path = join(f.root, `${f.dot}/skill-selection.md`), before = readFileSync(path);
  const report = f.check({ validatePackages: true });
  assert.deepEqual(report.errors, []);
  assert.equal(report.packages, publicPlugins.length + 2);
  assert.equal(report.indexEntries, 1);
  assert.equal(report.translationPairs, 1);
  assert.deepEqual(readFileSync(path), before);
});

test('fenced and inline examples do not become links; repeated headings have distinct anchors', () => {
  const body = '# A\n# A\n````markdown\n```yaml\n[example](missing.md)\n```\n````\n`[inline](missing.md)`\n[real](target.md#a-1)';
  assert.deepEqual(destinations(body), ['target.md#a-1']);
  assert.deepEqual([...anchors(body)], ['a', 'a-1']);
  assert.deepEqual(destinations('~~~\n[hidden](bad.md)\n~~~\n[file](<two words.md>)'), ['two words.md']);
});

test('missing targets, changed anchors, and links outside the selected roots fail', t => {
  const f = fixture(t);
  f.put('public/docs/dot-toolkit/current.md', '[missing](absent.md)\n[heading](target.md#old)\n[outside](../../../outside.md)\n');
  f.put('public/docs/dot-toolkit/target.md', '# New\n');
  f.put('outside.md', 'This must not be read through the selected root.');
  assert.equal(f.check().errors.length, 3);
});

test('temporary and historical artifacts do not enter current-source checks', t => {
  const f = fixture(t);
  for (const path of ['public/.tmp/broken.md', 'related/.tmp/broken.md', 'related/evals/old/broken.md', 'related/plugins/sample/.tmp/broken.md']) f.put(path, '[old](missing.md)\n');
  assert.deepEqual(f.check().errors, []);
});

test('source checks reject ambiguous plugin names even without package validation', t => {
  const f = fixture(t);
  f.put('public/plugins/dot-toolkit/plugin.json', '{"name":"other","name":"dot-toolkit"}');
  assert.match(f.check().errors.join('\n'), /malformed package manifest/);
});

test('a missing public package is reported instead of silently shrinking the scope', t => {
  const f = fixture(t);
  rmSync(join(f.publicRoot, 'plugins/dot-toolkit'), { recursive: true });
  assert.match(f.check().errors.join('\n'), /missing or unsupported package manifest/);
});

test('candidate descriptions and duplicate identities are checked against the actual source', t => {
  const f = fixture(t);
  f.put(`${f.dot}/skill-selection.md`, f.entry + f.entry.replace('synthetic work', 'different work'));
  const errors = f.check().errors.join('\n');
  assert.match(errors, /duplicate INDEX identity/);
  assert.match(errors, /description differs/);
});

test('one missing description or malformed heading is not hidden by other valid candidates', t => {
  const f = fixture(t);
  f.put(`${f.dot}/skill-selection.md`, f.entry + '## [dot-private:other](../plugins/dot-private/skills/other/SKILL.md)\n\n');
  assert.match(f.check().errors.join('\n'), /candidate description is missing/);
  f.put(`${f.dot}/skill-selection.md`, f.entry + '## [dot-private:other](broken\n');
  assert.match(f.check().errors.join('\n'), /malformed INDEX candidate heading/);
});

test('a public candidate resolves to its package without substituting for a damaged private copy', t => {
  const f = fixture(t);
  f.put(`${f.dot}/skill-selection.md`, '## [agent-design-tools:example](../plugins/agent-design-tools/skills/example/SKILL.md)\n\n> Use for synthetic work.\n');
  assert.deepEqual(f.check().errors, []);
  f.put(`${f.dot}/ai-dotfiles/agents/plugins/agent-design-tools/plugin.json`, JSON.stringify({ name: 'agent-design-tools' }));
  assert.match(f.check().errors.join('\n'), /candidate source unavailable/);
});

test('malformed candidate paths and a missing translation fail', t => {
  const f = fixture(t);
  f.put(`${f.dot}/skill-selection.md`, '## [dot-private:example](../../outside/SKILL.md)\n\n> Use for synthetic work.\n');
  rmSync(join(f.root, `${f.dot}/custom-instructions.ja.md`));
  const errors = f.check().errors.join('\n');
  assert.match(errors, /invalid candidate identity\/path/);
  assert.match(errors, /both English and Japanese/);
});

test('an existing full common-plugin translation must cover new references', t => {
  const f = fixture(t);
  f.put('related/docs/sample/ja/example/README.md', '# 日本語訳\n');
  f.put('related/plugins/sample/skills/example/references/new.md', '# New\n');
  assert.match(f.check().errors.join('\n'), /matching Japanese translation is missing/);
  f.put('related/docs/sample/ja/example/references/new.md', '# 新しい参照\n');
  assert.deepEqual(f.check().errors, []);
});

test('package validation rejects an otherwise reachable malformed skill', t => {
  const f = fixture(t);
  f.put('related/plugins/sample/skills/example/SKILL.md', '# No frontmatter\n');
  assert.match(f.check({ validatePackages: true }).errors.join('\n'), /package validation failed/);
});

test('public-only use needs no private repository; an invalid supplied root cannot pass', t => {
  const f = fixture(t);
  assert.deepEqual(f.check({ relatedRoot: undefined }).errors, []);
  assert.match(f.check({ relatedRoot: join(f.root, 'absent') }).errors.join('\n'), /source root is missing/);
  mkdirSync(join(f.root, 'empty/dots'), { recursive: true });
  assert.match(f.check({ relatedRoot: join(f.root, 'empty') }).errors.join('\n'), /no plugin or configured-dot sources/);
});

test('public common translations are complete and their links checked without a private root', t => {
  const f = fixture(t);
  const check = () => f.check({ relatedRoot: undefined });
  f.put('public/plugins/dot-toolkit/skills/dot-codex-workflow/SKILL.md', '---\nname: dot-codex-workflow\ndescription: Use for synthetic work.\n---\n# Workflow\n');
  f.put('public/docs/dot-toolkit/collaboration/ja/dot-codex-workflow/README.md', '# 日本語訳\n');
  f.put('public/plugins/dot-toolkit/skills/dot-codex-workflow/references/new.md', '# New\n');
  assert.match(check().errors.join('\n'), /matching Japanese translation is missing/);
  f.put('public/docs/dot-toolkit/collaboration/ja/dot-codex-workflow/references/new.md', '# 新しい参照\n[broken](absent.md)\n');
  assert.match(check().errors.join('\n'), /local link target is missing/);
  f.put('public/docs/dot-toolkit/collaboration/ja/dot-codex-workflow/references/new.md', '# 新しい参照\n');
  assert.deepEqual(check().errors, []);
});

test('saved cloud INDEX validates deployment paths without requiring bundled dependencies', t => {
  const f = fixture(t);
  const path = `${f.dot}/ai-dotfiles/agents/skills-state/INDEX.md`;
  const entry = '## [external:example](../plugins/external/skills/example/SKILL.md)\n\n> Use for synthetic work.\n';
  f.put(path, entry);
  assert.deepEqual(f.check().errors, []);
  assert.equal(f.check().savedIndexEntries, 1);
  f.put(path, entry + '[ordinary missing link](missing.md)\n');
  assert.match(f.check().errors.join('\n'), /local link target is missing/);
  f.put(path, entry.replace('external:example', 'wrong:example'));
  assert.match(f.check().errors.join('\n'), /invalid saved INDEX identity\/path/);
});

test('recovery INDEX snapshots preserve deployed selection without bundled dependencies', t => {
  const f = fixture(t);
  const path = `${f.dot}/recovery/before-upgrade/ai-dotfiles/agents/skills-state/INDEX.md`;
  const entry = '## [retired:example](../plugins/retired/skills/example/SKILL.md)\n\n> Historical description.\n';
  f.put(path, entry);
  const before = readFileSync(join(f.root, path));
  const report = f.check();
  assert.deepEqual(report.errors, []);
  assert.equal(report.savedIndexEntries, 1);
  assert.deepEqual(readFileSync(join(f.root, path)), before);
  for (const [body, error] of [
    [entry + entry, /duplicate saved INDEX identity/],
    [entry.replace('retired:example', 'other:example'), /invalid saved INDEX identity\/path/],
    [entry + '## [broken](missing\n', /malformed saved INDEX heading/],
    [entry + '[ordinary link](missing.md)\n', /local link target is missing/],
  ]) {
    f.put(path, body);
    assert.match(f.check().errors.join('\n'), error);
  }
});

test('recovery documents and unrelated INDEX paths retain normal link checks', t => {
  const f = fixture(t);
  f.put(`${f.dot}/recovery/before-upgrade/README.md`, '[missing](absent.md)\n');
  f.put(`${f.dot}/recovery/before-upgrade/notes/INDEX.md`, '## [retired:example](../plugins/retired/skills/example/SKILL.md)\n');
  const report = f.check();
  assert.equal(report.errors.length, 2);
  assert.equal(report.savedIndexEntries, 0);
  assert.ok(report.errors.every(error => error.includes('local link target is missing')));
});

test('configured standalone candidates validate metadata and bundled references', t => {
  const f = fixture(t);
  const skill = `${f.dot}/ai-dotfiles/agents/skills/local-example`;
  const entry = '## [local-example](../skills/local-example/SKILL.md)\n\n> Use for local synthetic work.\n';
  f.put(`${skill}/SKILL.md`, '---\nname: local-example\ndescription: Use for local synthetic work.\n---\n[Details](references/details.md)\n');
  f.put(`${skill}/references/details.md`, '# Details\n');
  f.put(`${f.dot}/skill-selection.md`, f.entry + entry);
  const report = f.check();
  assert.deepEqual(report.errors, []);
  assert.equal(report.standaloneSkills, 1);
  assert.equal(report.indexEntries, 2);
  f.put(`${f.dot}/skill-selection.md`, entry.replace('local synthetic work', 'other work'));
  assert.match(f.check().errors.join('\n'), /description differs/);
  f.put(`${f.dot}/skill-selection.md`, entry);
  rmSync(join(f.root, `${skill}/references/details.md`));
  assert.match(f.check().errors.join('\n'), /local link target is missing/);
});

test('standalone skills are validated even when not in a candidate INDEX', t => {
  const f = fixture(t);
  const skill = `${f.dot}/ai-dotfiles/agents/skills/local-example`;
  f.put(`${skill}/references/details.md`, '# Details\n');
  assert.match(f.check().errors.join('\n'), /missing or unsupported standalone SKILL/);
  f.put(`${skill}/SKILL.md`, '# Missing frontmatter\n');
  assert.match(f.check().errors.join('\n'), /invalid standalone skill frontmatter/);
  f.put(`${skill}/SKILL.md`, '---\nname: other-name\ndescription: Use for synthetic work.\n---\n');
  assert.match(f.check().errors.join('\n'), /invalid standalone skill frontmatter/);
});

test('a standalone-only related repository is a valid configured source', t => {
  const f = fixture(t);
  rmSync(join(f.relatedRoot, 'plugins'), { recursive: true });
  rmSync(join(f.root, `${f.dot}/ai-dotfiles/agents/plugins`), { recursive: true });
  rmSync(join(f.root, `${f.dot}/custom-instructions.md`));
  rmSync(join(f.root, `${f.dot}/custom-instructions.ja.md`));
  f.put(`${f.dot}/ai-dotfiles/agents/skills/example/SKILL.md`, '---\nname: example\ndescription: Use for synthetic work.\n---\n');
  f.put(`${f.dot}/skill-selection.md`, '## [example](../skills/example/SKILL.md)\n\n> Use for synthetic work.\n');
  assert.deepEqual(f.check().errors, []);
  f.put(`${f.dot}/skill-selection.md`, '## [absent](../skills/absent/SKILL.md)\n\n> Use for synthetic work.\n');
  assert.match(f.check().errors.join('\n'), /candidate source unavailable/);
});

test('shared related candidates resolve without a per-dot copy; damaged local copies do not fall back', t => {
  const f = fixture(t);
  f.put(`${f.dot}/skill-selection.md`, '## [sample:example](../plugins/sample/skills/example/SKILL.md)\n\n> Use for synthetic work.\n');
  assert.deepEqual(f.check().errors, []);
  f.put(`${f.dot}/ai-dotfiles/agents/plugins/sample/plugin.json`, JSON.stringify({ name: 'sample' }));
  assert.match(f.check().errors.join('\n'), /candidate source unavailable/);
});

test('a shared related package takes precedence over public without mixing incomplete sources', t => {
  const f = fixture(t);
  f.put(`${f.dot}/skill-selection.md`, '## [dot-toolkit:example](../plugins/dot-toolkit/skills/example/SKILL.md)\n\n> Use for related synthetic work.\n');
  f.plugin('related/plugins/dot-toolkit', 'dot-toolkit');
  f.put('related/plugins/dot-toolkit/skills/example/SKILL.md', '---\nname: example\ndescription: Use for related synthetic work.\n---\n');
  assert.deepEqual(f.check().errors, []);
  rmSync(join(f.relatedRoot, 'plugins/dot-toolkit/skills'), { recursive: true });
  assert.match(f.check().errors.join('\n'), /candidate source unavailable/);
  rmSync(join(f.relatedRoot, 'plugins/dot-toolkit/plugin.json'));
  assert.match(f.check().errors.join('\n'), /missing or unsupported package manifest/);
});

test('candidate and saved INDEX accept dotted plugin names and independent name length limits', t => {
  const f = fixture(t);
  const longestPlugin = 'a'.repeat(62) + '.b', longestSkill = 's'.repeat(64);
  f.plugin('related/plugins/example.tools', 'example.tools');
  f.plugin(`related/plugins/${longestPlugin}`, longestPlugin);
  f.put(`related/plugins/${longestPlugin}/skills/${longestSkill}/SKILL.md`, `---\nname: ${longestSkill}\ndescription: Use for synthetic work.\n---\n`);
  const entries = [['example.tools', 'example'], [longestPlugin, longestSkill]].map(([plugin, skill]) =>
    `## [${plugin}:${skill}](../plugins/${plugin}/skills/${skill}/SKILL.md)\n\n> Use for synthetic work.\n\n---\n`).join('\n');
  f.put(`${f.dot}/skill-selection.md`, entries);
  f.put(`${f.dot}/ai-dotfiles/agents/skills-state/INDEX.md`, '# Skills\n\n' + entries);
  const report = f.check({ validatePackages: true });
  assert.deepEqual(report.errors, []);
  assert.equal(report.indexEntries, 2);
  assert.equal(report.savedIndexEntries, 2);
  assert.equal(report.packages, publicPlugins.length + 4);
});

test('candidate and saved INDEX reject invalid names and mismatched or escaping links', t => {
  const f = fixture(t);
  const invalidPlugins = ['.example', 'example.', '-example', 'example-', 'example..tools', 'example--tools', 'Example.tools', 'example_tools', 'a'.repeat(65), '.', '..'];
  const invalidSkills = ['example.skill', '-example', 'example-', 'example--skill', 'Example', 'example_skill', 's'.repeat(65)];
  const cases = [
    ...invalidPlugins.map(plugin => [`${plugin}:example`, `../plugins/${plugin}/skills/example/SKILL.md`]),
    ...invalidSkills.flatMap(skill => [[skill, `../skills/${skill}/SKILL.md`], [`example.tools:${skill}`, `../plugins/example.tools/skills/${skill}/SKILL.md`]]),
    ['example.tools:example', '../plugins/other.tools/skills/example/SKILL.md'],
    ['example.tools:example', '../plugins/example.tools/skills/other/SKILL.md'],
    ['example.tools:example', '../plugins/example.tools/../sample/skills/example/SKILL.md'],
    ['example.tools:example', '../plugins/example.tools/skills/example/../../SKILL.md'],
    ['example.tools:example:extra', '../plugins/example.tools/skills/example/SKILL.md'],
  ];
  for (const [identity, link] of cases) {
    const entry = `## [${identity}](${link})\n\n> Use for synthetic work.\n\n---\n`;
    f.put(`${f.dot}/skill-selection.md`, entry);
    f.put(`${f.dot}/ai-dotfiles/agents/skills-state/INDEX.md`, '# Skills\n\n' + entry);
    const report = f.check();
    assert.ok(report.errors.some(error => error.includes('invalid candidate identity/path')), identity);
    assert.ok(report.errors.some(error => error.includes('invalid saved INDEX identity/path')), identity);
    assert.equal(report.savedIndexEntries, 0, identity);
  }
});

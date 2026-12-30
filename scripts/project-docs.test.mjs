import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { assertMarkdownLinks, markdownFiles } from './markdown-links.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

test('project guide links and heading anchors resolve in the checkout', () => {
  // Only authored guides. Historical eval snapshots can intentionally omit files.
  assertMarkdownLinks(root, [
    join(root, 'README.md'), join(root, 'AGENTS.md'),
    ...markdownFiles(join(root, 'docs'), name => name.startsWith('dot-')),
    ...markdownFiles(join(root, 'examples', 'agent-improvement')),
    join(root, 'evals', 'examples', 'agent-improvement', 'README.md'),
    ...markdownFiles(join(root, 'evals', 'examples', 'agent-improvement', 'workflow'))
  ]);
});

test('package links stay local while main-branch links resolve against the checkout', t => {
  const checkout = mkdtempSync(join(tmpdir(), 'markdown-links-'));
  t.after(() => rmSync(checkout, { recursive: true, force: true }));
  const plugin = join(checkout, 'plugin');
  mkdirSync(plugin);
  const file = join(plugin, 'README.md');
  const main = 'https://github.com/peaceroad/ai-dotfiles/blob/main/';
  writeFileSync(join(checkout, 'guide.md'), '## 日本語\n## 日本語-1\n## 日本語\n');
  function check(link) {
    writeFileSync(file, `# Sample\n[guide](${link})\n` + '```md\n[example](missing.md)\n```\n');
    return assertMarkdownLinks(plugin, [file], checkout);
  }
  assert.equal(check(`${main}guide.md#${encodeURIComponent('日本語')}-2`).get(file).size, 0);
  check('#sample');
  check(main.replace('/blob/', '/tree/') + 'plugin');
  check(main.replace('/main/', '/v1/') + 'old.md');
  assert.throws(() => check('../guide.md'), /escapes the distribution/);
  assert.throws(() => check(`${main}..%2Foutside.md`), /escapes the distribution/);
  assert.throws(() => check('#absent'), /missing heading/);
  assert.throws(() => check(`${main}guide.md#absent`), /missing heading/);
  assert.throws(() => check(`${main}absent.md`), /missing target/);
});

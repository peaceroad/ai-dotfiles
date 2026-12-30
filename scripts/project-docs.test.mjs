import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const markdown = file => readFileSync(file, 'utf8').replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, '');
const slug = text => text.trim().toLowerCase().replace(/<[^>]*>/g, '')
  .replace(/[^\p{L}\p{N}_ -]/gu, '').replaceAll(' ', '-');

// Only authored guides. Historical eval snapshots can intentionally omit files.
function guides(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name.startsWith('dot-') ? [] : guides(file);
    return entry.isFile() && entry.name.endsWith('.md') ? [file] : [];
  });
}

test('relative links and heading anchors in project guides resolve in the checkout', () => {
  const errors = [], headings = new Map();
  const files = [
    join(root, 'README.md'), join(root, 'AGENTS.md'), ...guides(join(root, 'docs')),
    ...guides(join(root, 'examples', 'agent-improvement')),
    join(root, 'evals', 'examples', 'agent-improvement', 'README.md'),
    ...guides(join(root, 'evals', 'examples', 'agent-improvement', 'workflow'))
  ];
  for (const file of files) {
    for (const [, link] of markdown(file).matchAll(/\]\(([^\s)]+)\)/g)) {
      if (/^[\w-]+:/.test(link)) continue;
      const [path, anchor] = decodeURI(link).split('#');
      const target = path ? resolve(dirname(file), path) : file;
      const name = relative(root, target);
      if (name.startsWith('..') || !existsSync(target)) {
        errors.push(`${relative(root, file)} -> ${link}`);
        continue;
      }
      if (!anchor || !target.endsWith('.md')) continue;
      if (!headings.has(target)) {
        headings.set(target, new Set([...markdown(target).matchAll(/^#{1,6} +(.+)$/gm)].map(m => slug(m[1]))));
      }
      if (!headings.get(target).has(anchor)) errors.push(`${relative(root, file)} -> ${link}`);
    }
  }
  assert.deepEqual(errors, []);
});

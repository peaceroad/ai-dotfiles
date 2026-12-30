import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const mainBranch = /^https:\/\/github\.com\/peaceroad\/ai-dotfiles\/(?:blob|tree)\/main\//;
const text = file => readFileSync(file, 'utf8');

export function proseLines(body) {
  let closing;
  return body.split(/\r?\n/).filter(line => {
    if (closing) {
      if (closing.test(line)) closing = undefined;
      return false;
    }
    const opening = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (!opening || (opening[1][0] === '`' && opening[2].includes('`'))) return true;
    const fence = opening[1];
    closing = new RegExp(`^ {0,3}${fence[0]}{${fence.length},}[ \\t]*$`);
    return false;
  });
}

export function destinations(body) {
  const prose = proseLines(body).join('\n').replace(/(`+)[^`\n]*?\1/g, '');
  return [...prose.matchAll(/\]\((?:<([^>\n]+)>|([^\s)]+))(?:\s+"[^"\n]*")?\)/g)].map(m => m[1] ?? m[2]);
}

export function anchors(body) {
  const ids = new Set();
  for (const line of proseLines(body)) {
    const heading = /^ {0,3}#{1,6}\s+(.+)/.exec(line);
    if (!heading) continue;
    const slug = heading[1].trim().replace(/\s+#+$/, '').replace(/<[^>]*>/g, '').toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '').replaceAll(' ', '-');
    let id = slug;
    for (let suffix = 1; ids.has(id); suffix++) id = `${slug}-${suffix}`;
    ids.add(id);
  }
  return ids;
}

export function markdownFiles(directory, skipDirectory = () => false) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) return skipDirectory(entry.name) ? [] : markdownFiles(file, skipDirectory);
    return entry.isFile() && entry.name.endsWith('.md') ? [file] : [];
  });
}

// Relative links must resolve inside the distribution being tested. Only explicit
// links to this repository's main branch may use the checkout outside it.
export function assertMarkdownLinks(root, files, checkout = root) {
  const errors = [], headings = new Map(), links = new Map();
  for (const file of files) {
    const targets = new Set();
    links.set(file, targets);
    for (const link of destinations(text(file))) {
      const onMain = mainBranch.test(link);
      if (!onMain && /^[a-z][a-z0-9+.-]*:/i.test(link)) continue;
      const [path, anchor] = link.replace(mainBranch, '').split('#');
      const local = decodeURIComponent(path.split('?')[0]);
      const target = onMain || local ? resolve(onMain ? checkout : dirname(file), local) : file;
      const name = relative(onMain ? checkout : root, target);
      const context = `${relative(root, file)} -> ${link}`;
      if (isAbsolute(name) || name === '..' || name.startsWith(`..${sep}`)) {
        errors.push(`${context} escapes the distribution`);
      } else if (!existsSync(target)) {
        errors.push(`${context} has a missing target`);
      } else {
        if (!onMain && local) targets.add(target);
        if (!anchor || !target.endsWith('.md')) continue;
        if (!headings.has(target)) headings.set(target, anchors(text(target)));
        if (!headings.get(target).has(decodeURIComponent(anchor))) errors.push(`${context} has a missing heading`);
      }
    }
  }
  assert.deepEqual(errors, []);
  return links;
}

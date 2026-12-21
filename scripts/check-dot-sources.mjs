#!/usr/bin/env node
// Current-source checks only: no Git history, network, deployment, or model calls.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateSkillFrontmatter } from '../plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins/scripts/validate-agent-plugin.mjs';
import { parsePluginMetadata, selectionTarget } from '../plugins/dot-toolkit/skills/dot-guidelines/scripts/lib.mjs';

const repository = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const validator = resolve(repository, 'plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins/scripts/validate-agent-plugin.mjs');
export const publicPlugins = ['dot-toolkit', 'agent-design-tools', 'agent-eval-tools', 'agent-plugin-tools'];
const ignored = new Set(['.git', '.tmp', 'node_modules', '__pycache__']);
const text = path => readFileSync(path, 'utf8');
const within = (root, path) => {
  const part = relative(root, path);
  return part === '' || (!isAbsolute(part) && part !== '..' && !part.startsWith(`..${sep}`));
};

export function proseLines(body) {
  let fence;
  return body.split(/\r?\n/).filter(line => {
    if (fence) {
      if (new RegExp(`^ {0,3}${fence[0]}{${fence.length},}[ \\t]*$`).test(line)) fence = undefined;
      return false;
    }
    const opening = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (opening && (opening[1][0] !== '`' || !opening[2].includes('`'))) { fence = opening[1]; return false; }
    return true;
  });
}

export function destinations(body) {
  const prose = proseLines(body).join('\n').replace(/(`+)[^`\n]*?\1/g, '');
  return [...prose.matchAll(/\]\((?:<([^>\n]+)>|([^\s)]+))(?:\s+"[^"\n]*")?\)/g)].map(m => m[1] ?? m[2]);
}

export function anchors(body) {
  const seen = new Map();
  return new Set(proseLines(body).filter(line => /^#{1,6}\s/.test(line)).map(line => {
    const slug = line.replace(/^#{1,6}\s+/, '').trim().replace(/\s+#+$/, '').toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '').replaceAll(' ', '-');
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    return slug + (count ? `-${count}` : '');
  }));
}

export function checkSources({ publicRoot = repository, relatedRoot, validatePackages = true } = {}) {
  const roots = [resolve(publicRoot), ...(relatedRoot ? [resolve(relatedRoot)] : [])];
  const report = { packages: 0, standaloneSkills: 0, documents: 0, localLinks: 0, anchors: 0, indexEntries: 0, savedIndexEntries: 0, translationPairs: 0, errors: [] };
  const documents = new Set(), packages = new Map(), standaloneSkills = new Map(), candidateLinks = new Map();
  const label = path => {
    const index = roots.findIndex(root => within(root, path));
    return index < 0 ? '[outside selected roots]' : `${index ? 'related' : 'public'}/${relative(roots[index], path).replaceAll(sep, '/')}`;
  };
  const fail = (path, message) => report.errors.push(`${label(path)}: ${message}`);
  const safe = path => {
    if (!existsSync(path)) return false;
    const actual = realpathSync(path);
    return roots.some(root => within(root, actual)) && !lstatSync(path).isSymbolicLink();
  };
  const walk = path => {
    if (!existsSync(path)) return;
    if (!safe(path)) { fail(path, 'resource resolves outside selected roots or is a symbolic link'); return; }
    const stat = lstatSync(path);
    if (stat.isDirectory()) {
      for (const entry of readdirSync(path).sort()) if (!ignored.has(entry)) walk(resolve(path, entry));
    } else if (stat.isFile() && path.endsWith('.md')) documents.add(path);
  };
  const checkSavedIndex = saved => {
    if (!safe(saved)) return;
    const links = new Set(), identities = new Set();
    const body = text(saved);
    const entries = [...body.matchAll(/^## \[([^\]\n]+)\]\(([^)\n]+)\)[ \t]*\r?$/gm)];
    if (body.split(/\r?\n/).filter(line => /^## \[/.test(line)).length !== entries.length) fail(saved, 'malformed saved INDEX heading');
    for (const [, identity, link] of entries) {
      const target = selectionTarget(identity);
      if (!target || link !== target.link) fail(saved, 'invalid saved INDEX identity/path');
      else { links.add(link); report.savedIndexEntries++; }
      if (identities.has(identity)) fail(saved, 'duplicate saved INDEX identity');
      identities.add(identity);
    }
    candidateLinks.set(saved, links);
  };
  const addPackage = path => {
    const manifest = resolve(path, 'plugin.json');
    if (!safe(manifest)) { fail(manifest, 'missing or unsupported package manifest'); return; }
    try {
      const value = parsePluginMetadata(readFileSync(manifest));
      if (value?.name !== basename(path)) { fail(manifest, 'package name differs from directory'); return; }
      packages.set(path, value.name);
      walk(path);
    } catch { fail(manifest, 'unreadable or malformed package manifest'); }
  };
  const packageChildren = path => {
    if (!existsSync(path)) return;
    if (!safe(path)) { fail(path, 'unsupported package root'); return; }
    for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ignored.has(entry.name)) continue;
      if (entry.isSymbolicLink()) fail(resolve(path, entry.name), 'symbolic package directory');
      else if (entry.isDirectory()) addPackage(resolve(path, entry.name));
    }
  };
  const skillChildren = path => {
    if (!existsSync(path)) return;
    if (!safe(path) || !lstatSync(path).isDirectory()) { fail(path, 'unsupported standalone skill root'); return; }
    for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ignored.has(entry.name)) continue;
      const source = resolve(path, entry.name), target = resolve(source, 'SKILL.md');
      if (entry.isSymbolicLink()) { fail(source, 'symbolic standalone skill directory'); continue; }
      if (!entry.isDirectory()) continue;
      walk(source);
      if (!safe(target) || !lstatSync(target).isFile()) { fail(source, 'missing or unsupported standalone SKILL.md'); continue; }
      const metadata = validateSkillFrontmatter(text(target), entry.name);
      if (metadata.errors.length) { fail(target, 'invalid standalone skill frontmatter'); continue; }
      standaloneSkills.set(target, metadata);
      report.standaloneSkills++;
    }
  };
  for (const root of roots) {
    if (!existsSync(root) || !lstatSync(root).isDirectory()) fail(root, 'selected source root is missing');
  }
  if (report.errors.length) return report;
  for (const name of publicPlugins) addPackage(resolve(roots[0], 'plugins', name));
  for (const name of ['docs/dot-toolkit', 'docs/dot-frontend-development', 'dots/tasks']) walk(resolve(roots[0], name));

  if (roots[1]) {
    const root = roots[1];
    if (!existsSync(resolve(root, 'plugins')) && !existsSync(resolve(root, 'dots'))) fail(root, 'no plugin or configured-dot sources found');
    packageChildren(resolve(root, 'plugins'));
    for (const path of ['README.md', 'dots', 'docs/operations']) walk(resolve(root, path));
    for (const [path, name] of packages) if (within(root, path)) walk(resolve(root, 'docs', name));
    const dots = resolve(root, 'dots');
    for (const dot of existsSync(dots) ? readdirSync(dots, { withFileTypes: true }) : []) {
      if (!dot.isDirectory() || ignored.has(dot.name)) continue;
      const home = resolve(dots, dot.name);
      packageChildren(resolve(home, 'ai-dotfiles/agents/plugins'));
      skillChildren(resolve(home, 'ai-dotfiles/agents/skills'));
      const english = resolve(home, 'custom-instructions.md'), japanese = resolve(home, 'custom-instructions.ja.md');
      if (existsSync(english) || existsSync(japanese)) {
        if (!safe(english) || !safe(japanese)) fail(home, 'custom instructions need both English and Japanese source files');
        else report.translationPairs++;
      }
      // Saved INDEX entries describe a deployed tree, including dated recovery
      // snapshots. Only these known paths omit dependency-existence checks.
      checkSavedIndex(resolve(home, 'ai-dotfiles/agents/skills-state/INDEX.md'));
      for (const document of documents) {
        const part = relative(home, document).split(sep).join('/');
        if (/^recovery\/[^/]+\/ai-dotfiles\/agents\/skills-state\/INDEX\.md$/.test(part)) checkSavedIndex(document);
      }
      const selection = resolve(home, 'skill-selection.md');
      if (!safe(selection)) { if (existsSync(selection)) fail(selection, 'unsupported selection source'); continue; }
      const seen = new Set();
      const body = text(selection);
      const blocks = [...body.matchAll(/^## \[([^\]\n]+)\]\(([^)\n]+)\)[ \t]*\r?$/gm)];
      if (!blocks.length) fail(selection, 'no INDEX candidate entries found');
      if (body.split(/\r?\n/).filter(line => /^## \[/.test(line)).length !== blocks.length) fail(selection, 'malformed INDEX candidate heading');
      candidateLinks.set(selection, new Set(blocks.map(block => block[2])));
      for (const block of blocks) {
        const [heading, identity, link] = block;
        report.indexEntries++;
        if (seen.has(identity)) fail(selection, `duplicate INDEX identity: ${identity}`);
        seen.add(identity);
        const quoted = /^\s*\n((?:>[^\n]*(?:\n|$))+)/.exec(body.slice(block.index + heading.length))?.[1];
        if (!quoted) { fail(selection, `candidate description is missing: ${identity}`); continue; }
        const selected = selectionTarget(identity);
        if (!selected || link !== selected.link) { fail(selection, `invalid candidate identity/path: ${identity}`); continue; }
        const skill = selected.kind === 'skill' ? selected.name : identity.split(':')[1];
        let target, metadata;
        if (selected.kind === 'skill') {
          target = resolve(home, 'ai-dotfiles/agents/skills', skill, 'SKILL.md');
          metadata = standaloneSkills.get(target);
          if (!metadata) { fail(selection, `candidate source unavailable: ${identity}`); continue; }
        } else {
          // Prefer a configured package, then a shared related package, then public.
          // An incomplete higher-priority source must not borrow files from another.
          const candidates = [resolve(home, 'ai-dotfiles/agents/plugins', selected.name),
            resolve(root, 'plugins', selected.name), resolve(roots[0], 'plugins', selected.name)];
          const source = candidates.find(path => existsSync(path));
          if (!source || !packages.has(source)) { fail(selection, `candidate source unavailable: ${identity}`); continue; }
          target = resolve(source, 'skills', skill, 'SKILL.md');
          if (!safe(target) || !lstatSync(target).isFile()) { fail(selection, `candidate source unavailable: ${identity}`); continue; }
          metadata = validateSkillFrontmatter(text(target), skill);
          if (metadata.errors.length) fail(target, 'invalid skill frontmatter');
        }
        const description = quoted.trimEnd().split('\n').map(line => line.replace(/^> ?/, '').replace(/\r$/, '')).join('\n');
        if (metadata.name !== skill || metadata.description !== description) fail(selection, `candidate name/description differs from source: ${identity}`);
      }
    }
    if (![...packages.keys()].some(path => within(root, path)) &&
        ![...standaloneSkills.keys()].some(path => within(dots, path)) &&
        ![...documents].some(path => within(dots, path) && basename(path) === 'custom-instructions.md')) {
      fail(root, 'no plugin or configured-dot sources found');
    }
  }
  // Full translations cover named collaboration skills; toolkit's other guides
  // are reader documentation with their own structure, not missing translations.
  for (const [path, name] of packages) {
    const owner = roots.find(root => within(resolve(root, 'plugins'), path));
    if (!owner) continue;
    const bundled = name === 'dot-toolkit';
    const translation = resolve(owner, 'docs', name, ...(bundled ? ['collaboration', 'ja'] : ['ja']));
    if (!existsSync(translation)) continue;
    walk(translation);
    const skillRoot = resolve(path, 'skills');
    const covered = ['dot-codex-workflow', 'dot-directory-management', 'dot-work-priority'];
    for (const source of documents) {
      if (!within(skillRoot, source)) continue;
      const part = relative(skillRoot, source).replaceAll('\\', '/').replace(/SKILL\.md$/, 'README.md');
      if (bundled && !covered.includes(part.split('/')[0])) continue;
      const target = resolve(translation, part);
      if (!safe(target)) fail(source, 'matching Japanese translation is missing');
      else report.translationPairs++;
    }
  }
  for (const path of [...documents].sort()) {
    report.documents++;
    try {
      for (const destination of destinations(text(path))) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(destination) || destination.includes('{{')) continue;
        if (candidateLinks.get(path)?.has(destination)) continue;
        const [name, hash] = destination.split('#', 2).map(decodeURIComponent);
        const target = name ? resolve(dirname(path), name) : path;
        report.localLinks++;
        if (!safe(target)) { fail(path, `local link target is missing or outside selected roots: ${label(target)}`); continue; }
        if (hash && target.endsWith('.md')) {
          report.anchors++;
          if (!anchors(text(target)).has(hash)) fail(path, `missing heading anchor: ${hash}`);
        }
      }
    } catch { fail(path, 'unable to read Markdown or decode its link'); }
  }
  for (const path of packages.keys()) {
    if (!validatePackages) continue;
    try {
      execFileSync(process.execPath, [validator, path, '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      report.packages++;
    } catch { fail(path, 'package validation failed; run validate-agent-plugin.mjs on this package for details'); }
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--related-root')) {
    console.error('Usage: node scripts/check-dot-sources.mjs [--related-root <configured-instructions-repository>]');
    process.exitCode = 2;
  } else {
    try {
      const report = checkSources({ relatedRoot: args[1] });
      console.log(JSON.stringify({ ...report, scope: 'Current source structure only; no model, runtime, remote links, or translation meaning was verified.' }, null, 2));
      process.exitCode = report.errors.length ? 1 : 0;
    } catch {
      console.error('Source check could not complete; check access to the selected roots. No result is a behavioral pass.');
      process.exitCode = 2;
    }
  }
}

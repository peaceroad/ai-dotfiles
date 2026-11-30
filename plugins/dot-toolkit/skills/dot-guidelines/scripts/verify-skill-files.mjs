#!/usr/bin/env node
import path from 'node:path';
import { ROOT, SKILLS, PLUGINS, ReadOnlyRoot, addAccessFailure, finding, run, validRelative, checkPluginIdentity } from './lib.mjs';

function problem(result, side, action) {
  const before = result.findings.length;
  action();
  for (const item of result.findings.slice(before)) {
    item.side = side;
    if (side === 'reference') item.target = item.target.replace(/^<root>/u, '<reference>');
  }
}

function inventory(access, result, side, base = '', relative = '', entries = new Map()) {
  const target = relative ? (base ? `${base}/${relative}` : relative) : base;
  let names;
  try { names = access.list(target); }
  catch (error) {
    problem(result, side, () => addAccessFailure(result, error, target, side === 'reference' ? 'unverified' : 'mismatch', 'directory_missing'));
    return entries;
  }
  for (const name of names) {
    const file = relative ? `${relative}/${name}` : name;
    const full = base ? `${base}/${file}` : file;
    if (!validRelative(file)) {
      problem(result, side, () => finding(result, 'unverified', 'unsupported_path', target));
      continue;
    }
    let stat;
    try { stat = access.stat(full); }
    catch (error) {
      problem(result, side, () => addAccessFailure(result, error, full));
      continue;
    }
    entries.set(file, stat.isDirectory() ? 'directory' : 'file');
    if (stat.isDirectory()) inventory(access, result, side, base, file, entries);
  }
  return entries;
}

const contains = (parent, child) => {
  const relative = path.relative(parent, child);
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`));
};

run('verify-skill-files', process.argv.slice(2), (options, result, access) => {
  const plugin = options.kind === 'plugin';
  const base = `${plugin ? PLUGINS : SKILLS}/${options.name}`;
  const installedPath = access.absolute(base);
  result.scope = { root: '<root>', mode: 'tree_comparison', kind: options.kind, name: options.name, against: '<reference>' };
  result.data = { checkedFiles: 0, comparison: 'provided_tree', fileMetadata: 'not_compared', sourceIdentity: 'not_verified', records: 'not_read' };
  // A comparison against the target itself, or a containing tree, proves nothing.
  if (contains(installedPath, options.against) || contains(options.against, installedPath)) {
    finding(result, 'unverified', 'overlapping_comparison_roots', base);
    return;
  }
  const reference = new ReadOnlyRoot(options.against);
  const required = plugin ? 'plugin.json' : 'SKILL.md';
  try {
    reference.stat('', 'directory');
    reference.stat(required, 'file');
    if (plugin) {
      const metadata = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(reference.read(required)));
      if (metadata?.name !== options.name) throw new Error('reference identity');
    }
  } catch (error) {
    problem(result, 'reference', () => {
      if (error instanceof SyntaxError || error.message === 'reference identity') finding(result, 'unverified', 'reference_identity_invalid', required);
      else addAccessFailure(result, error, required);
    });
    return;
  }
  // Storage absence is not evidence that every file in a package was deleted.
  try { access.stat(ROOT, 'directory'); }
  catch (error) {
    problem(result, 'installed', () => addAccessFailure(result, error, ROOT, 'unverified', 'management_root_missing'));
    return;
  }
  if (plugin) checkPluginIdentity(access, result, options.name);
  const expected = inventory(reference, result, 'reference');
  const actual = inventory(access, result, 'installed', base);
  const incomplete = side => result.findings.some(item => item.side === side && item.severity === 'unverified');
  for (const [file, type] of actual) {
    if (!expected.has(file) && !incomplete('reference')) finding(result, 'mismatch', `extra_${type}`, `${base}/${file}`);
  }
  for (const [file, type] of expected) {
    if (!actual.has(file)) {
      if (!incomplete('installed')) finding(result, 'mismatch', `missing_${type}`, `${base}/${file}`);
      continue;
    }
    if (actual.get(file) !== type) {
      finding(result, 'mismatch', 'file_type_mismatch', `${base}/${file}`);
      continue;
    }
    if (type !== 'file') continue;
    let wanted, found;
    try { wanted = reference.read(file); }
    catch (error) { problem(result, 'reference', () => addAccessFailure(result, error, file)); continue; }
    try { found = access.read(`${base}/${file}`); }
    catch (error) { problem(result, 'installed', () => addAccessFailure(result, error, `${base}/${file}`)); continue; }
    result.data.checkedFiles++;
    if (!wanted.equals(found)) finding(result, 'mismatch', 'modified_file', `${base}/${file}`);
  }
});

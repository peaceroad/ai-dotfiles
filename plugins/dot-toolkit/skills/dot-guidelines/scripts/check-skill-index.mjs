#!/usr/bin/env node
import { INDEX, selectionTarget, checkPluginIdentity, addAccessFailure, finding, parseIndex, readManifest, run } from './lib.mjs';

run('check-skill-index', process.argv.slice(2), (options, result, access) => {
  result.scope.index = INDEX;
  let bytes;
  try { bytes = access.read(INDEX); }
  catch (error) { addAccessFailure(result, error, INDEX, 'unverified', 'index_missing'); return; }
  const parsed = parseIndex(bytes);
  if (parsed.error) {
    finding(result, 'mismatch', parsed.error, INDEX, parsed.line ? `Line ${parsed.line}.` : undefined);
    return;
  }
  result.data = { entries: [], descriptionSemantics: 'not_checked', fileContents: 'not_checked', records: options.records ? 'requested' : 'not_checked' };
  const checkedPlugins = new Map();
  // Only the caller can establish which standalone skills are authored in place.
  const direct = new Set(options.direct);
  if (direct.size) result.scope.direct = [...direct];
  for (const entry of parsed.entries) {
    const selected = selectionTarget(entry.name);
    result.data.entries.push({ name: entry.name, path: selected.path,
      manifest: selected.manifest, descriptionLines: entry.descriptionLines });
    if (direct.delete(entry.name)) {
      try {
        access.stat(selected.manifest, 'file');
        finding(result, 'mismatch', 'direct_skill_record_conflict', selected.manifest);
      } catch (error) {
        if (!error.missing) addAccessFailure(result, error, selected.manifest);
      }
    } else if (options.records && (selected.kind !== 'plugin' || !checkedPlugins.has(selected.name))) {
      readManifest(access, result, selected.name, selected.kind);
    }
    if (selected.kind === 'plugin' && !checkedPlugins.has(selected.name)) {
      checkPluginIdentity(access, result, selected.name);
      checkedPlugins.set(selected.name, true);
    }
    const target = selected.path;
    try {
      if (access.stat(target, 'file').size === 0n) finding(result, 'mismatch', 'skill_file_empty', target);
    }
    catch (error) { addAccessFailure(result, error, target, 'mismatch', 'skill_file_missing'); }
  }
  for (const name of direct) finding(result, 'mismatch', 'direct_skill_not_selected', selectionTarget(name).path);
});

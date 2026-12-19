#!/usr/bin/env node
import { CODEX, AGENTS, INDEX, MANIFESTS, SKILLS, PLUGINS, PLUGIN_MANIFESTS, addAccessFailure, run } from './lib.mjs';

// Fixed locations only: no directory listing, environment dump, private-file read,
// probing of unrelated runtimes, write test, or automatic migration.
const locations = [
  [CODEX, 'directory', 'configuration'],
  [AGENTS, 'directory', 'configuration'],
  [SKILLS, 'directory', 'skills'],
  [PLUGINS, 'directory', 'plugins'],
  [PLUGIN_MANIFESTS, 'directory', 'state'],
  [`${AGENTS}/skills-state`, 'directory', 'state'],
  [MANIFESTS, 'directory', 'state'],
  [INDEX, 'file', 'selection'],
];
run('inspect-computer', process.argv.slice(2), (_options, result, access) => {
  result.scope.mode = 'normal_layout_presence';
  result.data = { runtime: { name: 'node', version: process.versions.node, supported: true }, locations: [],
    privateContents: 'not_read', writable: 'not_tested', legacyContents: 'not_read' };
  for (const [target, expectedType, role] of locations) {
    let state = 'present';
    try { access.stat(target, expectedType); }
    catch (error) {
      state = error.missing ? 'missing' : 'unverified';
      if (!error.missing) addAccessFailure(result, error, target);
    }
    result.data.locations.push({ path: target, expectedType, role, state });
  }
}, 'complete');

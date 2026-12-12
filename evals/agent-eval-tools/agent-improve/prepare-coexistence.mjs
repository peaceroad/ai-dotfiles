#!/usr/bin/env node
import { cpSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { readJson, saveJson } from '../../../plugins/agent-eval-tools/skills/agent-improve/scripts/records.mjs';
import { newOutput } from './preparation.mjs';

const here = import.meta.dirname;
const output = newOutput('Prepares controlled catalog trials without model calls or installation.');
const manifest = readJson(join(here, 'coexistence-cases.json'));
const skills = new Map();
const hashes = {};
function recordHashes(root, prefix) {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const name = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) recordHashes(join(root, entry.name), name);
    else if (entry.isFile()) hashes[name] = createHash('sha256').update(readFileSync(join(root, entry.name))).digest('hex');
    else throw new Error('Controlled skill copies must contain regular files and directories only.');
  }
}
for (const [name, plugin] of [['prompt-design', 'agent-design-tools'], ['agent-workflow-design', 'agent-design-tools'], ['agent-improve', 'agent-eval-tools']]) {
  const root = join(output, 'skills', name);
  cpSync(resolve(here, '../../../plugins', plugin, 'skills', name), root, { recursive: true });
  recordHashes(root, `skills/${name}`);
  const entry = join(root, 'SKILL.md');
  const description = readFileSync(entry, 'utf8').match(/^description:\s*(.+)$/m)?.[1];
  if (!description) throw new Error('A declared skill is missing its description.');
  skills.set(name, { name, description, entry, entryHash: hashes[`skills/${name}/SKILL.md`] });
}
for (const [condition, names] of Object.entries(manifest.conditions)) {
  const catalog = names.map(name => skills.get(name));
  if (catalog.includes(undefined)) throw new Error('Catalog references an unknown skill.');
  for (const c of manifest.cases) saveJson(join(output, `${condition}-${c.id}.json`), {
    prompt: `Complete the request below using the supplied catalog as the skill-selection surface for this controlled trial. Select and read only applicable skills and their required references, completely. Do not use other installed skills as substitutes. Reading the frozen skills is permitted; do not edit files, run model experiments, access the network or delegate. Return the requested artifact first, then a short transport report naming the skills and reference files you actually read. The report is self-reported evidence, not a verified read-event log.\n${JSON.stringify({ catalog, request: c.request })}`,
    outputSchema: null,
  });
}
saveJson(join(output, 'manifest.json'), manifest);
saveJson(join(output, 'source-hashes.json'), hashes);
console.log('Prepared four controlled catalog inputs and frozen skill copies. No model calls or installation performed.');

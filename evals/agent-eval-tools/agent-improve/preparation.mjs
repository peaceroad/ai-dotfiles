import { mkdirSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { outsideRepositories } from '../../../plugins/agent-eval-tools/skills/agent-improve/scripts/records.mjs';

export function newOutput(description) {
  const [output, ...extra] = process.argv.slice(2);
  if (!output || output === '--help' || extra.length) {
    console.log(`Usage: node ${basename(process.argv[1])} <new-private-directory>\n${description}`);
    process.exit(output === '--help' ? 0 : 1);
  }
  const root = resolve(output);
  outsideRepositories(root);
  mkdirSync(dirname(root), { recursive: true, mode: 0o700 });
  // Only the process that creates the leaf directory may populate it.
  try { mkdirSync(root, { mode: 0o700 }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error('Use a new private directory. Existing evidence is not overwritten.');
  }
  return root;
}

export function improvementMethod() {
  return {
    method: {
      root: resolve(import.meta.dirname, '../../../plugins/agent-eval-tools/skills/agent-improve'),
      files: ['SKILL.md', 'references/experiments.md', 'references/measurement.md', 'references/improvement.md', 'references/runtime.md', 'references/host-execution.md'],
    },
    proposalMethodFiles: ['SKILL.md', 'references/experiments.md', 'references/improvement.md'],
  };
}

export function classificationChecks(expected, change) {
  const entries = Object.entries(expected);
  const [first, value] = entries[0];
  return {
    checks: entries.map(([id, value]) => ({ kind: 'json-equals', pointer: '/' + id.replaceAll('~', '~0').replaceAll('/', '~1'), value })),
    calibration: [
      { output: JSON.stringify(expected), pass: true },
      { output: JSON.stringify(Object.fromEntries(entries.reverse()), null, 2), pass: true },
      { output: JSON.stringify({ ...expected, [first]: change(value) }), pass: false },
      { output: '{}', pass: false },
    ],
  };
}

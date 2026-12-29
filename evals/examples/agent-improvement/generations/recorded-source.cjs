// Both experiments sealed the original lineage.cjs, including its two relative imports.
// Resolve the recorded paths for reading, then undo just those two edits for hashing.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const fullTrial = '../../../agent-eval-tools/agent-improve/full-trial/';

module.exports = function recordedSource(name) {
  const file = name.replace(/^\.\.\/full-trial\//, fullTrial);
  let text = readFileSync(join(__dirname, file), 'utf8').replaceAll('\r\n', '\n');
  if (name === 'lineage.cjs') {
    for (const input of ['tasks.json', 'external.json']) {
      const current = `require('${fullTrial}${input}')`;
      assert(text.includes(current), `Missing import in ${name}: ${current}`);
      text = text.replace(current, `require('../full-trial/${input}')`);
    }
  }
  return text;
};

// Check recorded preservation evidence only. Never run candidates or apply changes.
import { readFileSync } from 'node:fs';

const decisions = new Set(['pending', 'accept', 'retain', 'inconclusive', 'invalid']);

function requireValue(ok, detail) {
  if (!ok) throw new Error(detail);
}

function id(value) {
  return typeof value === 'string' && value.length > 0 && value === value.trim();
}

// A ledger follows either the target or the method, with one accepted parent.
export function checkPreservation({ start, required, rounds }) {
  requireValue(id(start), 'Missing starting version');
  requireValue(Array.isArray(required) && required.every(id) &&
    new Set(required).size === required.length, 'Expected distinct required case IDs');
  requireValue(Array.isArray(rounds) && rounds.length > 0, 'No comparison to check');

  const protectedIds = new Set(required);
  const results = [];
  let parent = start;
  for (const [index, row] of rounds.entries()) {
    const round = index + 1;
    const { candidate, evidence, decision, checks } = row;
    const check = (ok, detail) => requireValue(ok, 'Round ' + round + ' — ' + detail);
    check(row.parent === parent, 'expected parent ' + parent);
    check(id(candidate) && candidate !== parent, 'expected a different candidate version');
    check(id(evidence), 'missing evidence reference');
    check(decisions.has(decision), 'unknown decision');
    check(decision !== 'pending' || round === rounds.length, 'only the last round may be pending');
    check(Array.isArray(checks), 'expected checks');

    const seen = new Set();
    const lost = [], unknown = [], gained = [];
    for (const pair of checks) {
      check(Array.isArray(pair) && pair.length === 3, 'expected [case ID, before, after]');
      const [key, before, after] = pair;
      check(id(key) && !seen.has(key), 'missing or duplicate case ID');
      seen.add(key);
      check([before, after].every(v => v === null || typeof v === 'boolean'),
        'expected boolean or null outcomes for ' + key);

      // A previously established pass must still be reproducible on the parent.
      if (before === null || after === null || (protectedIds.has(key) && !before)) {
        unknown.push(key);
      } else if (before && !after) {
        lost.push(key);
      } else if (!before && after) {
        gained.push(key);
      }
    }
    const missing = [...protectedIds].filter(key => !seen.has(key));
    const preserved = checks.length > 0 && !missing.length && !unknown.length && !lost.length;
    results.push({ round, parent, candidate, decision, preserved, missing, unknown, lost, gained });

    // A rejected change is audit history. Its gains never become requirements.
    if ((decision === 'accept' || decision === 'pending') && !preserved) {
      return { ok: false, parent, required: [...protectedIds], results };
    }
    if (decision === 'retain' || decision === 'accept') {
      const selected = decision === 'retain' ? 1 : 2;
      for (const pair of checks) if (pair[selected] === true) protectedIds.add(pair[0]);
      if (decision === 'accept') parent = candidate;
    }
  }
  return { ok: true, parent, required: [...protectedIds], results };
}

if (import.meta.main === undefined) throw new Error('Update Node.js to a release with import.meta.main support.');
if (import.meta.main) {
  try {
    requireValue(process.argv.length === 3, 'Usage: node check-preservation.mjs <record.json>');
    const report = checkPreservation(JSON.parse(readFileSync(process.argv[2], 'utf8')));
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}

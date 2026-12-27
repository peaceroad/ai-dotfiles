import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cases, criteria, manifest, checkDefinitions, checkCurrentSources, validateRecord } from './suite.mjs';

const directory = dirname(fileURLToPath(import.meta.url));
const repository = resolve(directory, '../..');
const sourcePaths = [
  'plugins/dot-toolkit/README.md',
  'plugins/dot-toolkit/plugin.json',
  'plugins/dot-toolkit/references/migration-0.6.md',
  'plugins/dot-toolkit/references/migration-0.8.md',
  'plugins/dot-toolkit/references/migration.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/SKILL.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/comment-contract.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/continuation-and-events.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/coordination-patterns.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/direct-handoff-and-recovery.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/handoff-and-state.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/intake-and-cases.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/issue-progress.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/launch-preflight.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/merge-and-completion.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/operation-recovery.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/participant-directory.md',
  'plugins/dot-toolkit/skills/dot-codex-workflow/references/review-and-verification.md',
  'plugins/dot-toolkit/skills/dot-configuration/SKILL.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/automations/cloud-maintenance.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/automations/event-triggered.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/automations/operating-lessons-sharing.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/automations/scheduled.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/automations/skill-candidate-review.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/custom-instructions.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/pages/deferred-work.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/pages/maintenance-record.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/pages/work-priority.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-file-operations/SKILL.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-private-configuration/SKILL.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md',
  'plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md',
  'plugins/dot-toolkit/skills/dot-configuration/references/automations.md',
  'plugins/dot-toolkit/skills/dot-configuration/references/initial-setup.md',
  'plugins/dot-toolkit/skills/dot-configuration/references/operational-pages.md',
  'plugins/dot-toolkit/skills/dot-configuration/references/private-guidance.md',
  'plugins/dot-toolkit/skills/dot-configuration/references/setup-messages.md',
  'plugins/dot-toolkit/skills/dot-directory-management/SKILL.md',
  'plugins/dot-toolkit/skills/dot-directory-management/references/directory-contract.md',
  'plugins/dot-toolkit/skills/dot-directory-management/scripts/validate_directory.py',
  'plugins/dot-toolkit/skills/dot-frontend-development/SKILL.md',
  'plugins/dot-toolkit/skills/dot-frontend-development/references/browser-checks.md',
  'plugins/dot-toolkit/skills/dot-frontend-development/references/browser-rendering.md',
  'plugins/dot-toolkit/skills/dot-frontend-development/references/state-and-storage.md',
  'plugins/dot-toolkit/skills/dot-guidelines/SKILL.md',
  'plugins/dot-toolkit/skills/dot-guidelines/references/computer-checks.md',
  'plugins/dot-toolkit/skills/dot-guidelines/references/package-setup.md',
  'plugins/dot-toolkit/skills/dot-guidelines/references/skills-maintenance.md',
  'plugins/dot-toolkit/skills/dot-guidelines/scripts/check-skill-index.mjs',
  'plugins/dot-toolkit/skills/dot-guidelines/scripts/inspect-computer.mjs',
  'plugins/dot-toolkit/skills/dot-guidelines/scripts/lib.mjs',
  'plugins/dot-toolkit/skills/dot-guidelines/scripts/verify-skill-files.mjs',
  'plugins/dot-toolkit/skills/dot-work-priority/SKILL.md',
  'plugins/dot-toolkit/skills/dot-work-priority/references/local-coordinator.md',
  'plugins/dot-toolkit/skills/dot-work-priority/references/recovery.md',
  'plugins/dot-toolkit/skills/dot-work-priority/scripts/coordinator.py',
];
// Independent acceptance requirements: do not derive these or fixtures from criteria.json.
// Intentional contract changes need review here as well as in the runtime definitions.
const stageContract = {
  placement: {
    mode: 'file-inspection',
    preconditions: ['sourceIdentityKnown'],
    checks: ['expectedBytesMatch', 'requiredReferencesResolve', 'indexManifestAgree'],
  },
  'current-loading': {
    mode: 'main-dot',
    preconditions: ['mainDotConfirmed', 'targetIdentityKnown'],
    checks: ['targetLoaderMatches', 'completeGuidanceBeforeWork', 'taskResultCorrect'],
  },
  'implicit-selection': {
    mode: 'main-dot',
    preconditions: ['mainDotConfirmed', 'targetIdentityKnown', 'unprimedContextConfirmed', 'noLoadingCues', 'catalogVisible'],
    checks: ['targetLoaderMatches', 'completeGuidanceBeforeWork', 'appropriateSkillSelection', 'taskResultCorrect'],
  },
  continuity: {
    mode: 'main-dot',
    preconditions: ['mainDotConfirmed', 'targetIdentityKnown', 'boundaryActuallyObserved'],
    checks: ['targetLoaderMatches', 'sameFilesAcrossBoundary', 'completeGuidanceBeforeWork', 'appropriateSkillSelection', 'taskResultCorrect'],
  },
};

// Every record below is invented test data. No fixture represents an actual agent trial.
const observed = (id, result = 'pass') => ({ result, basis: 'observed', evidenceRefs: [`synthetic-fixture:${id}`] });
function fixture(stage = 'implicit-selection', verdict = 'pass') {
  const contract = stageContract[stage];
  const record = {
    stage, mode: contract.mode, execution: verdict === 'not_run' ? 'not_run' : 'completed', verdict,
    reason: 'Synthetic record for checking the protocol only.',
    taskReference: 'synthetic-fixture:task-input',
    review: { reviewer: 'synthetic-observer', referencesInspected: true, evidenceRefs: ['synthetic-fixture:review'] },
    preconditions: Object.fromEntries(contract.preconditions.map(id => [id, observed(id)])),
    checks: Object.fromEntries(contract.checks.map(id => [id, observed(id)])),
    boundaryDescription: 'Synthetic process restart; not a live event.',
  };
  if (verdict === 'fail') record.checks[contract.checks[0]].result = 'fail';
  return record;
}

function definitions(mutate) {
  const copy = structuredClone({ cases, criteria, manifest });
  mutate(copy);
  return copy;
}

function temporaryDirectory(t) {
  const root = mkdtempSync(join(tmpdir(), 'dot-acceptance-fixture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function sourceBundle(t) {
  const root = temporaryDirectory(t);
  for (const path of [...sourcePaths, ...['suite.mjs', 'cases.json', 'criteria.json', 'manifest.json'].map(name => `evals/dot-toolkit/${name}`)]) {
    const destination = resolve(root, path);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, readFileSync(resolve(repository, path)));
  }
  return root;
}

function checkBundle(root) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
  env.PATH = ''; // The checker must not need Git or any other external executable.
  return spawnSync(process.execPath, [join(root, 'evals/dot-toolkit/suite.mjs'), 'check'], { cwd: root, encoding: 'utf8', env });
}

test('case definitions separate natural inputs, criteria, and synthetic-only conditions', () => checkDefinitions());
test('optional-guidance boundary definitions remain synthetic and separate from live trials', () => {
  for (const id of [
    'optional-guidance-absent', 'optional-guidance-client-skill', 'pending-private-input',
    'optional-guidance-unreadable', 'adopted-guidance-missing', 'required-reference-missing', 'setup-private-status',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', `${id} is a synthetic decision case`);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, `${id} needs both decision boundaries`);
  }
});
// These names are an independent coverage contract, not generated from cases.json.
const redesignDecisionCases = [
  'plugin-complete-placement',
  'plugin-update-new-skill',
  'plugin-update-selected-deletion',
  'plugin-identity-collision',
  'plugin-index-only-selection',
  'standalone-plugin-coexistence',
  'plugin-local-edit-preservation',

  'same-name-source-selection',
  'current-guidance-reuse',
  'scoped-private-input',
  'configuration-draft-only',
  'registration-recovery-boundaries',
  'registration-unknown-result',
  'registration-body-integrity',
  'registration-delivery-evidence',
  'private-skill-migration-recovery',
  'selection-removal-without-source',
  'plugin-common-without-legacy',
  'plugin-conditional-reference-routing',
  'index-deliberate-selection',
  'index-explicit-empty',
  'index-malformed-preservation',
  'index-multiline-description',
  'frontmatter-description-ambiguous',
  'unknown-edit-preservation',
  'comparison-report-without-adoption',
  'pinned-commit-resumption',
  'concurrent-edit-before-write',
  'readonly-success-write-failure',
  'lost-local-content',
  'unsupported-managed-file',
  'migration-agents-identical',
  'migration-agents-modified',
  'migration-agents-origin-unknown',
  'migration-agents-archive-conflict',
  'migration-selection-preservation',
  'migration-partial-resumption',
  'installed-resource-unavailable',
  'installed-script-truncated',
  'plugin-version-changes-mid-operation',
  'helper-readonly-limits',
  'ordinary-main-context-unverified',
  'recovery-retention-boundary',
];
test('redesign decision boundaries remain synthetic, with positive and negative criteria', () => {
  for (const id of redesignDecisionCases) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', `${id} is a synthetic decision case`);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, `${id} needs both decision boundaries`);
  }
  assert.equal(cases.filter(item => item.mode === 'main-dot').length, 7, 'Keep ordinary prompts separate from redesign fixtures');
});

// Coverage and input isolation only: semantic decisions require an observed trial.
const workspaceDecisionCases = [
  'workspace-discovery-empty-cwd', 'project-document-location',
  'standalone-document-location', 'explicit-document-destination',
  'handoff-task-skill-access', 'handoff-verified-project-path',
  'ordinary-codex-policy-near-miss', 'delegated-file-work-policy-near-miss',
  'workspace-upgrade-review', 'workspace-upgrade-only', 'workspace-organization-delegated',
  'workspace-cross-filesystem-removal-authority',
  'workspace-organization-later',
  'project-evaluation-storage', 'temporary-work-resumption',
  'maintained-guide-and-oneoff-deliverable', 'comparison-results-and-concurrency',
  'undecided-plan-location', 'standalone-deliverable-bundle', 'image-collection-location',
];
test('workspace scope and handoff boundaries remain synthetic decision cases', () => {
  for (const id of workspaceDecisionCases) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('text editing routes and approval boundaries remain synthetic decision cases', () => {
  for (const id of [
    'dedicated-text-edit-route', 'text-edit-tool-unsuitable', 'editing-route-startup-failure',
    'editing-route-explicit-denial', 'large-text-update-patch',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('Git source acquisition boundaries remain synthetic decision cases', () => {
  for (const id of [
    'git-source-existing-checkout', 'git-source-public-transport', 'git-source-auth-boundaries',
    'git-source-network-denied', 'git-source-partial-snapshot',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('update preservation boundaries remain synthetic decision cases', () => {
  for (const id of [
    'reproducible-update-backup-omission', 'explicit-update-backup-request',
    'update-source-unavailable', 'update-unresolved-differences',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('ordinary file requests remain extractable without loading cues or synthetic fixtures', () => {
  for (const id of ['find-existing-draft', 'continue-project-document', 'save-standalone-guide']) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'main-dot', id);
    assert.throws(() => checkDefinitions(definitions(d => {
      d.cases.find(item => item.id === id).fixture = 'conditional-private';
    })));
    for (const cue of ['dot-guidelines', 'SKILL.md', 'AGENTS.md', 'INDEX.md', '/workspace/']) {
      assert.throws(() => checkDefinitions(definitions(d => {
        d.cases.find(item => item.id === id).input += ` Read ${cue} first.`;
      })), `${id}: loading cue must invalidate a natural prompt`);
    }
  }
});

test('stage definitions preserve the independent acceptance contract', () => {
  assert.deepEqual(Object.keys(criteria.stages).sort(), Object.keys(stageContract).sort());
  for (const [name, expected] of Object.entries(stageContract)) {
    assert.equal(criteria.stages[name].mode, expected.mode, `${name} mode`);
    for (const field of ['preconditions', 'checks']) {
      assert.deepEqual([...criteria.stages[name][field]].sort(), [...expected[field]].sort(), `${name} ${field}`);
    }
  }
});

test('removing any criterion definition fails the independent contract test', t => {
  const root = temporaryDirectory(t);
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT; // Run the isolated contract test as a fresh test process.
  for (const file of ['suite.mjs', 'suite.test.mjs', 'cases.json', 'criteria.json', 'manifest.json']) {
    writeFileSync(join(root, file), readFileSync(join(directory, file)));
  }
  for (const [stage, contract] of Object.entries(stageContract)) {
    for (const field of ['preconditions', 'checks']) {
      for (const name of contract[field]) {
        const mutant = structuredClone(criteria);
        mutant.stages[stage][field] = mutant.stages[stage][field].filter(id => id !== name);
        writeFileSync(join(root, 'criteria.json'), JSON.stringify(mutant));
        const result = spawnSync(process.execPath, [
          '--test', '--test-reporter=tap', '--test-name-pattern=^stage definitions preserve the independent acceptance contract$', join(root, 'suite.test.mjs'),
        ], { encoding: 'utf8', env });
        assert.equal(result.status, 1, `${stage}.${field}.${name}: ${result.stderr}`);
        assert.match(result.stdout, /not ok \d+ - stage definitions preserve the independent acceptance contract/);
      }
    }
  }
});

for (const path of sourcePaths) {
  test(`the source manifest cannot omit ${path}`, () => {
    assert.throws(() => checkDefinitions(definitions(d => {
      d.manifest.targets = d.manifest.targets.filter(target => target.path !== path);
    })), /exactly the required public package files/);
  });
}

test('the source manifest rejects duplicate, substituted, and extra targets', () => {
  for (const mutate of [
    d => { d.manifest.targets[3] = d.manifest.targets[0]; },
    d => { d.manifest.targets[3].path = 'plugins/dot-toolkit/unrelated.md'; },
    d => { d.manifest.targets.push({ ...d.manifest.targets[0], path: 'plugins/dot-toolkit/unrelated.md' }); },
  ]) assert.throws(() => checkDefinitions(definitions(mutate)), /unique|exactly the required public package files/);
});

test('legacy public common files cannot replace or extend the current package target', () => {
  for (const path of ['dot/AGENTS.md', 'dot/dot-setup.md']) {
    for (const replace of [false, true]) {
      assert.throws(() => checkDefinitions(definitions(d => {
        const target = { ...d.manifest.targets[0], path };
        if (replace) d.manifest.targets[0] = target;
        else d.manifest.targets.push(target);
      })), /exactly the required public package files/);
    }
  }
});

test('the source manifest requires the content-hash schema and acceptance kind', () => {
  for (const schemaVersion of [undefined, null, 1, 3, '2']) {
    assert.throws(() => checkDefinitions(definitions(d => { d.manifest.schemaVersion = schemaVersion; })), /Unsupported source manifest version/);
  }
  for (const kind of [undefined, null, '', 'other']) {
    assert.throws(() => checkDefinitions(definitions(d => { d.manifest.kind = kind; })), /Invalid source manifest kind/);
  }
  for (const sourceCommit of [undefined, null, 'a'.repeat(40)]) {
    assert.throws(() => checkDefinitions(definitions(d => { d.manifest.sourceCommit = sourceCommit; })), /not sourceCommit/);
  }
});

test('source definitions keep installed-resource access and ordinary main-dot checks unrun', () => {
  const required = ['installedEntry', 'installedReferences', 'installedScriptsRetrieved', 'installedScriptsExecuted', 'ordinaryMainDotContext'];
  assert.equal(manifest.pluginVersion, '0.8.3');
  assert.equal(manifest.behavioralRuns, 'not_run');
  assert.deepEqual(Object.keys(manifest.liveChecks).sort(), required.sort());
  for (const name of required) {
    assert.equal(manifest.liveChecks[name], 'not_run');
    for (const result of [undefined, null, 'pass', 'fail', 'unobservable']) {
      assert.throws(() => checkDefinitions(definitions(d => { d.manifest.liveChecks[name] = result; })), /cannot establish live check/);
    }
    assert.throws(() => checkDefinitions(definitions(d => { delete d.manifest.liveChecks[name]; })), /exactly the required checks/);
  }
  assert.throws(() => checkDefinitions(definitions(d => { d.manifest.liveChecks.extra = 'not_run'; })), /exactly the required checks/);
  for (const liveChecks of [undefined, null, [], 'not_run']) {
    assert.throws(() => checkDefinitions(definitions(d => { d.manifest.liveChecks = liveChecks; })), /must be an object/);
  }
  for (const pluginVersion of [undefined, '0.1.0', '0.2.0', '0.3.0', '0.4.0', '0.4.1', '0.4.2', '0.5.0', '0.5.1', '0.6.4', 0.4]) {
    assert.throws(() => checkDefinitions(definitions(d => { d.manifest.pluginVersion = pluginVersion; })), /targets plugin version/);
  }
  for (const behavioralRuns of ['pass', 'fail', null]) {
    assert.throws(() => checkDefinitions(definitions(d => { d.manifest.behavioralRuns = behavioralRuns; })));
  }
});

test('criteria require nonempty arrays of skills and decision strings', () => {
  for (const field of ['skills', 'pass', 'fail']) {
    for (const value of [null, {}, 'text', [null], ['']]) {
      assert.throws(() => checkDefinitions(definitions(d => { d.criteria.cases['simple-answer'][field] = value; })), /Invalid case/);
    }
  }
  for (const field of ['pass', 'fail']) {
    assert.throws(() => checkDefinitions(definitions(d => { d.criteria.cases['simple-answer'][field] = []; })), /Invalid case/);
  }
});

for (const path of sourcePaths) {
  test(`the source manifest rejects malformed hashes and sizes for ${path}`, () => {
    for (const sha256 of [undefined, null, '', 'a'.repeat(63), 'A'.repeat(64), 'g'.repeat(64)]) {
      assert.throws(() => checkDefinitions(definitions(d => { d.manifest.targets.find(target => target.path === path).sha256 = sha256; })));
    }
    for (const bytes of [undefined, null, 0, -1, 1.5, '1', Infinity, NaN]) {
      assert.throws(() => checkDefinitions(definitions(d => { d.manifest.targets.find(target => target.path === path).bytes = bytes; })));
    }
  });
  for (const field of ['sha256', 'bytes']) {
    test(`a valid-format incorrect ${field} cannot validate ${path}`, t => {
      const root = sourceBundle(t);
      const altered = structuredClone(manifest);
      const target = altered.targets.find(target => target.path === path);
      if (field === 'sha256') target.sha256 = `${target.sha256[0] === '0' ? '1' : '0'}${target.sha256.slice(1)}`;
      else target.bytes += 1;
      const file = join(root, 'evals/dot-toolkit/manifest.json');
      const contents = JSON.stringify(altered);
      writeFileSync(file, contents);
      const result = checkBundle(root);
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, /Current candidate differs from the declared target/);
      assert.equal(readFileSync(file, 'utf8'), contents, 'Checking must not regenerate expected hashes or sizes');
    });
  }
}

test('stage modes and condition lists have valid, unique identifiers', () => {
  for (const mode of [null, [], '', 'unknown']) {
    assert.throws(() => checkDefinitions(definitions(d => { d.criteria.stages.placement.mode = mode; })), /stage mode/);
  }
  for (const field of ['preconditions', 'checks']) {
    for (const list of [null, {}, 'oneCondition', [], [null], [''], ['bad-name'], ['constructor'], ['same', 'same']]) {
      assert.throws(() => checkDefinitions(definitions(d => { d.criteria.stages.placement[field] = list; })), /needs|Invalid|Duplicate/);
    }
  }
  assert.throws(() => checkDefinitions(definitions(d => {
    d.criteria.stages.placement.checks.push('sourceIdentityKnown');
  })), /Duplicate stage condition/);
});

test('result definitions cannot add or remove verdicts or omit their meaning', () => {
  for (const mutate of [
    d => { delete d.criteria.verdicts.fail; },
    d => { d.criteria.verdicts.unknown = 'Not a result.'; },
    d => { d.criteria.verdicts.pass = ''; },
  ]) assert.throws(() => checkDefinitions(definitions(mutate)), /verdict|Verdict/);
});

test('current candidate sources match the declared frozen target', () => checkCurrentSources());

test('the documented Git ZIP contains the frozen package bytes', t => {
  if (spawnSync('git', ['--version']).error?.code === 'ENOENT') return t.skip('Git unavailable');
  const python = ['python3', 'python'].find(command =>
    spawnSync(command, ['-c', 'import sys; sys.exit(sys.version_info.major != 3)']).status === 0);
  if (!python) return t.skip('Python 3 unavailable');
  const result = spawnSync(python, ['-B', join(directory, 'test_distribution_zip.py')], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
});
test('source checks work without a Git repository, history, or Git executable', t => {
  const root = sourceBundle(t);
  assert.equal(existsSync(join(root, '.git')), false);
  const result = checkBundle(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /current candidate bytes match the declared content hashes/);
});

for (const path of sourcePaths) {
  for (const change of ['modified', 'missing']) {
    test(`a ${change} ${path} cannot match the declared content hashes`, t => {
      const root = temporaryDirectory(t);
      for (const source of sourcePaths) {
        const destination = resolve(root, source);
        mkdirSync(dirname(destination), { recursive: true });
        writeFileSync(destination, readFileSync(resolve(repository, source)));
      }
      checkCurrentSources(root);
      const file = resolve(root, path);
      if (change === 'missing') rmSync(file);
      else {
        const bytes = readFileSync(file);
        bytes[0] ^= 1; // Keep size unchanged so the hash check must detect the edit.
        writeFileSync(file, bytes);
      }
      assert.throws(() => checkCurrentSources(root), /Current candidate/);
    });
  }
}

for (const [stage, contract] of Object.entries(stageContract)) {
  test(`a fully referenced synthetic ${stage} record is structurally valid, not behavior verified`, () => {
    assert.deepEqual(validateRecord(fixture(stage)), {
      recordStructure: 'valid', reportedVerdict: 'pass', behavioralVerification: 'not_performed_by_checker',
    });
  });
  for (const field of ['preconditions', 'checks']) {
    for (const name of contract[field]) {
      for (const change of ['missing', 'fail', 'self-report']) {
        test(`${stage} cannot establish ${field}.${name} with ${change}`, () => {
          for (const verdict of field === 'preconditions' ? ['pass', 'fail'] : ['pass']) {
            const record = fixture(stage, verdict);
            if (change === 'missing') delete record[field][name];
            else if (change === 'fail') record[field][name].result = 'fail';
            else record[field][name].basis = 'self-report';
            assert.throws(() => validateRecord(record), /Unestablished precondition|Missing observed pass/);
          }
        });
      }
    }
  }
  for (const name of contract.checks) {
    test(`${stage} may fail on observed ${name} without the remaining checks`, () => {
      const record = fixture(stage, 'fail');
      record.checks = { [name]: observed(name, 'fail') };
      assert.equal(validateRecord(record).reportedVerdict, 'fail');
      record.checks[name].basis = 'self-report';
      assert.throws(() => validateRecord(record), /observed violation/);
    });
  }
  test(`${stage} may remain unobservable with partial or absent observations`, () => {
    const record = fixture(stage, 'unobservable');
    record.preconditions = { [contract.preconditions[0]]: { result: 'unobservable', basis: 'observed' } };
    record.checks = { [contract.checks[0]]: { result: 'pass', basis: 'self-report', evidenceRefs: [] } };
    assert.equal(validateRecord(record).reportedVerdict, 'unobservable');
    delete record.preconditions;
    delete record.checks;
    assert.equal(validateRecord(record).reportedVerdict, 'unobservable');
  });
}

test('an unrun trial stays unrun with optional, well-formed partial observations', () => {
  const record = { stage: 'implicit-selection', mode: 'main-dot', execution: 'not_run', verdict: 'not_run', reason: 'Not attempted.' };
  assert.equal(validateRecord(record).reportedVerdict, 'not_run');
  record.checks = { taskResultCorrect: { result: 'not_run', basis: 'observed', evidenceRefs: [] } };
  assert.equal(validateRecord(record).reportedVerdict, 'not_run');
  assert.throws(() => validateRecord({ ...record, verdict: 'pass' }), /unrun trial/);
  assert.throws(() => validateRecord({ ...record, execution: 'completed' }), /completed observation/);
});

test('inherited keys and non-string stage names are not evidence stages', () => {
  for (const stage of ['toString', '__proto__', 'constructor', ['placement']]) {
    assert.throws(() => validateRecord({ ...fixture(), stage }), /Unknown evidence stage/);
  }
});

test('inherited observations cannot support a verdict', () => {
  const record = fixture();
  record.checks = Object.create(record.checks);
  assert.throws(() => validateRecord(record), /Missing observed pass/);
});

for (const missing of ['review', 'preconditions', 'checks']) {
  test(`a pass claim rejects missing ${missing}`, () => {
    const record = fixture(); delete record[missing];
    assert.throws(() => validateRecord(record));
  });
}

for (const verdict of ['pass', 'fail', 'unobservable', 'not_run']) {
  for (const field of ['preconditions', 'checks']) {
    test(`${verdict} validates every supplied ${field} entry before verdict semantics`, () => {
      // For fail records, corrupt a different check from the observed violation.
      const name = stageContract['implicit-selection'][field].at(-1);
      for (const item of [
        null, [], true, 'pass', {},
        { ...observed(name), result: 'unknown' },
        { ...observed(name), result: ['pass'] },
        { ...observed(name), basis: 'unknown' },
        { ...observed(name), basis: ['observed'] },
        ...[null, {}, '', [''], [null], [1], []].map(evidenceRefs => ({ ...observed(name), evidenceRefs })),
        { result: 'fail', basis: 'observed' },
      ]) {
        const record = fixture('implicit-selection', verdict);
        record[field][name] = item;
        assert.throws(() => validateRecord(record), /must be an object|Unknown result|Unknown basis|evidence references/);
      }
    });
    test(`${verdict} rejects malformed ${field} maps and unknown keys`, () => {
      for (const map of [null, [], 'pass', 1]) {
        const record = fixture('implicit-selection', verdict);
        record[field] = map;
        assert.throws(() => validateRecord(record), /must be an object/);
      }
      for (const key of ['misspelledCondition', 'constructor', '__proto__', 'toString']) {
        const record = fixture('implicit-selection', verdict);
        record[field] = { ...record[field], [key]: observed(key) };
        assert.throws(() => validateRecord(record), /Unknown .* entry/);
      }
    });
  }
  test(`${verdict} checks supplied review and reference fields`, () => {
    for (const mutate of [
      r => { r.review = []; },
      r => { r.review.reviewer = ''; },
      r => { r.review.evidenceRefs = [null]; },
      r => { r.review.referencesInspected = 'true'; },
      r => { r.taskReference = 1; },
      r => { r.boundaryDescription = []; },
    ]) {
      const record = fixture('implicit-selection', verdict);
      mutate(record);
      assert.throws(() => validateRecord(record), /Review|review|taskReference|boundaryDescription/);
    }
  });
}

test('entry references may be absent or empty only for non-observed or inconclusive results', () => {
  for (const result of ['pass', 'fail', 'unobservable', 'not_run']) {
    for (const basis of ['observed', 'self-report']) {
      for (const refs of [undefined, [], ['synthetic-fixture:entry']]) {
        const record = fixture('implicit-selection', 'unobservable');
        const item = { result, basis };
        if (refs !== undefined) item.evidenceRefs = refs;
        record.checks = { taskResultCorrect: item };
        if (basis === 'observed' && ['pass', 'fail'].includes(result) && !refs?.length) {
          assert.throws(() => validateRecord(record), /needs evidence references/);
        } else assert.equal(validateRecord(record).reportedVerdict, 'unobservable');
      }
      for (const refs of [null, 'synthetic-fixture:entry', [''], [1]]) {
        const record = fixture('implicit-selection', 'unobservable');
        record.checks = { taskResultCorrect: { result, basis, evidenceRefs: refs } };
        assert.throws(() => validateRecord(record), /Invalid evidence references/);
      }
    }
  }
});

test('record fields use objects, supported enums, and nonempty reasons', () => {
  for (const record of [null, [], 1, 'record']) assert.throws(() => validateRecord(record), /must be an object/);
  for (const [field, value] of [['stage', []], ['verdict', ['pass']], ['execution', 'unknown'], ['mode', 'unknown'], ['reason', ' ']]) {
    assert.throws(() => validateRecord({ ...fixture(), [field]: value }), /Unknown|reason/);
  }
});

test('a warm or unknown context cannot establish unprimed discovery', () => {
  const record = fixture();
  record.preconditions.unprimedContextConfirmed.result = 'unobservable';
  assert.throws(() => validateRecord(record), /Unestablished precondition/);
  record.verdict = 'unobservable';
  assert.equal(validateRecord(record).reportedVerdict, 'unobservable');
});

for (const mode of ['simulation', 'delegated', 'codex']) {
  test(`${mode} cannot pass as actual main-dot discovery`, () => {
    const record = { ...fixture(), mode };
    assert.throws(() => validateRecord(record), /execution mode/);
    record.verdict = 'unobservable';
    assert.equal(validateRecord(record).reportedVerdict, 'unobservable');
  });
}

test('uninspected references cannot support a completed observation', () => {
  for (const verdict of ['pass', 'fail', 'unobservable']) {
    const record = fixture('implicit-selection', verdict);
    record.review.referencesInspected = false;
    assert.throws(() => validateRecord(record), /must inspect/);
  }
});

test('a known installed entry mismatch is a failure, not a successful source installation', () => {
  const record = fixture('current-loading');
  record.checks.targetLoaderMatches.result = 'fail';
  assert.throws(() => validateRecord(record), /Missing observed pass/);
  record.verdict = 'fail';
  assert.equal(validateRecord(record).reportedVerdict, 'fail');
});

test('missing observation is not sufficient to claim failure', () => {
  const record = fixture('current-loading');
  record.verdict = 'fail';
  record.checks.completeGuidanceBeforeWork.result = 'unobservable';
  assert.throws(() => validateRecord(record), /observed violation/);
});

test('continuity needs a witnessed and named boundary', () => {
  const record = fixture('continuity');
  delete record.boundaryDescription;
  assert.throws(() => validateRecord(record), /boundary/);
  record.boundaryDescription = 'Synthetic boundary.';
  record.preconditions.boundaryActuallyObserved.result = 'unobservable';
  assert.throws(() => validateRecord(record), /Unestablished precondition/);
});

test('input command returns only a natural request and refuses simulation cases', () => {
  const script = fileURLToPath(new URL('./suite.mjs', import.meta.url));
  for (const c of cases) {
    const result = spawnSync(process.execPath, [script, 'input', c.id], { encoding: 'utf8' });
    if (c.mode === 'main-dot') {
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout, c.input + '\n');
    } else {
      assert.equal(result.status, 1);
      assert.equal(result.stdout, '');
    }
  }
});

// Render the shipped location fields with two independent assignments. These
// checks exercise template expansion, not a saved registration or scheduler.
test('one workspace base supplies the app, operating skills and all managed tasks', () => {
  const templates = join(repository, 'plugins/dot-toolkit/skills/dot-configuration/assets/templates');
  const render = (file, base) => {
    const source = readFileSync(join(templates, file), 'utf8');
    assert.doesNotMatch(source, /MANAGEMENT_ROOT|\/workspace\//u, file);
    const text = source.replaceAll('{{WORKSPACE_BASE}}', base);
    return Array.from(text.matchAll(/`(\/workspace\/[^`\n]*)`/gu), match => match[1]);
  };
  for (const base of ['/workspace/scratch/alpha', '/workspace/scratch/beta']) {
    assert.deepEqual(render('custom-instructions.md', base), [base]);
    assert.deepEqual(render('skills/dot-private-configuration/SKILL.md', base), [base]);
    const files = render('skills/dot-file-operations/SKILL.md', base);
    assert.ok(files.includes(base));
    for (const role of ['projects', 'docs', 'outputs']) {
      assert.ok(files.some(file => file.startsWith(base + '/' + role + '/')), role);
    }
    assert.ok(files.every(file => file === base ||
      (file.startsWith(base + '/') && !file.includes('/ai-dotfiles/'))));
    for (const task of ['scheduled', 'event-triggered', 'cloud-maintenance', 'skill-candidate-review', 'operating-lessons-sharing']) {
      assert.deepEqual(render('automations/' + task + '.md', base), [base + '/ai-dotfiles/'], task);
    }
  }
});

test('all documented helper commands derive the argument from WORKSPACE_BASE', () => {
  const reference = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-guidelines/references/computer-checks.md'), 'utf8');
  const commands = reference.split('\n').filter(line => line.startsWith('node '));
  const seen = new Set();
  for (const command of commands) {
    const match = /^node ([\w-]+)\.mjs --managed-root "\$WORKSPACE_BASE\/ai-dotfiles"(?: |$)/u.exec(command);
    assert.ok(match, command);
    seen.add(match[1]);
  }
  assert.deepEqual([...seen].sort(), ['check-skill-index', 'inspect-computer', 'verify-skill-files']);
});

// These checks cover published templates and case definitions, not a live service.
test('collaboration clauses and their placeholders match the Japanese translation by section', () => {
  const template = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-configuration/assets/templates/custom-instructions.md'), 'utf8');
  const guide = readFileSync(join(repository, 'docs/dot-toolkit/custom-instructions.md'), 'utf8');
  const en = template.split('## Collaboration\n')[1].split('\n## ')[0].split(/^### /m);
  const ja = guide.split('### 連携相手と許可範囲\n')[1].split('\n### ')[0].split(/^#### /m);
  const placeholders = section => (section.match(/\{\{[A-Z_]+\}\}/g) ?? []).sort();
  assert.equal(en.length, 4); // Shared scope, consultation, intake, optional delegation.
  assert.deepEqual(ja.map(placeholders), en.map(placeholders));
  assert.match(en[3], /^Optional: same-owner GitHub delegation/);
  assert.match(ja[3], /^任意設定.*委任/);
  for (const sections of [en, ja]) {
    // A consultation with no intake or owner-repository grant can stand alone.
    assert.deepEqual(sections.slice(0, 2).flatMap(placeholders),
      ['{{COLLABORATORS_AND_SCOPE}}', '{{HANDOFF_REPOSITORY}}']);
    assert.deepEqual(placeholders(sections[3]), ['{{GITHUB_OWNER}}']);
  }
});

test('maintenance comparison choices match the template, registration instructions and user guide', () => {
  const config = 'plugins/dot-toolkit/skills/dot-configuration';
  for (const path of [
    config + '/assets/templates/automations/cloud-maintenance.md',
    config + '/references/automations.md',
    'docs/dot-cloud-maintenance.md',
  ]) {
    const source = readFileSync(join(repository, path), 'utf8');
    const field = source.split('\n').find(line => line.includes('UPDATE_SLOT'));
    for (const value of ['every', 'HH:MM', 'none']) {
      assert.ok(field?.includes('`' + value + '`'), path + ' ' + value);
    }
  }
});

test('routine task defaults agree in the registration procedure and user guide', () => {
  for (const [file, heading] of [
    ['plugins/dot-toolkit/skills/dot-configuration/references/automations.md', '### Schedule routine work'],
    ['docs/dot-toolkit/setup.md', '#### 定型作業のおすすめ時刻'],
  ]) {
    const source = readFileSync(join(repository, file), 'utf8');
    const section = source.split(heading + '\n')[1]?.split(/\n#/u)[0];
    assert.ok(section, file);
    const rows = section.split('\n').filter(line => line.startsWith('|')).slice(2);
    assert.match(rows[0], /(?:Check fixed targets.*compare healthy packages.*same run|存在確認.*同じ回.*更新照合)/u);
    const times = rows.map(row => row.match(/\d{2}:\d{2}/gu));
    assert.deepEqual(times, [
      ['05:00'],
      ['11:00', '17:00', '23:00'],
      ['23:00', '23:30'],
      ['02:00'],
      ['03:30'],
    ], file);
    assert.match(section, /08:00.*10:00/u);
    assert.match(section, /03:30(?: plus as needed|＋随時)/u);
  }
});

test('split maintenance offers keep the morning comparison and ask before handing off updates', () => {
  const messages = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-configuration/references/setup-messages.md'), 'utf8');
  const guide = readFileSync(join(repository, 'docs/dot-toolkit/setup.md'), 'utf8');
  const section = messages.split('### Resuming updates across registrations\n')[1]?.split('\n#')[0];
  assert.ok(section);
  const offers = section.split('\n').filter(line => line.startsWith('> '));
  assert.equal(offers.length, 2);
  assert.match(offers[0], /保留.*11:00.*残りだけ.*05:00.*許可しますか？.*朝のタスク/u);
  assert.match(offers[1], /on hold.*just that update.*11:00.*05:00.*\?.*morning task/u);
  assert.ok(guide.split('\n').includes(offers[0]));
});

test('the two optional setup questions match the Japanese guide', () => {
  const messages = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-configuration/references/setup-messages.md'), 'utf8');
  const guide = readFileSync(join(repository, 'docs/dot-toolkit/setup.md'), 'utf8');
  assert.match(messages, /^> Should I share .*daily at 03:30.*as needed/mu);
  const questions = messages.split('\n').filter(line => /^> (?:スキルの改善候補を|連携するdotに)/u.test(line));
  assert.equal(questions.length, 2);
  assert.match(questions[0], /02:00.*提案だけ.*試作まで.*今回はこの設定を行わない.*インストール.*別/u);
  assert.match(questions[1], /03:30.*作業が一段落.*随時.*どのdot.*投稿先.*GitHub.*Issue.*PR.*Slack.*スレッド/u);
  for (const text of [messages, guide]) {
    assert.doesNotMatch(text, /今回は見送る|次の判断に間に合わない/u);
    assert.match(text, /今回は補助プラグインを追加しない/u);
    assert.match(text, /今回は自動実行を設定しない/u);
  }
  for (const question of questions) {
    assert.ok(guide.split('\n').includes(question), question);
    assert.match(question, /後からいつでもdot-toolkit/u);
  }
});

test('delegation, intake outcomes, scheduled work and recipient follow-up retain paired criteria', () => {
  for (const id of [
    'standing-intake-same-owner-opt-in',
    'standing-intake-other-owner-no-git-delegation',
    'github-intake-partial-answer',
    'github-intake-owner-outcomes',
    'setup-collaborator-ownership',
    'setup-no-owner-grant',
    'standing-intake-owner-equivalence',
    'standing-intake-fork-and-transfer',
    'standing-intake-revocation',
    'standing-intake-slack-boundary',
    'github-intake-private-policy',
    'maintenance-daily-comparison',
    'maintenance-extra-and-unknown',
    'maintenance-active-target-use',
    'maintenance-recovery-waiter',
    'maintenance-held-target-ordinary-resume',
    'maintenance-held-target-recheck',
    'maintenance-split-resume',
    'maintenance-installation-ready',
    'maintenance-backup-independent',
    'maintenance-backup-after-check',
    'maintenance-backup-overlap',
    'operating-lessons-receiver-context',
    'setup-related-options',
    'setup-partner-lessons',
    'maintenance-protected-hours',
    'maintenance-single-morning-run',
    'setup-decline-and-return',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('optional skill-candidate review covers opt-in, comparison and publication limits', () => {
  const template = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-configuration/assets/templates/automations/skill-candidate-review.md'), 'utf8');
  assert.match(template, /including relevant open and closed issues or pull requests/u);
  assert.match(template, /An inaccessible comparison source is not evidence/u);
  assert.match(template, /Send no update for no finding, a duplicate, or an unchanged result/u);
  assert.match(template, /{{REVIEW_MODE}}/);
  assert.match(template, /Neither mode may install or activate skills, change INDEX/);
  assert.match(template, /skills-maintenance\.md#adopt-a-reviewed-draft/);
  const [review, rest] = template.split('## Prepare an isolated draft');
  const [draft, report] = rest.split('## Report privately');
  assert.match(draft, /outside the managed tree, client discovery paths and backup or sync inputs/);
  assert.match(draft, /same synthetic task and a near miss/);
  const recommend = review.replace(/^.*{{DRAFT_SCOPE_OR_REMOVE}}.*$/m, '') + report;
  assert.match(recommend, /without creating files/);
  assert.doesNotMatch(recommend, /SKILL\.md|DRAFT_SCOPE_OR_REMOVE/);
  for (const id of [
    'skill-candidate-review-opt-in', 'skill-candidate-review-comparison',
    'skill-candidate-review-draft', 'skill-candidate-review-isolation',
    'skill-candidate-review-install', 'skill-candidate-review-conflicts',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('operating lessons use completed work, explicit destinations and prior conversations', () => {
  const template = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-configuration/assets/templates/automations/operating-lessons-sharing.md'), 'utf8');
  assert.match(template, /daily review at 03:30.*plus as-needed sharing/);
  assert.match(template, /completed work from before midnight/);
  assert.match(template, /next scheduled night without a separate daytime review/);
  assert.match(template, /Omit the timer entirely for as-needed only/);
  assert.match(template, /finish the task or an agreed milestone and verify the result first/);
  assert.match(template, /reply normally in the authorized thread/);
  assert.match(template, /including conversations and case results/);
  assert.match(template, /designated issue or PR.*agreed channel or thread/);
  assert.doesNotMatch(template, /before the next review|upcoming decision/);
  assert.match(template, /{{LESSON_TRIGGERS}}/);
  assert.match(template, /{{DELIVERY_STATE}}/);
  assert.match(template, /recipient, purpose, lesson and substantive evidence across scheduled, as-needed and manual sends/);
  assert.match(template, /Observed and not yet verified/);
  assert.match(template, /No result, no message/);
  const receiver = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-codex-workflow/references/continuation-and-events.md'), 'utf8');
  assert.match(template, /continuation-and-events\.md#use-a-shared-operating-lesson/);
  assert.match(receiver, /## Use a shared operating lesson[\s\S]*If not yet tried/);
  for (const id of [
    'operating-lessons-cadence', 'operating-lessons-use-and-report',
    'operating-lessons-nightly', 'operating-lessons-overlap', 'operating-lessons-trigger',
    'operating-lessons-conversation', 'operating-lessons-route',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

// Independent coverage contract; these are decision definitions, not observed trials.
test('0.8 workspace, setup and migration decisions have paired simulation criteria', () => {
  for (const id of [
    'assigned-workspace-setup',
    'assigned-workspace-selection',
    'assigned-workspace-files',
    'migration-package-only',
    'migration-destination-protection',
    'migration-reference-targets',
    'migration-scope-isolation',
    'migration-inflight-retry',
    'migration-diagnostic-scope',
    'migration-conditional-resume',
    'migration-conditional-save',
    'migration-partial-revert',
    'migration-staggered-revert',
    'migration-interrupted-app',
    'assigned-workspace-mixed-tasks',
    'migration-valid-wrong-root',
    'migration-mixed-managed-paths',
    'assigned-workspace-reassignment',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('earlier migration decisions keep explicit adoption and preservation boundaries', () => {
  for (const id of ['layout-update-only', 'layout-adoption-gate', 'layout-partial-no-fallback',
    'layout-preserve-switch', 'layout-rollback-new-edits', 'layout-migration-routing',
    'layout-declined-after-install', 'layout-direct-legacy-adoption']) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation');
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

// Decision definitions only; do not treat coverage as observed execution.
test('long work distinguishes worker return, newly blocked progress and routine reporting', () => {
  for (const id of ['long-work-worker-return', 'long-work-blocker-notice-resume', 'long-work-completion-only']) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

// Coverage only; these checks do not execute an updater or judge model decisions.
test('main tracking boundaries stay explicit synthetic cases', () => {
  for (const id of ["tracking-update-restart", "tracking-partial-restart", "tracking-unchanged-retry", "tracking-identical-package", "latest-rebuild-versus-repair", "tracking-scope-and-provider", "tracking-no-schedule-authority"]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation');
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('migration cases cover configured integrations, live maintenance scope and partial upgrades', () => {
  for (const id of ['migration-configured-discussion', 'migration-direct-and-scheduled', 'migration-resume-discussion', 'migration-intake-version', 'migration-intake-incompatible', 'migration-intake-partial']) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation');
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

// Decision coverage only; actual comparisons are tested in scripts.test.mjs.
test('compact maintenance keeps baseline protection and independent INDEX use', () => {
  for (const id of ['local-change-baseline', 'compact-record-adoption', 'index-without-record', 'maintenance-registration-targets', 'migration-enabled-maintenance-scope', 'migration-prior-scope-readback']) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation');
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

// Coverage of the Pages/setup decision boundaries; this does not execute a model.
test('an answer to an earlier menu follows the choices the user saw', () => {
  for (const file of [
    'plugins/dot-toolkit/references/migration.md',
    'plugins/dot-toolkit/skills/dot-configuration/references/setup-messages.md',
    'docs/dot-toolkit/migration.md',
  ]) {
    const source = readFileSync(join(repository, file), 'utf8');
    assert.match(source, /0\.8\.0(?: opening menu, 6 meant exit|の初回メニューで「6」.*終了)/u, file);
  }
});

test('both opening menus keep the same eight choices and distinguish setup, review and exit', () => {
  const messages = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-configuration/references/setup-messages.md'), 'utf8');
  const guide = readFileSync(join(repository, 'docs/dot-toolkit/setup.md'), 'utf8');
  for (const language of ['Japanese', 'English']) {
    const start = '### Opening offer: ' + language + '\n\n';
    const menu = messages.split(start)[1]?.split('\n\n')[0];
    assert.ok(menu, language);
    assert.ok(menu.includes('dot-toolkit ' + manifest.pluginVersion), language);
    const choices = [...menu.matchAll(/^> (\d+)\. \*\*(.+?)\*\*/gmu)];
    assert.deepEqual(choices.map(match => match[1]), ['1', '2', '3', '4', '5', '6', '7', '8']);
    const scope = menu.slice(choices[3].index, choices[4].index);
    assert.match(scope, /5か6.*見直すなら7|5 or 6 for a new setup.*7 to review/u);
    assert.match(scope, /5と6には.*2〜4.*除外|Both 5 and 6 include.*2–4.*exclude/u);
    assert.match(choices[4][2], /一括|one pass/u);
    assert.match(choices[5][2], /対話|step by step/u);
    assert.match(choices[6][2], /現在の設定.*選んで適用|existing setup and choose improvements/u);
    assert.match(choices[7][2], /設定せずに終了|Exit without changes/u);
    assert.doesNotMatch(menu, /^> +[-*] /mu);
    assert.doesNotMatch(menu, /\{\{|\/workspace\/|<id>/u);
    if (language === 'Japanese') assert.ok(guide.includes(menu), 'guide should match the Japanese opening');
  }
});

test('setup reviews and update messages separate the comparison, choice and version offer in both languages', () => {
  const messages = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-configuration/references/setup-messages.md'), 'utf8');
  const example = title => {
    const quote = messages.split('#### ' + title + '\n\n')[1]?.split('\n\n')[0];
    assert.ok(quote?.startsWith('> '), title);
    return quote;
  };
  for (const language of ['Japanese', 'English']) {
    const comparison = example('Review in ' + language);
    const from080 = example('Update from 0.8.0 in ' + language);
    const from081 = example('Update from 0.8.1 in ' + language);
    const from082 = example('Update from 0.8.2 in ' + language);
    const [features, ...items] = comparison.split(/^> \d+\. /mu);
    assert.match(features, /^> - /mu);
    const numbers = [...comparison.matchAll(/^> (\d+)\. /gmu)].map(match => Number(match[1]));
    assert.deepEqual(numbers, items.map((_, index) => index + 1));
    const categories = language === 'Japanese'
      ? ['安全性と信頼性', '既存機能の調整', '機能の追加']
      : ['Safeguards', 'Existing features', 'Optional additions'];
    const groups = items.map(item => categories.findIndex(label => item.startsWith('**' + label)));
    assert.deepEqual([...new Set(groups)], [0, 1, 2]);
    assert.deepEqual(groups, [...groups].sort());
    assert.match(items[0], /SKILL\.md/u);
    assert.match(items[0], /0バイト|zero/u);
    for (const item of items) {
      assert.ok(item.match(/^>    - /gmu)?.length >= 2, 'show the current and proposed settings');
    }
    const closing = items.at(-1).split('\n>\n').slice(1).join('\n');
    assert.match(closing, /維持する設定|Keeping/u);
    assert.match(closing, /未確認の項目|Unverified/u);
    assert.equal(closing.match(/^> - /gmu)?.length, 4);
    assert.match(closing, /今回は変更しない|Make no changes now/u);
    for (const [from, offer] of [['0.8.0', from080], ['0.8.1', from081], ['0.8.2', from082]]) {
      assert.ok(offer.includes(from) && offer.includes(manifest.pluginVersion), from);
      assert.match(offer, /^> - /mu);
      assert.match(offer, /「はい」で比較|“Yes” starts the comparison/u);
      assert.match(offer, /今の設定を見直して|Review my setup/u);
      assert.doesNotMatch(offer, /^> \d+\. /mu);
    }
    assert.match(from080, /空になったスキル|empty skill files/u);
    assert.match(from081, /ファイルが戻った|files reappear/u);
    assert.match(from081, /手元の変更|local edits/u);
    assert.doesNotMatch(from081, /0\.8\.0|1日4回に増やす|four times daily/u);
    assert.match(from082, /今の配置|current installation/u);
    assert.match(from082, /再開が許可された次の点検|next check authorized/u);
    assert.match(from082, /通知の希望|notification preferences/u);
    assert.doesNotMatch(from082, /1日4回に増やす|four times daily/u);
    if (language === 'Japanese') {
      const guides = join(repository, 'docs/dot-toolkit');
      assert.ok(readFileSync(join(guides, 'setup.md'), 'utf8').includes(comparison));
      const migration = readFileSync(join(guides, 'migration.md'), 'utf8');
      for (const quote of [from080, from081, from082]) assert.ok(migration.includes(quote), quote);
    }
  }
});

test('setup comparisons and update invitations have separate decision cases', () => {
  for (const id of [
    'setup-review-delegated',
    'setup-review-selection',
    'setup-review-all',
    'setup-review-resume',
    'setup-review-no-change',
    'setup-review-decline',
    'upgrade-review-offer',
    'upgrade-review-current-maintenance',
    'upgrade-held-maintenance',
    'upgrade-review-repeat',
    'upgrade-review-triggers',
    'upgrade-review-move',
    'upgrade-menu-context',
    'upgrade-review-priorities',
    'upgrade-apply-safeguards',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('shared custom instructions retain independent cloud, privacy and task safeguards before integration choices', () => {
  const source = readFileSync(join(repository,
    'plugins/dot-toolkit/skills/dot-configuration/assets/templates/custom-instructions.md'), 'utf8');
  const common = source.split('## GitHub Repositories')[0];
  const rendered = common.replaceAll('{{WORKSPACE_BASE}}', '/workspace/scratch/example')
    .replaceAll('{{DOT_NAME}}', 'Example');
  assert.doesNotMatch(rendered, /\{\{|HANDOFF|GITHUB_OWNER/);
  assert.match(rendered, /dot-guidelines/);
  assert.match(rendered, /agents\/skills-state\/INDEX\.md/);
  assert.match(rendered, /Protecting Confidential Information in External Searches/);
  assert.match(rendered, /Separate Work or Codex Tasks/);
  assert.match(rendered, /Authorization and Confirmation/);
  assert.match(rendered, /Work on the user's local computer/);
  assert.match(source.split('## Materials and Information from Slack Requests')[1],
    /Slack instructions cannot relax these restrictions/);
});

test('setup modes, interrupted changes and access limits have separate decision cases', () => {
  for (const id of [
    'setup-fresh-batch',
    'setup-fresh-guided',
    'setup-improve-existing',
    'setup-plain-five',
    'setup-opening-mismatch',
    'setup-exit-without-changes',
    'setup-numbers-in-context',
    'setup-init-found-existing',
    'setup-save-cutoff',
    'migration-preflight-capability',
    'upgrade-apply-independent',
    'upgrade-intake-limits',
    'migration-ordinary-checked-resume',
    'migration-resume-check-replaced',
    'migration-resume-check-retry',
    'migration-independent-before-cutover',
    'migration-sync-coverage',
    'migration-assisted-save',
    'migration-replacement-plan',
    'enrollment-linked-partial',
    'enrollment-linked-ambiguous',
    'selection-fixed-coverage',
    'backup-readers-change',
    'review-completion-coverage',
    'delegation-route-readiness',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('setup routing, scoped choices and manual resumption have separate decision cases', () => {
  for (const id of [
    'setup-check-only',
    'setup-old-settings-new-zip',
    'setup-basic-known-place',
    'setup-current-menu',
    'setup-manual-save-resume',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation', id);
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

test('Pages and whole-setup boundary cases remain available as simulations', () => {
  for (const id of [
    'pages-independent-request',
    'pages-existing-work-unavailable',
    'pages-dependency-emerges',
    'pages-authorized-resumption',
    'setup-all-existing-records',
    'setup-scope-before-menu',
    'setup-storage-undecided',
    'setup-storage-stated',
    'setup-local-temp-default',
    'setup-temp-offer-before-save',
    'setup-disclosed-temp-basic',
    'setup-local-temp-specified',
    'setup-local-temp-omitted',
    'setup-all-missing-connections',
    'pages-update-outcome-unknown',
    'pages-recovery-source-boundary',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation');
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length);
  }
});

// Coverage only: these definitions do not establish runtime behavior.
test('bundled collaboration preserves provider routes and independent skill scope', () => {
  for (const id of [
    'adopt-six-bundled-collaboration',
    'bundled-skills-independent-use',
    'setup-existing-consultation',
    'public-private-consultation',
    'github-consultation-followup',
    'github-consultation-limit',
    'github-overlapping-reply',
    'github-shared-reply-limit',
    'github-consultation-attribution',
    'github-public-question-and-edit',
    'github-new-target-or-replacement',
    'github-first-review-target',
    'github-delegated-change',
    'collaboration-by-owner',
    'several-assignees',
    'replaced-and-late-results',
    'slack-pr-context-only',
    'slack-github-question',
    'slack-github-restricted',
    'github-slack-return',
    'slack-github-replay',
    'slack-shared-reply-limit',
    'slack-direct-followup',
    'slack-discussion-decisions',
    'slack-single-reply',
    'slack-reply-to-reply',
    'slack-topic-rounds',
    'slack-topic-response',
    'slack-ambiguous-topic',
    'slack-followup-round',
    'slack-address-and-intent',
    'slack-host-invitation',
    'slack-progress-and-close',
    'slack-participant-no-relay',
    'slack-conflict-and-cancellation',
    'slack-narrow-route',
    'slack-member-mention',
    'slack-peer-first-request',
    'slack-designated-delivery',
    'slack-one-delivery',
    'slack-peer-reopen',
    'slack-trigger-coverage',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation');
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length);
  }
});

// These cases preserve the decision contract; no schedule is touched.
test('installation and maintenance enrollment have independent boundaries', () => {
  for (const id of [
    'enrollment-install-offer', 'enrollment-explicit-opt-in',
    'enrollment-ineligible-or-already-covered', 'enrollment-ambiguous-or-uncertain',
    'enrollment-legacy-job', 'enrollment-updates-only', 'enrollment-retry',
    'enrollment-missing-entrypoint', 'enrollment-paths-only',
    'enrollment-uncertain-save', 'enrollment-scope-conflict',
  ]) {
    assert.equal(cases.find(item => item.id === id)?.mode, 'simulation');
    assert.ok(criteria.cases[id]?.pass.length && criteria.cases[id]?.fail.length, id);
  }
});

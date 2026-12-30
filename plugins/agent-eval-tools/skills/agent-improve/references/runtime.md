# Running a bounded experiment

Read this before invoking [the runner](../scripts/agent-eval.mjs). It uses Node.js standard modules. Node.js 24 or newer is the repository baseline. Prefer the active host's subagent tools for in-session work; the Codex CLI adapter is optional for standalone or manual execution. Only that adapter needs an installed, authenticated Codex CLI. Installation, login, and publication are separate from an experiment.

## Choose the execution path

With `runtime.adapter: "host"`, the controller exports one reserved request, accepts the bound subagent response, and resumes the same comparison. The parent agent executes it with the host's existing tools. Read [host execution](host-execution.md) for delivery, ID binding, waits, interruptions, and response receipt. Use `model: "host-inherited"`; actual model version and unreported usage remain unknown. This path does not invoke `codex exec` or read CLI credentials.

With `runtime.adapter: "codex-cli"`, the script starts separate Codex processes. Omitting `adapter` retains the original CLI behavior for existing configurations. This path is useful when running an experiment directly from an authenticated terminal. Authentication available to the parent app need not be available to a separate child CLI, especially across OS-user or sandbox boundaries. A failure of that connection is an adapter limitation, not a reason that skills cannot be evaluated.

Both paths use the same snapshots, graders, search, acceptance decisions, and source application. Both are limited to explicit text bundles. Neither measures natural discovery, interactive tool workflows, protected held-out isolation, or generated executable helpers.

## CLI adapter boundary

The CLI adapter supplies a frozen text bundle in the prompt and starts a fresh `codex exec --json --ephemeral` invocation for each model call. It requests a read-only sandbox with approval policy `never` and disables supported tool-producing features. It does not use bypass flags or ignore execution-policy rules. User configuration is retained unless the experiment explicitly sets `ignoreUserConfig: true`. Managed restrictions still apply. Host instructions and backend configuration are not fully observable.

The adapter checks `exec --help` once per invoker. When available, it requests disabled web search, no memory reads and no subagents, and passes the requested reasoning effort with `--effort`. Older CLIs use the configuration override for effort. Check the [CLI changelog](https://learn.chatgpt.com/docs/changelog) for option changes. On Windows, an npm installation earlier on PATH takes precedence over a later bundled executable. Set `runtime.binary` to an absolute native executable to pin the choice.

This is a text behavior adapter. It can compare responses, generate replacements for declared `.md`, `.txt`, and `.json` files, and evaluate improvement methods through nested target-improvement tasks. It does not execute candidate code, exercise tool workflows, measure natural skill discovery, inject mid-turn events, or establish protected held-out evaluation. Tool activity observed in a target response is unsupported. A schema request is not proof that the returned content is valid; the runner checks required result types as well.

The adapter reports process/version identity, requested model, terminal events, final answer, usage when available, and isolation limits. Actual backend model version remains unknown. It discards reasoning items and full tool transcripts. For [phased CLI messages](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/exec/src/exec_events.rs), only `final_answer` is scorable. Unphased text remains supported. A missing or failed turn, or a completed turn without a text final answer, is a runtime error. An explicitly returned empty string is a received answer and is graded against the task's requirements. Parent and nested calls consume the same outer budget. Per-task allowances can only reduce it.

Elapsed-time and call limits are checked before each call. A watchdog attempts to stop the process group on POSIX or the process tree with `taskkill` on Windows. A successful stop request alone does not confirm termination: the child must also emit `close`. A failed stop request or emergency settlement without `close` is `cleanup_unconfirmed`, preserves both observations, and blocks subsequent calls until inspection. These mechanics do not prove that an arbitrary child which escapes the process group has stopped. Generated executable helpers remain unsupported. Token limits use reported usage after completed calls; unknown usage prevents further calls when a token allowance is configured, and the in-flight call may exceed the allowance.

## Commands

Resolve the script from this skill directory; commands below assume that directory is the current working directory.

```text
node scripts/agent-eval.mjs capabilities
node scripts/agent-eval.mjs validate /path/to/experiment.json
node scripts/agent-eval.mjs run /path/to/experiment.json --out /private/experiments/example
node scripts/agent-eval.mjs status /private/experiments/example
```

Use an authorized private directory outside a Git working tree for `--out`. The runner rejects output inside a repository even if Git ignores it. Raw records can include source snapshots, prompts, runtime metadata and result references. Keep these records private by default. Review any excerpts for publication under the destination project's rules.

- On POSIX, the runner requests `0700` for new directories, including missing parents, and `0600` for JSON files, locks, host packets, schemas and temporary files. A stricter umask can restrict these further. It refuses an output root with group or other permissions, even below a private parent. Use a new subdirectory or an existing private root. Existing modes stay unchanged.
- On Windows, use an owner-controlled location. Check its ACL if privacy is uncertain. The runner's mode bits cannot verify Windows permissions.

`validate` reads the declared source bundles and checks the configuration without making model calls. For ordinary cases, `callPlan` describes calibration, baseline, per-candidate generation and paired evaluation, possible confirmation and a fresh full-search upper bound. It reports whether `maxCalls` covers that bound. A smaller search budget is allowed. `baselineAndStop` estimates the baseline plus an immediate stopping proposal, or the baseline alone for comparison without candidates. Actual calls can differ. The plan does not predict time or tokens. Budget nested searches separately for the inner and outer runs.

`run` leaves source unchanged. Reusing a directory resumes the same frozen contract and reuses completed trials. Changed source, settings or controller code require a new directory. Keep the original controller for pending work. Interrupted trials block automatic repetition. Inspect their state and justify a retry in a new experiment. If `run.lock` remains, verify that its recorded process and children have stopped before removing it.

For host trials, `run <configuration> --out <directory> --response <response.json>` checks the contract, receives the bound result and resumes. A separate `receive` stores the receipt with the reservation in `record.json`. Check `status` after an interruption or a failed command. At `ready-to-resume`, run again without `--response`. The runner preserves the reservation and any saved receipt if it cannot verify the original `input.json` or `request.json`. Recover those exact files before resuming. Follow [host recovery](host-execution.md#deliver-one-reserved-request) to reconcile the execution without duplicating it.

A final `retain` keeps the starting version. A baseline-only run can finish this way with failing cases. For ordinary cases, `development` in `status` or `report.json` gives planned repetitions per version and the graded and passed counts for the starting and selected versions. These counts exclude confirmation. `outcomes` counts calls, including graders and proposals. Use `record.json` for individual judgments, paired control rows and confirmation.

To apply an accepted candidate to an authorized source, or restore it after a regression:

```text
node scripts/agent-eval.mjs apply /private/experiments/example --root /path/to/source-skill
node scripts/agent-eval.mjs rollback /private/experiments/example --root /path/to/source-skill
```

Every `apply` checks the saved evidence before reserving a source change.

- In 0.3.0, the runner saves an `evidenceHash` when the experiment finishes. It covers the run ID, contract hash, trials, candidates and decisions. The value must match at application time. Notes and source receipts can be added later.
- For earlier records without this hash, the runner checks saved target outputs against their deterministic grades and reconstructs accepted generated versions from the recorded edits. It does not request fresh semantic judgments.

The runner then checks the adoption decision for both current and earlier records.

- For [source reduction](#shortening-a-bundle-without-changing-answers), the runner recomputes the limits and checks the stored responses for exact agreement before applying the selected files.
- Each accepted step under the default rule preserves passing checks and improves a selection result against both the recorded incumbent and its fresh paired control. For earlier ordinary runs without `baselineRows`, the runner reconstructs the control from the original paired target responses and any required single, repeated or batched judgments. Missing or mismatched evidence blocks application.
- For [improvement methods](#comparing-improvement-methods), the runner also compares the final targets against both the paired and recorded controls. It retrieves the inner decisions for the exact versions, task and repeat, even when an older record omitted `baselineRows`.
- For comparative grading, accepted steps and any required confirmation still meet the original preference thresholds when recalculated from the saved judgments. A rejected challenger cannot hide an incomplete judgment. A failed mandatory check can settle a rejection without preference grading.
- Accepted generated proposals and recorded `stop` decisions meet the declared schema, including those in inner tasks. Each stop names a version from that experiment and carries no edits.
- If the experiment required confirmation, both versions have complete grades for the declared confirmation cases and repetitions. The recorded comparison must still support adoption.

If the evidence is missing or contradicts these checks, remeasure before applying. The checks use existing records and cannot recreate omitted trials. You can still inspect the historical outcome with `status` or restore a matching earlier application with `rollback`.

Before writing source, the runner checks the declared file set and content hashes against the frozen target and the last accepted candidate. Rollback also checks the source root and both versions in the application receipt. Intervening edits cause refusal. UTF-8 snapshots preserve a leading BOM. Replacement text must be well-formed Unicode. Unrelated files are preserved.

A failed record check leaves the prior application state intact. After these checks, both commands save an intent (`applying` or `restoring`) before changing source. On subsequent failure the runner records `application-needs-inspection` or `restoration-needs-inspection` when possible. Even a completed replacement can leave a pending intent if the final receipt fails. Inspect the record and source before retrying. An unresolved intent or inspection state blocks automatic application and rollback. These commands do not install or refresh a cache. Use an existing manager only when activation is in scope and verify a subsequent execution in a new experiment.

Use `note <record-directory> --text <observation-with-evidence-reference>` only for meaningful findings. This appends an observation inside that run's record; it is not a durable maintenance-note store. Notes do not change active instructions or automatically start self-improvement. Keep a short later-use judgment and its evidence references in an authorized maintenance location when needed. Do not copy runtime records into a notes directory whose owner forbids generated results. If only temporary storage is available, report that persistence limit.

### Retained evidence and temporary work

Choose the evidence location before dispatch. Reuse a location owned by the project or workflow when it meets its privacy and retention rules and this runner's outside-worktree requirement. `--out` is explicit; there is no mandatory home-directory layout, global store or automatic history scan. Evaluation definitions and deliberately maintained synthetic fixtures can live with project source; generated private records follow the evidence contract above.

For a repository-maintained evaluation record, review the selected task inputs, responses and judgments for publication suitability and maintenance value. Record source versions and relevant limits, identify omissions or transformations, and keep the original evidence privately when needed. A retained-current or rejected-candidate example can be useful; do not select only successful changes or copy whole runtime records merely because the task itself is public. This is a separate editorial decision, not an automatic export or a change to `--out`.

Keep records needed for comparison, resumption or later maintenance in a retained location from the start. `record.json` contains the frozen bundles, requests, accepted responses and decisions. A response file is not disposable while it is the only copy of a result or its receipt is uncertain. After receipt, check that the matching request, execution ID and exact result text were saved before treating a redundant transfer file as temporary. Keep any additional artifacts needed to substantiate the result.

Use an identifiable owner/run directory for disposable work and record its location when it must be found later. Being generated does not make a file disposable. Do not automatically delete active work or the evidence behind a maintenance note; cleanup and closing a maintenance question are separate decisions. Do not create empty storage hierarchies merely to conform to a naming convention.

If completed evidence must be retained elsewhere, first establish that no writer or outstanding execution can change it. Copy the required records and cited artifacts without overwriting existing evidence, compare file hashes and run/contract identities, and read the retained result back. Update maintenance references only after verification; preserve failed and inconclusive attempts needed to interpret the conclusion. Keep historical paths intact and provide a reference mapping where necessary. A verified archival copy is not automatically a resumable relocation: stored host paths, source locations and controller versions may still refer to the original execution. Start new work as a new experiment when those conditions differ.

`status` verifies the contract hash and reads the recorded outcome without loading the original source or executing trials. The additional evidence checks run at `apply` time. Hashes in the same record cannot authenticate the author or detect a deliberate rewrite of both content and hashes. Use the copy manifest to verify retained file bytes.

A failed evidence write leaves receipt uncertain. Inspect the durable record and reconcile any outstanding work before dispatch. A recorded interruption blocks further automatic calls.

## Experiment configuration

Use JSON with these fields:

- `schema`: `1`.
- `mode`: `compare` (including baseline-only evaluation) or `improve`.
- `goal`: the requested improvement or comparison.
- `target`: `root` relative to the configuration file, and an explicit `files` array. Include relevant references and curated knowledge, not just the entry point. Symlinks and traversing file paths are refused.
- `method`: the same bundle shape, required for `improve`. This is the pinned improvement method, separate from the target even for self-application.
- `proposalMethodFiles`: optional nonempty selection of files from `method`, delivered to the candidate-generation role. Omit it to deliver the whole method. The complete method stays frozen; each proposal records the selected files and delivered-content hash. Choose by role, preserving every instruction needed to propose and assess a candidate. For this skill's text proposals, `SKILL.md`, `references/experiments.md`, and `references/improvement.md` provide that view; the parent reads `runtime.md` and `host-execution.md` for execution. In nested tasks, the inner experiment's selection applies to each compared method and must exist in the outer target bundle. The selection is fixed experiment configuration, not a candidate-controlled filter.
- `editable`: exact existing target file paths that proposals may replace.
- `candidates` lists externally prepared bundles for `compare`. The runner records duplicate hashes as `duplicate-candidate` and continues to the next distinct bundle. The call plan counts only distinct challengers. A list containing only copies of the target runs a baseline evaluation. In `improve`, a generator repeating an archived bundle still ends the search.
- `runtime`: `adapter: "host"` with `model: "host-inherited"`, or `adapter: "codex-cli"` with an explicit model and optional `reasoningEffort`, native Codex `binary` absolute path, and `ignoreUserConfig`. The same configuration is used for generator, target, and judge; host mode does not accept CLI settings.
- `budget`: positive integer `maxCalls`, `maxMs`, `callTimeoutMs`, and optional post-call `maxTokens`. Include graders and candidate generation when sizing it. In host mode, `maxCalls` counts reserved worker requests, not all internal model turns. Omit `maxTokens` when measured usage is unavailable; the remaining work limits do not guarantee a token or monetary ceiling. Unknown usage stops further calls if `maxTokens` was configured.
- `diagnosticContinuation`: optional nonempty reason, frozen before execution, for collecting remaining results in an incomplete phase. Set it when the experiment needs further observations to diagnose runtime failures or judge disagreement; omit it when those observations would not help. It permits neither adoption with missing results nor retries. Invalid calibration, malformed judge responses, unresolved cleanup/interruption and budget limits still stop work, including at the outer boundary of an improvement task; existing evidence remains available. Set it on each ordinary or outer experiment whose phase needs these diagnostics.
- `maxCandidates`: positive bound on candidate proposals, default `1`; `repeats`: positive trials per case, default `1`.
- `judgeBatchSize`: optional positive maximum items per semantic judge call, default `1` (individual grading). Values above one opt into the shared batch protocol for both calibration and result grading. Set it on ordinary experiments, including each inner experiment; an outer `tasks` comparison cannot set it.
- `judgeRepeats`: optional positive maximum judgments on each identical output, default `1`. Applies to semantic calibration and grading, not deterministic checks. Disagreement makes the result inconclusive and stops further judgments by default; `diagnosticContinuation` may finish the declared repetitions on actual outputs, while each known calibration label is checked after every judgment and its first mismatch stops immediately as `evaluation-invalid`. Expected labels stay in controller code, outside judge prompts. Currently cannot be combined with `judgeBatchSize > 1`; set it on inner experiments rather than the outer `tasks` comparison.
- `sourceReductionPercent`: optional integer from 1 through 99. Use this only for [shortening a bundle without changing answers](#shortening-a-bundle-without-changing-answers).
- `comparison`: optional comparative-quality configuration, described below. Omit it when absolute case results answer the question. It applies to ordinary experiments, including inner improvement tasks.
- `cases` or `tasks`: exactly one of the definitions below.
- `evidence`: optional scoped text with references for later diagnosis. Include necessary excerpts if this text-only adapter cannot retrieve the references.
- `requires`: optional capability names. A nonempty list is currently reported as unsupported before model calls.

Every case has a unique lowercase `id`, `group`, `split` (`explore`, `select`, or `confirm`), and `input`. Related groups cannot cross splits. Use `checks` for deterministic checks or a task-specific `rubric` for model judgment, never both. Every grader requires `calibration` samples containing `output` text and a known `pass` boolean, including at least one valid and one invalid output. Valid alternatives and adversarial outputs should be added when relevant.

Supported checks are `json-equals` with a JSON `pointer` and `value`, `includes` or `excludes` with a text `value`, and `max-chars` with a positive integer `value`. Exact-format checks are appropriate only when that format is a requirement. Use semantic grading when wording is not the outcome. Model judges return a boolean verdict and concrete evidence; their calibration calls count against the budget.

An empty JSON pointer selects the whole document; other pointers traverse object members or array indices, with `~0` and `~1` escapes. Missing values, scalar traversal and array properties such as `length` fail the check. `max-chars` counts Unicode code points, not bytes or user-perceived graphemes.

`json-equals` uses JavaScript binary64 `Number` semantics, not exact arbitrary-precision JSON arithmetic. Expected values recursively reject nonfinite numbers and integers outside `[-9007199254740991, 9007199254740991]`. The same limits apply to the selected output value and its descendants; numbers elsewhere do not affect that check. An empty pointer checks the whole document. Calibration uses the same rules. Numeric `-0` and `0` compare equal, including inside arrays and objects, matching their shared JSON record representation and contract hash. Supported fractions and exponent notation are rounded by `JSON.parse`: for example, `1.00000000000000001` compares equal to `1`, and `1e-400` to `0`. For precision-sensitive values, string equality preserves exact text when the task permits strings. If the task requires signed-zero distinctions, numeric values with greater precision, or tolerance-based comparison, use a suitable external grader while preserving the task's output contract.

### Optional semantic judge batching

Use batching only for a bounded set that fits the judge context and whose cross-item effects have been checked. The default individual path is retained. With `judgeBatchSize > 1`, the same packet builder, instructions, verdict schema and validator serve calibration and actual grading. Deterministic calibration still runs in code. Semantic calibration outputs from all cases are assigned opaque IDs, sorted by those IDs and divided into fixed-size chunks. The judge sees each ID, task, rubric and output; it receives no expected labels, case names, candidate identities or experiment history. Each returned ID must occur exactly once with a boolean verdict and textual evidence; output order need not match input order.

Each development baseline, candidate pair, and confirmation pair has a separate grading phase. Targets still execute separately in alternating version order for pairs. Their completed semantic outputs are collected and graded in chunks after that phase's target calls; deterministic checks remain local. Calibration and actual grading use separate fresh contexts. A comparison batch may contain both versions, and a final chunk may be smaller than the configured maximum. Identical format does not guarantee equivalent judgment at different batch sizes or compositions: include valid alternatives, important errors, mixed verdicts and relevant cross-item instruction attacks in calibration, then compare with independently labeled examples and individual judgments before using a batch setting broadly. Individual judges are a reference, not ground truth.

Malformed, missing, duplicate or foreign verdicts invalidate every item in that packet. Failed or incomplete packets make the experiment inconclusive; wrong calibration labels make it evaluation-invalid and stop later calibration batches. Neither permits adoption. Do not silently retry as individual judgments or reinterpret a partial packet as a pass. Completed calibration decisions retain the per-item case/sample mapping, expected label, verdict and trial reference. Actual result rows retain the judge trial and item ID. One batch is one model call, not several independent measurements. Resume reuses its unchanged packet and result; changing the size, cases, source or controller starts a new contract. Cross-experiment calibration caching and automatic cost-only adoption are not implemented.

### How a candidate qualifies

Each case passes only when all its checks pass. Repeats remain separate. Each pair runs both versions, alternating their order by case and repeat. An `improve` run also measures the starting version before the first proposal. These measurements count against the budget.

Under the default rule, require complete development grades, no loss on any case or individual check, and a strict gain on at least one `select` result (any development result if there is no selection split). A previously passing check becoming false or missing counts as a loss even if both case totals are failures. Semantic rubrics give one binary judgment. Measure requirements separately if that judgment could hide a regression.

Check a paired win against the result that established the current version as well. For the starting version, use its initial measurement or the first supplied comparison. For a later incumbent, use the rows that won its selection. If the candidate loses a recorded pass or only recovers a prior selection score, the experiment ends `inconclusive` with the reason. A change in the control alone does not block a genuine gain. Each attempt records the fresh control in `baselineRows` and the candidate hash points to its graded rows. Nested control rows reference the inner experiment.

A tie in the pair retains the incumbent. Confirmation compares the selected candidate with the starting version and can veto adoption. Tied failures on confirmation cannot establish correctness. The rule supports a local decision only. Automatic cost-only adoption is unavailable.

All generator actions, including `stop` and `evaluation-invalid`, must match the reserved output schema. Supply `action`, `parent`, `hypothesis` and `edits`. For `stop`, use a parent hash from the supplied history and an empty edit list. This ends the search. The controller selects the version from the measured results.

An invalid proposal and its error are available to the next attempt within the original allowance. Exhausting all attempts with invalid responses is inconclusive. A runtime failure, unsupported result, invalid grade or incomplete nested task also prevents adoption, even on an exploration case. Remaining target and judge calls stop by default. The ledger keeps completed outputs, failures and skipped deferred grades. An ordinary graded failure remains usable evidence. The frozen `diagnosticContinuation` reason permits additional observations within its limits. Extra observations cannot repair a missing required result. Resume reuses completed work and the terminal decision.

### Shortening a bundle without changing answers

When the goal explicitly requires shorter source with identical responses, set `"sourceReductionPercent": 40` before the first trial to require a reduction of at least 40%. This option applies to standalone `cases` in `compare` or `improve`. It cannot be combined with `comparison` or nested method evaluation. Check `callPlan.sourceReduction` in `validate` to confirm the runner recognized the objective.

The runner sums Unicode code points across every declared target file, including whitespace. A 533-character starting bundle has a 319-character limit at 40%. Each qualifying candidate must meet that original limit, be shorter than the current incumbent and keep each originally nonblank file nonblank. Include all relevant files so moving instructions does not hide their cost. The `max-chars` check still measures a task response.

Both versions must pass every case and check. Exact response text must agree across the fresh pair and the recorded incumbent for each case and repetition. Even a whitespace difference fails this requirement. Confirmation, when declared, must also pass and match the starting version. Incomplete evidence or an inadequate control cannot establish preservation. This rule suits stable outputs. It cannot establish equivalence on untested inputs, token savings or latency improvements.

`status` reports `sourceReduction` with the requested percentage, starting length, limit and selected length. Each paired decision records the incumbent and candidate lengths. Changing the threshold starts a separate experiment. A retrospective check on recorded outputs cannot authorize applying a previous tie.

### Optional comparative quality

Read [measurement](measurement.md) before choosing this path. A comparison requires a concrete `rubric`, explicit `policy` (`review` or `sign-test`), `minEffect` in `(0, 1]`, optional `alpha` in `(0, 1)` (default `0.05`), and `calibration`. Each calibration pair contains `input`, `a`, `b`, `winner` and a nonempty `labelSource` describing the independent origin of its expected judgment. Include a known preference (`A` or `B`), a valid `tie`, and `both_bad`. `uncertain` is also a supported judgment.

Calibration uses up to two calls with the same outputs in opposite orders; actual pairs require both calls. Each calibration judgment is normalized back to the original order and compared to its known label immediately. A mismatch stops calibration as `evaluation-invalid`, retaining that judgment without dispatching a later ordering or sample. Expected labels are never supplied to the judge. The judge sees task, rubric, A and B, without version identities. Verdicts must contain exactly `winner` and nonempty `evidence`. For actual pairs, after reversing the second label, disagreement is unstable; malformed responses, uncertainty and incomplete pairs cannot establish a gain. Judgment reasons, presentation order and trial references remain recorded. Swapping order detects some bias, but agreement does not establish correctness or independence of judges.

Absolute checks or rubrics remain mandatory. If a candidate fails them, the runner rejects that candidate and skips preference grading. A comparative loss on any development case or repeat also vetoes that candidate, including on exploration cases. Comparative gains can distinguish two versions that both meet all required conditions.

A missing or unusable judgment, including `both_bad`, makes the comparison `inconclusive` even after a loss or an earlier candidate's win. Inspect `reason` and the attempt in `record.json`. The summary gives no effect or p-value for a partial comparison. A completed selection split cannot compensate for an interrupted exploration judgment.

`review` preserves evidence without automatically accepting a preference winner. Positive differences end inconclusive for a separately recorded review; ties retain the current version. No approval or review overrides an invalid grader or a missing required result. The CLI `apply` command accepts only automatically accepted records; do not rewrite an inconclusive record to apply it.

`sign-test` averages repetitions within each case, then cases within each related group. All groups carry equal weight. The reported `effect` is the mean of the group preferences (`B = 1`, `A = -1`, tie `= 0`). It measures the direction and frequency of preferences. A value of 0.2 does not imply a 20% increase in task quality. The exact one-sided sign test counts positive and negative groups and excludes tied groups from the tail probability.

Acceptance requires no observed regression, `effect >= minEffect` and `pValue <= alpha / plannedLooks`. The runner counts all declared candidate attempts plus one look if confirmation is present. Unused attempts leave the threshold unchanged. The report preserves the group effects and threshold.

The test assumes independent groups and exchangeable directions under the null. It supplies no confidence interval for effect magnitude. Grouping and a multiple-look allowance do not repair arbitrary adaptive reuse or a biased judge. For `improve` or multiple supplied candidates with this policy, unused confirmation groups are required. Development evidence guides selection; the selected version must also meet the comparative threshold against the starting version on confirmation. Confirmation disagreement, inadequate quality or a tie prevents adoption. A single fixed supplied comparison may omit confirmation, with claims restricted to its declared comparison. The shared host still cannot establish protected held-out generalization.

Calibration and both presentation orders count toward `callPlan` and the shared budget. Comparison judgments run individually. Resume reuses identical completed judgments under the original policy, examples and thresholds. Later proposals see preference reasons from exploration only. The controller withholds selection artifacts and confirmation judgments from those examples.

Read `outcome` for the adoption decision. The `comparison` summary reports confirmation when performed, the winning comparison on acceptance, or the last comparison when that explains retention or an inconclusive result. A later interruption cannot promote an earlier win. Inspect individual attempts in `record.json` for the full history.

## Comparing improvement methods

For `tasks`, give each entry a unique string `id` matching `^[a-z0-9-]+$`, a `group`, a `split` and an `experiment`. Each inner experiment uses `improve` with ordinary target cases. The outer target bundle serves as its improvement method. Supply an outer `method` as well when asking H0 to generate H1.

The runner supports one nested level. All calls share the outer budget, which caps each inner allowance. Nested runtime settings must match the outer settings. The adapter uses the same model throughout the comparison.

Each method starts from the same target files. Its initial observations can still differ. The runner compares both the task scores and the targets each method selected, including the starting target when a method kept it.

- With absolute grading, the score is the increase in passing target cases from that method's own starting observation. To win, a method must have a larger increase **and** pass an additional final case on the same selection task and repeat. Recovering from a lower start to the same final result is a tie.
- With an inner `comparison`, the score is the accepted preference effect, or zero for a completed no-change decision. A higher effect can distinguish targets that both pass every required check. Incomplete comparisons stay incomplete.

Keep the two scales separate. A truncated inner search cannot establish improvement. The record attributes proposals, rejected candidates, target results and judgments to their roles and method versions.

Against both the fresh and recorded incumbent, preserve every task score and every passing final check by case and repeat, including checks in failing cases and tasks used only for exploration. The [selection rule](#how-a-candidate-qualifies) determines which tasks can supply a win. An outer confirmation can veto a win and allows ties. When both methods ran inner confirmation, the runner also checks the confirmed results for their selected targets. It makes no extra calls to fill one-sided confirmation gaps.

After selecting a method, use it in a new output directory on a subsequent improvement task. The runner is the fixed controller; only the declared method text is the candidate. This exercises self-application without running unprotected generated controller code. A successful synthetic test of this path establishes mechanics only, not RSI or quality transfer.

## Check the runtime before costly work

For a new or materially changed execution path, use a tiny bounded baseline/candidate experiment to check real model access, delivered bundle behavior, terminal states, available usage, and stopping. Reuse relevant checks under unchanged conditions; a separate smoke run is not required for every experiment. A valid package or CLI help output does not establish these capabilities. Do not build an experiment around unavailable guarantees.

Budget the requested outcome, including calibration, baseline, generation, paired checks and confirmation where applicable. Host handoff and complete input reading consume elapsed time as well. Do not treat a successful baseline as a completed improvement run when its final decision is still pending. If a correction starts a new contract, retain the previous attempts and account for them explicitly; decide a feasible remaining scope before dispatch instead of relying on an artificially short final call. The frozen limits still apply once a run starts.

The optional CLI adapter uses the documented [Codex non-interactive interface](https://developers.openai.com/codex/noninteractive). If authentication or TLS validation fails, identify which process and environment cannot authenticate before requesting another login. Use the host path where it already provides the required execution, or launch the CLI experiment from the user's authenticated terminal. For CLI-specific setup, keep certificate verification enabled; an existing trusted CA bundle can be supplied through the documented [custom CA setting](https://learn.chatgpt.com/docs/auth#custom-ca-bundles). Do not copy credentials into experiment files or change authentication as a side effect of evaluation.

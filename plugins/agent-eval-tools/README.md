# Agent Eval Tools

Use [`agent-improve`](skills/agent-improve/SKILL.md) to evaluate a skill or plugin, compare versions, or search for a better version within a budget. The same skill can [test changes to its own improvement method](#improving-the-method-itself). This experimental Agent Plugins v1 package includes a Node.js runner for text experiments.

## When to use it

- Diagnose a recurring failure and check that the repair preserves working behavior.
- Test whether simplifying instructions preserves quality.
- Explore a capability goal even when no failure log exists.
- Remeasure a skill after a model change.
- Use retained evidence to compare a new improvement method with the current one.

Before comparing versions, define the gain that would justify a change and the behavior both versions must preserve. For a skill that produces prompts or procedures, use the generated artifact on representative tasks and check the results. Keep the current version when the evidence for the intended gain is inconclusive.

You can ask for a comparison alone.

> Compare the current skill with the shorter draft. Does the draft ask fewer unnecessary questions while still asking for missing information that changes the answer? Report the evidence and leave both files unchanged.

Ordinary edits and design reviews can stay with the relevant authoring skills, including `skill-creator` for Codex skills. During an experiment, available design skills can help build candidates. Reuse checks that cover the same candidate and conditions, and complete applicable structural and package checks before adoption. These integrations are optional. See [authoring within an experiment](skills/agent-improve/references/improvement.md#authoring-within-an-experiment).

Targets can come from any domain. Use the domain references, expertise and verification tools appropriate to the claim. The [measurement guide](skills/agent-improve/references/measurement.md) explains how to select evidence and reuse an existing harness, including for cooperating plugin components.

## Improving the method itself

In an ordinary experiment, `agent-improve` keeps its own method fixed. If you find a useful lesson, retain the observation and a reference to the evidence. A note does not change active instructions or start another experiment.

For [self-application](skills/agent-improve/references/improvement.md#self-application), give the skill a separate goal, scope and budget. For example, if earlier repairs repeatedly broke existing behavior, ask it to test a different way of choosing regression checks.

- **Within the experiment**, the current method proposes a change to a copy of itself. Give both methods the same starting skills, goals, evidence and budgets. Compare the behavior of the skills they produce. In the bundled runner, each method can propose text edits or stop the search. The controller keeps the test cases, grading rules and trial allocation fixed.
- **Across experiments**, you or a surrounding workflow decide which observations warrant another run, when to start it and how much to spend overall. The plugin provides no background scheduler. After adoption, verify which version runs on a fresh task.

To investigate recursive self-improvement (RSI), test whether the revised method can produce better successors. Give both methods the same copy to revise, then compare what their successors achieve on unused improvement tasks. A single successful repair leaves that question open.

## Included implementation

The Node.js runner snapshots declared text bundles, calibrates graders, records trials, compares candidates and supports bounded proposals. Use it for baseline checks, supplied comparisons or improvement tasks. An experiment never edits source, installs a skill or publishes a package.

Choose the [execution route](skills/agent-improve/references/measurement.md#choose-the-execution-route) that can observe the outcome.

- For code, rendered files or live workflow effects, use project checks or a bounded comparison coordinated by the parent. Those checks keep their own records.
- For text tasks, the [host adapter](skills/agent-improve/references/host-execution.md) uses a fresh subagent for each reserved request. The parent dispatches workers and handles deadlines. The runner binds responses to requests and grades them. Settings are inherited and unreported usage stays unknown.
- For standalone text experiments, the optional Codex CLI adapter requires an authenticated CLI.

Both adapters provide the skill text explicitly. They cannot establish natural skill discovery, live tool behavior, protected isolation, safe execution of generated helpers or the actual backend model version. Validation estimates requests for ordinary cases. Each host worker may use several internal calls, so a request limit does not guarantee a token or spending limit.

Use deterministic checks for observable requirements. Semantic judges grade individually by default. Optional `judgeBatchSize` groups judgments while keeping target trials separate. Check for item interactions and grader errors before relying on batching. Repeated judgments test agreement on the same output. Optional comparative grading evaluates adequate answers in both orders and retains ties and uncertainty. See the [runtime contract](skills/agent-improve/references/runtime.md) for calibration, budgets, configuration and statistical limits.

Run these checks from the plugin root with Node.js 24 or newer. The tests use synthetic responses and make no model calls.

```text
node skills/agent-improve/scripts/agent-eval.mjs --help
node --test skills/agent-improve/scripts/agent-eval.test.mjs skills/agent-improve/scripts/comparison.test.mjs
```

## Reading a result

- `needs-host-response` signals a reserved trial. Check the attached execution before dispatch. At `ready-to-resume` the response is already recorded. Resume without sending it again.
- `retain` keeps the starting version. For a baseline-only run, inspect `development.baseline` for graded and passed case repetitions. A completed call can still fail its task.
- `accept` selects a candidate. Under [the default rule](skills/agent-improve/references/runtime.md#how-a-candidate-qualifies), a fresh paired win must also preserve the recorded incumbent's passing checks and improve on its selection results. Review and source application remain separate.
- `inconclusive` leaves the comparison unresolved. Read `reason` and `stopReason` when present. An interrupted judgment can block an earlier winner, and an invalid proposal cannot count as a decision to stop. Inspect individual attempts in `record.json`.
- For `evaluation-invalid`, inspect the evaluation itself before trusting scores. An `unsupported` requirement needs an execution route that can observe it.

**When shortening instructions**, use [`sourceReductionPercent`](skills/agent-improve/references/runtime.md#shortening-a-bundle-without-changing-answers) only if responses must stay identical. For example, `40` requires the declared files to shrink by at least 40% while both versions pass every check and return the same text. The default rule still retains a tie.

**When comparing improvement methods**, the runner checks what each method ultimately delivered. With absolute grading, a method must gain more passing cases and finish ahead on the same selection task and repeat. It must also preserve every previously passing check across tasks. A lower starting observation can inflate the gain even when both methods finish at the same level. The runner checks these conditions again before applying a saved result, including an older one. See [how method scores work](skills/agent-improve/references/runtime.md#comparing-improvement-methods).

## Package structure

The package exposes one skill, `agent-improve`. The `agent-eval.mjs` command runs experiments. Target workers, generators and judges are roles within a run.

```text
agent-eval-tools/
  plugin.json
  README.md
  skills/agent-improve/
    SKILL.md                         # Entry point and reference routing
    agents/openai.yaml               # Codex UI metadata
    references/
      experiments.md                 # Comparison and evidence contract
      measurement.md                 # Evidence choice, grading and uncertainty
      improvement.md                 # Search and self-application
      runtime.md                     # Configuration and supported behavior
      host-execution.md              # Native subagent handoff
    scripts/
      agent-eval.mjs                 # Commands and orchestration
      experiment.mjs                 # Calibration, search and comparisons
      comparison.mjs                 # Optional pair judgments and decision gate
      records.mjs                    # Snapshots, budgets and recovery
      host-adapter.mjs                # Reserved requests and bound responses
      codex-adapter.mjs               # Optional standalone CLI execution
      agent-eval.test.mjs             # Synthetic controller tests
      comparison.test.mjs             # Synthetic grading and adoption tests
```

See the [runtime contract](skills/agent-improve/references/runtime.md) for supported operations. The repository's [use cases](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-eval-tools/agent-eval-tools-use-cases.md) and [development plan](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/plans/agent-eval-tools.md) cover workflows and future capabilities. Letting a candidate change how the runner generates cases, configures judges or allocates trials would require an explicit interface and independent evaluation.

## Setup

Keep the whole plugin directory together, or install the complete `skills/agent-improve/` directory as a standalone skill where the client supports it. Use an existing source/Marketplace manager when one owns the installation. Editing this source does not refresh installed copies or a running conversation. Source validation and client activation are separate checks.

The runner is self-contained and does not require the `agent` CLI, another plugin cache, an MCP server, or an external Node.js dependency. Keep raw runtime records private by default. Maintain useful, publishable evaluation definitions, reviewed behavioral evidence and rationale with the source they help maintain, following its repository's rules. In this repository, those locations are `evals/` and `docs/`; other projects keep their own evidence. These materials are optional background, not runtime dependencies. Local execution alone does not make a task response confidential, and a public task does not make its entire runtime record suitable for publication.

Choose an explicit evidence location outside a Git working tree for each experiment. The runner creates the specified directory and missing parents with restrictive POSIX modes, refuses shared POSIX output roots without changing them, and does not choose a default home-directory location. It does not verify Windows ACL privacy. Keep later-use evidence separate from disposable transfer files and selective maintenance notes. The [retention contract](skills/agent-improve/references/runtime.md#retained-evidence-and-temporary-work) explains receipt checks, verified archival copies and reading old results without rerunning them.

## Design sources

This package is independently implemented. The following sources informed the design; their skill text, code and templates are not incorporated:

- [Anthropic: Automating eval design and hillclimbing](https://claude.dev/blog/automating-eval-design-and-hillclimbing/) — executable evaluation, diagnosis and iterative comparisons.
- [OpenAI: Iterating development workflows with Codex](https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex) — evidence from work, selective retention and fresh-context checks.
- [OpenAI: Build an Agent Improvement Loop with Traces, Evals, and Codex](https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop) — connecting observed behavior and domain feedback to reusable evaluations and harness changes.
- [OpenAI: Testing Agent Skills Systematically with Evals](https://developers.openai.com/blog/eval-skills) — observing selection, execution and artifacts, with checks matched to the claim.
- [OpenAI: Rethinking skills and prompts for GPT-6 Astra](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra) — task-scoped instructions and testing whether scaffolding remains useful.
- [OpenAI: GPT-6.3 Astra system card](https://deploymentsafety.openai.com/gpt-6-3-astra/held-out-evaluations) — tracking known failures separately from testing generalization.
- [Anthropic: Building strong safety evaluations](https://www.anthropic.com/research/building-strong-safety-evaluations) — checking reference solutions and preserving individual requirements.
- [Google Research: Verifiable Social Reasoning for LLM Assistants](https://research.google/blog/verifiable-social-reasoning-for-llm-assistants/) — separating the evidence available to the assistant from the underlying state used to judge it.
- [STOP](https://arxiv.org/abs/2310.02304v3) and [Hyperagents](https://arxiv.org/abs/2603.19461v1) — self-application, mutable improvement methods, and evaluating downstream improvement.
- [Waiting for Gödel](https://arxiv.org/abs/2612.06167v1) and [Improving the Improver](https://arxiv.org/abs/2612.14010v2) — comparing generations as editors of the same target under matched conditions.
- [RSI-Compass](https://arxiv.org/abs/2612.18769v1) and [RSIBench](https://arxiv.org/abs/2612.41450v1) — testing a second round of improvement, transfer across tasks and sensitivity to baseline measurements.
- [Inspect scorers](https://inspect.aisi.org.uk/scorers.html), [metrics](https://inspect.aisi.org.uk/metrics.html) and [scoring workflow](https://inspect.aisi.org.uk/scoring-workflow.html) — task-appropriate evidence, grouped observations and reusing outputs for grader work.
- [Judging the Judges](https://arxiv.org/abs/2406.07791v9) — task-dependent position bias and the distinction between repetition stability and order consistency.
- [GEPA](https://arxiv.org/abs/2507.19457v2) — learning from execution feedback and retaining alternative candidate lineages.
- [Google Research: Scaling agent systems](https://research.google/blog/towards-a-science-of-scaling-agent-systems-when-and-why-agent-systems-work/) and [ReasoningBank](https://research.google/blog/reasoningbank-enabling-agents-to-learn-from-experience/) — task-dependent coordination and testing the value and total cost of retained knowledge.
- [Anthropic: What a task costs](https://claude.dev/blog/what-a-task-costs-on-opus-5-5/) and [Spending your effort](https://claude.dev/blog/spending-your-effort/) — comparing completion cost and effort policies without assuming fewer calls or a fixed setting is always better.
- [pstack: Eval playbook](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/eval.md) — task-facing context, blinded comparisons and observable evidence of skill use.

The [research note](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-eval-tools/agent-rsi-research.md) discusses attribution and limitations; the [measurement review](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-eval-tools/measurement-review.md) records later source comparisons and their scope. These sources do not establish that this implementation achieves RSI.

## Compatibility and recovery

### Upgrading from 0.3.0 to 0.3.1

Version 0.3.1 fixes a false win when [comparing improvement methods](#reading-a-result). Suppose the current method goes from 2 to 3 passing cases and the candidate goes from 0 to 2. The candidate gains more cases but finishes behind. Under absolute grading, the runner now keeps the current method in this example.

`status` still shows the original decision. A new `apply` rechecks the final results even for older experiments. If the evidence is incomplete or fails the new checks, rerun the comparison before adopting the change. You can still roll back a matching earlier application.

### Pending requests and saved experiments

Finish pending requests with the controller that created them. Start new experiments in fresh directories. Since 0.3.0, requests have experiment-specific IDs and the runner stores each receipt with its reservation. Submit a bound response once with `receive` or `run --response`. If a command fails, check `status` before retrying. A missing input or request file leaves the reservation and any received response in place. Follow the [host instructions](skills/agent-improve/references/host-execution.md#deliver-one-reserved-request) to resume the existing execution.

Before any new `apply`, the runner [rechecks the saved evidence](skills/agent-improve/references/runtime.md#commands) for lost gains, incomplete comparisons, contradictory stopping decisions and missing confirmation. Experiments started with 0.3.0 or later also include a hash of the completed evidence. Application and rollback verify the selected files against the accepted candidate and recorded hashes. Rollback checks the source and versions in the application receipt.

`json-equals` treats numeric `-0` and `0` as equal, including inside arrays and objects. The runner checks numeric limits on the value selected by each JSON pointer. For experiments that need to distinguish signed zeros, choose a grader that preserves that distinction. [Grading configuration](skills/agent-improve/references/runtime.md#experiment-configuration)

The runner saves a `restoring` record before rollback changes source files. If rollback is interrupted, inspect the saved record and the source before retrying. On Windows, publishing a JSON record can retry a transient `EPERM` or `EBUSY` up to five times, with 310 ms of total scheduled waiting. These file retries preserve the previous record, keep permissions intact and do not repeat model calls. Persistent errors stop the operation. [Application and rollback commands](skills/agent-improve/references/runtime.md#commands)

When reusing an older experiment configuration, check whether it relies on continuing after an incomplete phase. Collecting the remaining observations requires a diagnostic reason declared before execution. Partial results cannot authorize adoption. [Continuation rules](skills/agent-improve/references/runtime.md#experiment-configuration)

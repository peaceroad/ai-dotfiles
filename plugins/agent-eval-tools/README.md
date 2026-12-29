# Agent Eval Tools

An experimental Agent Plugins v1 package for evaluating and improving agent skills and plugins across their subject areas. Its single entry point, [`agent-improve`](skills/agent-improve/SKILL.md), covers evaluation, comparisons, bounded improvement search, and applying that process to the improvement method itself.

## When to use it

- Diagnose a recurring skill failure and compare a repair with preservation cases.
- Test whether simplifying instructions preserves quality.
- Explore a capability goal even when no failure log exists.
- Remeasure a skill after a model change.
- Use retained evidence to compare a new improvement method with the current one.

Before comparing versions, define the gain that would justify a change and the behavior both versions must preserve. For a skill that produces prompts or procedures, use the generated artifact on representative tasks and check the results. Keep the current version when the evidence for the intended gain is inconclusive.

Ordinary edits and design reviews can continue with existing design skills. This package adds experiment execution and evidence; it does not require a separate design plugin. Useful observations are retained selectively, and self-improvement is a separately scoped run rather than mandatory overhead after every task.

For Codex skills, `skill-creator` remains the authoring workflow, including instruction quality and validation appropriate to the change. Use `agent-improve` when the decision needs measured evaluation, version comparison, or bounded improvement search. During an experiment, available authoring skills can help construct candidates; structural and package checks still apply before adoption. Reuse checks that cover the same candidate and conditions instead of running parallel validation workflows. These are optional integrations, not dependencies on Codex's built-in skills or a requirement to evaluate every skill edit. See [authoring within an experiment](skills/agent-improve/references/improvement.md#authoring-within-an-experiment) for the role and trial boundaries.

The subject area of the target skill or plugin is unrestricted. The target supplies its purpose and domain requirements; this method organizes the experiment and checks whether the evidence supports an improvement. Domain references, expertise and verification tools remain necessary where the claim requires them. The [measurement guide](skills/agent-improve/references/measurement.md) gives illustrative evidence choices and explains how to reuse a suitable harness, including for cooperating plugin components. Intended breadth is distinct from the bundled text runner's supported execution capabilities.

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

**When comparing improvement methods**, the runner checks what each method ultimately delivered. With absolute grading, a method must gain more passing cases and finish ahead on the same selection task and repeat. It must also preserve every previously passing check across tasks. A lower starting observation can inflate the gain even when both methods finish at the same level. The runner checks these conditions again before applying a saved result, including an older one. See [how method scores work](skills/agent-improve/references/runtime.md#comparing-improvement-methods).

## Package structure

There is one public skill, `agent-improve`. Evaluation, ordinary skill improvement and self-application are uses of that same entry point. The `agent-eval.mjs` command is its runner, not a second skill.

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

In an ordinary improvement experiment, a frozen method proposes and compares changes to a target skill. In self-application, the target is a copy of the improvement method; the executing version stays frozen while its successor is compared on downstream improvement tasks. Target workers, generators and judges are runtime roles, not separately installed skills.

The current automated method comparison measures text proposals and stopping decisions under a fixed controller. Case generation, judge configuration and trial allocation are not candidate-controlled runtime actions in this implementation. Extending those abilities requires an explicit interface and an outer evaluation, not just a rewritten method file. Consult the runtime contract for supported execution, and the repository plan for future scope.

This README owns the current package map and setup guidance. The skill and its references own execution instructions. Repository notes explain the design and use cases; the plan owns future work and completion criteria. Those documents link to the implementation contracts instead of maintaining parallel command or configuration specifications.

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

**Upgrading to 0.3.0.** Finish pending requests with the controller that created them. Start new experiments in fresh directories. Requests now have experiment-specific IDs, and the runner stores each receipt with its reservation. Submit a bound response once with `receive` or `run --response`. If a command fails, check `status` before retrying. A missing input or request file leaves the reservation and any received response in place. Follow the [host instructions](skills/agent-improve/references/host-execution.md#deliver-one-reserved-request) to resume the existing execution.

Use `status` to inspect the recorded outcome. Before any new `apply`, the runner [rechecks the saved evidence](skills/agent-improve/references/runtime.md#commands) for lost gains, incomplete comparisons, contradictory stopping decisions and missing confirmation. Records created by 0.3.0 also include a hash of the completed evidence. If a required check fails, the recorded decision stays intact. Remeasure before adopting that change.

Application and rollback verify the selected files against the accepted candidate and recorded hashes. You can restore a matching earlier application even if a new comparison would be required to adopt it today. Rollback checks the source and versions in the application receipt.

`json-equals` treats numeric `-0` and `0` as equal, including inside arrays and objects. The runner checks numeric limits on the value selected by each JSON pointer. For experiments that need to distinguish signed zeros, choose a grader that preserves that distinction. [Grading configuration](skills/agent-improve/references/runtime.md#experiment-configuration)

The runner saves a `restoring` record before rollback changes source files. If rollback is interrupted, inspect the saved record and the source before retrying. On Windows, publishing a JSON record can retry a transient `EPERM` or `EBUSY` up to five times, with 310 ms of total scheduled waiting. These file retries preserve the previous record, keep permissions intact and do not repeat model calls. Persistent errors stop the operation. [Application and rollback commands](skills/agent-improve/references/runtime.md#commands)

When reusing an older experiment configuration, check whether it relies on continuing after an incomplete phase. Collecting the remaining observations requires a diagnostic reason declared before execution. Partial results cannot authorize adoption. [Continuation rules](skills/agent-improve/references/runtime.md#experiment-configuration)

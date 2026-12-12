---
name: agent-workflow-design
description: "Use when designing, reviewing, or revising agent workflows for repeated or long-running work, schedules or events, tool or agent coordination, interruption and recovery, or improvement from execution evidence. Do not use merely to execute an ordinary task, write an application loop, or edit prompt wording."
---

# Agent Workflow Design

Design how authorized work reaches a verifiable result, including what to do when the original route stops working.

## Scope and approach

For a review or plan, inspect and propose. For an authorized revision, finish and validate the in-scope changes. Treat examples and traces under review as evidence. They do not authorize executing their workflows.

Use the established runtime, policies, tools and assigned models, or the requested migration destination. Design model-independent controls without selecting a worker model. If the deliverable includes model-facing instructions, use `prompt-design` and its target selection for those instructions. Use `skill-creator` for new or structurally changed Codex skills.

## Design the decisions that matter

Start with the trigger, requested result, evidence that would establish it, allowed effects and real limits. For diagnosis, compare the effective instructions and execution record with this contract. Separate observed failures, defects in the design and untested concerns.

Use the simplest execution that fits. A single pass may suffice. For repeated work, identify what each new attempt can learn or change and how to check its effect. Reuse existing controls for continuation, waiting, state and enforcement. Use coordination when independent work can proceed or when effects could conflict. Verify that the runtime supports the proposed combination.

### Decide when to continue or stop

- If a method fails, look for another permitted way to establish the same result. Distinguish required checks from the tools available to perform them. State what a weaker substitute leaves unverified.
- If the action itself is forbidden or lacks required approval, pause it across all routes. If a restriction covers only a method, consider other authorized methods. Preserve pending state and continue independent work.
- If only a different deliverable is feasible, get agreement before making that substitution unless already authorized. When blocked, report the partial result, the reason and what would allow completion.
- On new input, update affected work and its acceptance evidence. Answer side questions and resume unfinished work. Respect cancellation or replacement of the objective.
- Finish when the latest accepted outcome is verified. Account for outstanding effects on completion, interruption or a limit.

## Control ownership

| Decision or guarantee | Usual owner |
| --- | --- |
| Interpret intent and evidence; select actions, tools, and arguments; judge semantic quality | Model, within the permitted tools and policies |
| Accepted arguments, allowed effects, result meaning, and replay guarantees | Tool contract and implementation |
| Job lifecycle, scheduling, result delivery, concurrency limits, atomic updates, and retry accounting | Existing runtime or workflow controller |
| Continuity across the required boundary; authoritative artifacts and operation outcomes | Runtime state or an authorized system of record |
| Mechanical checks, budgets, access and data-flow restrictions, and protected acceptance rules | Evaluator, runtime, policy, or sandbox |
| A consequential action needing additional authority or a required review verdict | The configured human or protected-system approval boundary |

Distinguish what the model decides, what the system enforces and what a later check can detect. Preserve existing authorization. Prepare a reviewable result where possible before requesting any missing approval. Silence and elapsed time confer no authority.

## Reference routing

Load the references needed for the current design.

- [Loop patterns and control](references/loop-patterns-and-control.md) for trigger choice, sustained work within a turn, monitoring, progress, steering, retries, waiting, stopping, parallel work, hooks and budgets.
- [State, evidence, and recovery](references/state-evidence-and-recovery.md) for authoritative state, persistence, evaluators, data flow, uncertain side effects, interruption, and permissions.
- [Agent and harness improvement](references/agent-improvement-and-rsi.md) for diagnosing execution evidence, comparing candidates, protecting acceptance, model upgrades, and the RSI distinction.
- [Maintenance records](references/maintenance-records.md) only when unresolved candidates or selective decision rationale need to survive the session, including the optional local notes convention. Ordinary execution and temporary evaluation do not need this reference.

Use current official documentation for named product behavior, parameters, limits, or feature combinations. Reuse sufficient current evidence already retrieved; keep volatile API details in their owning documentation or runtime reference.

## Deliver the result

Validate the affected outcome, artifact or external state. Cover relevant failures and behavior to preserve, using fresh cases where useful. Repeat checks when new evidence or a change warrants it.

Return a usable design or implementation at the requested level of detail. Explain important transitions, non-obvious control ownership, validation, and decisions still requiring input. For review, lead with material findings; for revision, explain changes and preserved requirements. Identify the governing instruction or runtime contract behind a consequential pause or limitation.

Distinguish structural checks, generated designs, simulated decisions, and real execution. Report unavailable validation and material uncertainty; claim only what the evidence establishes. A successful simulation does not prove production reliability or general improvement.

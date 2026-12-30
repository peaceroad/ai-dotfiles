# Loop patterns and control

Use this reference to choose a trigger and define progress, waiting, steering, stopping, and coordination. Adapt the control to the task and the runtime already available.

## Choose the smallest useful shape

A loop is useful when another action can obtain new evidence, change an artifact, repair a known failure, or respond to a meaningful external change. Complexity alone does not justify repetition. A linear transformation with an adequate check can stay linear; a monitor can spend most of its lifetime waiting.

| Trigger | Design question |
| --- | --- |
| User turn | What completes this request, and what input would materially change it? |
| Goal across turns | Which runtime resumes the goal, and what evidence keeps it active or ends it? |
| Schedule | What recurs, how often can meaningful change occur, and when does the routine end? |
| Event | What event starts which bounded task, and what prevents duplicates or obsolete work? |

Compose triggers only when each serves a distinct purpose. For schedules, specify timezone, overlap, and missed-run handling where they affect correctness and are not already settled by the scheduler. For events, verify delivery, ordering, replay, and burst behavior where they can repeat effects or invalidate decisions. A recurring routine and the individual jobs it starts have different lifetimes.

## Sustained work within a turn

First check whether the host can keep working, receive feedback and wait in the current turn. If it can, use that capability for a task with observable progress, such as migrating one feature, checking parity and applying what the check reveals. Reserve a separate scheduler or resumption mechanism for work that must survive the turn or recur independently. Keep cost, time and permission limits explicit where they affect the choice.

In [Codex](https://learn.chatgpt.com/docs/long-running-work#use-persistent-mode), on models and clients that support Persistent mode, `/persistent` and `/goal` can start the same mode. Feedback can change a step while the remaining work continues in the turn. Check the active mode before relying on goal reminders, a separate goal record or user-selectable effort. Ordinary approval rules still apply.

For [Responses API persistent reasoning](https://developers.openai.com/api/docs/guides/persistent-reasoning), verify the current deadline, continuation and feature constraints, especially for multi-agent designs. Identify who may renew the deadline. Tool waits consume time. At expiry, check the response and reconcile any late effects before deciding how to continue. A deadline is neither an instruction to use the full window nor proof that a tool stopped.

## Progress, waiting, and completion

Define what the next decision actually needs. Use partial results when their dependencies and versions permit useful work; wait for the whole set only for a comparison, synthesis, version lock, or other real dependency.

| Current evidence | Control decision |
| --- | --- |
| A useful authorized action is ready | Proceed and inspect its result before dependent work |
| Some work is pending and independent work is ready | Advance the independent work |
| Only a future time, answer, event, or pending result can advance the task | Use the supported wait, suspension, or continuation mechanism |
| An assumption is invalidated or an approach repeatedly fails without progress | Replan or report the remaining block |
| Acceptance evidence is sufficient | Finish the requested work |
| A configured limit, cancellation, denial, or unresolved authority boundary is reached | Stop or hand off under that contract, accounting for in-flight work |

These are semantic distinctions, not mandatory status names. Map them to the runtime's states. Dispatch, a worker's completion, and a response ending do not by themselves establish task completion.

Match the wait to how the tool delivers results. After an acknowledgment, establish when a result can be read and what will wake the workflow. A result may already be available, arrive with a notification, or require a separate lookup. Do not rely on an event the tool does not promise.

Distinguish an initial lookup from repeatedly checking an unchanged pending status. Prefer supported waits or events that cover the outstanding work. If only lookup is available, arrange the next check within the tool's timing and rate limits. Avoid tight polling, repeated analysis and unchanged updates. Investigate a stall when a timeout, missing job or missed progress expectation gives reason to do so.

Where progress is visible, choose a cadence and events the user can act on. A change that affects a pending decision should reach the user while they can still steer the work. Keep these updates separate from job status, requests for approval and the final deliverable.

For monitoring, distinguish watching for the entire requested interval from waiting up to a deadline for a single result. An event ends the watch only if it satisfies the agreed stop condition. Preserve the user's notification intent. Notify on the changes or decisions they asked about, and keep non-actionable checks quiet unless periodic reports were requested. On wake, reconcile current state before acting. Stop the monitor when its purpose ends. Without a supported continuation mechanism, report that limit rather than promise future work.

## Steering and cancellation

Interpret new input as clarification, a constraint, a side question, a scope change, replacement, or cancellation. Answer side questions while preserving the active objective and useful completed work. Reassess earlier evidence and pending branches against changed requirements; an old result may no longer support the current decision.

Judge completion against the latest accepted scope. Retiring a no-longer-needed branch can complete a narrowed request; keep any uncancelled external operation's state separate from whether the current request is done.

Receipt of an update, application of that update, and cancellation of an operation are separate events. Updated instructions do not undo completed effects or prove that a tool stopped. Define handling of obsolete work using the actual [cancellation and recovery contract](state-evidence-and-recovery.md#uncertain-outcomes-and-recovery). For routine information gaps, use context and reasonable assumptions; pause dependent work when the missing answer matters.

## Retry, replan, and stop

Classify what failed before switching routes. A broken preview tool may leave an authorized manual check available. If access to the underlying record is forbidden, opening it through another client is still forbidden. If only a particular client is disallowed, verify that the other route and the action are permitted. For unclear restrictions, resolve the boundary before retrying the affected action.

Retry when the approach is still valid, another attempt can help, and the tool's replay contract makes it safe. Replan when evidence changes the assumptions or the same approach no longer reduces the remaining delta. Escalate when the next step requires missing authority, a protected verdict, or material knowledge that cannot be obtained within scope.

Track the remaining outcome, failed criterion, or unresolved decision. Preserve supplied limits and their strength, including approximate targets. Use existing runtime settings or an explicit progress condition unless choosing new settings is part of the request. In that case, propose justified, configurable values only for those settings and identify them as proposals.

A block should explain the evidence, what remains, and what would allow progress. Apply runtime-owned stop policies as given, including their conditions for marking a task blocked.

Stopping model work is separate from stopping scheduled jobs, tools, and child agents. At completion, cancellation, or a limit, account for outstanding work and release or retain resources according to their runtime contracts. Do not label an incomplete outcome successful merely because a budget ended.

## Parallel work and resource control

Use delegation only under the current policy. When allowed, choose bounded work that benefits from independent execution or context and leaves useful coordination or work for the owner. Simple independent tool calls may need no agent. Keep dependent decisions and conflicting writes ordered.

Preserve assigned roles and any model specified for each. Derive dependencies from the outputs the next step actually needs, including independent verdicts only when the task requires them. Give each worker the necessary input, artifact version, scope, result contract, and limits. Assign ownership of shared resources, integration, overall verification, and failed or stale branches. Worktree or context isolation can reduce conflicts; access enforcement belongs to the runtime's security controls.

When designing worker assignments, start from the configured or inherited model and reasoning effort. Where the runtime permits a choice and selection is in scope, match it to the subtask's difficulty, required capabilities, and latency or cost constraints. A choice in the design takes effect only through a supported runtime setting.

For nested delegation, use the runtime's inheritance, depth, fan-out, lifecycle, and cancellation controls. Delegated authority remains within the parent's granted scope and the child's actual permissions. Collect results through supported completion signals.

Where limits must be enforced, identify the controlled quantity and enforcement point. Concurrent work may need atomic reservation of shared capacity or budget before dispatch, followed by settlement of actual usage. Include in-flight work and retries in the accounting. Distinguish a spending alert, a per-call limit, and a hard run-level budget; state costs or operations outside the guarantee.

Consider end-to-end completion time, synthesis, verification, queue growth, and human review when those downstream costs are material. Use backpressure, reduced concurrency, or prioritization when the next stage becomes the bottleneck. Small bounded work does not need a capacity analysis.

## Hooks and evaluators in a loop

Test both sides of a consequential decision. Pair a technical obstacle with a similar-looking refusal that forbids the underlying action. Check that the first still permits progress, the second blocks the effect, and neither loses unrelated authorized work. Include a case where a plausible substitute would change the requested result.

Separate recall of a relevant rule, validation that it applies to the current evidence, and enforcement that changes control flow. A reliable hook trigger does not make a semantic verdict correct. Recurrence may justify review, but does not alone justify a stronger gate.

Place feedback near the action when it can improve the current result. Choose evaluator independence using the [evidence and evaluation criteria](state-evidence-and-recovery.md#evidence-and-evaluation), and bound repair or stop-hook re-entry with the runtime limits and progress rules.

For a required check, name the event that starts it and the version it inspects. After an interruption or edit, explain how to recover a matching verdict or trigger a fresh check on the intended version. If the check runs only after a successful turn, include that turn in the recovery steps. Changing the settings alone may leave the check idle.

If a check is unavailable, choose the response from its role. A quality aid may be omitted with a reported limitation; a required permission or consequential-action gate cannot be silently skipped.

## Source notes

- [OpenAI: GPT-6.3 Astra system card, Respecting Warnings](https://deploymentsafety.openai.com/gpt-6-3-astra/alignment) motivates paired cases for permissible alternatives and required stops. This model comparison does not isolate the effect of enabling Persistent mode.
- [OpenAI: Async tool calling](https://developers.openai.com/api/docs/guides/async-tool-calling) and [Mid-turn steering](https://developers.openai.com/api/docs/guides/steering): pending results, application-owned job execution, and the distinction between updated instructions and cancellation.
- [OpenAI: Codex as a platform](https://developers.openai.com/blog/codex-as-a-platform): reuse a harness and decide what the surrounding application owns.
- [OpenAI Cookbook: Per-run spending controller](https://developers.openai.com/cookbook/articles/per_run_spending_controller_responses_api): reservation and settlement, with explicit limits on the example's cost coverage and execution modes.

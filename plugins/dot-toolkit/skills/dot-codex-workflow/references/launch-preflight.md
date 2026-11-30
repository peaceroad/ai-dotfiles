# Preflight before assigning work to Work/Codex

Read when launching an authorized Work/Codex task or assigning additional work to an existing task. A worker starting an assigned task checks materials, environment, and scope without repeating the parent's launch procedure. Ordinary waiting, status checks, and result retrieval do not require launch preflight. Match authorized conditions to actual execution conditions for the route chosen under [roles and routes](coordination-patterns.md). This document does not provide launch capabilities or settings.

## New launch or existing work

- **New task:** Inspect the actual launch-tool contract, target environment, and supported settings, then follow the steps below from advance notice through post-acceptance reconciliation.
- **Continuing an existing task:** Do not replace it with a new task; follow [continuation and changed conditions](#continuation-and-changed-conditions).
- **Work in the current conversation:** Work that does not launch a separate task, such as editing files in the current dot's cloud, is not a new Codex launch. Do not select launch Project/model/reasoning-effort settings or claim to have changed them. Still check the normal target directory and work permissions.

Honor a user-specified local computer or saved cloud environment. Do not equate the current dot's cloud, the user's computer, and a saved cloud environment merely because they are described as "cloud" or "work in Codex." If the designated destination is unavailable, report the gap rather than switching to an unapproved environment.

## Establish launch conditions

Reconcile the existing request/valid approval with the actual tool contract for this operation. Work/Codex handoffs need matching materials, work scope, execution and return destinations, and completion criteria. Check Project, cwd, model, and similar fields only where applicable; do not impose Codex-specific settings on every Work task. The following are distinct; do not infer one from another.

| Condition | What to verify |
| --- | --- |
| Project membership | Association with the app's Project/sidebar, where selectable or verifiable. A working directory alone does not establish membership. |
| Target and directory | Repository, baseline version, and working directory (cwd). Do not choose a target solely from a folder name or Project display name. |
| Runtime | Actual launch destination and availability: local, registered remote, saved cloud, or another supported environment. |
| Model and reasoning effort | Specify only if the launch contract accepts them. Verify supported values/combinations and omission behavior. |
| Work and return scope | Authorized reading/editing/testing, completion criteria, and verified return destination. Do not duplicate what is clear from the [basic contract](handoff-and-state.md). |

Do not require model or reasoning effort in every environment. Do not invent unsupported arguments or substitute a model name in the request body for a runtime setting. If an unsupported setting is essential, state the unmet condition and available alternatives, and ask only for the needed decision. For nonessential optional settings, make their unavailability clear and proceed within permission.

Determine omission, inheritance, default sources, and precedence from that launch contract or verifiable settings. Do not assume saved settings apply to this run, or treat their existence as launch permission. For omitted settings, say, for example, "Left to defaults; effective values unverified." If explicit values were sent but effective values remain unknown, distinguish this as "Specified values sent; effective values unverified." Do not guess the source. If exact values are required, do not claim the condition satisfied while unknown.

## One advance notice and necessary clarification

For a new handoff, briefly show the launch destination, Project/cwd, model/reasoning effort or omission behavior, work scope, and return destination once in a user-readable place before launch. Do not list inapplicable fields every time. Reuse an existing presentation and agreement covering the same conditions instead of repeating explanations/questions. This describes planned or agreed conditions, not completed execution. For authorized scheduled/event runs, reuse agreed variable ranges and notification policy rather than adding identical notice or confirmation on each launch.

- **Important conditions unresolved:** Combine consequential gaps/conflicts about the initial destination, settings, or scope into one question. Offer only currently available options if choices are needed. Hold only actions that require an answer; continue independent authorized work.
- **Conditions explicit/agreed:** Launch under valid permission for the target, scope, and conditions without seeking the same approval again.
- **Selection/continuation delegated:** Choose within the explicitly allowed environments, work, and settings; present the choice and proceed. Do not expand "proceed autonomously" into unapproved environment changes, additional costs, or broader sharing.

Advance notice does not grant approval. Saved settings, a proposal, or no response to a notice cannot supply missing launch permission. This procedure does not waive runtime approvals or denials.

For example, the following uses fictional conditions. Replace them with values verified against the actual contract, and append only the necessary question if unresolved.

> Planned launch: the specified local environment. Project "Sample," cwd at the approved repository. Model and reasoning effort use the specified supported values. I will review the fixed version read-only and return results to this conversation.

## Match submitted and effective conditions

Distinguish these three stages in existing conversation/task records. Do not create a new ledger or permanent profile solely to record them.

1. **Requested, proposed, and agreed:** Conditions requested by the user, proposed by you, and authorized for execution. A proposal alone is not agreement.
2. **Submitted:** Settings actually passed to the launch tool and fields left unspecified for defaults. Distinguish them from values written only in the request body.
3. **Verified execution conditions:** Returned task information or evidence from that task's runtime. Report Project membership, cwd, model, and similar values as effective only when verified.

Launch acceptance differs from execution started. An acceptance response merely echoing submitted values does not verify effective values. Ask the recipient to first check required material/directory access and verifiable execution conditions. Leave unknown values unverified. Correlate the returned task identifier/link with the existing return destination; do not infer a model from appearance, speed, or self-identification alone.

If execution conditions differ from the agreement, assess the impact under [continuation and changed conditions](#continuation-and-changed-conditions). If only retrieving/displaying the launch result failed, use [operation recovery](operation-recovery.md#duplicates-conflicts-and-unknown-outcomes) to reconcile the original operation and whether a task exists. Do not launch a duplicate while the original task may already have been created.

## Continuation and changed conditions

Before assigning further work to an existing task, reconcile the original request/approval, target task, latest instructions, in-flight operations, and relevant environment, target version, and settings using the latest available task state. Check whether work is already complete/canceled and whether the return destination is unchanged. Reuse still-valid checks; obtain additional evidence only where changes or gaps affect the next action. Writing new-launch settings in a follow-up message alone does not change an existing runtime.

If permission for the same target, scope, and conditions remains valid, continue from unfinished work. If changed conditions stay within explicitly delegated ranges, state the necessary update and continue. If a consequential change to the environment, repository, sharing destination, permitted actions, required model, or similar condition falls outside approval, stop only affected actions and consolidate the changed points for confirmation. For changing defaults, distinguish permitted variation from violation of an exact-value agreement.

If replacement with a new task is necessary, check conditions and authorization as a new launch, and verify the old task's outcome/stoppage to prevent conflicts. Return unknown operations to [operation recovery](operation-recovery.md). Choosing a launch destination does not authorize rewriting custom rules, saved profiles, or standing settings. Handle persistent changes separately only when requested in their own right.

Keep real Project/device/account identifiers, private paths, and internal task information in authorized private handoff locations. Shared documents/public PRs should contain general decision criteria and shareable verification results, not private tool schemas/defaults or personal environment details.

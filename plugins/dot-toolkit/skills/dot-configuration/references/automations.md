# Scheduled and event-triggered task configuration

Use for requested task definition, registration, inspection, changes, or recovery. This procedure does not execute the task's business workflow or provide a scheduler. Use supported tools in the intended dot/runtime; do not substitute a local Codex automation or a separate Work/Codex task for a dot registration.

## Define the task

Use the [scheduled definition](../assets/templates/automations/scheduled.md) for time-based work and the [event definition](../assets/templates/automations/event-triggered.md) for supported incoming events. Manual work needs neither. Complete the relevant instructions below in the actual saved task. Keep subscriptions separate from polling.

### Offer related options

During initial setup or a requested addition, raise each relevant undecided option once with the other missing conditions. Use [the short questions](setup-messages.md#optional-reviews-and-sharing). Respect prior choices, including declines, deferrals and existing registrations. An unanswered option stays off without delaying the requested setup. Do not repeat offers during routine work, retries, inspection or a connection change. During a [setup review](initial-setup.md#review-an-existing-setup), include relevant options in the comparison. Ask only for outstanding details of selected changes after the reply.

- **Cloud setup:** offer [maintenance](../assets/templates/automations/cloud-maintenance.md) for the actual fixed targets and approved recovery sources. After a new branch-tracked installation, use [maintenance enrollment](#enroll-a-new-cloud-package-in-maintenance).
- **Private storage:** offer scheduled backup of the selected instruction resources. When the first user-authored standalone skill is adopted, offer coverage in an existing backup and recovery map if applicable. Never include unadopted drafts.
- **Skill authoring or evaluation:** when setting up the helpers or adopting the first user-authored skill, offer a nightly candidate review and a choice of output. Do not modify a maintenance task to run it.
- **Dot collaboration:** at GitHub or Slack partner setup, including a later addition, ask whether to share lessons with that audience. Clarify separately whether shareable skill findings are in scope. No broader audience follows from common ownership, repository access or assignment authority. Ordinary Slack use alone needs no offer.

### Schedule routine work

For new registrations propose these times in the user's timezone. Keep existing schedules and explicit choices. Include only authorized operations.

| Operation | Local time |
| --- | --- |
| Check fixed targets, then compare healthy packages in the same run | 05:00 |
| Check fixed targets without a routine comparison | 11:00, 17:00, 23:00 |
| Private backup | 23:00 after checks in the same run or without evening maintenance, 23:30 if separate from the evening check |
| Skill candidate review | 02:00 |
| Operating lessons review | 03:30 plus as needed when work wraps up |

Propose protected hours from 08:00 inclusive to 10:00 exclusive. Confirm timing and timezone with any missing conditions. Save the agreed hours and delayed-run policy in each affected definition and registration. Prefer supported scheduling constraints. Check actual local time before starting routine steps and routine notices. On a delay into protected hours, defer to the next allowed opportunity under the agreed policy. Preserve the scheduled occurrence for comparison, deduplication and retries. Do not shift the update slot, create a catch-up timer or replay a backlog. If a requested timing guarantee is unavailable, explain that limitation. Independent live requests and authorized urgent recovery continue.

For maintenance, use one registration with `UPDATE_SLOT` set to the scheduled local `HH:MM` (initially `05:00`), `every` for a dedicated daily run, or `none` for checks without a scheduled comparison. In the four-check schedule, include the comparison in the 05:00 check. Never add a second 05:00 run for the same targets. If the runtime cannot distinguish scheduled times, propose a daily 05:00 check with comparison (`every`) and check-only runs at 11:00, 17:00 and 23:00 (`none`) when supported. Link the two registration IDs and their disjoint schedules in the existing private definitions. Verify that together they cover every agreed check and exactly one comparison. Never infer the relationship from titles or times alone. Preserve explicit version policies.

### Check inputs for nightly reviews

For either review below, name the authorized completion evidence and window. Verify that the scheduled context can read a representative finished result and, for sharing, prior deliveries across routes. Use an existing task result, issue or private Page where available. A different conversation may have no access to the original exchange. If needed and authorized, have the sender leave just a result link, verified finding and delivery status in the agreed private record at completion. Avoid raw conversations, new logging of all work or extra schedules. If access cannot be verified, report limited coverage and preserve any working completion trigger. Never count unreadable inputs as no findings.

### Configure a skill candidate review

Use the [review template](../assets/templates/automations/skill-candidate-review.md) with the scheduled definition. Resolve the permitted inputs and time window, comparison sources, private report route and output mode at setup. Offer a private draft for users who want skill creation. For a review without write permission use `recommend`. Use `draft` only when explicitly selected, with an isolated private work location and agreed tests. Remove unused fields and inapplicable procedures. Verify the saved mode and destination. Never convert an existing recommendation job into a writer by upgrading a template. A request to install a reviewed draft goes to [skills maintenance](../../dot-guidelines/references/skills-maintenance.md#adopt-a-reviewed-draft) outside the review.

### Configure operating lessons

Use the [sharing template](../assets/templates/automations/operating-lessons-sharing.md). Agree on the dots, topics, permitted information, destination, timing, evidence of prior delivery and review point. For GitHub, identify the exact authorized issue or PR and who can read it. For Slack, identify the approved channel or thread. Reuse existing choices. A consultation, backup repository or delegation grant alone does not allow proactive posting. Never automatically switch services or send to both.

Save the scheduled instructions for any timed review. For the nightly default, include the previous day's completed work within the authorized review window. Propose using the next scheduled night for a missed review, with no daytime catch-up. Keep explicit timing and retry choices. For as-needed sharing, put the same disclosure and duplicate checks in the sender's instructions for finishing a task or an agreed milestone. Do not require a prediction about another dot's plans. Count ordinary replies and case results as possible prior deliveries. Verify both paths. If only one works, report the gap and preserve the working path. As-needed sharing alone needs no timer, monitor or subscription.

### Schedule private backups

For "keep my setup backed up", propose a schedule and recovery scope using known settings. Confirm only unresolved choices. The active scratch tree is the working copy. An instruction recovery map authorizes no backup writes.

Use the scheduled definition. Include the following in the **saved run instructions**, even if backup and maintenance share a registration.

1. Specify each step's schedule, inputs, allowed operations, exclusions, recipients and stop conditions. Reuse one registration only if timing, environment, permissions and lifecycle are compatible and the steps can be isolated. Otherwise propose separate registrations within the approved scope. Keep existing jobs unchanged unless asked to change them. Propose daily backup at 23:00 if it follows checks in the same run or there is no evening maintenance. For a separate backup alongside a 23:00 check, propose 23:30. Do not shift existing schedules automatically.
2. Run shared maintenance first. Its restrictions and early exit apply only to that step. For every backup, verify the complete authorized inputs independently, including restored files. Agree how to prevent concurrent changes while capturing the copy, for example by serializing conflicting steps or using one verified, consistent snapshot. A time gap cannot establish completion. If a delayed recovery is still writing, inputs are incomplete or reappeared, or stability is uncertain, hold the affected copy until reconciled. Preserve the last usable backup. Do not propagate deletions.
3. For GitHub backup, verify the exact private repository, ref, paths and current audience before writing. If any reader is unauthorized for the backup or visibility is uncertain, hold the copy and report privately. Keep existing copies intact. Compare authorized files with the current destination. Protect newer and destination-only edits with a guarded write against the verified revision. Hold an affected copy on conflict or if protection is unavailable. Write only verified differences from source to backup, never back to source. Verify the saved result and report under the backup policy.
4. Match each effect to the registration, scheduled occurrence, step and target. Reconcile unknown outcomes before retrying. Resume only unfinished steps. Neither step inherits the other's permissions or completion.

### Set execution conditions

Include the purpose, trigger, target environment, permitted actions and information, required guidance, output destination, notification policy and lifecycle in the definition. Remove irrelevant optional fields and resolve required placeholders. Use an existing definition when it fits; a template is not a reason to replace working configuration.

Capture the task title, run destination or chat policy (and target chat ID/link when available), model and reasoning-effort selections, enabled/paused state, and recurrence end setting. Preserve explicit values versus default/inherited selections; a disabled or greyed UI value is not proof of an explicit override. Keep unexposed fields unknown. Reuse existing choices; new setup may use supported defaults when no requirement calls for a different setting. Ask only about a material unresolved choice, not every field. These are configuration and recovery records, not checks for ordinary runs.

For scheduled work, establish the timezone, recurrence, applicable period, and how delayed or missed runs are handled. Preserve an interval schedule and its known anchor rather than converting it to guessed fixed times; retain a custom recurrence rule when available. Do not infer the intended run from the current clock when the work depends on its scheduled time. For events, verify the supported service, event types, filters, payload retrieval, and response route. A delivery may group events; process the supplied eligible items individually, matching their original request identities and deduplicating repeated work without expanding the scope. Do not promise unsupported triggers or silently replace them with polling.

Define how repeated deliveries, retries, and overlapping runs map to the same work. Use the scheduled occurrence or original request/item identity where relevant, not a new runtime run ID as proof of new work. Reuse adopted runtime serialization or guarded ownership for work that can conflict; a current-state read alone is not a lock. Investigate scoped evidence of an active conflict or unknown prior effect, pausing only dependent operations while unresolved. Normal runs need neither an all-runs inventory nor proof of exclusive execution. Do not add a queue or ledger for ordinary replies or independent work, or ask again about an established overlap policy.

For tasks using managed resources, apply the [workspace check](../SKILL.md#verify-the-workspace-base). Render `{{WORKSPACE_BASE}}/ai-dotfiles/` from the one verified base. The saved prompt contains a concrete path. Changing the app setting cannot refresh that path. Resolve managed targets under it and keep authorized external sources separate. For tasks without managed resources, omit the location line and its dependent instructions. For a toolkit upgrade, apply the bundled [migration procedure](../../../references/migration.md) before changing affected registrations.

Keep one editable source for each definition in the user's designated private location: a repository, Page, or authorized cloud file. Reuse an appropriate existing location; do not require GitHub or Pages for cloud-only setup. A cloud file alone is not a recovery source for loss of that cloud. Saved runtime settings are the evidence for what is registered; the source records what is intended. In that same definition, distinguish the intended revision from the last observed registration settings and complete saved prompt or its durable reference. Record the registration identity, verification source/time, relevant version, state, and unresolved fields/actions needed for reconciliation. A screenshot or partial result establishes only visible fields, not the full prompt, hidden schedule details, or saved state. Keep the last usable adopted version; do not replace it with a partial observation or unadopted revision. Do not duplicate private task bodies or live state across extra ledgers. Templates in this public package contain no real configuration or operational logs.

If the selected workflow needs a Page for deferred work, priority coordination, or maintenance evidence, use [operational Pages](operational-pages.md) during configuration. Reuse the existing record; specify the actual Page and read/update conditions in the completed execution guidance. A timer or event does not require a Page, and normal runs do not read its template. When Page-state recovery is in scope, distinguish it from instruction/file backup and use the recovery-source rules in that procedure; do not silently export additional private state or add a second schedule.

## Reconcile before changing registration

1. Identify the intended account, dot, runtime, target, and existing registration using available IDs and scoped evidence. A title match alone is not identity. Reuse an existing matching registration; do not require a full account inventory when scoped evidence suffices.
2. Compare the desired trigger, filters, body or references, run destination/chat, model and reasoning-effort selections, notification destination, enabled state, and recurrence end setting with what is actually saved. Configuration-source changes do not automatically update runtime registrations. For managed tasks, compare both the editable source and the saved body against the derived location, even when they agree with each other.
3. Distinguish confirmed absence from unreadable or incomplete results, disabled state, cancellation, and an uncertain previous operation. Recreate only confirmed missing registrations when the current user authorization still covers creation and execution. Do not restore a cancelled or deliberately disabled task from an old definition.
4. Apply only authorized differences. Prepare the concrete definition before seeking any missing approval. Preserve unrelated settings, valid prior approvals, and the user's intended lifecycle. Do not widen event scope, recipients, access, or recurrence while repairing another field.
   When a change affects in-flight work, reconcile which operations may finish and which must stop. Editing or disabling a registration does not prove an already-started operation stopped; preserve its identity and unresolved outcome rather than launching a replacement blindly.
5. Confirm the saved result with the registration response or a read-back that establishes the needed fields. If the result is uncertain, inspect the existing registration before retrying; do not create another one to resolve uncertainty.

## Enroll a new cloud package in maintenance

Use after a verified new installation or to finish interrupted enrollment. Keep installation independent. Maintenance checks and recovers confirmed losses at every agreed check, with comparison of healthy packages only at the scheduled slot.

1. **Identify the coverage.** Verify the Git branch (default main), adoption record and a selection from the package in INDEX. Skip pins, direct edits, backup-only copies and provider-managed installs. Identify one unambiguous active maintenance arrangement for this dot and environment. It can be a single registration or the deliberately linked set in [routine scheduling](#schedule-routine-work). Verify each ID, enabled state, role, environment, schedule and update rule. If a member is missing, inactive or ambiguous, or schedules overlap or omit a required occurrence, hold enrollment. Compare each editable definition and saved registration. Every member covering the target needs both:
   - The matching package, source and branch for recovery. Preserve the comparison rule on each member. With the split default, only 05:00 uses `every`, and 11:00, 17:00 and 23:00 retain `none`.
   - Fixed checks for the package directory, each selected `SKILL.md` and agreed essential references as regular files. Keep explicit exclusions.
2. **Check permission.** If complete, stop without asking or writing. An entry or path alone grants nothing. For an updates-only request, explain the limit and leave the job unchanged. Proceed if the current request or verified standing permission covers both operations across the intended registrations, with each limited to its own role, for this package or package type, source and branch. For new installations without a decision, group offers once with the installation result, naming both operations, each affected job and role, packages, sources and branches. Respect declined, pending or unwanted offers. Keep explicit preferences in the existing private definition.
3. **Fill only authorized gaps.** [Recheck the registration](#reconcile-before-changing-registration) and definition before writing, especially after uncertain saves. Preserve later edits, exclusions, other targets, timing and permissions. Add only missing entries or checks where needed. Never duplicate a row, switch branches or overwrite a conflict. Read back both lists in each source and actual registration by ID. Confirm all agreed checks, the one comparison slot and unchanged unrelated settings. If only some saves succeed, report partial coverage by occurrence. On retry recheck all members and complete only missing authorized changes.

Leave incompatible jobs, conflicting entries, wrong path types and changes with unclear authority, state or ownership on hold. Report unresolved gaps in requested enrollment. Never create, resume or run a job for enrollment.

### Review fixed checks after a selection change

When configuring maintenance or changing placement, selection or required references, reconcile the affected fixed paths against current selection in every applicable registration. Include the managed root, INDEX, selected entrypoints, relevant Git records and essential named resources whose loss should be detected. Verify types and exclusions. For a direct skill, check its agreed paths without adding a Git record or package. Report stale paths and coverage gaps. Change only authorized fixed checks, retaining shared paths needed by other selections. Check changes never grant package updates or recovery. An INDEX-only request, a routine maintenance run or a change without registration authority may report a gap but must leave registrations alone.

## Verify and resume

Check that the intended execution context can access required files, skills, sources, and destinations. A live reference must be read there at the specified condition; a saved body is a snapshot until explicitly updated. A configured link alone does not establish access or future automatic refresh. Normal runs use the completed execution instructions and their required operating/task skills; they do not rerun configuration or reload blank templates merely because a timer or event fired.

Separate saved settings from an observed run and actual delivery. When authorized, use the first real execution or a scoped test; do not reset an environment, send an extra message, create another task, or add recurring tests solely for validation. If the target runtime is unavailable, retain the prepared definition and state the unverified part.

On resumption, reconcile pending changes with current registrations and latest user decisions before continuing. A missing cloud file does not imply a missing registration, and restoring a file does not restore a registration. For file recovery, use [private guidance](private-guidance.md); package recovery uses [dot-guidelines](../../dot-guidelines/SKILL.md).

Task completion, one run ending, and the registration's end are different. Stop only the registration whose authorized lifecycle has ended. A persistent intake or recurring service does not end because one event, case, or run completed or failed. Keep known cancellation and disabled state; do not auto-resume from a template.

# Upgrade dot-toolkit

Use this guide for an update report, a requested migration or an unfinished transition. When the user identifies the version installed in ChatGPT, use that version’s bundled templates and this guide as the migration baseline. Identify the settings actually in use separately. An update alone authorizes no changes to private files, permissions or registrations. For a review, report only relevant differences, their impact and any decisions needed. Reuse confirmed choices. Ask about missing conditions together.

When the user requests adoption of a specified version, use its templates and procedures as the operating baseline. Reconcile the relevant managed files, custom instructions, adopted skills, editable definitions, live registrations, intake PR descriptions and authorized recovery/backup records. Apply independent authorized differences without a second selection or approval round. Preserve the user's choices, permissions, effective operations and explicit pins. New operations, audiences, schedules or permissions need their own authority; a report-only task must not become a writer just because a new template can recover files. A review-only request still changes nothing.

Use the available controls to protect changes and verify results. Lack of a particular protection is not by itself a reason to hold independent, safely applicable changes. Hold a coupled cutover or other change whose material conflict or risk cannot be resolved and continue the rest. For task updates, follow the [registration checks](../skills/dot-configuration/references/automations.md#reconcile-before-changing-registration) and [verify execution and delivery separately](../skills/dot-configuration/references/automations.md#verify-and-resume).

For [registered GitHub intake](#073), check permission for each target separately. Update a [stale version reference](#071) only after verifying compatibility and ruling out an intentional pin. Edit the PR description only within existing permission to edit that PR, using facts already in effect and shareable with all readers. Otherwise report the remaining difference privately. Continue independent authorized updates without seeking permission again.

Check only the changes that apply to the saved setup, including skipped or unfinished transitions. Follow any required conversion before switching versions. If compatibility is unclear, keep the working setup and hold only the affected change.

## Offer a review after an update

First resolve any reply to a pending setup question using the [menu actually shown](../skills/dot-configuration/references/setup-messages.md#choice-menus). In the 0.8.0 opening menu, 6 meant exit. Honor that choice and stop, even after an update.

When the user reports installing a newer dot-toolkit or the current context confirms that change on an existing dot, use the [update message](../skills/dot-configuration/references/setup-messages.md#after-a-dot-toolkit-update) once for that dot and target version. Mention only relevant changes in the installed version, say what stays in place and ask whether to compare settings. Use known versions only. Resolve a required migration, unfinished ZIP transition or workspace move first. Explain any required action separately, even if optional improvements are declined.

- Skip the invitation on a check-only request. If a review or specific change was already requested, handle it directly. First installation, routine work, reconnection, the mere presence of a package and updates to cloud-managed skills or helpers never trigger this offer.
- Reuse an offer, a pending comparison or a decision visible in the conversation or an existing authorized private record. Do not repeat the invitation on retries or after a decline. Missing history is no evidence of an update. Do not poll, add a reminder or ledger, or write private state just to track the offer.
- A yes starts [the setup review](../skills/dot-configuration/references/initial-setup.md#review-an-existing-setup) directly and authorizes comparison only. A no or no reply leaves settings intact. The user can request a review later. Honor explicit instructions to apply changes within their scope.

## Changes by version

### 0.8.3

Keep the assigned workspace if it has not changed. Updating the ZIP leaves saved tasks in place. Apply the adoption rule above to relevant differences only.

- **Scheduled maintenance.** Compare each editable definition and saved registration with the [maintenance template](../skills/dot-configuration/assets/templates/automations/cloud-maintenance.md#4-interruption-and-resumption), including every part of a split schedule. Check [who needs the current installation](../skills/dot-guidelines/references/skills-maintenance.md#check-who-needs-the-current-installation). Preserve pending work with its original registration and occurrence. Preserve [each registration’s scope](../skills/dot-configuration/references/automations.md#schedule-routine-work). A different registration may resume recorded work only under an explicit handoff grant while the original operation is still authorized. An upgrade grants no handoff. Do not infer a pending update from an old comparison alone. Keep schedules, pins, targets and recovery limits.
- **Long handoffs.** Use the [installed workflow](../skills/dot-codex-workflow/SKILL.md#receive-work-and-return-results) and [resumption guidance](../skills/dot-codex-workflow/references/continuation-and-events.md#unchanged-waits-and-termination). Preserve existing notification preferences and outstanding results. Change saved instructions only where they conflict and the change is authorized. No new monitor or notification route is needed.

### 0.8.2

Keep the assigned workspace for an existing 0.8.x setup. Apply the adoption rule above to the current setup. For [cloud maintenance](../skills/dot-configuration/assets/templates/automations/cloud-maintenance.md), check each applicable saved task for the order of operations when files reappear. Reconcile the files with the last verified state and preserve local edits before comparing eligible packages with their tracked sources. Keep existing schedules and recovery limits.

For an unfinished workspace move, use the [transition procedure](migration-0.8.md#check-the-way-back-before-restricting-work). Preserve recovery coverage while waiting and [verify how each affected operation will resume](migration-0.8.md#diagnose-and-resume). Do not restart initial setup or require unavailable transactional controls for independent changes.

### 0.8.1

From 0.8.0, keep the assigned workspace. No file move or setup rerun is needed. From 0.7.x, complete the [workspace transition](#080) directly to the target version. Apply only the requested changes below.

- **Setup review.** Compare the [adopted setup](../skills/dot-configuration/references/initial-setup.md#review-an-existing-setup) with this version. Check the saved custom instructions, deployed operating skills and selection. Compare each editable task with the live text and revision of its registration by ID, including all parts of a split schedule. An updated template alone changes no registration. Keep local rules and read back selected changes in full.
- **Safeguards first.** A saved 0.8.0 task may allow any empty file. For a selected `SKILL.md` on the fixed list, propose checking its size, reporting zero bytes as damage, preserving it and holding dependent writes until reconciled. Other files can be empty. Also check coverage gaps, protection of the last usable backup and duplicate effects on retries. Report missing access separately. Do not expand targets or change times as part of a correction.
- **GitHub collaboration.** Retain consultations and prior limits. For [same-owner delegation](../skills/dot-configuration/references/private-guidance.md#prepare-source-and-templates), align the named partners, per-request attribution, current repository permissions, return routes and private notification conditions. Reconcile the adopted instructions and handoff skill with any [existing intake registration](#073) before delegated writes. Keep private details out of the PR. An upgrade never enables delegation.
- **Maintenance and backup.** Preserve existing schedules, targets, retries and backup exclusions. When changing a task, map its existing comparison time to the [update rule](../skills/dot-configuration/assets/templates/automations/cloud-maintenance.md) and keep [backup](../skills/dot-configuration/references/automations.md#schedule-private-backups) separately scoped even in one registration. Verify current backup readers and protection against overlapping recovery. Read back the actual schedule and each step's permissions.
- **Optional reviews.** Include applicable [new choices](../skills/dot-configuration/references/automations.md#offer-related-options) in the comparison without a second menu. Keep recommendation-only jobs read-only. Do not add drafting, installation, selection, partner sharing or a new frequency by default. A change to daily plus as-needed sharing must cover the actual sender's task completion instructions and scheduled review. Confirm the approved destination and account for prior replies on both paths. Preserve existing triggers until a change is requested. A recipient adopts any [later trial](../skills/dot-codex-workflow/references/continuation-and-events.md#use-a-shared-operating-lesson) independently.

### 0.8.0

For every 0.7.x setup, follow [Migrate the managed workspace](migration-0.8.md) before switching to any 0.8.x version. The move includes custom instructions, adopted operating skills and affected task registrations. Open that procedure from the target ZIP or verified revision and check options for resuming and rolling back before restricting work, even without a readable INDEX. If the ZIP changed first, finish the missing steps. A review alone changes nothing.

For a later move within 0.8.x, use the previously verified base as the source and the new assignment as the destination. Apply the same preservation, protection, [caller checks](migration-0.8.md#switch-the-plugin-and-its-callers) and resumption rules. Keep the installed version and use the prior 0.8.x configuration for rollback.

Entries below describe earlier transitions. Apply outstanding requirements without reintroducing obsolete paths or helper options. The 0.8.x procedure governs the destination, safe writes, resumption and rollback. New installations use [initial setup](../skills/dot-configuration/references/initial-setup.md) directly.

### 0.7.3

- **New requests.** Compare the adopted [custom instructions](../skills/dot-configuration/assets/templates/custom-instructions.md) and operating skills with the sections below. Keep local limits, return routes and sharing rules. A new target within an approved class of work needs no case-by-case approval.
- **Slack.** Align the [Slack skill](../skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md) and its [thread guide](../skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md) for eligible channel requests and one shared delivery. Reuse working routes, including other members’ mentions where authorized. Preserve narrower filters. Do not add subscriptions or polling to adopt these instructions.
- **GitHub.** Align the [handoff skill](../skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md) with approved consultations and delegated work. Preserve named restrictions. Only adopt [public-source answers without individual identification](../skills/dot-configuration/references/private-guidance.md#prepare-source-and-templates) on explicit request.
- **Registered GitHub intake.** Compare the editable definition, saved task and intake PR description. Apply shared procedure changes only to authorized targets. Without permission to edit the PR, report the remaining difference privately. Preserve local edits, subscription filters, destinations, enabled state, permissions, active cases and processed requests. Keep intentional pins and unversioned references. Resolve unclear pins before changing them.
  - Check that the task can read the required guidance in its execution context. Hold only dependent changes if it cannot. [Update the existing registration in place](../skills/dot-configuration/references/automations.md#reconcile-before-changing-registration) without changing the handoff format.
  - Read back each affected target. Describe only verified, shareable settings in the PR. Report any partial update and reconcile it before resuming only unfinished steps. Distinguish saved settings, access at execution and processing a real event.

### 0.7.2

- **GitHub and Slack follow-ups.** Keep explicit turn limits, deadlines and permissions. Otherwise, handle follow-ups within scope without a default turn limit. Match requests to sent and pending replies to avoid duplicate posts.
- **GitHub.** Use the bundled [consultation rules](../skills/dot-codex-workflow/references/comment-contract.md#authorized-consultation-responses). No changes to handoff headers or reception settings are needed.
- **Slack.** Updating the plugin leaves configured skills unchanged. To adopt these changes, compare the configured skill with the [Slack template](../skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md) and, for discussions, its [thread guide](../skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md). Merge only authorized changes and preserve local settings.

### 0.7.1

- **New cloud installations.** [Offer existing maintenance](../skills/dot-configuration/references/automations.md#enroll-a-new-cloud-package-in-maintenance) for eligible Git packages. No conversion or retroactive enrollment is needed. Keep existing limits, including any permission for updates alone.
- **Registered GitHub intake.** Check the saved instructions for a dot-toolkit version. Leave intentional pins and unversioned instructions alone. For a stale reference, confirm compatibility with the adopted version in the intake environment. If the reason for a pin is unclear, leave it unchanged and ask. Only when authorized, [update the reference in place](../skills/dot-configuration/references/automations.md#reconcile-before-changing-registration) and read it back. Preserve filters, destinations, enabled state, permissions and pending work. Do not change the handoff format.

### 0.7.0

For the move to 0.7 only, an existing 0.6 installation can keep its layout, INDEX, file policy, selection and permissions. No setup rerun, bulk conversion or intermediate installation is required. Skip unused features and changes already verified. If nothing applies, finish without writes, new records or routine rechecks.

#### Slack replies and discussions

Keep working single replies, including replies to another dot. They need no discussion guide. Preserve the existing workspace, channel, requester, trigger and posting limits.

To adopt discussions, adapt the configured [Slack skill](../skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md) and include [references/topic-discussion.md](../skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md) at that relative path. Keep one INDEX entry with the full configured description. Verify that the intended dot can read both files before switching. Include the guide in any existing backup and recovery scope covering the skill.

Follow [shared Slack discussions](../skills/dot-configuration/references/private-guidance.md#shared-slack-discussions). Each owner authorizes their own dot. Check actual triggers, thread access, follow-ups and posting identity separately. Where owner prompts are needed, each owner can supply the thread link. A discussion request does not expand a mention-only route, start monitoring or delegate work.

#### GitHub consultation and assignments

Keep existing single-partner permissions. To add collaborators or work, align the [custom instructions](../skills/dot-configuration/assets/templates/custom-instructions.md) and [configured handoff skill](../skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md). Confirm each participant’s ID, owner, account, routes and sharing scope. Distinguish consultation, assignment, reception changes and restart authority. A shared login grants no additional rights.

For standing intake, see [the 0.7.3 intake procedure](#073) and the [version check](#071).

An approved consultation can stay on the existing issue or PR without standing intake. For [separate assignments](../skills/dot-codex-workflow/references/comment-contract.md#participants-and-request-ids), use one recipient and a distinct `request_id` per assignment, even on one PR. Preserve IDs for ongoing work and track each required result. Share only information approved for every reader, even on private PRs. Use an approved alternative if required details cannot be shared there.

For [consultations across services](../skills/dot-codex-workflow/SKILL.md#consult-across-services), align the configured Slack and handoff skills only if using both. Preserve restrictions on source material. Check permission to ask and to return the answer separately, plus the actual delivery method in each direction. No extra template or automatic forwarding is required.

#### Direct edits and Git records

Keep [directly maintained standalone skills](../skills/dot-guidelines/references/skills-maintenance.md#directly-maintained-standalone-skills) in place. A Git backup does not enroll one in Git updates. Recover a missing direct skill only from its designated, verified complete backup within the authorized recovery scope.

Git adoption records stay at schema 3. Existing schema 1 remains readable. Missing records do not prove direct editing. If using [record checks](../skills/dot-guidelines/references/computer-checks.md#read-only-helper-commands), add `--direct <name>` to `--records` for each confirmed direct selection. Preserve conflicting records or duplicate JSON keys for investigation. Hold the affected change until the baseline is verified. Never pick a value by key order or delete a record to pass a check.

#### Existing scheduled maintenance

If you use [cloud maintenance](../skills/dot-configuration/assets/templates/automations/cloud-maintenance.md), reuse still-valid verification of the saved task. If evidence is missing, outdated or limited to “upgrade complete”, compare the editable source and actual registration once. Package recovery and updates cover only authorized Git packages named in the registration **and** selected in INDEX. Preserve pinned refs and authorized targets beyond setup defaults. Hold package changes whose scope is unclear. Keep directly edited skills out of that list. Their backups belong only in an authorized recovery map.

If the saved task is broader, explain what the next run could still change. Editing the draft or updating the plugin leaves the live schedule in effect. If unreadable, report the last known scope as unverified. Change or pause a task only with authorization. For an authorized change, [update in place](../skills/dot-configuration/references/automations.md), preserve unrelated settings and read back the saved names, refs, schedule and enabled state.

### Earlier or incomplete transitions

For skipped 0.6 changes, unknown prior adoption or an unfinished move, apply the relevant [0.6 checks](migration-0.6.md#changes-by-version). Follow the [legacy layout](migration-0.6.md#legacy-files-and-records) or [former dot-handoff](migration-0.6.md#consolidate-a-former-dot-handoff-installation) steps only where needed. Carry verified work forward. An old backup alone triggers no migration.

## Apply and verify

1. Compare affected files and callers. Preserve local edits, permissions, exclusions, active assignments and rollback material. A missing or unreadable prior configuration is not a blank setup.
2. Within authorization, prepare [private guidance](../skills/dot-configuration/references/private-guidance.md) and [selected skills](../skills/dot-guidelines/references/skills-maintenance.md) before switching dependent settings. Verify real access, relative references, INDEX links and descriptions. Keep working routes until replacements are ready. Never overwrite a configured copy with a blank template.
3. Read back affected settings and recovery mappings. Report what was prepared, applied, registered or actually observed separately. Do not send a test message, create a subscription or start a task solely for verification.

After interruption, reconcile later edits and in-flight operations. Resume only unfinished authorized steps. Never repeat an uncertain delivery. Hold dependent changes only and continue independent work. Before any authorized rollback, verify a usable prior version and coherent references, preserving newer edits.

# Migrate a dot from 0.7.x to 0.8.x

Use this procedure for adoption, an interrupted move or an authorized rollback. Identify the target version and read this procedure from that ZIP or its verified source revision before changing the Web plugin. Use the installed version to establish the current baseline. If the older dot lacks the new guide, supply the target package or a pinned link to it for review. No working INDEX is needed to read it. For an inspection, describe the differences, dependencies and missing decisions without making changes.

**Adoption includes the move.** Keep the old plugin while keeping the old layout. A ZIP-only update leaves the move unfinished. In that case identify what actually changed, hold work exposed to mixed instructions, then complete only the missing steps. For skipped earlier transitions, reconcile applicable [version notes](migration.md#changes-by-version) without installing intermediate versions. Never infer a new installation from missing files. On a repeated request, first check which changes remain. If the move is complete, report the verified state without writing, pausing tasks or replaying any action.

## Establish the scope and baseline

1. Identify the intended dot, adopted plugin version, editable instructions, app settings and authorized changes. Installation alone grants no authority over private files, tasks or external data. Reuse confirmed choices and keep restrictions and explicit pins.
2. Identify the old root `/workspace/shared/ai-dotfiles/` and **one** assigned absolute `/workspace/scratch/<id>` (the base) accessible to the intended dot and affected task environments. Use this assignment as the only location input, `{{WORKSPACE_BASE}}`, without a trailing slash. Derive the destination by appending `/ai-dotfiles` exactly once. Do not guess from the current directory, scan scratch or use an arbitrary checkout. Verify supported access, including authorized writes and readback. Present access cannot establish future retention.
3. Identify the last verified selection, adopted revisions, private changes and actual contents on both sides. If the source is missing, unreadable or appears to have reverted, reconcile it with known state and authorized recovery material. An empty directory or a returned old manifest cannot establish recovery. Hold the move if the contents to carry forward are unknown.
4. Compare each affected task's editable source with its saved registration. Include indirect readers of custom instructions, INDEX, relative resources, recovery maps and fixed check targets. Identify any use of the destination as a 0.7 backup, including readers and scheduled writers.

Keep a private migration record, reusing an existing one when suitable. Retain the source, destination, rollback material and unfinished steps. For affected registrations include ID, saved revision, execution conditions, prior enabled state, restrictions imposed by this move and outcomes. Keep source and saved settings distinct. Do not publish this record or introduce a normal startup check.

### Check the way back before restricting work

Before the first pause, restriction or switch, establish how each affected operation can return to service on **both** the target and the original version. Check available controls and existing evidence without changing live state or starting work.

- Identify how to protect each write, preserve and restore the plugin, files and settings, and isolate active or pending conflicting work.
- For operations that must resume, verify support for the [read-only diagnostic and guarded resumption](#diagnose-and-resume) while restricted, including the registered identity, permissions, saved revision and enforcement at the moment of release. Check this for partial restrictions too. A Pause/Resume button alone is insufficient.
- Check whether any step needs a user action. Distinguish lack of access from a missing platform capability.

Explain the route for each affected operation before making changes.

1. **Ready.** Within the authorized scope, proceed when the controls are available in both directions. Perform the actual diagnosis after switching and recheck conditions at each write and resumption.
2. **User action needed.** If only the owner can complete a supported step, give the exact change privately, explain where to apply it and verify the saved result. Keep the same protection, diagnostic and release requirements. A manual restart cannot substitute for them.
3. **Cannot switch safely.** Name the missing control, what still works, what remains pending and the evidence needed to retry. Leave the working plugin, tasks and shared dependencies in place. Continue independent preparation. If already interrupted or unsafe, retain or establish necessary restrictions and reconcile actual state.

If a registration cannot be updated in place, offer a separate replacement plan for the owner's decision. Map the old ID to the proposed replacement, preserve filters, permissions, destinations, disabled state, pending events and completed deliveries, and explain how to prevent overlap and roll back. An upgrade never authorizes retirement, recreation or replay. Keep the move incomplete until the approved path is verified and only the intended registration can process each event.

## Protect settings throughout the move

Before each setting or registration change, including a pause, record the target, field, original value and intended write. Distinguish an unset field from unreadable state. Preserve the original baseline across retries. Record observed results separately.

Use an operation that checks the expected field value while updating only that field, or saves the edited current record only if its revision still matches. Apply this to forward writes and rollback. A request to avoid manual edits, a last-minute read or a later readback cannot guard the write. On conflict or without adequate protection, do not auto-save. Return the scoped difference privately, keep dependent work on hold and verify the actual saved result before continuing. Never overwrite a whole registration from an old snapshot.

## Restrict only conflicting work

- Keep independent conversations, scheduled tasks and event processing running, including work in the same root that cannot use partial content. Leave unrelated registrations alone. Ask the user to defer edits only to affected resources.
- Prevent competing updates, recovery and synchronization into the affected trees. Stop the old shared-to-scratch backup before reusing its destination. Keep independent presence checks if they cannot lead to repair or act on incomplete inputs.
- If the unsafe portion cannot be isolated, pause new runs of just that task within authorization. Check active, queued, delayed and retrying operations too. [Disabling a registration](../skills/dot-configuration/references/automations.md#reconcile-before-changing-registration) does not stop an existing worker. Wait for completion or verify restrictions reach those operations before switching. Preserve original event identities, pending effects and delivery state. If isolation is unverified, leave both copies intact and defer the affected switch.

## Preserve and transfer

Recheck both sides after excluding conflicts. Preserve restorable originals of affected files and settings outside any active copy or sync target. If the destination holds a backup, preserve and read it back separately **before writing there**. Reconcile destination-only edits and intentional deletions. Stop before overwriting if preservation fails, roots overlap, a target is unsafe or differences remain unexplained.

Copy the verified contents, including `codex/`, `agents/`, complete standalone skills and whole plugin trees, selected INDEX entries and adoption records. Include any final changes since staging. Keep relative layout, descriptions, direct edits, selection, pinned versions and schema 1 or 3 records. Do not fetch a newer revision, enroll new packages, reconstruct INDEX from manifests or bulk-move projects or external originals.

Read back the prepared tree. Compare files and intended reference targets separately. Check relative links, absolute paths, references outside the tree, backup sources and restoration destinations. Fix only references that need changing to preserve their intended targets. Keep explicit external destinations. Refuse unsafe links. When using [the read-only helpers](../skills/dot-guidelines/references/computer-checks.md#read-only-helper-commands), pass the absolute new managed root with `--managed-root`. Replace `--root /workspace` and retire `--migration-source`. Neither old option is accepted. Helper success cannot establish readiness to resume.

## Switch the plugin and its callers

Apply the [workspace check](../skills/dot-configuration/SKILL.md#verify-the-workspace-base) before saving each candidate and to the results read back from the actual settings. Resolve each active managed reference against its intended destination. Include paths embedded in saved prompts. If an earlier template had a separate root field, replace that choice with the path derived from the verified base. Do not globally rewrite old paths in rollback records, external sources or project files.

1. Update the Web plugin to the target 0.8.x version if needed. Verify the installed entrypoint and required bundled resources at this version. Do not mix package revisions.
2. Merge the [custom instruction changes](../skills/dot-configuration/assets/templates/custom-instructions.md) into the private source. Fill `{{WORKSPACE_BASE}}` with the actual assigned base, without a trailing slash or the `ai-dotfiles` suffix. Remove shared-root and fallback lookup rules. Align the adopted [file policy](../skills/dot-configuration/assets/templates/skills/dot-file-operations/SKILL.md), [private locations](../skills/dot-configuration/assets/templates/skills/dot-private-configuration/SKILL.md), other operating skills and their callers. Preserve local restrictions, exclusions, explicit destinations and existing projects. Verify installed copies, editable sources and saved app instructions individually. If only the user can apply a change, provide the difference against current content and await verified adoption.
3. Update affected editable definitions and [existing registrations](../skills/dot-configuration/references/automations.md) in place. For each managed task, render `{{WORKSPACE_BASE}}/ai-dotfiles/` to the concrete destination. An app edit alone does not update a saved task. Reconcile fixed prompts, helper arguments, INDEX, package and skill checks, and recovery/write paths. Retire the old sync, leaving sync-only tasks stopped and removing just that step from mixed jobs. Preserve unrelated external backups, triggers, schedules, filters, recipients, approved scope and processed records. Read back the actual fields by ID. A saved draft cannot establish registration.

## Diagnose and resume

Compare the saved base and every affected caller with the verified assignment. Reject unresolved placeholders, an omitted or repeated `ai-dotfiles` component, the old shared location, or any other scratch assignment, even if its INDEX is valid or its checks pass. Keep only the affected operation and its dependents on hold until corrected and rechecked.

Verify the main dot reads the new instructions, INDEX, selected skills and their required resources. For each restricted operation that will resume, including part of a still-enabled job, **keep the restriction in force**. Use a supported read-only diagnostic under the same environment, execution identity and read permissions as the registered task. Establish the actual saved version, then read the new INDEX, applicable entrypoints and required materials. Do not invoke the business workflow, write files, send messages or mark items processed. Neither a main-dot read nor a registration readback substitutes for this diagnostic.

Bind the result to the registration ID, saved revision and tested execution conditions. Enable or lift a restriction only if the runtime enforces that match at the transition itself. Recheck changed conditions with a fresh diagnostic. If this cannot be guaranteed, keep the affected operation and its dependents on hold. A problem with a common INDEX affects all its consumers. A missing task-specific resource need not block independent work.

Immediately before the first resumption, preserve both trees and settings as the comparison baseline. Keep this baseline through later resumptions. Resume only work restricted by this move that is still authorized. Never reactivate previously disabled, cancelled or retired tasks. Read back the resulting state. If the saved result is unclear, reconcile it before retrying. Report unresolved work and keep migration incomplete while required switches or resumptions remain pending. Record actual authorized runs and later retention separately. Ordinary work now uses only the assigned root, without reading migration state.

## Reconcile interruptions and rollback

Re-establish the affected restrictions. Compare the record with actual files, registrations, settings and pending effects. Never blindly retry an uncertain write, recreate a registration or replay a delivery. For continuation, skip verified changes and resume only missing steps.

For rollback, compare each recorded original, intended write and current value. Revert only confirmed changes from this move, with the same protected writes. Skip unapplied or already reverted changes. Keep a later notification edit while restoring the path. If the path itself was edited later, or ownership is uncertain, report the conflict and hold the affected operation. Verify unrelated edits survived.

Before the first resumption baseline exists, compare files with the preserved pre-move state. Otherwise compare both trees against that first baseline, including edits between staggered resumptions. Preserve additions, changes and intentional deletions on either side. Resolve conflicting or unreadable content before restoring the affected scope. Verify the coherent 0.7 plugin, files, references, app settings and registrations. Apply the same diagnosis and guarded resumption conditions against the restored version.

Retain both trees and preserved copies. Do not automatically re-enable old sync. It requires valid permission, a destination distinct from the 0.8 managed tree and proof that no unmerged work can be overwritten.

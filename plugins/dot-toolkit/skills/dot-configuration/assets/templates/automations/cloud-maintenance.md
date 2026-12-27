# Scheduled cloud instruction and package maintenance

In dot's own cloud, check the designated targets and recover confirmed missing content. Recover missing Git packages as complete targets from latest main; on designated update runs, also compare listed packages that are present and still selected with main. Honor explicitly specified branches, tags, or fixed versions. Do not perform this task in another environment.

## Settings

- Registration settings (title, run destination/chat, model and reasoning-effort selection): {{REGISTRATION_SETTINGS}}
- Registration evidence, if available (ID, enabled/paused state, verification source/time, unresolved fields): {{REGISTRATION_EVIDENCE}}
- Schedule, protected hours, delayed-run policy and active period: {{SCHEDULE_AND_PERIOD}}
- Timezone: {{TIMEZONE}}
- Update comparison for present packages (`every` for a dedicated daily run, local `HH:MM` for one scheduled time among several checks, or `none`): {{UPDATE_SLOT}}
- Managed files for this task: `{{WORKSPACE_BASE}}/ai-dotfiles/`
- Fixed existence-check targets: {{EXISTENCE_TARGETS}}
- Authorized Git packages, source refs and operations, including any permitted resumption from a named registration (or none) — {{MAINTENANCE_PACKAGES}}
- Instruction recovery map: destination, existing recovery source, source path, adopted ref, and current authoritative source: {{INSTRUCTION_RECOVERY_MAP}}
- Files and references excluded from recovery: {{RECOVERY_EXCLUSIONS}}
- Existing skill selection: {{SELECTION_INDEX}}
- Adoption-record locations: {{MANIFEST_LOCATIONS}}
- Existing recovery/update record: {{STATE_REFERENCE}}
- Result notification destination: {{NOTIFICATION_DESTINATION}}

Registration settings and evidence are for setup/recovery only. Preserve explicit versus default selections, mark unavailable observations unknown, and omit inapplicable evidence. Routine runs do not re-query these settings.

If a work prerequisite is unresolved, pause and report only the dependent work; continue independent existence checks. For Git packages use dot-toolkit's compact schema 3 adoption records while retaining schema 1 read support. Do not bulk-convert solely to change format. An unchanged check does not rewrite records or the adopted commit.

## 1. Ordinary and update runs

Use only the managed directory above. If a known path conflict affects a check, update or recovery, hold that operation and report the conflict. A successful check on a different tree cannot resolve it. The INDEX, skill list, existence checks, adoption records, helper arguments (`--managed-root`) and managed write targets must refer to this same tree. Do not infer the root from the working directory or search other copies. Check the existence and type of fixed targets and their parents without following links. Do not scan recursively. Check selected `SKILL.md` entrypoints on the fixed list for zero size using metadata. Report an empty entrypoint as damaged, preserve it and hold dependent writes or recovery until reconciled. Zero size alone is allowed for other files. Access denial, an unavailable environment, links, unsupported types, and tool failures do not establish disappearance.

If the management root is unavailable, do not classify its individual files as missing or create an empty management tree or alternate layout. After known disappearance or read failure, reconcile reappeared contents, references, and adopted revisions with existing verified state. Reappeared paths or old records alone do not establish recovery; preserve unexplained differences and local edits.

Also check concrete unfinished work and in-flight operations in the existing record. An unreadable record does not establish that none remain; hold only changes that depend on it.

For new maintenance propose four lightweight checks at 05:00, 11:00, 17:00 and 23:00 local time. Set the update slot to `05:00` if authorized. In that same run, check presence first, handle missing or returning targets and then compare the remaining healthy packages. Skip any package comparison already completed during recovery for this occurrence. Never launch a second maintenance run for the comparison. For optional daily backup propose 23:00 after maintenance in the same run, or 23:30 if registered separately from that check. Preserve existing registrations and agreed exceptions.

Keep routine work outside the adopted protected hours (initial proposal 08:00 to 10:00 local time). Check actual local time before starting each routine step or sending a routine notice. If delayed into that interval, defer to the next authorized opportunity under the saved policy. Retain the original occurrence. Do not start a second timer or replay missed checks in bulk. Independent live requests and authorized urgent recovery remain available.

Use the original scheduled occurrence in the configured timezone, even after a delay across midnight. For `every`, the dedicated daily registration and an occurrence ID suffice. For `HH:MM`, match the scheduled time. For `none`, skip routine comparisons of healthy packages. Never substitute the actual start, current clock or next run. If the required occurrence or rule is unclear, hold the comparison and report the limitation. Continue eligible checks, missing-content recovery, reappearance handling and unfinished work.

Match retries to the original registration, scheduled occurrence, step and target, including any handoff under section 4. Reconcile pending effects and resume only unfinished work. A completed comparison, even one that found no changes, must not run again for the same occurrence if upstream advances.

If fixed targets are healthy, no unfinished work or unresolved reappearance remains, and this is not an update run, end this maintenance operation without reading bodies, hashes, or descendant inventories, or adding notifications or records. This does not establish content integrity or latest-version status. The no-body/inventory-check rule applies to this maintenance check; it does not skip or forbid the necessary comparison in a separately authorized and configured external backup step.

## 2. Recover missing instruction files

Recover only confirmed missing instruction files listed in the recovery map, using the designated existing backup. Match the current authoritative source, references, and exclusions; do not reactivate retired instructions. Hold only affected targets when sources are outdated or references are unresolved; do not guess an unmerged PR or another recovery source.

For a directly edited standalone skill, use only a designated, verified backup of the complete skill and preserve existing edits and selection. Do not require an adoption record. A backup repository or a missing record does not establish Git package management. Resolve any Git source ref to one concrete revision for recovery. Recheck absence immediately before placement; do not overwrite existing files or unexplained edits. Check the types, permissions, and allowed locations of needed parent directories. After placement, verify agreement with the source and required references.

This does not include bulk main-tracking updates of instruction files, new backups, writes to their sources, or synchronization. Backup text does not grant new authority.

## 3. Recover and update packages

For every recovery, update, or resumed package operation, use only Git packages named in this registration that still contain a skill selected in the existing INDEX (or are themselves selected standalone skills). Honor the allowed operations and source ref for each package. Permission to recover missing content alone never covers updating an intact package. An empty package list enables no package maintenance. If the registration does not establish the target scope, hold package changes until it is resolved; the INDEX alone cannot supply it. Do not treat a missing INDEX as empty selection or regenerate it from adoption records.

Only when recovery or updates are needed, read the adopted `dot-toolkit:dot-guidelines` maintenance procedure and required references. Reconcile the source, previously adopted revision, and actual files, then apply the common procedure within these conditions:

- On ordinary runs, prepare confirmed missing targets from latest main. After reconciling targets returned after known disappearance or read failure with the known state, compare eligible targets with main without waiting for an update run. Do not use a main comparison to bypass unresolved reappearance or local edits. On update runs, also compare selected targets that are present. Explicit version choices take precedence.
- Compare the previously adopted source with the current installation to protect local additions, changes, and deletions. Distinguish them from confirmed missing content, this operation's partial results, and an evidenced rollback. Do not overwrite a target if its comparison baseline or treatment of differences is unresolved.
- Prepare one complete revision with agreed edits and resolve conflicts. Check who needs the current installation, including loaded instructions, later reads and result acceptance. Recheck immediately before placement. Hold only affected targets for remaining dependencies, conflicting writes, unknown use or ownership, or inability to prevent new use or conflicts until the installation is ready for use. Continue independent work.
- Proceed with placement once those dependencies and conflicts end and the switch can be coordinated. A step that will start only after verified recovery and needs no old files does not block recovery. A worker isolated on a fixed revision need not finish first if actual access to that revision and all needed references is verified. Status or version labels alone do not suffice. Keep each result tied to its revision and recoverable source, even when integrating independent results.
- After placement, compare the files with the prepared candidate including preserved edits and check required references. Record only the verified revision. Keep new dependent work and conflicting writes on hold until the adoption record, affected INDEX entries and entrypoints have also been verified. A pending notification alone need not delay use. Avoid per-file hash ledgers and redundant helper runs.

A daily comparison is not a daily rewrite. Do not replace a target or rewrite its adoption record when its package contents are unchanged and nothing is missing or unfinished, including when upstream changed only outside that package. Do not automatically select newly bundled skills; resolve selected-skill removals or renames before proceeding. Preserve INDEX selection and update only necessary descriptions and references. If lost local edits cannot be restored, report the gap rather than claiming recovery. Report gaps in the fixed targets for changed selections or references without editing registrations.

## 4. Interruption and resumption

Record a held placement as unfinished even before the first write. Keep the original registration, occurrence, target, old and proposed source identities, preserved edits and unfinished step in the existing record. Candidate checks do not establish installation. Do not add a separate ledger or detailed file history for ordinary checks.

Recheck the operation, target, ref and current selection under section 3. Reconcile actual files, adoption records, INDEX, pending effects and ownership. Do not repeat an uncertain write or take over an active operation. Silence and timestamps do not establish completion.

- **Same registration.** A later ordinary check can resume the recorded step within its existing authority.
- **Different registration.** Resume only if this registration is explicitly authorized to finish that operation from the original registration. Verify that the original authorization and resumption conditions still hold, the target and ref match, and no other run is handling the step or has already completed it. Use current evidence for that work only. Keep the original registration and occurrence for retries and deduplication. Shared records, matching package names and `UPDATE_SLOT` grant no authority.
- If a handoff is unavailable or uncertain, leave the step with its original registration for its next authorized opportunity. Never resume a cancelled or revoked operation. Continue independent checks and permitted recovery.

For unfinished placement or file and reference verification, refresh the authorized tracking branch (main by default) for that target only. This does not repeat the scheduled comparison. If the branch advanced, prepare the whole target from the new revision, preserving later edits. Never mix revisions. If the change was reverted before placement and the adopted state is intact, close the hold without rewriting files or the adoption record.

If the installed files and references passed verification, finish only the outstanding record, INDEX checks or notification for that revision under section 3. Do not start a new update. Instruction-file recovery and explicit fixed-version repair or reproduction retain the established revision.

Resumption on ordinary runs is limited to recorded targets. Duplicate deliveries do not repeat completed work or notifications.

## 5. Records, notifications, and scope

Briefly report only actual updates, the start and final result of missing-content recovery, unfinished work, unverified matters, and needed decisions to the configured destination. Unchanged existence or update checks need no notification. Do not repeat an unchanged problem; report resolution, changed impact, or a newly needed decision.

Maintenance can read designated recovery sources but cannot write to GitHub or synchronize a second cloud copy. Finishing maintenance ends only this step. If a separately authorized backup shares this registration, follow its own schedule, destination, permissions and retry state. A presence check alone never establishes that backup inputs are complete. For either shared or separate runs, verify restored files and use the agreed protection against overlapping writes while capturing a complete, stable copy. A later start alone cannot establish that recovery finished. Hold the affected copy if recovery is in progress or stability is unknown. Keep the last usable backup intact while inputs are missing, partial or unreconciled.

Retain only minimal maintenance state in records, excluding instruction bodies, credentials, conversations, attachments, and other work. Do not recreate an existing record as empty or include deletion of backups or preserved edits in an update.

During maintenance, do not update provider-managed connected plugins, install a second dot-toolkit copy, select new packages, add or bulk-update dependencies, change authentication or permissions, or create/change recurring registrations including this task's own registration. Do not stop or delete the registration because one run ended or failed.

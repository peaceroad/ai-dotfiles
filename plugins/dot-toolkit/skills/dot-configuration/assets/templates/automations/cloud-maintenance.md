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
- Packages authorized for recovery and updates (names and source refs, or none): {{MAINTENANCE_PACKAGES}}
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

Match retries to the same registration, scheduled occurrence, step and target. Reconcile pending effects and resume only unfinished work. A completed comparison, even one that found no changes, must not run again for the same occurrence if upstream advances.

If fixed targets are healthy, no unfinished work or unresolved reappearance remains, and this is not an update run, end this maintenance operation without reading bodies, hashes, or descendant inventories, or adding notifications or records. This does not establish content integrity or latest-version status. The no-body/inventory-check rule applies to this maintenance check; it does not skip or forbid the necessary comparison in a separately authorized and configured external backup step.

## 2. Recover missing instruction files

Recover only confirmed missing instruction files listed in the recovery map, using the designated existing backup. Match the current authoritative source, references, and exclusions; do not reactivate retired instructions. Hold only affected targets when sources are outdated or references are unresolved; do not guess an unmerged PR or another recovery source.

For a directly edited standalone skill, use only a designated, verified backup of the complete skill and preserve existing edits and selection. Do not require an adoption record. A backup repository or a missing record does not establish Git package management. Resolve any Git source ref to one concrete revision for recovery. Recheck absence immediately before placement; do not overwrite existing files or unexplained edits. Check the types, permissions, and allowed locations of needed parent directories. After placement, verify agreement with the source and required references.

This does not include bulk main-tracking updates of instruction files, new backups, writes to their sources, or synchronization. Backup text does not grant new authority.

## 3. Recover and update packages

For every recovery, update, or resumed package operation, use only Git packages named in this registration that still contain a skill selected in the existing INDEX (or are themselves selected standalone skills). Honor each listed source ref. An empty package list enables no package maintenance. If the registration does not establish the target scope, hold package changes until it is resolved; the INDEX alone cannot supply it. Do not treat a missing INDEX as empty selection or regenerate it from adoption records.

Only when recovery or updates are needed, read the adopted `dot-toolkit:dot-guidelines` maintenance procedure and required references. Reconcile the source, previously adopted revision, and actual files, then apply the common procedure within these conditions:

- On ordinary runs, prepare confirmed missing targets from latest main. After reconciling targets returned after known disappearance or read failure with the known state, compare eligible targets with main without waiting for an update run. Do not use a main comparison to bypass unresolved reappearance or local edits. On update runs, also compare selected targets that are present. Explicit version choices take precedence.
- Compare the previously adopted source with the current installation to protect local additions, changes, and deletions. Distinguish them from confirmed missing content, this operation's partial results, and an evidenced rollback. Do not overwrite a target if its comparison baseline or treatment of differences is unresolved.
- Prepare a complete target from one source revision, preserving agreed local edits. Before placement, resolve conflicting local changes and identify dependencies on the installation being switched, including already loaded instructions, later rereading, pending writes, and verification or acceptance requiring that installation. Hold placement only for affected targets while such dependencies or conflicting writes continue or their state or ownership is unknown. A continuing project, assignment, completion or waiting indicator, or elapsed time alone does not establish a conflict or its resolution. Release the hold when those dependencies and conflicting writes have ended and no waiting step will reread or modify the installation. If an existing execution is demonstrably isolated on a verified, available fixed revision with no dependency on that installation or conflicting write, do not hold solely for older-version use or its pending independent result. A fixed-revision label alone is insufficient; nonexistent or unrelated results are not prerequisites. Recheck immediately before placement; do not start new dependent steps during switching and verification. Preserve prior results with their reference revision and recoverable source; retain version attribution when integrating independently verified results and do not treat them as evidence for a different revision. Start the next dependent step against the verified coherent revision, without changing explicit version choices. Apply the other placement conditions and continue independent maintenance.
- After placement, compare actual files with the prepared candidate including preserved edits, check required references, and record only the verified adopted revision. Do not create a per-file hash ledger. If existing Git or direct comparisons provide sufficient evidence, do not add a helper run.

A daily comparison is not a daily rewrite. Do not replace a target or rewrite its adoption record when its package contents are unchanged and nothing is missing or unfinished, including when upstream changed only outside that package. Do not automatically select newly bundled skills; resolve selected-skill removals or renames before proceeding. Preserve INDEX selection and update only necessary descriptions and references. If lost local edits cannot be restored, report the gap rather than claiming recovery. Report gaps in the fixed targets for changed selections or references without editing registrations.

## 4. Interruption and resumption

Use the existing execution record to retain only the target, old/new source identities, preserved local edits, unfinished step, and other state needed to resume. Do not add a separate ledger or detailed file history for ordinary checks.

On resumption, reconcile actual files, adoption records, INDEX, and existing unfinished work. Do not repeat an uncertain write without checking, or assume ownership of another in-flight operation. Old timestamps or silence do not establish completion. Hold only targets whose ownership or current state remains unresolved.

If placement and verification are incomplete, check the tracked branch, main by default. If it advanced, prepare the entire affected target again from the new revision, preserving later edits; do not fill the remainder of an old attempt with newer files. If placement and verification succeeded and only recording or notification remains, finalize that result. Instruction-file recovery and explicit fixed-version repair or reproduction retain the established revision.

Resumption on ordinary runs is limited to recorded targets. Duplicate deliveries do not repeat completed work or notifications.

## 5. Records, notifications, and scope

Briefly report only actual updates, the start and final result of missing-content recovery, unfinished work, unverified matters, and needed decisions to the configured destination. Unchanged existence or update checks need no notification. Do not repeat an unchanged problem; report resolution, changed impact, or a newly needed decision.

Maintenance can read designated recovery sources but cannot write to GitHub or synchronize a second cloud copy. Finishing maintenance ends only this step. If a separately authorized backup shares this registration, follow its own schedule, destination, permissions and retry state. A presence check alone never establishes that backup inputs are complete. For either shared or separate runs, verify restored files and use the agreed protection against overlapping writes while capturing a complete, stable copy. A later start alone cannot establish that recovery finished. Hold the affected copy if recovery is in progress or stability is unknown. Keep the last usable backup intact while inputs are missing, partial or unreconciled.

Retain only minimal maintenance state in records, excluding instruction bodies, credentials, conversations, attachments, and other work. Do not recreate an existing record as empty or include deletion of backups or preserved edits in an update.

During maintenance, do not update provider-managed connected plugins, install a second dot-toolkit copy, select new packages, add or bulk-update dependencies, change authentication or permissions, or create/change recurring registrations including this task's own registration. Do not stop or delete the registration because one run ended or failed.

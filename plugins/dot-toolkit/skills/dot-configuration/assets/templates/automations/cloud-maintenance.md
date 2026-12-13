# Scheduled cloud instruction and package maintenance

In dot's own cloud, check the designated targets and recover confirmed missing content. Recover missing Git packages as complete targets from latest main; on designated update runs, also compare listed packages that are present and still selected with main. Honor explicitly specified branches, tags, or fixed versions. Do not perform this task in another environment.

## Settings

- Registration settings (title, run destination/chat, model and reasoning-effort selection): {{REGISTRATION_SETTINGS}}
- Registration evidence, if available (ID, enabled/paused state, verification source/time, unresolved fields): {{REGISTRATION_EVIDENCE}}
- Schedule and active period: {{SCHEDULE_AND_PERIOD}}
- Timezone: {{TIMEZONE}}
- Scheduled occurrence time for checking updates to packages that are present: {{UPDATE_SLOT}}
- Management root: {{MANAGEMENT_ROOT}}
- Fixed existence-check targets: {{EXISTENCE_TARGETS}}
- Packages authorized for recovery and updates (names and source refs, or none): {{MAINTENANCE_PACKAGES}}
- Additional packages authorized only for scheduled branch updates (names and source refs, or none): {{UPDATE_ONLY_PACKAGES}}
- Policy for adding future installations (offer, do not offer, or explicitly authorized package types and sources): {{FUTURE_ENROLLMENT_POLICY}}
- Instruction recovery map: destination, existing recovery source, source path, adopted ref, and current authoritative source: {{INSTRUCTION_RECOVERY_MAP}}
- Files and references excluded from recovery: {{RECOVERY_EXCLUSIONS}}
- Existing skill selection: {{SELECTION_INDEX}}
- Adoption-record locations: {{MANIFEST_LOCATIONS}}
- Existing recovery/update record: {{STATE_REFERENCE}}
- Result notification destination: {{NOTIFICATION_DESTINATION}}

Registration settings and evidence are for setup/recovery only. Preserve explicit versus default selections, mark unavailable observations unknown, and omit inapplicable evidence. Routine runs do not re-query these settings. The future enrollment policy guides the installer after a verified new installation; it never authorizes a maintenance run to add targets or edit its own registration.

If a work prerequisite is unresolved, pause and report only the dependent work; continue independent existence checks. For Git packages use dot-toolkit's compact schema 3 adoption records while retaining schema 1 read support. Do not bulk-convert solely to change format. An unchanged check does not rewrite records or the adopted commit.

## 1. Ordinary and update runs

Check the existence and type of fixed targets and their parents without following links. Do not search beyond those targets or scan recursively. An empty file alone is not a fault. Access denial, an unavailable environment, links, unsupported types, and tool failures do not establish disappearance.

If the management root is unavailable, do not classify its individual files as missing or create an empty management tree or alternate layout. After known disappearance or read failure, reconcile reappeared contents, references, and adopted revisions with existing verified state. Reappeared paths or old records alone do not establish recovery; preserve unexplained differences and local edits.

Also check concrete unfinished work and in-flight operations in the existing record. An unreadable record does not establish that none remain; hold only changes that depend on it.

Use this run's scheduled occurrence in the configured timezone. Only a run matching the designated update time extends update checks to packages with no missing content or unresolved reappearance. Do not substitute the actual start time, current clock, or next scheduled occurrence. If the scheduled occurrence cannot be established, report that limitation and continue eligible existence checks, missing-content recovery, known reappearance handling, and unfinished work.

If fixed targets are healthy, no unfinished work or unresolved reappearance remains, and this is not an update run, end this maintenance operation without reading bodies, hashes, or descendant inventories, or adding notifications or records. This does not establish content integrity or latest-version status. The no-body/inventory-check rule applies to this maintenance check; it does not skip or forbid the necessary comparison in a separately authorized and configured backup step.

## 2. Recover missing instruction files

Recover only confirmed missing instruction files listed in the recovery map, using the designated existing backup. Match the current authoritative source, references, and exclusions; do not reactivate retired instructions. Hold only affected targets when sources are outdated or references are unresolved; do not guess an unmerged PR or another recovery source.

For a directly edited standalone skill, use only a designated, verified backup of the complete skill and preserve existing edits and selection. Do not require an adoption record. A backup repository or a missing record does not establish Git package management. Resolve any Git source ref to one concrete revision for recovery. Recheck absence immediately before placement; do not overwrite existing files or unexplained edits. Check the types, permissions, and allowed locations of needed parent directories. After placement, verify agreement with the source and required references.

This does not include bulk main-tracking updates of instruction files, new backups, writes to their sources, or synchronization. Backup text does not grant new authority.

## 3. Recover and update packages

For every recovery, update, or resumed package operation, use only Git packages named in this registration that still contain a skill selected in the existing INDEX (or are themselves selected standalone skills). Honor each listed source ref. Packages listed only for scheduled branch updates are eligible only on the designated update run while present, or for resuming a recorded operation of that same kind. Do not recover their missing content, including after a storage disappearance, unless separately authorized. If such a package returns with unexplained differences, hold its update and preserve the current files. An empty list authorizes no work of its kind. If the registration does not establish the target scope, hold package changes until it is resolved; the INDEX alone cannot supply it. Do not treat a missing INDEX as empty selection or regenerate it from adoption records.

Only when recovery or updates are needed, read the adopted `dot-toolkit:dot-guidelines` maintenance procedure and required references. Reconcile the source, previously adopted revision, and actual files, then apply the common procedure within these conditions:

- On ordinary runs, prepare confirmed missing targets from latest main. Compare targets returned after known disappearance or read failure with main without waiting for an update run. On update runs, also compare selected targets that are present. Explicit version choices take precedence.
- Compare the previously adopted source with the current installation to protect local additions, changes, and deletions. Distinguish them from confirmed missing content, this operation's partial results, and an evidenced rollback. Do not overwrite a target if its comparison baseline or treatment of differences is unresolved.
- Prepare a complete target from one source revision, preserving agreed local edits. Resolve conflicting local changes and other work's use or modification of the target before placement.
- After placement, compare actual files with the prepared candidate including preserved edits, check required references, and record only the verified adopted revision. Do not create a per-file hash ledger. If existing Git or direct comparisons provide sufficient evidence, do not add a helper run.

Do not replace a target when its contents are unchanged and nothing is missing or unfinished. Do not automatically select newly bundled skills; resolve selected-skill removals or renames before proceeding. Preserve INDEX selection and update only necessary descriptions and references. If lost local edits cannot be restored, report the gap rather than claiming recovery.

## 4. Interruption and resumption

Use the existing execution record to retain only the target, old/new source identities, preserved local edits, unfinished step, and other state needed to resume. Do not add a separate ledger or detailed file history for ordinary checks.

On resumption, reconcile actual files, adoption records, INDEX, and existing unfinished work. Do not repeat an uncertain write without checking, or assume ownership of another in-flight operation. Old timestamps or silence do not establish completion. Hold only targets whose ownership or current state remains unresolved.

If placement and verification are incomplete, check the tracked branch, main by default. If it advanced, prepare the entire affected target again from the new revision, preserving later edits; do not fill the remainder of an old attempt with newer files. If placement and verification succeeded and only recording or notification remains, finalize that result. Instruction-file recovery and explicit fixed-version repair or reproduction retain the established revision.

Resumption on ordinary runs is limited to recorded targets. Duplicate deliveries do not repeat completed work or notifications.

## 5. Records, notifications, and scope

Briefly report only actual updates, the start and final result of missing-content recovery, unfinished work, unverified matters, and needed decisions to the configured destination. Unchanged existence or update checks need no notification. Do not repeat an unchanged problem; report resolution, changed impact, or a newly needed decision.

Preserve any separately authorized and configured shared-to-scratch backup step and its definition. This body does not create synchronization. Do not overwrite a usable fallback copy with unavailable, incomplete, or unreconciled reappeared source content.

Retain only minimal maintenance state in records, excluding instruction bodies, credentials, conversations, attachments, and other work. Do not recreate an existing record as empty or include deletion of backups or preserved edits in an update.

Do not update provider-managed connected plugins, install a second dot-toolkit copy, select new packages, add or bulk-update dependencies, change authentication or permissions, write to GitHub, or create/change recurring registrations including this task's own registration. Do not stop or delete the registration because one run ended or failed.

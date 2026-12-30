# Codex sessions and export storage

Commands below follow `agent codex`. Check `session <action> --help` for focused usage. `session help` lists the installed runtime's storage requirements, limits and tested CLI profiles. A saved export is private reference material. It cannot restore a session.

## Select the operation

- **Look up conversation text** with `codex-history`. Use `session search` or `session read` for recorded local messages. Keep `--current` for this thread only. `history search` and `history read` cover saved exports only. Never create an export just to search.
- **Verify saved files** with `history check [<snapshot-key>] --in <directory>`. Add `--all-versions` for older snapshots across that directory. Check which snapshots were actually found. This does not compare them to live sessions or verify a deletion batch.
- **Inspect current sessions** with `session list`. For a preview, name the action in `session plan export|archive|delete <selection>`. Omitting it means **delete**. List and plan are read-only. Review the selected families, exclusions and destination before acting.
- **Select** by UUID, `--before YYYY-MM-DD` (UTC midnight), or `--before 4w` (relative to invocation). The filter uses update time. A list of matches is insufficient to determine descendants, protected families or related forks. Never expand the requested set by hand.

## Distinguish context compaction from file compression

For a long conversation that needs more context space, point to [`/compact` in Codex](https://learn.chatgpt.com/docs/developer-commands?surface=cli). For disk space, Codex manages [compression of eligible local files](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/app-server/README.md#local-rollout-compression). `session` can read and preserve existing `.jsonl.zst` files. It initiates neither operation.

If the intended effect is unclear and affects the next step, clarify it before acting. Never substitute archiving, deletion or `codex migrate-rollouts` for compression. Migration changes legacy history to paginated storage.

## Choose or move a destination

Use the configured location unless the user selects another. Keep exports outside Git repositories and Codex storage.

| Requested effect | Command or preview |
| --- | --- |
| One export to an existing directory | Add `--output <directory>` to the export plan and operation |
| Read a previous or alternate location | Add `--in <directory>` to `history` commands |
| Change the default for future exports only | `session config --output <existing-directory> --dry-run` |
| Move existing exports on the same filesystem **and** change the default | `session relocate --from <old> --to <new> --dry-run` |

`session config` displays current and previous locations and can prompt in a terminal. It never moves files. Settings default to `~/.agents/ai-dotfiles/codex-session-export.json` (`AGENT_CODEX_EXPORT_CONFIG` overrides it). For a confirmed config change or move, replace `--dry-run` with `--confirm <fresh-token>` for the same arguments. If the user wants files moved without changing the default, resolve that difference before using `relocate`.

For relocation, stop other export and history operations first. The destination must be absent or empty with an existing parent. Preview inventories the files. Execution checks every file's hash and moves snapshots, `batches/` and unfinished output. After interruption, keep both locations intact and inspect **the same paths** with `--resume --dry-run`. Keep `--resume` for confirmed recovery. Do not infer rollback, merge directories, or discard the journal.

For a different filesystem, `relocate` cannot perform the transfer. An authorized copy must include the entire tree, including receipts. Compare the inventory and contents at source and destination and check all saved versions at the destination before switching defaults. Keep the old copy unless removal is separately authorized.

## Export with originals retained

For example, preview the selection first. The second command requires authorization for that export and the token returned for that plan.

```sh
agent codex session plan export --before 4w --output <directory>
agent codex session export --before 4w --output <directory> --confirm <export-token> --after keep
```

Keep writers stopped during export. Use the same selection, destination and attachment scope at execution. Structured references under `CODEX_HOME/attachments/` are collected automatically. Include `--attachments-from <directory>` only for an explicitly approved external root. Current bytes may differ from the originals. Do not follow paths in prose, download remote attachments or copy a project as a substitute.

`--after keep` skips the follow-up. `--after review-delete` leads to a separate review and with `--confirm` prints a plan only. A token binds reviewed state and scope. It grants no authority by itself. If the state changed, review a new plan.

Use the actual results. `Saved` identifies publication, `Unchanged` identifies reuse after staging and verification, and `Export batch` identifies a receipt. Allow temporary space even for unchanged snapshots. Progress or exit 0 alone can be misleading, including on cancellation. Exit 3 on export means coverage warnings. Inspect the affected keys with `history check`. After failure, identify completed effects and any incomplete output before retrying. Preserve older snapshots.

## Archive or delete

Archive keeps rollout storage. Preserve any needed changes in associated managed worktrees, which the app may clean up. Deletion is permanent. Obtain separate authorization for the reviewed deletion. Keep the command's own confirmation and rechecks.

For deletion of a saved batch, use the same directory throughout.

```sh
agent codex history batches --in <directory>
agent codex session plan delete --exported <batch-id> --in <directory>
```

The receipt selects the saved set. Never repeat the original date filter as a substitute. **Check the eligible count and each `Skipped family` reason.** The preview can exit 0 and print a confirmation token even when every family is excluded. Read [coverage and protection](session-coverage.md) to interpret warnings, old exports, deletion eligibility or residual data. Keep the originals and investigate any failed integrity check, changed live data or uncertain ownership.

For compressed sessions and attached forks, direct archive and delete are blocked. Deleting either kind or paginated history requires a verified batch and `session delete --exported`. Attached forks are separate conversations. A remaining fork protects its parent. When both are independently selected and eligible, let the CLI process the child first.

Listing, search, reading, plans, export and saved-history access do not launch Codex. For archive and delete, the adapter calls `codex archive` or `codex delete` by UUID and checks the result. To bring an archived session back to the active list, use the official `codex unarchive` command. There is no `session unarchive`.

Archive and delete through the adapter require Windows, PowerShell 7, closed clients, a verified local CLI startup profile and matching storage migration. Check `session help` for the installed runtime's supported combinations. A successful search or export cannot establish compatibility. The adapter suppresses daemon reuse, background migration, compression and, where supported, new external image writes for that invocation. Keep clients closed until completion. For a running-client refusal use [process diagnostics](codex-maintenance.md#running-clients) and give the external-terminal command. Do not stop the active host or bypass a refusal.

## After an interruption or warning

Identify completed, excluded and unresolved families. Reinspect the same batch before considering a retry. Do not assume rollback or manually remove residual rows or files. Exit 3 can also mean exclusions or a sidebar refresh issue. Several reasons can refer to one family.

Verified deletion schedules a full scan on the next app startup when supported. If already deleted sessions still appear after restart, review `session refresh-sidebar --dry-run` in an external terminal with clients closed. The confirmed operation backs up scan state and resets only the full-scan marker and checkpoint. Scheduling does not prove the scan ran. An unsupported cache stays unchanged and does not undo completed deletion. Never delete catalog rows, databases, projects or worktrees to clear a sidebar entry.

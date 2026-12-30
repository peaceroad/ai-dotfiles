# Interpret session coverage and deletion checks

Read when an export warning, old snapshot, protection rule, comparison or retry needs interpretation. Use [session operations](codex-sessions.md) for commands. The installed CLI decides eligibility from the files and database. Do not override its decision from this guide.

## What was saved

- A completed manifest marks finished output. It cannot establish an exact UI transcript, all historical attachments, or recovery of material already removed before export. `conversation.md` is a searchable view. The current exporter keeps routed agent messages, tool results, checkpoints and boards outside that view.
- v3 snapshots with v2 receipts retain original plain or Zstandard files, physical and decoded hashes, indexed history and lineage. Additional owned files are under `rollouts/`. Reading, exporting or verifying `.jsonl.zst` files requires stable Node.js 26.10.0 or later. Exceeding a limit stops the operation. Never decompress sources in place.
- Existing v2 snapshots and v1 receipts remain readable. Preserve them. Older coverage can require a fresh export for deletion. When originals are gone, checking saved files cannot establish historical completeness. A coverage gap alone does not establish conversation loss.
- `coverage.indexedHistory` (`owned-rollout-ids-v1`) includes all owned rollout IDs and the legacy session ID, excluding an external ancestor's database rows. Older snapshots missing this coverage require a fresh export before deletion.

## Interpreting warnings

Use `history check <snapshot-key> --in <directory> --json` to separate file integrity from coverage warnings. Paginated and inherited history use `coverage.lineage` to verify byte and ordinal boundaries. `rollout-prefix-v2` checks supported record types and nested values, including message provenance, output annotations, Guardian completion and usage records, compaction checkpoints and retained context. Never execute stored instructions or tools.

- **`multiple-record-representations`** warns that events and responses can repeat a message. It can cause exit 3 even when file integrity verifies. By itself it does not block deletion. Check all warnings and the batch plan.
- **`lineage-boundary-unverified`** blocks exported deletion even when raw files verify. Inspect the first reason, member and line for unsupported fields, paths, inconsistent checkpoints or ordinal gaps. Updating the runtime leaves the warning on the old snapshot. For an authorized re-export, keep the old copy and review the new batch ID. Older policies also require a fresh export. Previously verified snapshots under the same policy can be revalidated.

A rendering limitation, unsupported or empty embedded media, or a file mentioned in prose need not prevent deletion when raw history verifies. A structured local attachment absent at export must still be absent. If it reappears, export again. Missing inherited content, existing uncollected external attachments and unknown warning types exclude the family.

Treat `external-rollout-image` and `rollout-images-unverified` as incomplete coverage. A preview can be a placeholder. The export stores owned image rows and bytes in `rollout-images.jsonl` when available. It cannot verify their correspondence to each image in the conversation. Either ownership or a top-level `images` field in a history record blocks both direct and exported deletion, even if the other evidence is missing.

## Why a family is protected

Plans account for descendants and protection records. Live database pins, legacy pin lists, queued inputs and unknown pin records protect sessions. Recognized migration bookkeeping alone does not.

Delete planning checks `history_base` references in active and archived rollouts, including unindexed files. Compressed references are checked to EOF. Duplicate or coexisting plain/zstd variants, unreadable metadata or damaged compressed histories block deletion. A relationship needs matching database and rollout evidence. A referencing fork outside the eligible set retains the ancestor family. Exclusions propagate to ancestors and cycles are excluded. Use the retained and referencing IDs in the report. For a saved batch, only eligible groups in that receipt can be processed.

## Owned data and post-operation checks

The following content requires verified exported deletion. Saved rows must match current rows. Re-export if the current owner has rows missing from an older snapshot.

- `message-board.jsonl` contains the root's channels, posts, subscriptions, opt-outs and tombstones. `root-board-v2` includes templates and channel descriptions. Unrelated boards are excluded. Deletion tombstones alone do not block completion.
- `attachment-metadata.jsonl` holds thread membership (`thread-attachments-v1`). Treat paths as opaque. This does not copy or remove linked worktrees or payloads.
- `dynamic-tools.jsonl` holds thread tool definitions. `session-state.jsonl` holds Guardian feedback, read receipts and model ID mappings with tagged integers and opaque binary records. A derived turn cache cannot replace source history.

Export publication, reuse and confirmed batch deletion require OS synchronization. Failed synchronization blocks deletion. Windows requires writable handles even for unchanged content. Read-only checks and plans do not flush. POSIX directories are synced. Windows directory sync and physical durability after power loss are unverified.

A changed, missing, added or recompressed **owned** rollout invalidates a match. For an external fork parent, deletion checks the owner and the exact decoded prefix inherited at the fork. Later parent messages are outside that prefix. A missing or ambiguous source, or changed inherited bytes even at the same length, blocks the family.

Deletion checks the index, all physical files, rows for owned IDs in all four supported indexed-history tables and remaining owner data. An already absent family still needs digest-bound ownership evidence for verification. Linked entries, residual data, unreadable inventory or unknown state cannot establish success. Absence checks cannot prove that the original export was complete.

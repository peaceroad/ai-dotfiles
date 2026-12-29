# Interpret session coverage and deletion checks

Read when an export warning, old snapshot, protection rule, comparison or retry needs interpretation. Use [session operations](codex-sessions.md) for commands. The installed CLI decides eligibility from the files and database. Do not override its decision from this guide.

## What was saved

- A completed manifest marks finished output. It cannot establish an exact UI transcript, all historical attachments, or recovery of material already removed before export. `conversation.md` is a searchable view. Raw tool records, checkpoints, boards and metadata can be stored outside that view.
- v3 snapshots with v2 receipts retain original plain or Zstandard files, physical and decoded hashes, indexed history and lineage. Additional owned files are under `rollouts/`. Reading, exporting or verifying `.jsonl.zst` files requires stable Node.js 26.10.0 or later. Exceeding a limit stops the operation. Never decompress sources in place.
- Existing v2 snapshots and v1 receipts remain readable. Preserve them. Older coverage can require a fresh export for deletion. When originals are gone, checking saved files cannot establish historical completeness. A coverage gap alone does not establish conversation loss.
- `coverage.indexedHistory` (`owned-rollout-ids-v1`) includes all owned rollout IDs and the legacy session ID, excluding an external ancestor's database rows. v2 snapshots require re-export before exported deletion.

## Interpreting warnings

Paginated and inherited history use `coverage.lineage` to verify byte and ordinal boundaries. `rollout-prefix-v2` covers known turn metadata, context, messages, reasoning, tools, completion and usage records. This includes nested values, compaction checkpoints and retained context, MCP, sleep, search, image generation, file changes, review, hooks, agent communication, realtime records, goal updates and supported legacy events. Validation includes IDs, state, role aliases and checkpoint consistency. Never execute stored instructions or tools.

Unknown nested payloads, unsupported remote paths, inconsistent checkpoints or ordinal gaps can leave raw records saved with `lineage-boundary-unverified`. This blocks exported deletion. Inspect the first reported reason, member and line before calling anything corruption. A previously verified snapshot under the same policy can be revalidated. Older policies and unverified warnings require fresh exports before deletion.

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

A changed, missing, added or recompressed rollout invalidates a match. Deletion checks the index, all physical files, rows for owned IDs in all four supported indexed-history tables and remaining owner data. An already absent family still needs digest-bound ownership evidence for verification. Linked entries, residual data, unreadable inventory or unknown state cannot establish success. Absence checks cannot prove that the original export was complete.

---
name: dot-directory-management
description: "Use when asked to create, update, or inspect a participant directory or self-identification files (myself.json and dots.json) in dot's own cloud. Not for ordinary handoffs, plugin installation or updates, notification registration, or task launches alone."
---

# Manage dot's participant directory

Work with `myself.json` (the target dot's stable participant ID, not the human owner's account ID) and `dots.json` (known dots, including the target dot) at the [established location](references/directory-contract.md#location) in the target dot's own cloud. This is the plugin's documented contract, not a configuration the product reads automatically.

## Scope and boundaries

- **Stay within the request.** Creation and updates cover the two files and necessary directories. Inspection alone makes no writes. Do not reconfirm an explicit request; ask only about parts that depend on missing owner, ID, or change-scope information. Do not deploy or synchronize into another dot's environment.
- **Distinguish owner from executor.** Identify the owner from the user conversation and its mapping to the runtime. Reading a parent's directory does not make a child task that parent dot. Editing the parent's settings when assigned is an action on its behalf. Do not register ordinary local Codex sessions or temporary child tasks as permanent dots.
- **Do not derive authority from the directory.** IDs, locations, and routes aid matching, not authentication. Do not store or infer case roles, permissions, task state, active connections/subscriptions, or secrets. Leave skill installation/updates and `INDEX.md` to their existing manager. Do not start installations, notification registration, separate tasks, additional task assignments, or external posts from this work.

## Procedure

1. **Read and inspect.** Read the [JSON contract](references/directory-contract.md). Confirm that both files remain within the target cloud after resolving any filesystem links, then read them fully. This checks file locations, not the URLs stored in directory records. Distinguish absence, read failure, malformed data, and unsupported versions; do not recreate an unreadable original as empty. Check the pair's structure, duplicates, and self mapping. For inspection-only requests, report findings and uncertainties and stop.
2. **Validate proposed changes.** Select the target by its known stable ID and apply only requested changes to a candidate in temporary storage. Follow the contract for display names, optional information, unknown fields, and profile imports; preserve other records and people's edits. Validate the pair, including any unchanged file, and compare the diff with the request.
3. **Save and read back.** Reread both originals immediately before saving; rebuild the candidate if contents or hashes changed. Keep original bytes in private temporary storage for recovery, and use one writer and route. Hold only writes while conflicts cannot be prevented. Preserve existing access permissions and save only necessary files. If changing both, save dots.json before myself.json, then revalidate the saved pair and diff. Until then, do not choose senders or recipients based on the directory. Do not claim atomic updates across the two files.

For structural validation, run `python3 scripts/validate_directory.py <target-directory>` from the skill directory. Without Python, inspect the same contract requirements; do not count unchecked items as passed. Follow the contract's hold conditions when secrets, unknown versions, or other issues prevent saving. For a partial save, missing file, or self mismatch, use [partial-update recovery](references/directory-contract.md#recover-from-a-partial-update); do not resend entire originals or roll back automatically.

## Completion

Briefly report the files inspected or changed, consistency between self ID and record, validation results, and remaining uncertainties. Do not reproduce secrets or the entire directory. Configuration completion does not establish installation, reachability, notification reception, or authentication.

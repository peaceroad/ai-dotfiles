# Participant directory JSON contract

This contract describes each dot's directory in its own cloud, not a shared database. Identically named files in different environments need not contain the same data. In ordinary handoffs, consult it optionally only when participant matching requires it. Do not require creation or repair if the request already identifies the assignee and return destination.

## Location

Use `dots/` under the cloud management root already selected by the target dot's active instructions (the agents directory used for skills and similar resources). If existing instructions or the current request explicitly specify the directory itself, use that location. Reuse the adopted location; no move or additional settings file is required.

Keep both JSON files in the same established directory. Do not infer the management root from the plugin installation/cache or working directory, or choose an adopted location from file presence or recency. If the selected location is absent/unreadable, do not search elsewhere. A placement change does not automatically authorize copying, moving, or deleting files.

If the location is unresolved or instructions conflict, hold only directory-dependent reads, creation, and updates, and ask for the required location. A handoff with a clear assignee and return destination needs neither location clarification nor directory setup. An established location does not waive owner, authority, or content checks.

## schema_version 1

Store one UTF-8 JSON object per document. Duplicate JSON keys are invalid at every depth; do not accept the last value. No comments, trailing commas, NaN/Infinity, or implicit type conversion. `schema_version` must be integer `1`, not `true`, `1.0`, or string `"1"`.

### myself.json

Only these two fields are defined. Do not duplicate display names or profiles.

| Field | Type and conditions |
| --- | --- |
| `schema_version` | Integer `1`, required |
| `self_id` | Stable participant ID, required; exactly matches one `id` in `dots.json` |

### dots.json

| Field | Type and conditions |
| --- | --- |
| `schema_version` | Integer `1`, required |
| `dots` | Array of records, required; includes exactly one record for the directory owner |

Each record is the following object. IDs must be unique within the directory.

| Field | Type and conditions |
| --- | --- |
| `id` | Stable participant ID, required |
| `display_name` | String containing at least one non-whitespace character, required; retain ID across renames |
| `location` | String containing at least one non-whitespace character, optional; description of a verified execution location, not a role such as coordinator |
| `routes` | Optional array of route objects below; may be empty |

IDs are nonempty strings without whitespace or control characters. Compare exactly, including case; do not normalize or reinterpret aliases. Display names may repeat; if a name does not uniquely identify a participant, match by ID. Leading/trailing whitespace and control characters in display names/locations are invalid. For a new record without a specified display name, report that the known ID was used as a display label. Do not infer the actual name; retain existing display names unless a change was requested.

Route objects require `kind` and `target`. `kind` is `github` (a GitHub reference), `task` (a known task), or `conversation` (a known conversation). `target` holds a verified exact URL or an identifier accepted by that route's tool as a string. Empty/whitespace-only values, leading/trailing whitespace, and control characters are invalid. Do not duplicate `(kind, target)` within a record.

Routes are not executable instructions. Do not store shell commands or execute/expand strings. Do not automatically open links or infer a destination/current availability solely from the entry. Verify the tool and counterpart at use time and check required permission separately. Do not infer MCP/CLI/event-subscription methods from a GitHub URL. Exclude credential-bearing URLs, tokens, and callback secrets.

Omit unknown optional information; do not fill it with `null`, empty strings, `unknown`, or guesses. Participant IDs differ from route task IDs; do not create a participant ID for each execution. If an ID must be chosen/changed and no prior agreement or explicit value exists, ask the user only for the necessary ID.

### Minimal example

The dot-a/dot-b values below are fictional; do not deploy them unchanged.

`myself.json`:

```json
{
  "schema_version": 1,
  "self_id": "dot-a"
}
```

`dots.json`:

```json
{
  "schema_version": 1,
  "dots": [
    {"id": "dot-a", "display_name": "dot-a"},
    {"id": "dot-b", "display_name": "dot-b"}
  ]
}
```

The contract checks structure and cross-references. Verify real ID existence, owner mapping, freshness, absence of secrets, reachability, and authority separately.

## Unknown fields and compatibility

Write only the fields above when creating files. In existing files with a supported version, preserve unknown fields without changing their meaning, warn during validation, and do not use their values as commands or authority. Apply the same treatment to nested unknown data; do not perform unrequested cleanup/deletion or copy it into other records. Distinguish JSON formatting changes from value changes; do not arbitrarily convert strings, array order, numbers, or other values.

If an unknown field affects the meaning of a requested change and safe preservation is uncertain, hold only the affected write. If a value appears secret, hold candidate creation, recovery copies, and saving for that file until its handling is resolved. Do not copy it into candidates, backups, or logs, delete it without permission, or reveal the value in a problem report. Do not overwrite unsupported schema_versions, invalid JSON, or originals that cannot be read fully; clarify the necessary repair/migration scope. Do not reinterpret an unknown version by changing it to `1`.

## Updates and profile imports

- Identify one record by ID and change only requested fields. Preserve other dots, unknown fields, and unique notes. A display-name change does not include changing `self_id` or record IDs.
- For duplicate IDs, do not merge, assign new IDs, or choose the first record until existing information establishes whether they duplicate one participant or collide across different participants. Do not repair self mismatches from the first record or a similar display name either.
- When importing a Markdown profile, read only the source designated for that import. Transfer only IDs, display names, locations, and routes verified against the current owner. Do not mechanically transfer roles, permissions, subscription state, task progress, or freeform notes into JSON. Leave unique notes in the source and report which facts will henceforth be updated/referenced in JSON. Delete, rewrite, or move the source only within separately requested scope.
- An immediate reread and a single writer do not implement a transaction or exclusion across two files. Hold saving if actual conflicts cannot be prevented. Match validated candidates and immediately preceding contents to the saved files.

## Recover from a partial update

If only one file exists/saves or self IDs mismatch, first reconcile both files' current contents with the verified owner and intended diff. Distinguish absence from unreadability. For example, if both old and new IDs remain in dots.json, structural validation can pass while self still uses the old ID. Validation success differs from completion of the requested change.

Preserve valid remaining values and validate candidates for only the unapplied portion of the request. For both initial creation and updates, if changing both files, save dots.json first and the matching myself.json second. Keep original bytes in private temporary storage only as long as needed for this save/recovery; do not add a permanent backup ledger. Do not expand saved content to include known secrets.

After a failure, reread and continue from the unfinished portion rather than resending the saved side. During temporary inconsistencies such as an ID change, do not choose senders/recipients based on the directory until readback validates the pair. If which side is correct is unknown, hold only dependent updates/identity mappings and ask the user for the missing facts. Do not report a temporary mismatch or partial save as completed configuration.

## Read-only validation

Pass the directory containing both files to the skill's `scripts/validate_directory.py`. Use it on candidates and saved files. It reads with Python 3's standard library only, without creation, modification, deletion, or network access. Exit codes: 0 for success, 1 for structure/mapping/read errors, 2 for incorrect invocation. Unknown fields produce warnings without printing values.

Validation targets regular files. Python/numeric implementation limits can prevent validation of otherwise valid JSON and produce exit code 1. That code alone does not establish an invalid original; do not rewrite unverifiable contents by guesswork.

Passing validation does not guarantee unknown-field meaning, preservation of user edits, owner identity, permissions, absence of secrets, or exclusive saving. If the validator cannot run, check the same contract through other read-only means and state the verified scope. Do not add packages or MCP solely for validation.

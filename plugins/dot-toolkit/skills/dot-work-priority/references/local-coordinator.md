# Local record and CLI contract

## Stored data

The CLI uses no network and executes no jobs, tasks, or sends. It requires the Python 3 standard library and Linux `flock` and `O_NOFOLLOW`. It does not cover routes bypassing the CLI, processes sharing one worker ID, or exclusion across hosts.

Mutable configuration and state live in `ledger.json` under the private directory required by `--state-dir`. Its parent must exist. The CLI rejects locations inside the plugin; also keep state outside repositories and other distribution sources. No fixed location, real channel, participant, or case is bundled.

The CLI locks the state directory itself. `status` and `list` can inspect an empty directory without creating a lock file. Initialization checks confirmation and scope before creating a directory. Existing stores with a `.lock` file retain it and the CLI honors that lock as well. Use the updated CLI for all callers of a newly created store so they share the same lock.

The ledger contains:

- `schema_version`: currently 1. Do not guess unsupported formats.
- `store_id` and `revision`: generation and revision, supplied from the latest read for every update.
- `scope.sources` and `scope.routes`: configured intake and route IDs, not evidence of reception eligibility or sending permission. No scope-change command exists. Preserve records and separately design an authorized migration if scope changes.
- `history.confirmed` and `evidence_ref`: whether prior holds, existing results, and uncertain operations were reconciled. New stores are always unconfirmed. The operator performs reconciliation; the CLI verifies neither existence, contents, nor authority of the reference.
- `primary`: priority job `run_id`, `state`, and UTC `observed_at`. This records the operator's observation, not measured launch or completion.
- `items`: only `event_id`, `source_id`, `message_id`, `thread_id`, `route`, `state`, `worker_run_id`, `ack_id`, and `result_id`. No message bodies, materials, summaries, or credentials.

IDs are 1–200 ASCII letters/digits or `_ . : + -`, starting with a letter/digit. Preserve them as strings, including decimal Slack IDs. Do not replace `thread_id=null` with a root-message ID; resolve sending targets under the source service's contract. Do not embed prose or secrets in IDs; character validation is not secret detection. If real IDs do not fit, use the existing manager or explicitly design support instead of truncating, rounding, or substituting IDs.

## Adoption and commands

Set `C` to this skill's `scripts/coordinator.py` and `S` to the authorized private state location. Read `STORE` and `REV` from `status` or `list` immediately before each update. The following IDs are fictional; use verified deployment values.

```sh
python3 -B "$C" --state-dir "$S" status
python3 -B "$C" --state-dir "$S" list

# Only after initial adoption or a recovery decision; this does not restore history.
python3 -B "$C" --state-dir "$S" init --confirm-new-store \
  --json '{"sources":["source-demo"],"routes":["direct","scheduled"]}'

# After reconciling remaining work and uncertain operations against real sources.
python3 -B "$C" --state-dir "$S" confirm-history \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"evidence_ref":"reconciliation-demo"}'

# Refresh STORE and REV after each update. Do not record fictional state as real.
python3 -B "$C" --state-dir "$S" set-primary \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"run_id":"run-demo","state":"waiting"}'

python3 -B "$C" --state-dir "$S" enqueue \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"event_id":"event-demo","source_id":"source-demo","message_id":"message-demo","thread_id":null,"route":"direct"}'

# Record only a verified acknowledgment; the item may remain pending.
python3 -B "$C" --state-dir "$S" record-ack \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"event_id":"event-demo","ack_id":"ack-demo"}'

python3 -B "$C" --state-dir "$S" transition \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"event_id":"event-demo","worker_run_id":"worker-demo","state":"in_progress"}'
```

Use `--json -` for stdin. Exit 0 means success; input, record, safety, or I/O failure returns 2. Errors omit input contents and OS path details. Missing state returns `record_status=unconfirmed`, `items=null`, and `claim_block=state_missing`, not a confirmed empty queue.

Only `init` creates state locations/records. It does not overwrite an existing ledger or unknown files. New real events may be enqueued before history confirmation, but cannot start until `confirm-history` records reconciliation. Creating a store does not establish that no prior cases existed.

## Starts, ownership, and transitions

Priority state is `running`, `waiting`, `stopped`, `failed`, `completed`, or `unknown`. Missing/unknown primary state, unconfirmed history, or `running` blocks item transitions to `in_progress`. `waiting` permits a claim, but the caller must verify no conflicting side effects remain active.

Replacing a primary run in `running`, `waiting`, or `unknown` is rejected unless `set-primary --replace-run EXACT_OLD_RUN_ID` is used after reconciling the original run and obtaining any needed permission. The flag does not obtain approval. There is no timed release.

Starting primary `running` is rejected while history is unconfirmed or an item is `in_progress`/`unknown`. This is a record boundary; it does not stop an already-running external process. Record the primary run immediately before launch and do not launch if recording fails. During recovery, treat the actual runtime as authoritative for a discovered run, and do not start new work before history reconciliation. Change its state only after confirming actual waiting/stoppage.

Item transitions:

- `pending → in_progress` claims ownership.
- `pending → cancelled` ends an unstarted request after its cancellation is confirmed. This is allowed while primary work runs or history is unconfirmed, but only for that verified request.
- `in_progress → approval_wait / unknown / delivered / failed / cancelled / pending`.
- `approval_wait → in_progress / unknown / failed / cancelled / pending`.
- `unknown → in_progress / failed / cancelled / delivered / pending` requires prior reconciliation of the external outcome; the CLI does not perform it.
- `failed → pending` lets the same worker re-enqueue; retry permission and safety remain separate decisions.
- `delivered` and `cancelled` are terminal; reconfirming the same state is allowed.

Non-pending states require a worker ID and allow updates only from that worker. Returning to `pending` releases ownership. There is no forced takeover or timed expiry. Use [recovery](recovery.md) if an owner is lost.

`delivered` requires a verified `result_id`. An existing `ack_id` or `result_id` cannot be replaced with a different value. Re-enqueueing the same event/identity returns the existing item without resetting state. Conflicting identity or the same source/message under a different event is rejected.

Stale `store_id` or `revision` rejects an update. Reconcile fresh records and actual operations instead of mechanically substituting new values and retrying. Ledger rollback can reproduce a generation/revision, so these fields alone do not reliably detect reuse of an old backup.

## File protection and limits

State directories must be owned by the current user with mode 0700. Files must be regular, mode 0600, and have one hardlink. Symlink path components, invalid permissions, corrupt JSON, duplicate keys, unsupported formats, and undeclared keys are rejected. Do not widen permissions to bypass checks.

JSON input/output is limited to 2 MiB; terminal items remain in the ledger. At capacity, intake and updates fail. There is no automatic removal or compaction. For continued operation, check capacity and, when needed, stop writes, preserve records, and migrate to an authorized new generation through the [recovery reconciliation](recovery.md). Hitting capacity does not mean work or sending completed.

The CLI uses local exclusion, same-directory temporary files, `fsync`, and atomic replacement. After a post-write failure, read back state before retrying. External sends are outside that transaction; missing `ack_id` or `result_id` does not prove nothing was sent. Complete exclusion and durability across bypassing routes, OS failure, other hosts, or ledger rollback are not guaranteed.

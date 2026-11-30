# Backup and recovery

## Separate stable components from mutable state

Version the skill, CLI, references, and synthetic tests. Real intake sources, request/worker/run IDs, history, approval references, and delivery outcomes are private state; keep them out of skills and public tests or logs. Identifiers alone may be confidential.

Retrieving the plugin restores procedures and code, not the queue, permissions, running processes, or reception routes. Installation does not start execution, sending, recurring work, or adoption of settings.

Back up state through a separately authorized operation. Establish the scope, destination, sharing boundaries, and retention; stop writes and preserve a consistent ledger with equivalent access controls. The CLI provides no automatic backup, encryption, discovery, external transfer, or deletion.

## Missing, corrupt, or rolled-back state

1. Stop conflicting starts and resends. Do not reinterpret unreadable records, invalid format, or denied access as first setup or an empty queue. Independent authorized work may continue.
2. Preserve existing records. Reconcile remaining work and in-flight or uncertain operations against original intake, runtime, delivery destinations, and deliverables. Timestamps alone do not establish completion. Identify unknown scope.
3. Do not overwrite the active location with an older ledger from the same generation. Verify that every old writer has stopped. Do not switch generations while unstoppable operations or late results remain unresolved.
4. If reconstruction needs a new private location and generation, establish authorization for that purpose and scope. `init` creates an unconfirmed ledger, not a completed recovery. Register only verified unfinished requests; do not re-enqueue completed or delivered work as pending.
5. Do not confirm history until outstanding owners, uncertain effects, and missing-event scope are reconciled. If evidence is partial, retain that limit, hold dependent starts, and seek the necessary decision.
6. Keep the reconciliation evidence for remaining work, existing results, and disposition of original operations in the private location, and pass its identifier to `confirm-history`. Record the priority job's actual state too. Recheck the original location immediately before sending or starting.

Forced ownership release, direct ledger edits, and overwriting with old backups are not ordinary resumption procedures. If additional recovery is needed, preserve the current ledger and compare proposed changes against actual external state. The CLI's evidence reference is an operator assertion, not independently verified correctness.

## Post-adoption checks

Within authorized tests, verify whether runtime start/wait/resume/end boundaries update state, incoming requests use enqueueing and ownership, and an available mechanism considers deferred work afterward. The real integration must check original threads, sending permission, and actual outcomes.

Local test success is distinct from reception, delivery, or resumption in a real service. Before observing the integration, do not claim it is deployed, resumes automatically, or prevents duplicate sending.

---
name: dot-work-priority
description: "Use when recurring work and incoming requests compete and need shared priority, deferral, or ownership decisions, including resumption and missing-state reconciliation. Not for an independent request, schedule registration, or general advice about task priorities."
---

# Coordinate work priority and deferred requests

Continue the priority work without losing incoming requests, and identify what may proceed next. Use actual execution, waiting, completion, and current instructions; a time window alone does not establish that work is running.

## Scope

- Use the existing runtime or adopted system of record for state, exclusion, and resumption. Do not add another ledger for the same purpose. Adopt the optional CLI only when no state system is designated, or when an explicit migration is authorized. An unavailable adopted store does not authorize a replacement ledger. The CLI is not a scheduler, executor, or sending tool.
- Identify the priority work, deferral conditions, intake sources, ownership, and recheck triggers from current instructions. Do not invent priority rules or recurring checks. Continue within existing authorization and hold only actions requiring missing permission.
- Check eligibility to receive work, execution, separate-task creation, and sending/publication/attachments separately. Enqueueing, claims, and local configuration do not establish permission.

Apply queue and ownership steps only to work governed by the adopted coordination policy. Independent replies or work outside that policy do not need a new ledger entry. Preserve existing holds, uncertain delivery, and known global stops.

## Workflow

1. **Reconcile current state.** Check current instructions, the priority job's actual state, the existing queue, and uncertain operations. Do not release a running record because its timestamp is old. Missing, corrupt, or incompatible records are unknown, not empty or complete.
2. **Receive the request.** Identify a real request from an authorized source. When acknowledgment is required, check permission and existing replies in the original thread before sending it; deferring production does not silently remove a required acknowledgment. Preserve message, thread, and event IDs exactly and avoid duplicate enqueueing.
3. **Start or defer.** Defer conflicting production while the priority work is actually running. During input or approval waits, check whether work with side effects has stopped, then choose independent authorized work. Distinguish completion, stoppage, and failure; failure alone does not indefinitely block other requests. When execution state is unknown, hold only conflicting starts while reconciling it.
4. **Establish ownership.** Claim the work before starting. Do not take over from an active owner based only on elapsed time. When priority work resumes and conflicts with another job, hand over at an execution boundary where work can actually stop. Updating a record does not stop or resume execution.
5. **Reconsider deferred work.** Revisit the queue after an observed change such as waiting, completion, stoppage, a revised request, or a worker's return. Recheck the original request, existing deliverables, duplicate processing, return destination, and current permission, then continue unfinished work. If order is unspecified, use existing deadlines, dependencies, and receipt order; ask only when reprioritization affects a commitment.
6. **Record results.** Distinguish work completed, delivery accepted, and delivery verified. Reconcile the original operation and destination before retrying an unknown send. Return verified results and remaining dependencies, and end monitoring that is no longer needed.

The runtime owns waiting and resumption. If continuation is unavailable, report current state and the next required check without promising automatic resumption or a start time. Use bundled `dot-codex-workflow` only when a handoff needs a participant contract.

## Local records and recovery

Read [the record and CLI contract](references/local-coordinator.md) when adopting or running the CLI. `scripts/coordinator.py` stores identifiers, state, and references to verified outcomes, not message bodies or materials.

Specify an authorized private state location for the workflow. Keep mutable configuration and state outside source, installed skills, and distribution packages. Read [backup and recovery](references/recovery.md) when state backup or restoration is requested. Restoring the skill and restoring in-flight state are separate operations.

This skill does not guarantee prevention of wrong deliveries, complete deduplication, or automatic resumption. Local locking covers cooperating record updates through this CLI, not an atomic transaction with external sending or other execution routes.

# {{PAGE_TITLE}}

## Coordination contract

- Work scope and authorized readers/writers: {{SCOPE_AND_ACCESS}}
- Operating procedure, including eligibility and response routes: {{OPERATING_GUIDANCE}}
- Priority rule and evidence used to determine active work: {{PRIORITY_RULE}}
- Read/update checkpoints and applicable lightweight path: {{CHECKPOINTS}}
- Ownership and guarded-update method for conflicting effects: {{COORDINATION_METHOD}}
- Current control state and covered work: {{CONTROL_STATE_AND_COVERAGE}}
- Existing migration or legacy-work conditions, if applicable: {{TRANSITION_RULES_OR_REMOVE}}

This Page coordinates only the stated work; it does not grant sending, sharing, or execution permission. Retain minimal identifiers and state, not source messages, material, detailed summaries, or credentials. Ordinary replies and independent work need no new queue or claim unless the adopted workflow identifies a conflict requiring coordination. Work that the adopted procedure can handle without this Page's state needs no Page read; unavailable access alone does not stop that independent path. Known holds, transition restrictions, ownership conflicts, and uncertain delivery still require their applicable checks.

## Current priority work

{{CURRENT_PRIORITY_WORK_OR_CONFIRMED_NONE_OR_UNKNOWN}}

Use current execution evidence to distinguish running, waiting, completed, and unknown. Old timestamps alone do not establish whether work is active. Uncertainty about unrelated priority work is not proof of a conflicting owner for every new request.

## Queued or held work

{{CURRENT_ITEMS_OR_CONFIRMED_NONE_OR_UNKNOWN}}

For items needing coordination, retain the original request/item identity, exact response destination when relevant, route, owner, state, next action, and only the evidence needed to reconcile the operation. Redelivery or a new runtime run ID does not make the same request new work. An empty current list does not establish the absence of earlier unresolved work.

## Ownership, delivery, and recovery

When taking new ownership, apply the adopted priority decision and claim in one guarded operation if they share state; proceed only after the claim succeeds. For ongoing work under your confirmed ownership, continue without claiming again, rechecking state at the adopted checkpoints. Preserve another worker's ownership and known cancellation. Resolve a conflict or uncertain save from the current item and operation evidence; a read alone is not a lock, and elapsed time is not permission to take over.

For externally delivered results, distinguish ready, sending, accepted, confirmed, and unknown outcomes as needed by the adopted workflow. A completed artifact or missing message ID does not prove delivery or non-delivery. Reconcile the destination and operation result before retrying; do not reset unknown outcomes or replay a whole job to obtain a response.

If state or access is unavailable, keep it unknown and pause dependent claims, ownership transfers, resumptions, or sends. Do not initialize an empty replacement. Resume only through an authorized available execution route; editing this Page does not itself launch work, create a subscription, or guarantee a future wake-up.

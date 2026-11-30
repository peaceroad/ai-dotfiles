# Pages, direct routes, and outage recovery

Read when passing resumption information through Pages, switching an active handoff to a direct route, or reconciling changes pending during a GitHub outage. Do not add a Page or GitHub synchronization to a handoff that starts and finishes through fixed materials/tasks without GitHub.

## Conditions for switching to a direct route

Verify the designated task's connection, access, and work permissions. When sharing a Page, verify that the recipient has successfully retrieved the required version and content scope. A link alone does not establish access; if unreadable, include the minimum authorized information in the request or confirm the necessary sharing permission.

Assign one writer to a branch or file. Do not add conflicting writes through the new route until the old route has stopped or its operations can be reconciled. Participant names and start comments are not atomic locks; obtain necessary exclusion through the runtime.

## Records and direct handoffs

A Page's description does not substitute for code or execution results.

When a direct route or outage requires a record, use the designated case Page or an authorized location. Keep only the state needed to resume and, if later GitHub updates are planned, the pending changes. Do not add a ledger when existing task records suffice. Saving a Page does not authorize transferring the entire conversation or sharing it on GitHub.

Update Pages under the current editing-tool contract, matching the latest version/hash. On conflict or unknown outcome, read back; do not overwrite people's edits or resend saved portions. Verify saving and recipient retrieval separately.

During a GitHub outage, distinguish failures to read, post, and update refs. Record the last verified version, in-flight operations or unknown outcomes, and unsynchronized changes. Continue only when the [conditions for a direct route](#conditions-for-switching-to-a-direct-route) are met; do not bypass a denial. If both GitHub and Pages are unavailable, continue only with an already-authorized storage destination and execution conditions; otherwise hold operations that require records.

On recovery, follow [reconciliation after recovery](#reconciliation-after-recovery). Track pending changes and verified commit/comment references; do not maintain indefinite, full-text, bidirectional synchronization.

## Reconciliation after recovery

Once GitHub recovers, reread current refs, issues/PRs, new instructions/cancellations, reviews/CI, and unconfirmed operations on the old route. Compare outage-time changes with remote changes; do not unilaterally prefer the Page or local state. Rereview/retest as required for integration; do not carry old-SHA results forward unconditionally.

If sharing code changes is in scope, perform the authorized commit/push or equivalent update and read back the confirmed remote SHA and contents. Then update the original issue/PR with decisions, results, and unresolved matters permitted for sharing, and verify that destination too. Mark the record synchronized only after confirming everything that must be reflected now. If both code and summary are required, wait for both confirmations. Do not require commits or pushes for review-only work. If only the push succeeds, distinguish code reflected from summary pending; do not repeat the push.

Updating GitHub neither transfers the conversation nor establishes that the original Codex task retrieved it. If delivery to the recipient is in scope, confirm retrieval and reconciliation with the target SHA and current working tree. Do not confuse pending retrieval, such as while a PC is off, with completion.

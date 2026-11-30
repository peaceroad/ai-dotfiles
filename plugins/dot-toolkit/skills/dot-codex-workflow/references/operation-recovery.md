# Operation recovery and cancellation

Read before the affected action when retrying, writing concurrently to the same target, reconciling an unknown outcome, or handling changed instructions/cancellation. Distinguish establishing an operation's outcome from deciding whether its result still applies to new instructions.

## Duplicates, conflicts, and unknown outcomes

Before retrying a task launch, post, commit/push, PR creation, merge, or similar action, inspect existing tasks, posts, refs, or PRs at the destination. Do not repeat an operation whose identifiers, destination, version, and content match and whose purpose is already fulfilled.

Before retrying reception registration, also reconcile existing settings and in-flight operations. Follow [evidence for configuration checks](continuation-and-events.md#evidence-for-configuration-checks) to distinguish a result established by a save response from cases that require additional current-state retrieval.

- A lost response or cancellation indicator alone does not establish non-execution, success, or user cancellation. Match the actual state to the original operation. If non-execution is confirmed, proceed when valid permission and safe retry conditions remain. If the outcome is unknown but the contract guarantees safe resubmission, reuse the same identifier and contract.
- If incomplete readback or ambiguous correlation leaves the outcome unknown and no safe retry guarantee prevents duplicates, hold only that write and report the missing evidence.
- Order writes to the same branch/file and preserve others' changes. Use available comparison conditions. A participant name or start comment is not a lock; if serialization or exclusion cannot be verified, use one execution route for that target.
- On resumption or ownership transfer, reconcile current external state and in-flight operations, then continue from unfinished work. Do not let late results for superseded requests overwrite current progress.

When verification is unavailable, distinguish tool-specific usage conditions, connection/retrieval failures, insufficient state evidence, and lack of permission for the operation itself. An unavailable query does not alone revoke authorization for registration or the underlying work. Do not bypass a denial; seek other permitted evidence and hold only actions dependent on unresolved gaps. If needed, ask for the specific missing check or decision instead of renewed permission for the same target, scope, and conditions.

## Changed instructions and cancellation

When the user changes, narrows, or cancels the request, stop affected new actions and notify active participants through an authorized route. Use available cancellation mechanisms within their scope, and verify whether execution stopped. Receiving the instruction or stopping monitoring does not establish that external processing stopped.

For operations that cannot be canceled, reconcile the outcome and separately decide whether it applies to the revised purpose. Do not report completed side effects as undone merely because instructions changed.

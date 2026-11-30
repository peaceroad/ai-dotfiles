# Basic handoff contract

Both sender and recipient match the target, assignee, and result, including for a one-off manual review. Follow the [shared boundaries](../SKILL.md#shared-boundaries) for authorization.

## Minimum handoff contract

Include the information needed for this decision. Do not duplicate information already clear in the request or readable references.

- **Purpose and scope:** Desired result, completion criteria, target repository/materials/issue/PR, files, and exclusions.
- **Version:** For a single-version assessment, a commit SHA or fixed-material reference. For a diff review, fixed BASE/HEAD and comparison method. For edits, the baseline and whether uncommitted changes exist.
- **Participants and permissions:** Coordinator, recipient, execution location, and authorized actions and boundaries, such as reading, editing, or posting.
- **Evidence:** Specification, expected behavior, reproduction conditions, related findings, and the version, commands, and results of completed checks; identify checks not run and why.
- **Return:** Exact destination, findings or revised artifact, version actually inspected or changed, verification, remaining issues, and next decision.

Do not require a comparison base for a full review of a single commit. For diff reviews, do not supply only moving branch names: specify `BASE...HEAD`, direct comparison between commits, or individual files. `BASE...HEAD` compares the merge-base with HEAD, not the fixed BASE directly with HEAD. Distinguish fixed BASE, the current base-branch tip, and merge-base.

Materials may be identified by a version or content hash; do not require a commit or push solely to obtain a SHA. For uncommitted edits, return the baseline SHA and identifying information for the diff; do not call the baseline SHA the deliverable's SHA. Only when using a packet of scoped materials, match the request ID/version and `packet_sha256`; hold if the same ID/version has a different hash. Code SHA, the commit storing a packet, and content hash are distinct. Hashes do not authenticate identity.

## Match participants and responsibilities

Map participant IDs, roles, actual tasks or return destinations, and GitHub accounts when used to the user conversation or verified routes. This mapping is enough to start a one-off manual return; automatic reception registration is not a prerequisite.

Distinguish the case, request, execution, and returned artifact version. A rereview of the same PR is not necessarily redelivery of the same work. Use the [comment contract](comment-contract.md) to correlate GitHub requests/posts, and existing task identifiers and request content for direct routes. Preserve the request ID/version/result relationship across route changes; corrected results must identify the original result.

## Records and acceptance

Use the original Git repository for code and history, the original issue/PR or designated task for shared requests/results, and the runtime plus actual refs/posts to verify operation outcomes. When using an issue, follow [issue progress](issue-progress.md) instead of maintaining duplicate overall state and detailed results.

Distinguish request sent, accepted, running, result submitted, and coordinator verification. A worker's "done" means a result was returned; evidence still needs checking. When blocked, state the missing prerequisite and how to resolve it. Distinguish cancellation requested from cancellation confirmed, and overall task closure from the state of remaining external operations.

The recipient checks access to the specified version before starting. The coordinator matches the returned target, version, scope, and verification to the request and actual artifacts. If HEAD or base advances, retain the record as an assessment of the old version; recheck only the applicability of evidence used for the current decision. Follow [review and verification](review-and-verification.md) for rereview and CI decisions.

## Resume from decisions and actual adoption

When work crosses participants or environments and adoption status could change the next action, keep a short current summary in the existing case record: decisions to preserve and their rationale, what is actually implemented and where/version, checks passed under which conditions, and the smallest remaining change. Link to evidence instead of copying logs or creating another ledger. Do not require this format for every small task.

Before additional work, reconcile that summary with the actual target. Distinguish an agreed design, a working prototype, integration, and deployment. Reuse components and checks whose conditions still apply. If a prerequisite exists only in a prototype, identify the missing integration before redesigning dependent work; integration still requires the applicable authority. Reassess when conditions changed, evidence is insufficient, or an inconsistency is found, stating the reason and affected scope. The summary does not grant permission or start work automatically.

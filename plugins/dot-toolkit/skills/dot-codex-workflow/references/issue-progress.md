# Track progress at issue level

Choose the record location by where the overall purpose and remaining work can be tracked. For coordination without manual delivery, also check [round-trip routes and prerequisites](coordination-patterns.md#invocation-routes) when choosing, alongside the content-based distinctions below.

- An issue can organize consultation/research goals and open questions. An issue alone is enough when manual retrieval or another verified return route suffices; do not assume standalone issue events support automatic reception.
- A PR alone suffices when one change covers purpose through verification and completion. Changes may include requested designs, research materials, or evaluations, not only code.
- Use an issue and PRs to coordinate multiple changes/PRs or post-merge tests.

Prefer existing records; do not add an issue to a direct return. Creation, body edits, comments, and closure must each stay within [current permissions](../SKILL.md#shared-boundaries). The body-management rules below apply when using an issue.

When linking a partial PR to an issue with remaining work, use ordinary reference links. Do not add closing keywords/links that close the issue on merge. Reconcile existing links during [pre-merge checks](merge-and-completion.md#before-merging).

## Make current state clear in the body

Keep one overall status summary at the start of the issue body so readers can understand the purpose, progress, and next work without rereading history. Use only information shareable at that issue's visibility.

```text
State: ready / working / waiting / blocked / done, with a short reason
Update owner: person/role shareable with this issue's readers, if needed
Purpose and completion criteria: outcomes to verify for the whole issue
Target: work scope and shareable links to PRs/target versions
Next action or wait: next work and awaited results/decisions
Related results: each PR's role and shareable links to detailed results
```

`ready` means the authorized next action can begin; `working`, execution confirmed; `waiting`, awaiting results/answers; `blocked`, a missing prerequisite and resolution identified; `done`, **the entire issue's completion criteria verified**. This differs in scope and meaning from result/done in a comment. If independent work remains, keep the overall state ready/working; waits may be noted alongside it. Do not mark cancellation as done; record the reason and remaining external operations.

## Visibility and detail locations

Under the [shared boundaries](../SKILL.md#shared-boundaries), keep shareable consultations and decision rationale affecting the whole issue or multiple PRs on the issue, and individual changes/reviews/verification on the relevant PR. For automatic coordination through PR events, keep the case's requests/results on the PR and the overall state and exact references on the issue. Do not conduct the same request/discussion in both places; consolidate the latest overall state in the issue body.

When using existing issue details, link the needed posts/fixed materials instead of copying them fully. A route that receives a notification in one location and reads another must verify retrieval, request correlation, and the return route for detecting/retrieving answers. Saving an answer to an issue alone does not return it to a participant waiting on a PR.

Reconcile internal assignments, launch requests, and return routes in authorized private conversations/tasks or equivalent locations. Do not expose participant IDs or task links merely to fill public fields; anonymizing an internal assignment alone does not make it publishable. Reflect only technical conclusions/evidence authorized for sharing from private results into public records.

In a private issue/PR whose target, counterpart, and shared content the user approved, the [comment contract](comment-contract.md) may be used for inter-agent handoffs. Privacy alone does not establish permission, nor is a new private repository required.

Without an issue, track current state in the existing PR or designated task. Do not add record locations for their own sake. Body state is a summary, not authority, code, evidence of execution state, or a lock. Advance state according to the meanings above and verified results, not prose cleanup or a participant's completion claim alone.

## Updates and ownership transfer

One update owner consolidates meaningful changes; others return results/proposed edits. Participant mappings may stay in private records. Do not maintain a competing overall state in a "latest status" comment or PR body.

Read the latest body before updating and preserve others' purposes, requirements, and edits. Use available version/update-time comparison conditions and read back the intended saved content. An owner name is not a lock. At transfer, reconcile the old owner's update cessation and in-flight outcomes, then pass current results and remaining work to the new owner. If conflicting updates cannot be safely ordered, hold that body update and continue independent reads.

## Next steps and completion

The coordinator connects returned results to the purpose and remaining work, then advances authorized consultation, organization, fixes, or verification. For another-task assignments, check [roles and routes](coordination-patterns.md#assign-execution-to-another-task). Wait only for work dependent on results/permission; if no other work can proceed, use the runtime's waiting mechanism.

After a PR merges, update which criteria it satisfied and what remains. A merged PR alone does not make the issue done/closed; check overall completion criteria and closure permission. Conversely, do not prolong completion with unrequested improvements once the requested outcome is achieved.

# Choose roles and routes

Choose the assignee, execution location, and return destination separately. This applies whether dot or Codex coordinates. Check authority under the [shared boundaries](../SKILL.md#shared-boundaries), and versions/request content under the [basic contract](handoff-and-state.md).

## Assign roles

For authorized shared work on the same version and purpose, designate one coordinator to issue requests and integrate results. Assign implementation and review within that permission; naming separate roles does not require separate executors, and the coordinator may also implement. Launching the same work through multiple routes requires runtime exclusion and duplicate prevention. If those guarantees cannot be verified, use one launcher and route.

For an authorized independent review, pass the purpose, diff, and evidence to a separate executor or review context. Do not ask for agreement with the author's conclusion or call your own recheck independent review. If required independence cannot be obtained within permission, hold only the decision that requires it and report the gap. Another agent on the same GitHub account is not a separate formal approver.

When transferring ownership, pass the current version, unresolved issues, in-flight operations/outcomes, and return destination. Confirm that the previous owner stopped conflicting writes. Follow [issue progress](issue-progress.md) for updates to the overall issue body.

## Invocation routes

Choose separately where to record the exchange and how the recipient will receive the request and return the result. Prefer suitable existing locations/routes. Readable records alone do not establish automatic reception.

- **Product-native Work/Codex tasks:** For authorized creation or continuation, use the available task tools on the specified connected computer or supported cloud environment. Follow [task assignment checks](#assign-execution-to-another-task) below, and use the returned task identifier and supported status, result, and follow-up mechanisms. When these meet the handoff needs, no additional GitHub issue/PR, Page, or notification subscription is needed. A user-accessible task remains subject to explicit approval; it is not an internal subagent merely because dot launches it.
- **Existing parent/child tasks:** Use the runtime's standard return. The destination is the actual launcher; do not assume it reaches another main dot or independent session.
- **GitHub:** Manual handoffs can retrieve requests/results from the original issue/PR. Without manual delivery, even for one exchange, inspect supported events and both sides' prerequisites when choosing the record location, and confirm [reception readiness](continuation-and-events.md#participation-and-reception-readiness) before posting. Choose one request/result location according to [issue and PR roles](issue-progress.md), and correlate with the [comment contract](comment-contract.md).
- **Direct sharing of fixed materials:** Use readable fixed materials and an authorized return destination without publishing to GitHub. Attach the minimum shareable material only when a reference is insufficient, such as for uncommitted changes. Read [direct routes and recovery](direct-handoff-and-recovery.md) when Pages or route switching is needed.

If the active connection supports PR events but not ordinary issues, consider a supported PR route for automatic requests/results. This is a decision based on that connection, not a ban on issue records or a product specification shared by all environments.

First consider an existing PR with the same purpose and permission scope. Otherwise, an authorized design proposal, comparison document, or evaluation result may become a PR if the change itself merits preservation/review. Verify permission separately for a new PR, publication of materials, or broader reception scope. Do not default to unrelated PRs or dummy diffs created solely for notifications. If no suitable target/route exists, report the gap and choose an authorized direct route or manual return. Do not silently convert requested automatic coordination to a hand-delivered workflow.

If reception setup needs a new PR number, first verify available events, preparation methods, and permission, then create the authorized materials PR if needed. Mark reception as being prepared; do not include the execution request yet. After creation, use [configuration evidence](continuation-and-events.md#evidence-for-configuration-checks) to verify saved settings tied to that PR, confirm readiness on both sides, and only then post the request. PR creation does not substitute for subscription registration or launching the recipient.

A notification prompts reading a result. A saved post or accepted notification does not establish reception or work started. Without receipt evidence, report the request as sent; if unsent, report the handoff as prepared. Explicitly identify any missing route to launch the counterpart.

## Assign execution to another task

Distinguish new-task creation, additional work in an existing task, and work in the current conversation. Check the [explicit-approval boundary](../SKILL.md#shared-boundaries); calling it a consultation with dot does not remove that condition. Without permission, continue independent work instead of searching for a launch destination. For authorized Work/Codex creation or additional work, use [launch preflight](launch-preflight.md) and check only conditions applicable to the selected environment and tool.

From the actual launch/additional-assignment tool contract, check the following. Stop route discovery once the route is chosen.

1. Can the designated task be created or continued in the target account/environment?
2. Is there access to the repository, ref, and materials, consistent with the authorized scope?
3. How will the task identifier/link, status/results, further instructions, and cancellation be obtained or verified?

Do not assume the counterpart can read the parent conversation; make the request self-contained in purpose, scope, and return destination. If the environment is prepared after launch, include recipient-side access checks for materials/tools as the first step. Creation accepted is distinct from main work started or completed.

Being able to launch local Codex from dot does not establish that the reverse direction or an independent session can do the same. If the specified destination is unavailable, state the missing prerequisite; an authorized manual request draft may be prepared. Do not switch environments/tasks without permission.

## Before adding another route

Only consider MCP Events with verified connection, subscription, and body retrieval when neither GitHub sharing nor standard returns can be used and an independent session needs automatic notification. See [receiving results through events](continuation-and-events.md#receive-results-through-events). Do not require a custom server solely to return results.

Choose the execution location and GitHub operation method separately too. A connected API may work without CLI authentication, but inspect supported actions, permissions, and result verification before use. Committing through an API does not launch a separate Codex task. Do not call limited API retrieval a clone; check [retrieval limits](review-and-verification.md#limits-of-retrieved-materials). Do not guarantee unverified pricing, task accounting, or bidirectional launch support.

# Merge and completion

Read when merging is in scope. Follow [review and verification](review-and-verification.md) for review results and check meanings, and establish the following for the latest target version.

## Before merging

Permission to edit a PR or a favorable review does not establish merge permission. Check that merging is authorized for this work and that current GitHub state satisfies the following.

1. The repository, PR, base, and current HEAD are intended and consistent with the latest user instructions/approval conditions.
2. Applicable branch protection, rulesets, required approval reviews, and permitted merge methods are satisfied. Unavailable rules do not mean no restrictions; explanatory comments do not count as formal approval.
3. The target versions/conclusions of required checks, conflicts, and unresolved mandatory fixes can be verified. `mergeable` describes test-merge feasibility; `true` does not establish all rules are satisfied. Resolve unknowns, for example by rereading; do not treat unknown as allowed.
4. If draft, changing to ready is permitted within the merge request and applicable authority. Removing draft status alone does not satisfy other conditions.
5. If merge/squash creates a new commit, the recorded subject will meet the user's instruction and repository conventions. Changing the PR title does not necessarily change that subject. Check the method's defaults/preview and tool schema, and explicitly set a supported subject field when needed. Do not change the selected merge method solely to set the subject. If the required subject cannot be safely specified/verified, explain the constraint before merging and choose a tool or operation route that supports it.
6. An expected SHA or equivalent comparison condition can protect against changes to the verified HEAD at execution. If HEAD changes, inspect the new diff and repeat affected checks.

Also identify issues that merging will automatically close, using closing links, the PR body, and commit messages incorporated under the merge method. If any target lacks satisfied completion criteria or closure permission, adjust closing relationships within permission. Hold that merge until safely resolved; do not proceed on the assumption that the issue can be reopened afterward.

For a merge queue, distinguish requirements before entry from checks on the `merge_group` generated afterward. Decide entry eligibility under current protection rules and the queue contract; do not demand post-entry check results before entry. Conversely, do not enqueue while pre-entry requirements are unknown/unmet or treat zero checks as passed. Zero checks alone are not a universal stop condition either; assess whether applicable rules require checks.

If the operation cannot be bound to the verified version and conflicting updates cannot be safely prevented, report the constraint and request a supported legitimate method or user action. Do not bypass by disabling protection, substituting self-approval, or omitting comparison conditions.

GitHub's REST API supports a `sha` condition for the PR HEAD to merge. Before writing, inspect the actual tool schema to establish whether that condition is exposed. Do not assume API and wrapper argument names match, or attempt an empty write to discover arguments. A mismatch error is a stop point for checking the new HEAD.

Merge dependent PRs one at a time in dependency order. Before the next merge, recheck its base/HEAD, resulting diff, specification consistency, and needed tests. Do not assume earlier checks remain valid after the preceding merge. If the execution method targets multiple PRs at once, verify permission/conditions for all instead of treating it as one PR. Do not include unrequested PRs.

## After merging

Acceptance of an asynchronous operation or queue entry is not completion. An asynchronous API's `enqueued` marks completion of enqueue processing, not the merge; check PR/queue state afterward. Detect failure, removal from the queue, or closure without merging, and recover within permission or report the needed decision according to the cause. A wait/retrieval timeout alone does not establish external failure or completed cancellation.

Verify the actual merged state and merge SHA on GitHub, and use diffs/history/content appropriate to the merge method to confirm that the intended changes reached the target base branch. For squash/rebase, do not require the original HEAD to be an ancestor of base. Also verify the actual subject of a merge/squash commit. Report mismatches; correcting a subject does not authorize rewriting published history.

Complete necessary final checks and PR records, then report to the user. If this PR is part of a larger issue, return to [issue progress](issue-progress.md), distinguish criteria satisfied by this PR from remaining work, and choose the overall next action. Do not automatically mark the overall issue done/closed after a PR merges; separately verify overall completion criteria and closure permission. If required post-merge processing is part of completion, check its results too. Treat branch deletion, releases, deployment, and installation as separate actions requiring appropriate request scope and permission.

## Specification references

- [GitHub Docs: Rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets): Check applicable rules together with branch protection.
- [GitHub REST API: Get a pull request](https://docs.github.com/en/rest/pulls/pulls#get-a-pull-request): `mergeable` is a test-merge calculation.
- [GitHub REST API: Merge a pull request](https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request): HEAD `sha` condition and merge methods; also check the current tool contract.
- [GitHub REST API: Asynchronous merge result](https://docs.github.com/en/rest/pulls/pulls#get-the-result-of-an-asynchronous-merge): Distinguish queue entry from actual merge.
- [GitHub Docs: Required check targets](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks): HEAD and test-merge evaluation.
- [GitHub Docs: Merge queues](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue): merge_group checks and removal conditions.
- [GitHub REST API: Combined status](https://docs.github.com/en/rest/commits/statuses#get-the-combined-status-for-a-specific-reference): `pending` with zero statuses.
- [GitHub Docs: Linking issues and PRs](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue): Automatic closure through closing keywords, manual links, and commit messages.

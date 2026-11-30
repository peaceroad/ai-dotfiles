# Review and verification

## Reviews and fixes

Before assessing against the purpose, specification, and reproduction conditions, establish the target version and reading scope; for diff reviews, also establish BASE/HEAD and comparison method. Where the diff alone is insufficient, read the necessary surrounding implementation or callers.

Findings should include impact, location, evidence or reproduction steps, and the required fix. Do not present speculation or unverified concerns as confirmed bugs. Distinguish existing defects from regressions in this change, and do not make out-of-scope improvements mandatory fixes.

The implementer evaluates findings and fixes them within permission. Run relevant tests; for a specification-boundary issue, check valid cases and neighboring invalid cases. Test counts or existing tests passing alone do not establish specification coverage or quality assurance.

If an isolated test fails, distinguish product behavior from stale assertions or an incomplete test environment. Compare before/after behavior under the same test conditions where applicable, and reconcile mocks and dependencies with actual declarations and state transitions. Correct the test setup without weakening required behavior; prefer assertions about outcomes and side effects over incidental source order. For changed guards, check normal execution and each blocking condition, using a counterexample that would fail if the protection were removed. Passing mocks do not establish browser or persistence behavior.

After fixes, pass the new HEAD, changes, disposition of each finding, test results, and unverified matters to the reviewer. Assess the diff from the previously reviewed version and its effects, then perform necessary rereview/retesting. Do not unconditionally transfer an old-HEAD LGTM to new HEAD. Reuse findings/checks verified as unaffected and applicable to the current decision. Consider rerunning unrelated checks in full only when required rules or new risks justify it.

If formal review submission is authorized, bind it to the HEAD actually read. Check whether the tool exposes REST API `commit_id` or an equivalent condition, and verify the returned target commit. Writing a SHA only in the body does not bind the review. Where omitting `commit_id` targets the latest HEAD at posting time, do not apply an old-version judgment to new HEAD.

When findings/results change, align conclusions in authorized PR bodies, response comments, and evaluation records. Do not rewrite someone else's review to make it approved; obtain that reviewer's recheck if needed.

## What checks establish

- **Local tests passed:** The reported environment, target version, and commands passed. This differs from independent review or all CI passing.
- **CI results exist:** Read the target SHA, check name, status, and conclusion. Distinguish review HEAD from the HEAD, test-merge, or merge_group SHA used for required checks, and verify its relationship to the PR. Do not mix results for unrelated versions.
- **Zero checks or zero pending checks:** This does not establish successful or running CI. Combined status can return `pending` with zero statuses; inspect counts, retrieval scope, and requirements too.
- **No CI:** Report this only when configuration and requirements have been verified; distinguish inability to retrieve them.
- **Required checks incomplete/failed:** Wait or fix under the protection rules. Do not unilaterally substitute local tests.

## Limits of retrieved materials

When using code retrieved through an API or similar route, record the source ref/commit and file scope. As needed, match tree SHA, paths, sizes, blob SHA, archive CRC, or other evidence to detect omissions/corruption that affect the decision. CRC alone does not prove retrieval of the correct version.

An empty body or failed text retrieval for a large/binary file does not mean the file is empty or unnecessary. Use a route appropriate to the content, such as a proper download mechanism returned by an authorized API. Do not call a limited retrieval a clone or complete snapshot. State retrieval limits when they affect verification.

## Specification references

- [GitHub REST API: Create a review](https://docs.github.com/en/rest/pulls/reviews#create-a-review-for-a-pull-request): Formal review `commit_id` and the target when omitted.
- [GitHub Docs: Required review approvals](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews): PR authors cannot approve their own PRs. Distinguish assessment in another context from formal approver requirements.
- [GitHub Docs: Required check targets](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks): HEAD and test-merge evaluation.
- [GitHub REST API: Combined status](https://docs.github.com/en/rest/commits/statuses#get-the-combined-status-for-a-specific-reference): `pending` with zero statuses.

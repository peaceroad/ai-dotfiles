# Scheduled skill candidate review

- Review purpose, recent-work window, and permitted inputs: {{REVIEW_SCOPE_AND_INPUTS}}
- Target dot and runtime: {{TARGET_ENVIRONMENT}}
- Managed resources: `{{WORKSPACE_BASE}}/ai-dotfiles/`
- Adopted guidance and permitted prior decisions (including relevant open and closed issues or pull requests, or none): {{COMPARISON_SOURCES}}
- Schedule, timezone, and recurrence end: {{SCHEDULE_TIMEZONE_AND_PERIOD}}
- Authorized private recommendation destination and notification conditions: {{NOTIFICATION_POLICY}}

This optional template is for recommendations only, separate from cloud checks, recovery, backups, and package updates. Use the [scheduled task definition](scheduled.md) for registration settings and delayed, repeated, or overlapping runs. Resolve all applicable fields before registration; this template does not authorize or register a task.

1. Review only the authorized recent work. Look for a recurring decision, error, or avoidable effort that better guidance would address. Preserve useful work already verified. An isolated mistake or an unsupported hypothesis is not enough by itself to propose a new skill.
2. Read the applicable operating guidance and selected resources from the configured workspace. Compare promising ideas with existing skills and procedures and with relevant earlier decisions, including closed items where access is authorized. Reuse valid evidence. Prefer a small improvement to existing guidance over a new skill when it solves the same problem. Do not revive a rejected, resolved, or already pending idea without a material new reason. An inaccessible comparison source is not evidence that an idea is new; hold only recommendations that depend on the missing check.
3. Recommend only material improvements. State the affected skill or gap, the observed problem and when it applies, the smallest useful change, and how to verify it. Distinguish observed results, synthetic checks, and hypotheses. Keep the recommendation within the approved private destination and information scope. Exclude credentials, unrelated personal information, raw work logs, and details not authorized for that audience. Use only authorized sources and search terms; do not send nonpublic work to an external search service.
4. Send no update for no finding, a duplicate, or an unchanged result. A blocked comparison is not a clean outcome; report a material dependency only as allowed by the notification policy. On retries or overlap, reconcile pending or uncertain delivery before sending; do not create a second report or a new ledger for ordinary runs. One empty or interrupted run does not end the registration.

Do not open or update issues or pull requests, implement or install skills, change INDEX or configuration, enroll packages, create or alter task registrations, or start a separate task. An independently authorized request is needed for any of those actions.

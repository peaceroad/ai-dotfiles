# Scheduled task definition

- Purpose and completion evidence: {{PURPOSE_AND_SUCCESS}}
- Target dot/runtime and working environment: {{TARGET_ENVIRONMENT}}
- Managed files for this task: `{{WORKSPACE_BASE}}/ai-dotfiles/`
- Registration settings (title, run destination/chat, model and reasoning-effort selection): {{REGISTRATION_SETTINGS}}
- Registration evidence, if available (ID, enabled/paused state, verification source/time, unresolved fields): {{REGISTRATION_EVIDENCE}}
- Schedule, timezone, and active period: {{SCHEDULE_TIMEZONE_AND_PERIOD}}
- Editable source and required runtime guidance: {{SOURCE_AND_GUIDANCE}}
- Authorized targets, actions, information, and output destinations: {{AUTHORIZED_SCOPE}}
- Work for each run: {{RUN_INSTRUCTIONS}}
- Protected hours, delayed/missed-run, overlap, and resume policy: {{RESUME_POLICY}}
- Notification conditions and destination: {{NOTIFICATION_POLICY}}
- Registration end/stop conditions: {{REGISTRATION_LIFECYCLE}}

This definition does not register itself. Resolve required fields before registration, preserving any narrower user constraints. Use `dot-toolkit:dot-configuration` for authorized definition or registration inspection, changes, or recovery. Routine runs use the completed instructions below.

Registration settings and evidence are for setup and recovery, not checks to repeat on every run. Preserve explicit selections versus defaults; mark unavailable observations as unknown and omit evidence fields that do not apply. An unknown registration ID before creation is not a missing execution prerequisite.

Use the path above for the common INDEX and selected resources. Pass that exact directory as `--managed-root` to any applicable checks. If a required path conflicts with the configured work area or a resource is unavailable, report the gap and hold only dependent work. Do not search for another copy.

At each run, read required operating/task guidance before dependent work, reusing complete current-context reads. Reconcile the target state, previous completed effects, and any known pending operation. Match retries to the same scheduled occurrence and work; a new runtime run ID does not make it new work. Use the scheduled occurrence when the task depends on it; do not substitute the current time. If its identity is unavailable, pause only work that depends on it. Do not invent catch-up work beyond the adopted resume policy.

When protected hours apply, check actual local time before starting a routine step or sending its routine notice, including retries. Defer it during that interval without sleeping or creating a new timer. Use the next supported opportunity under the agreed policy and keep the original occurrence identity. Before resuming, reconcile effects and skip obsolete work. This time check never selects an update slot or delays independent live requests or urgent incident handling.

Apply the task's adopted concurrency controls. When scoped evidence shows a conflicting worker or unresolved prior write/send, reconcile ownership or outcome through the existing runtime or guarded record before that effect; a read alone is not a lock. Otherwise proceed with normal checks, without an all-runs inventory or proof of exclusive execution. A later run does not transfer ownership.

Perform authorized work and continue independent parts when a prerequisite is missing. Before sending or changing shared state, apply any cancellation or scope changes learned during the run. Reconcile an unknown send/change outcome before retrying. Record only the result and minimal continuation state needed by this task in its authorized location; do not require a new ledger for routine runs.

Notify under the adopted policy and distinguish checked results from uncertainty. One completed, empty, failed, or cancelled run does not by itself end the recurring registration; apply the registration's separate lifecycle.

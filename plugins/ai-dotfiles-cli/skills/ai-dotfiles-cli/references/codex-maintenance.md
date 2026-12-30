# Codex diagnostics and workarounds

Use `agent codex <tool> help` for supported platforms and confirmation requirements. Start with the relevant read-only check. A diagnostic request does not authorize repair, shutdown or cleanup. For export, relocation, archive or deletion, see [session operations](codex-sessions.md).

## Select a diagnostic

- `git-acl status <repository>` inspects known repository access issues on Windows. `disk-pressure status` inspects storage and sandbox state. Its repair backs up a specific corrupt file and does not free space.
- `marketplace-staging status` lists temporary bundled Marketplace directories on Windows. This is separate from Marketplace sync. `clean` permanently removes eligible staging trees after at least 24 hours without changes, checks for links and locks, and requires an external interactive terminal with clients closed. Skips or interruption can leave candidates. Never infer permission to clean from a size report.
- `skill-validator-utf8 status` identifies legacy validator versions. A recognized upstream UTF-8 fix needs no patch or restoration. Leave unknown files untouched.
- `log-policy status` distinguishes occupied and reusable SQLite pages. Repeated replays can produce many unknown-turn warnings without establishing source record loss. Custom log or SQLite routing needs separate inspection. Suppression affects future diagnostic rows and preserves existing ones. Session exports do not include this diagnostic log.
- For the Windows scrollbar workaround, use `app help`. Both launch modes require a closed app and an external terminal. Debug launch exposes app control to local processes until exit. Use it only when that effect is requested and understood. Removing CSS leaves debugging enabled.

For an authorized change, preserve version, hash, schema and confirmation checks. If an external terminal is required, give the exact command and conditions. A zero exit can include cancellation. Verify the actual outcome.

## Windows app launch

The PowerShell 7 shortcut `codexapp` calls `agent.cmd codex app launch`. If the shortcut is missing, inspect `Get-Command codexapp` and `Get-Command agent.cmd` in the affected console. Use `agent codex app profile` to preview registration.

If launch reports “no unique supported desktop entry point”, the launcher could not select a single default entry in the package manifest. Alternate modes can share the executable. Check the resolved runtime against the checkout with `--version`. Re-registering the shortcut cannot update the launcher. If the current runtime still reports ambiguity, leave the package intact and report the failure. Never select an arbitrary entry or enable debugging to bypass it.

## Running clients

For a session archive/delete refusal about running clients, use `agent codex process status` (`--json` for structured output). It uses the session command's blocker classification; a detected process is not necessarily a blocker. A recognized sandbox provisioning service may remain without blocking, but an unknown helper or service must not be dismissed by name alone. For an authorized shutdown, hand off `process close` or `process close --pid <PID>` to an external interactive terminal; these request normal desktop-window closure. `process stop --pid <PID>` forcibly stops one eligible app/CLI process only after explicit confirmation of possible unsaved-data loss. Helpers, services, and the task's host ancestors are ineligible. No automatic restart or process-tree kill is provided. Recheck status after closure and keep clients closed until maintenance finishes.

## Permission and approval settings

Use `agent codex permission status --thread <UUID> --project <directory> --json`; add `--turn <UUID>` for an exact turn, otherwise it reads the latest recorded turn. Confirm the task, turn, and timestamp before interpreting the result. Requirements and human-facing selection options are in the command help.

Keep config layers, current app saved values, recorded permissions, and model-facing instructions distinct. The diagnostic does not reproduce Codex's resolver or collect every override. Compare approval policy/reviewer separately from access scope; current saved values are not historical snapshots. Exit code 3 includes incomplete evidence and alone proves neither corruption nor failed correction.

For a runtime-confirmed profile name, read `active_permission_profile.id` from the matching JSONL `turn_context` if the helper omits it; report unavailable evidence rather than substituting an app-saved name. Limit additional reads to relevant permission evidence. Workspace-root changes and approval-policy changes are separate findings.

For an authorized correction of the observed mismatch—configured `never` plus a named profile, but recorded `on-request / auto_review`—give this menu procedure: once the task is idle, select **Custom (config.toml)** in the composer, then reselect the configured named profile before sending another message. Custom may temporarily resolve to read-only. Menu changes can affect host defaults as well as the task.

Verify policy, reviewer, profile, and access scope in a turn started after the change; the displayed profile name can remain unchanged. If the option is unavailable, errors, or leaves the mismatch, stop that correction path and report the evidence. Do not substitute full access or direct global-state/heartbeat-snapshot edits. This locally observed workaround is not universal; a diagnosis request does not authorize it.

The [Desktop permission troubleshooting note](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/codex/troubleshooting/codex-desktop-permission-diagnostics.md) describes applicability, UI details and persistence checks. Consult it when that evidence matters.

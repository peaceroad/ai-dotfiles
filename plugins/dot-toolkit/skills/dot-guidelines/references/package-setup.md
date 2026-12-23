# Cloud skill and plugin setup

Use for requested initial setup of cloud-managed skills and plugins. Reuse current checks under [dot-guidelines](../SKILL.md#normal-work); follow [skills maintenance](skills-maintenance.md) for source preservation and package changes. Ordinary work locations follow the user's adopted file-storage guide and project rules.

For overall dot onboarding, use [guided initial setup](../../dot-configuration/references/initial-setup.md); this procedure owns only cloud package setup. Route by the requested change, even in a new environment. Private instructions and automation configuration use [dot-configuration](../../dot-configuration/SKILL.md); do not run package setup for those changes alone. For package setup, follow this procedure; later package or selection changes use [skills maintenance](skills-maintenance.md).

## Establish the starting point

Inspect the selected environment, allowed scope, and relevant existing files before proposing or saving changes. Read private content only when this setup needs it. Use [computer checks](computer-checks.md) when a helper is needed for the requested inspection or managed-file verification; choose the checks that answer that question. An existence check does not read private content or establish write permission.

Use the actual client-provided `dot-guidelines` and the references needed for this operation, at one identified version. Reuse a current installation check; if availability is unknown, resolve it without assuming absence. When installation is needed, follow the [plugin README](../../../README.md) and verify access from the main dot. A ZIP, repository copy, or local Codex installation is not that evidence. Review and explicitly requested file-only work can continue while plugin-dependent completion is pending. Do not install, reinstall, or upgrade automatically.

Use the assigned absolute work area `/workspace/scratch/<id>` identified in this dot’s custom instructions. Use that one path for `{{WORKSPACE_BASE}}`. Derive the managed root by appending `/ai-dotfiles` once. For a new setup identify the exact assignment from the intended environment or ask if ambiguous. Do not infer it from the working directory or enumerate scratch directories. Check supported access in each required execution context. Verify authorized writes and readback at the destination before saving the base in custom instructions. Apply the [workspace check](../../dot-configuration/SKILL.md#verify-the-workspace-base) to the paths in scope. A successful check does not guarantee retention.

Keep management procedures in the installed plugin. Use dot-configuration for private operating skills. File storage preferences are independent of the managed root. Installation does not copy files or change access.

When an existing configuration needs a different reading route or layout, use the [migration guide](../../../references/migration.md) before switching. Preserve its adopted guidance and selection; an incomplete destination is not a fresh setup. For a genuinely new setup, establish that the intended guidance and skill placement is permitted by the current runtime and has a supported reading route before creating it. Verify access to the actual created files afterward; do not require a read of a nonexistent file. Ordinary directory writeability alone is not evidence of permission to relocate protected instructions. If this prerequisite is unresolved, continue source preparation or independent work and report the adoption gap; do not create a proxy, symlink, or alternate loader.

Preserve any supplied edited procedure and source identity; resolve a conflict with the requested version rather than silently replacing it with a newer procedure.

## Optional private inputs

Private-instruction changes belong to [private guidance](../../dot-configuration/references/private-guidance.md). Keep their adoption and deferred-input decisions separate from package candidates; neither group authorizes the other. Reuse package and input choices already made in guided setup, including a combined choice covering package placement and skill selection; do not reopen them as separate approval questions. Offer room for user-supplied additional candidates without requiring a separate questionnaire; clarify them when the user wants to include them. Preserve existing candidates and pending decisions; silence does not resolve them. Continue independent work without creating empty configuration or a new state file merely to record an unanswered choice.

## Choose packages and skills separately

Create `agents/skills-state/INDEX.md` under the verified root for a new setup. Use only `# Skills` for a deliberate empty selection. Never replace an established catalog with an empty one. For any skill or plugin placement or selection, read [skills maintenance](skills-maintenance.md) before source acquisition or placement; it owns version selection, file comparison, INDEX, and manifests. For a standalone skill created in place, follow [direct maintenance](skills-maintenance.md#directly-maintained-standalone-skills). Leave Web-client installations alone unless that change is requested.

Offer these common skill candidates from [peaceroad/ai-dotfiles](https://github.com/peaceroad/ai-dotfiles), normally `main`, without automatically selecting them:

- `agent-workflow-design` at `plugins/agent-design-tools/skills/agent-workflow-design`: recurring or long-running agent workflow design, including waiting and recovery; uses applicable instruction-design and skill-authoring guidance.
- `prompt-design` at `plugins/agent-design-tools/skills/prompt-design`: creating and reviewing model-facing instructions; requires its applicable target references and skill-authoring guidance for structural changes.
- `agent-improve` at `plugins/agent-eval-tools/skills/agent-improve`: evidence-based evaluation and comparisons; executing trials also needs a suitable harness, available capabilities, and authorized scope and budget.
- `plugin-creator-agent-plugins` at `plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins`: portable plugin authoring and validation; check the selected tools' runtime needs. Its standalone workflows do not require the `agent` CLI.

When adopting these from their plugin sources, propose the complete containing package (`agent-design-tools`, `agent-eval-tools`, or `agent-plugin-tools`) and separately list only the skills to select. Explain the other files/components that will be copied. Package approval is not approval to select every contained skill, run scripts, or activate MCP or extensions. Standalone sources and existing standalone copies remain supported; preserve their adopted format and location unless a change is requested.

Distinguish common candidates from privately supplied additional candidates in the proposal so each selection is clear. These groups describe selection provenance, not repository visibility; one explicit choice may cover both groups. Show each proposed skill's purpose, source/path, resolved version, requirements, existing status, and action: retain, add, update, conflict, or skip. Reuse clear approval covering the exact operation, targets, version scope, and destination; otherwise obtain only the missing approval. Approval limited to one group does not approve the other. Either can be skipped, and no additions does not authorize updates or removals.

Deduplicate an identical authorized package placement from the same source root, path and revision without treating the other group's selection as approved. Reject a plugin name already owned by a different source root or path; resolve that identity conflict before placement. For the same source, reconcile differing versions and local edits before an authorized whole-package update; an unselected candidate does not block independent approved work. Preserve installed skills omitted from selection. Do not automatically add upstream or dependency skills; explain a required missing dependency and obtain the necessary resolution.

## Verify and report

Validate the affected skills, packages, applicable Git records and INDEX through the maintenance procedure. Before claiming plugin-dependent setup is ready, establish access to the installed entry and resources needed for this operation; a still-current check suffices. If their identity changes during work, reconcile before continuing.

Report what was applied, retained, or skipped, what was verified, and any unresolved target with the input needed to resume. For initial package setup, include plugin identity/availability and the separate common/additional candidate decisions. Keep file checks, installed-resource access/execution, and behavioral claims distinct; report only observations actually made. Confidential contents stay out of the report.

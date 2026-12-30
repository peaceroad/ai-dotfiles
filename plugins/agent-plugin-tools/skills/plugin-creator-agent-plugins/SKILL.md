---
name: plugin-creator-agent-plugins
description: "Use to build, review, validate or migrate portable Agent Plugins v1, set up developer installations, assemble filesystem Marketplaces or edit GitHub-reference catalogs. Use skill-creator for a standalone skill and the target client's tools for an existing plugin's settings."
metadata:
  version: "0.9.0"
---

# Create and maintain Agent Plugins

Identify the requested result and the editable source. A review or plan ends with findings. For an authorized change, complete the requested stages and check their effects. Preserve existing authorization. Installation, shared distribution and publication change different targets.

## Identify the format and owner

- **New package** — Default to Codex with the [minimal Agent Plugins 1.0.0 manifest](references/authoring.md#pluginjson) at the root. Use 1.1.0 for an explicit target or a required feature such as portable hooks. If Codex is also required, check that build's support before choosing a 1.1.0 solution. Resolve a conflict with the user if it changes required behavior.
- **Existing package** — Preserve its format and `$schema` unless migration is requested. Match each portable component's schema to `plugin.json`. Changing the plugin's own `version` never implies a schema change.
- A root manifest can contain OpenAI settings under `extensions["com.openai"]`. Check for an existing compatibility manifest before adding that object. When the requested source is specifically `.codex-plugin/plugin.json`, use the client's compatible authoring workflow, such as `plugin-creator` when available.
- Edit the designated repository. Installed copies, caches and `${PLUGIN_ROOT}` are derived resources. Distribution can snapshot an explicitly selected installed standalone Skill without scanning the installed root.
- Before changing managed links, installations or Marketplace files, identify the owner using [management boundaries](references/management-boundaries.md). Preserve its checks, version policy, locks and overwrite refusals. Use `ai-dotfiles-cli` when available for operations it manages. Standalone work needs no ai-dotfiles installation.

## Select the relevant instructions

Read the references for the requested stages. Resolve bundled `scripts/` and `assets/` from this skill's directory, even when installed. Prefer a repository's existing entrypoint after inspecting its effects.

| Outcome | Reference and tool |
| --- | --- |
| Author or revise a portable package, contained skill, MCP server, [hook](references/authoring.md#portable-hooks) or client extension | [Authoring](references/authoring.md). Use `skill-creator` for new or structurally changed skills and the appropriate engineering workflow for server behavior. |
| Convert a Codex compatibility package | [Migration](references/codex-migration.md). Verify a separate mapping for other source formats. |
| Validate a source or choose checks | [Validation](references/validation.md) and `scripts/validate-agent-plugin.mjs` |
| Register, install or refresh a local source or assembled copy | [Codex integration](references/codex-integration.md). A developer source needs its own local catalog entry. |
| Add repository checks or development version policy | [Repository management](references/repository-management.md) and `scripts/scaffold-local-agent-plugin.mjs` |
| Assemble or inspect copies of plugins or standalone Skills | [Marketplace distribution](references/marketplace-distribution.md) and `scripts/assemble-agent-marketplace.mjs` |
| Edit a human-owned catalog of GitHub references without copying packages | [Reference catalogs](references/marketplace-catalog.md) and `scripts/manage-marketplace-catalog.mjs` |
| Integrate private assembly definitions or multiple contributors | [Orchestration](references/marketplace-orchestration.md) alongside the distribution contract |

For a question about built-in creator instructions, `node scripts/check-builtin-plugin-creator.mjs` probes text only. Check that the intended skill exists or pass its actual path. A missing file or wording alone cannot establish client support.

The [Agent Plugins specification](https://agent-plugins.org/specification) governs the portable format and the [Agent Skills specification](https://agentskills.io/specification) governs contained skills. Verify current sources for decisions that depend on precise fields, versions or client support. Reuse sufficient current evidence for unchanged contracts.

## Verify the requested result

Choose [checks](references/validation.md) for what changed. Source edits can finish with source validation. For a requested deployment, trace the intended source and version through installation and verify the requested behavior. On partial failure inspect completed effects before replaying a write. Preserve runtime denials and continue independent work. Explain any consequential blocker and its source, including a missing permission or unmet tool requirement.

Report what changed, what was actually checked, and any material compatibility limits or incomplete effects. Keep the report proportional to the task.

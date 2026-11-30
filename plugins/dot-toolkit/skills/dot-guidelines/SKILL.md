---
name: dot-guidelines
description: "Use at the start of work in the user's ongoing main dot for cloud-managed operating- and task-skill selection, and for requested skill/plugin setup, inspection, maintenance, or migration. Use dot-configuration for custom-instruction, private-guidance, and automation configuration. Not for other agents or standalone Codex sessions."
---

# dot-guidelines

Use in dot's own cloud, as established by the current environment and available tools. Custom instructions govern common preferences, authorization, confidentiality, reference roots, and backup reads. Use this client-provided entrypoint and its bundled references from one identified package version; INDEX is not needed to discover the entrypoint.

## Normal work

At the start of work, select skills using `agents/skills-state/INDEX.md` under the custom-instruction reference root, normally `/workspace/shared/ai-dotfiles/`, and client-provided descriptions. Reassess selection when work introduces a new target or operation. INDEX deliberately selects public/private, standalone/packaged skills; it is not every installed skill or manifest. These paths are toolkit conventions, not native discovery or access grants.

Reuse complete guidance, INDEX, and installed-resource checks from the current context. Recheck affected resources after changes or migration, an environment change, a read failure, or when the task needs new evidence. Do not repeat discovery, unchanged selection checks, setup, or helper runs merely to reconfirm readiness.

When dot-toolkit is first introduced to the main dot, offer [dot-configuration](../dot-configuration/SKILL.md) initial setup once, reusing known choices. Missing setup history, a new conversation, or service availability alone does not establish first use or trigger a setup check; later configuration changes follow the user's request.

## Choose applicable skills

Use each entry's full description to choose relevant operating and task skills even when unnamed. Read the selected SKILL.md files and required references before dependent work. Apply operating conditions to reading, writing, and sending, and use task skills within them. A service request to create an image can need both its operating skill and an image skill. Reading instructions or catalogs alone does not trigger a task-file operations skill. Do not load every private skill or assume one task skill covers all operating conditions.

Respect explicit skill exclusions across client discovery, INDEX, alternate copies, and backups. Follow an explicitly requested source. Otherwise, prefer an applicable INDEX-listed cloud copy over a same-name client copy: INDEX records deliberate selection. Plugin keys use `plugin-name:skill-name` without renaming the source skill. Resolve other same-named matches by purpose and source rather than combining distinct packages. Catalog membership neither grants permission nor makes private guidance inherently higher priority.

## Read a coherent copy

Resolve INDEX entry links relative to that INDEX, and each skill's relative references from the file containing them. Use each selected package's entrypoint and references together and follow its reference-loading conditions. For an authorized backup, resolve references within the backed-up tree against that same copy, keeping external references and write destinations unchanged. During selection, do not mix shared and backup package files or change INDEX. Script execution still requires task authorization and actual dependencies; reading a backup does not redirect writes there.

Do not search for unadopted candidates or read all manifests during ordinary selection. Placement and selection changes use [skills maintenance](references/skills-maintenance.md) within the requested scope.

## Missing or changing guidance

A genuinely absent INDEX in a new environment, or a valid empty selection, leaves client-provided skills and independent work available. Read failure, denial, malformed content, or disappearance of a previously used catalog is not an empty selection or fresh setup. Use only the custom-instruction fallback, report unresolved gaps, and pause dependent work. Do not regenerate INDEX from manifests, silently change reference roots, or bypass an explicit access restriction.

After known disappearance or read failure, reappearance alone does not establish recovery: recheck affected contents and references against the known state using [computer checks](references/computer-checks.md). Ordinary selection does not authorize updates.

A known required operating skill that is missing or unreadable remains a dependency; a generic task skill does not replace its conditions. Known incomplete toolkit guidance or layout transitions use [migration guide](../../references/migration-0.6.md) before dependent work. Retained backups alone do not trigger migration. Do not automatically reactivate superseded instructions during recovery.

## Delegation

Pass relevant task conditions, file locations, and task skills to a delegated agent. Have it verify access to needed files, skill entrypoints, and references in its own environment before dependent work; do not impose all main-dot operating guidance on it.

## Conditional procedures

Read the matching procedure only when one of the following conditions applies. Do not load this set routinely:

- Initial cloud skill/plugin setup: [package setup](references/package-setup.md).
- Environment inspection, repository acquisition or Git access diagnosis, an access/runtime problem, or helper results: [computer checks](references/computer-checks.md).
- Skill/plugin addition, update, selection changes, comparison, reproduction, or interrupted maintenance: [skills maintenance](references/skills-maintenance.md).
- A reported plugin update, incomplete toolkit guidance or layout transition, or requested migration: [migration guide](../../references/migration-0.6.md).
- Custom-instruction, private-guidance, or automation configuration, inspection, or recovery: [dot-configuration](../dot-configuration/SKILL.md).

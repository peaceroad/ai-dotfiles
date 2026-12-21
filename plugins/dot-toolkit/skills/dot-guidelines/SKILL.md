---
name: dot-guidelines
description: "Use at the start of work in the user's ongoing main dot for cloud-managed operating- and task-skill selection, and for requested skill/plugin setup, inspection, maintenance, or migration. Use dot-configuration for custom-instruction, private-guidance, and automation configuration. Not for other agents or standalone Codex sessions."
---

# dot-guidelines

Use in dot's own cloud, as established by the current environment and available tools. Custom instructions govern common preferences, authorization, confidentiality, and the assigned cloud work area. Use this client-provided entrypoint and its bundled references from one identified package version; INDEX is not needed to discover the entrypoint.

## Normal work

At the start of work use client-provided descriptions and the single `agents/skills-state/INDEX.md` below the managed root. The saved custom instructions identify one assigned `/workspace/scratch/<id>` as the base. Use only its `ai-dotfiles/` child as the managed root. If a known task or skill path conflicts with it, hold the dependent work and report the conflict. Never derive it from the working directory, search other work areas, or switch to a backup. Reassess selection for a new target or operation. INDEX selects public/private, standalone/packaged skills. These paths are toolkit conventions and grant no access.

Reuse complete guidance, INDEX, and installed-resource checks from the current context. Recheck affected resources after changes or migration, an environment change, a read failure, or when the task needs new evidence. Do not repeat discovery, unchanged selection checks, setup, or helper runs merely to reconfirm readiness.

When this is a confirmed first setup, offer [dot-configuration](../dot-configuration/SKILL.md) once. Honor a check-only request without starting setup. If the dot already has 0.7 settings or an unfinished move, use the [migration guide](../../references/migration.md) for that transition even if the new package has just appeared. Missing history, a new conversation or service availability alone never triggers onboarding. Resume a deferred setup only on request.

## Choose applicable skills

Use each entry's full description to choose relevant operating and task skills even when unnamed. Read the selected SKILL.md files and required references before dependent work. Apply operating conditions to reading, writing, and sending, and use task skills within them. A service request to create an image can need both its operating skill and an image skill. Reading instructions or catalogs alone does not trigger a task-file operations skill. Do not load every private skill or assume one task skill covers all operating conditions.

Respect explicit skill exclusions across client discovery and INDEX. Follow an explicitly requested source for the task without changing the configured root. Otherwise, prefer an applicable INDEX-listed cloud copy over a same-name client copy: INDEX records deliberate selection. Plugin keys use `plugin-name:skill-name` without renaming the source skill. Resolve other same-named matches by purpose and source rather than combining distinct packages. Catalog membership neither grants permission nor makes private guidance inherently higher priority.

## Read a coherent copy

Resolve INDEX entries relative to INDEX and skill references relative to their containing files. Read the selected entrypoint and required resources together from the same package version. Keep external targets and write destinations unchanged. Selection does not change INDEX or authorize script execution.

Do not search for unadopted candidates or read all manifests during ordinary selection. Placement and selection changes use [skills maintenance](references/skills-maintenance.md) within the requested scope.

## Missing or changing guidance

On a known new setup, client-provided skills remain available before configuration. A valid `# Skills` catalog can intentionally select nothing. If the configured base, INDEX or required guidance is unknown, missing, denied or invalid, report what is known and pause only dependent work. Do the same for evidence of rollback. Do not infer a fresh setup, regenerate INDEX, bypass access restrictions or substitute another copy.

After known disappearance or read failure, reappearance alone does not establish recovery: recheck affected contents and references against the known state using [computer checks](references/computer-checks.md). Ordinary selection does not authorize updates.

A missing required operating skill remains a dependency. A generic task skill cannot replace it. For a known unfinished upgrade use the bundled [migration guide](../../references/migration.md) before dependent work, even if INDEX cannot be read. Never initiate migration or repair as part of normal selection.

## Delegation

Pass relevant task conditions, file locations, and task skills to a delegated agent. Have it verify access to needed files, skill entrypoints, and references in its own environment before dependent work; do not impose all main-dot operating guidance on it.

## Conditional procedures

Read the matching procedure only when one of the following conditions applies. Do not load this set routinely:

- Initial cloud skill/plugin setup: [package setup](references/package-setup.md).
- Environment inspection, repository acquisition or Git access diagnosis, an access/runtime problem, or helper results: [computer checks](references/computer-checks.md).
- Skill/plugin addition, update, selection changes, comparison, reproduction, or interrupted maintenance: [skills maintenance](references/skills-maintenance.md).
- A reported dot-toolkit update, incomplete toolkit transition or requested migration: [migration guide](../../references/migration.md). For a confirmed update follow its [one-time review offer](../../references/migration.md#offer-a-review-after-an-update). Never poll for this at startup.
- A review of existing settings or a request to configure, inspect or restore custom instructions, private guidance or automations: [dot-configuration](../dot-configuration/SKILL.md).

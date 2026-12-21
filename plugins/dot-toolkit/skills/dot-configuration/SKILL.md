---
name: dot-configuration
description: "Use for first setup, reported dot-toolkit upgrades and reviews of existing settings. Also use for requested changes, inspection or recovery of dot's custom instructions, private operating instructions, scheduled or event-triggered tasks and operational Pages. Use dot-guidelines for package operations. Skip routine work and service connection detection."
---

# Configure dot instructions, automations, and operational Pages

Offer initial setup or prepare and apply requested changes for the identified dot using supported tools. Review-only requests produce findings or drafts; requested changes proceed within the authorized scope. Templates, filled fields, plugin installation, and file restoration do not themselves authorize execution or registration.

## Choose the procedure

- For a reported dot-toolkit update, a known 0.7 setup or an incomplete move, start with the bundled [migration guide](../../references/migration.md). Follow its [one-time review offer](../../references/migration.md#offer-a-review-after-an-update) when applicable. A new ZIP alone does not mean a new dot.
- For a first setup or a request to revisit the whole setup, use [guided initial setup](references/initial-setup.md). Group new setup choices in one pass or by stage. For an existing setup use [the review procedure](references/initial-setup.md#review-an-existing-setup) to compare settings and apply only selected or explicitly delegated improvements. For one requested change, use only its matching procedure.
- Custom instructions, private operating skills, template customization, instruction migration, or instruction recovery: [private guidance](references/private-guidance.md).
- Scheduled/event-triggered task definitions, registrations, inspection, or recovery: [automations](references/automations.md).
- Operational Page setup, changes, or recovery: [operational Pages](references/operational-pages.md). Routine Page use stays with the adopted workflow.
- Package deployment, selection, or maintenance, including INDEX updates needed by a configuration change: [dot-guidelines](../dot-guidelines/SKILL.md) and its applicable procedure. Preparing source alone does not change an installation.

Read the applicable procedures; use only the templates needed for the request. Apply current custom instructions and applicable private operating skills; keep configured source and operational records in their designated private locations. Load these procedures only for the relevant configuration work.

## Verify the workspace base

When configuring cloud-managed resources, use one location input, `{{WORKSPACE_BASE}}`. On setup or a move, verify the exact assigned `/workspace/scratch/<id>` for this dot, without a trailing slash. Otherwise reuse the verified base in the saved app instructions. Never infer it from a task, a readable copy or the current directory. Append `/ai-dotfiles` once to derive the managed root. Do not request or store a second location choice.

At setup, migration or a relevant change, check the proposed instructions, skills and task definitions before applying them. After saving, check the actual app instructions, deployed copies and affected registrations by ID against the same verified base. A base change affects every consumer of that location. Compare each resolved managed path with its expected destination, including INDEX, fixed checks, recovery and write targets and `--managed-root` arguments. A valid INDEX under another base cannot establish a match. Preserve unrelated external sources, explicit delivery destinations and project locations.

If a value is unresolved, inconsistent or unreadable, report the affected fields privately and hold dependent activation or writes. Recheck after correction. Use the [migration guide](../../references/migration.md) for a move. Ordinary runs use their saved instructions without inspecting registrations or migration records.

## Completion

Verify and report results within the requested scope, including preserved content, unresolved dependencies, and adoption gaps. Distinguish prepared files, saved app settings or task registrations, resource access in the intended execution context, and observed execution; a saved definition alone does not prove activation, delivery, or recovery.

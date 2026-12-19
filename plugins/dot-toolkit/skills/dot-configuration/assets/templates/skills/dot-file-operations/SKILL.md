---
name: dot-file-operations
description: "Use before finding, creating, downloading, editing, organizing, or delivering task files in the configured dot cloud. Defines adopted storage and preservation conventions. Reading instructions or catalogs alone does not trigger it; not for local Codex."
---

# Cloud file operations

Apply to task files in dot's own cloud. These locations are user conventions, not evidence of access, persistence, or sharing permission. Follow explicit destinations and project rules within the authorized scope.

## Continue existing work

Start with the assigned workspace, relevant project, and known retained files. Expand discovery only as needed; an empty working directory does not establish that prior work is absent.

Continue from the current editable originals and follow the project's storage rules, even for short tasks. A delivery destination does not by itself become the new home of the originals. Use copies when needed for delivery, upload, comparison, or isolated testing; keep their role clear and continue later edits from the intended original.

## Choose a new location by purpose

Use the exact assigned work area `{{WORKSPACE_BASE}}` from the custom instructions. If this copy names a different work area, hold work that depends on that location and report the discrepancy. Keep work folders beside `ai-dotfiles/`. If no suitable home exists, choose by role:

- `{{WORKSPACE_BASE}}/projects/<project>/`: ongoing projects, including sources, documents, tests, and deliverables.
- `{{WORKSPACE_BASE}}/docs/`: standalone documents kept for reading and revision, including plans.
- `{{WORKSPACE_BASE}}/outputs/<topic>/`: standalone deliverable bundles, including needed editable originals and assets.
- `{{WORKSPACE_BASE}}/downloads/`: retained acquisitions and pinned snapshots.
- `{{WORKSPACE_BASE}}/tools/`: user-managed tools and runtimes.

Choose by purpose, not format or completion state alone. Keep related files together. Keep images with their document or project; independently browsed or reused collections may use `{{WORKSPACE_BASE}}/images/<collection>/`. Do not duplicate a document into outputs solely to classify it as delivered when it can be delivered from its existing home.

Create each location only when needed. Keep usable existing locations. Move or reorganize existing work only within a request that covers it.

## Temporary work and resumption

Reuse a suitable directory for the same task within the assigned workspace. For temporary work outside an existing project, create a separate task directory within `{{WORKSPACE_BASE}}/` when needed. Use a short date-free task name and keep meaningful run or snapshot dates beneath it. Respect project naming rules and environment-assigned directories. Do not recreate or copy the whole task by default on each run.

On resumption, verify the current editable original before reusing any temporary copy. Preserve unexplained edits. Coordinate or isolate concurrent writes so work and needed results are not overwritten. Use `/tmp` only for disposable material. Retain needed results before cleanup. Exclude the managed tree, retained originals and deliverables from cleanup. Do not bulk-delete scratch periodically or infer disposability from its name or age alone.

## Retain and deliver

Retain deliverables and the originals and assets needed to revise or reproduce them. Use the task's appropriate content and format checks. When delivering files, verify that intended recipients can access and use them; a path in the working environment alone does not establish delivery. Creating a delivery copy does not authorize external sharing; apply the user's sharing rules.

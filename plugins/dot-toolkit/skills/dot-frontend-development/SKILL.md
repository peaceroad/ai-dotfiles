---
name: dot-frontend-development
description: "Use when dot builds, changes, debugs, or reviews browser-based interfaces or HTML/CSS rendering, including previews, browser-driven PDF output, and state compatibility. Project- and framework-independent. Not for cloud skill/plugin maintenance, general GitHub administration, or prose-only edits."
---

# dot-frontend-development

Carry the requested frontend work through implementation and relevant verification. For review-only requests, report findings without editing. Use existing project guidance and the environment's applicable design, framework, browser, rendering, and hosting tools or skills; this skill coordinates development decisions rather than replacing their specific procedures.

## Establish the working target

For existing work, identify the editable project, current version, relevant entrypoints, and supported build or preview commands. Continue from that source and preserve unrelated edits. For a new project, use the requested stack and destination, resolving only choices that materially affect the result. Keep project commands, site identifiers, and permissions in their existing project guidance rather than adding them to this generic skill.

Keep maintained project files in their normal locations: source HTML and code, assets, deliverables, and reusable tests, test scripts, and fixtures. Use the temporary directory designated by the user or project, or follow the working environment’s file-handling guidance. Group trial HTML, one-off investigation or test scripts, temporary test data and outputs, and disposable logs there by tool or purpose. Classify by intended retention, not by file type or whether a file is new.

Reuse suitable subdirectories of that temporary directory and exclude disposable contents from version control. Route this task's temporary files, writable caches, and disposable browser profiles there through per-process or tool settings. Leave existing shared tools, caches, and client-managed storage in place under their existing controls; do not use them as alternative scratch directories. For task-scratch writes outside the project, use existing scoped authorization or explain the paths and conditions and obtain it before writing.

Custom instructions and adopted operating guidance govern GitHub actions, external sharing, previews, and separate Work/Codex tasks. Apply existing authorization without asking again while its scope and conditions hold. This skill does not extend a grant for one project to another, make a development request a publication request, or treat internal delegation as permission to create a user-accessible task.

## Implement and verify the change

Determine the user-visible result and the behavior that must remain intact. Follow the existing architecture and design conventions; use design approval when the request or project requires it. Match checks to changed behavior rather than running a full application audit for every small edit.

- For layout or interaction changes, inspect the affected rendered states and relevant viewport sizes, including keyboard/focus behavior when controls change. Compilation alone does not verify usability.
- For preview startup, shared initialization, dependent visual assets, or explanations of unmet conditions, read [browser checks](references/browser-checks.md) before the affected work.
- Before opening local HTML, starting its preview, or rendering it through a browser to PDF or another output, read [local previews and rendering](references/browser-rendering.md). This also applies to direct file opens and local development servers.
- For cached computations, saved data, history interpretation, or competing writes, read [state and storage](references/state-and-storage.md) before the affected work. Read only the reference needed; simple pages do not need persistence checks.

Use project materials covered by the request or existing permission for rendering checks, without separate approval merely because they are real. For tests of state changes or persistence, use isolated storage and prefer synthetic data. When real-data behavior matters, use a minimal isolated copy within the same authorized information scope. Keep live user data and original saves unchanged during verification. A passing mock or in-memory model establishes only the behavior exercised there; use the real browser or storage path when that is the behavior at issue. Reuse valid evidence for unchanged conditions. Add or extend regression checks when they protect a meaningful changed behavior, not merely to restate the implementation.

## Deliver or apply the verified version

Keep the editable source, preview, repository-saved version, and deployed version distinguishable wherever they exist. Before an authorized update, confirm the destination and the correspondence between the tested artifact and the version to apply, including required assets. Reuse an existing commit or build identifier when sufficient; do not create a second tracking ledger.

Pause application of a version with unresolved serious startup, data-loss, or compatibility problems, or an unclear target or authorization, while continuing independent authorized work. Use the applicable hosting procedure. After applying, verify the target's relevant behavior; a successful upload alone does not establish correct operation. If an operation's outcome is unknown, inspect the target before retrying.

Report the changed behavior, verification and its conditions, unresolved limitations, and whether the result is edited, previewed, saved to the repository, or deployed. Do not mark a stage complete from another stage's success. Apply the custom instructions' supervision and Waiting rules when delegating.

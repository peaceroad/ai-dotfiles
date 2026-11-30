# dot-frontend-development

A plugin containing the project-independent `dot-frontend-development` skill for dot. Use the skill to build, change, debug, or review browser-based interfaces and HTML/CSS rendering, from small pages to applications with persistent state and browser-driven PDF output. It does not prescribe a framework, visual style, hosting service, or project-specific permissions.

- [Skill](skills/dot-frontend-development/SKILL.md): ordinary development decisions and conditional reference routing.
- [Browser checks](skills/dot-frontend-development/references/browser-checks.md): rendered behavior, multiple entrypoints, dependent assets, and unmet UI conditions.
- [Local previews and rendering](skills/dot-frontend-development/references/browser-rendering.md): dedicated browsers, external connections from local HTML, protected materials, and recovery from unknown results.
- [State and storage](skills/dot-frontend-development/references/state-and-storage.md): cache inputs, save compatibility, historical records, and overlapping writes.
- [Full Japanese translation](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-frontend-development/README.md).

## Use and boundaries

Examples: “Fix this page's narrow-screen layout”, “Check all app entrypoints after this initialization change”, or “Preserve newer saves when opening an older app version”. Read only references relevant to the changed behavior.

Install this package through the user's existing plugin or skill manager. The skill directory can also be installed on its own with its references; avoid duplicate discovery of the same skill. In a dot-toolkit-managed cloud, select it through the existing INDEX after authorized installation. No plugin installation or INDEX mutation is performed by this package itself.

Keep general GitHub and communication permissions in custom instructions. Keep project commands, site identifiers, and project-specific grants in the project's adopted guidance. Use the environment's applicable design, framework, browser, and hosting tools or skills when needed. This package adds development guidance, not cloud-management procedures or authorization to publish.

The source uses [Agent Plugins v1](https://agent-plugins.org/specification) and contains one [Agent Skill](https://agentskills.io/specification), without scripts or runtime dependencies.

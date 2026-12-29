# Antigravity instructions

Use when Antigravity is the target of an instruction, Rule, or Skill. Its App, CLI, and IDE surfaces need not expose identical controls. This reference covers decisions that change instruction design, not installation, SDK integration, or a custom agent-loop implementation.

## Put constraints and procedures in the right place

Use Rules for scoped constraints and invariants; use Skills for reusable task procedures and knowledge selected when relevant. Inspect the target's active instructions before adding competing versions. A crucial constraint should not depend on a rarely selected skill.

Antigravity treats `AGENTS.md` and `GEMINI.md` as continuously active plain Markdown. Modular `.agents/rules/*.md` files require a valid `trigger` in YAML frontmatter. Use `always_on`, `model_decision`, `glob` or `manual`. Supply a description for `model_decision` and a quoted, comma-separated pattern string such as `globs: "*.ts, *.tsx"` for `glob`. Invalid triggers or missing frontmatter can silently discard a rule. The CLI does not support manual rule mentions.

When moving a Gemini CLI import into an Antigravity Rule, check the intended effect. In Antigravity, `@filename` points to a file. To inline its Markdown body, put `@` immediately before a Markdown link to the file. Relative paths start at the rule's directory. Inlining strips frontmatter, so use rule discovery if the imported file's own trigger must still govern it.

Skills normally expose names and descriptions each turn and load full instructions when relevant. For portable skills, put YAML `name` and `description` before Markdown instructions in `SKILL.md`. Use a lowercase hyphenated name that conveys the task, concise selection conditions and explicit guidance for loading resources.

When selection fails, inspect the model's available entries. The [customization budget](https://antigravity.google/docs/skills/#size-limits-and-token-budgets) is shared with custom subagents, workflows and MCP tools. When exceeded, larger entries can lose their descriptions and appear by name alone. In App Restricted Mode, Rules and Skills can still load while repository MCP servers and other executable customizations remain blocked. Verify tool access separately.

Workspace discovery includes the workspace and its ancestors up to the repository root, not arbitrary descendant folders. Skills normally sit one folder below a recognized skills directory; deeper placement needs a discovery manifest. Large rule sets can be truncated or demoted to pointers by context budgets, so keep essential constraints compact and inspect actual loading when it matters.

## Respect model and continuation controls

Orchestrator coordinates a planner and an executor in one conversation. Keep work requirements in Rules and choose roles through Orchestrator Settings in the local App or `/model` in the CLI. Check the plan, region, enabled catalog and saved choices. Helium is the default executor where available, with Hydrogen as a fallback.

For [Gemini Enterprise](https://antigravity.google/docs/business/models/), distinguish two requirements.

- Custom role selection from the administrator-enabled catalog requires local App 2.40.0+ or CLI 1.5.28+. Older builds fall back to Carbon and Hydrogen at High. Hosted Remote Agents lack this selection.
- Helium requires App 2.41.1+ or CLI 1.5.32+, administrator enablement and a `global` or `us` location.

The [model-specific sections](https://antigravity.google/docs/models/) list High as the default for standalone Neon and Helium, with Low, Medium, High and Extra (`xhigh`), and up to 512K context. Confirm the effective setting in the client if the overview or saved preference differs. Helium's API-only `minimal` and the API's 1M context do not apply here.

For `/goal` work, define scope, deliverables, and observable completion evidence. The runtime supplies continuation and a completion audit; the command does not grant additional permissions. Avoid restating that mechanism as an invented polling loop or “never stop” instruction. If a dependency prevents progress, define what remains missing and what event or user input enables continuation, proportionate to the task.

For example, a repository repair instruction can identify the affected behavior, required regression check, and evidence expected in the report. It need not prescribe a fixed number of thinking steps, allocate Carbon/Hydrogen turns, or invoke `/goal` inside the prompt.

Use `agent-workflow-design` through the entry point when the requested work actually designs control ownership, waiting, delegation, or recovery. Ordinary Rules/Skills authoring needs only the relevant runtime contract and shared prompt-design method.

## Deliver and check the actual artifact

Return the requested Rule, Skill package, or task instruction with placement and runtime configuration notes separate. Confirm frontmatter and references for the selected surface. If execution is authorized, observe discovery, activation, available tools, and completion behavior before reporting them as working. Source validity alone does not establish runtime loading or model orchestration.

## Sources and refresh conditions

Recheck for actual placement, trigger schema, model controls, or continuation behavior; do not infer these from the Gemini API.

- [Rules](https://antigravity.google/docs/rules) and [Skills](https://antigravity.google/docs/skills): different roles and activation contracts.
- [Customization discovery](https://antigravity.google/docs/customization-discovery/): client-specific paths and loading.
- [Models](https://antigravity.google/docs/models) and [client release notes](https://antigravity.google/docs/changelog): standalone defaults, Orchestrator roles, and version-specific controls.
- [Goal command](https://antigravity.google/docs/commands/goal/): continuation and completion.

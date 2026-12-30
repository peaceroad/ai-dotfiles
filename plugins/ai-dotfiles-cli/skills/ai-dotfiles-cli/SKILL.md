---
name: ai-dotfiles-cli
description: "Use when operating or troubleshooting the ai-dotfiles agent CLI, managing its development links, plugin targets or Marketplaces, or handling Codex diagnostics, session administration, exports and storage. For conversation lookup and saved file verification use codex-history. Excludes CLI implementation and generic plugin authoring."
---

# Use the ai-dotfiles CLI

Choose the command for the requested effect. A status check or preview leaves managed state unchanged. Carry forward existing authorization for a requested change and preserve the command's confirmation and ownership checks.

## Choose the operation

| User's goal | Route |
| --- | --- |
| Link a source Skill, validate a developer plugin or refresh it locally | [Development targets](references/development.md) |
| Check or publish shared copies, install a published standalone Skill | [Marketplace management](references/marketplace.md) |
| Edit a human-owned GitHub-reference catalog without copying packages | [Reference catalogs](references/marketplace-catalog.md) |
| Inspect permissions, processes, logs, staging files, workarounds or the Windows `codexapp` launcher | [Codex diagnostics](references/codex-maintenance.md) |
| List sessions, explain compression, manage exports and destinations, archive or delete | [Session operations](references/codex-sessions.md). For warnings or deletion eligibility also read [coverage and protection](references/session-coverage.md). |
| Find a conversation or decision, or check saved files | Use `codex-history`. For local text see `agent codex session search --help` and `session read --help`. For exports see `agent codex history help`. Keep the requested source and scope. |

For mixed requests, select each relevant route. Use an authoring workflow for source edits. Publishing, installing and destructive maintenance have distinct effects. Do not start maintenance to answer a history question.

## Identify the command and target

This plugin contains instructions only. Check a known ai-dotfiles `agent --help` for the development and Codex command families. Use the relevant subcommand's help for supported syntax. Reuse current evidence on an already identified runtime. An unrelated executable named `agent` is unsafe to assume.

If unavailable, use Node.js with a known `~/.agents/ai-dotfiles/runtime/agent.mjs` or `tools/agent/agent.mjs` in a user-identified checkout. Keep adjacent modules together. If neither is available, identify the missing prerequisite. Do not scan the device or install software just to locate a command.

When runtime identity matters, `agent info --json` shows entrypoint and setting locations without reading settings or histories. `agent --version` identifies shipped code and schemas by content. Compare with the checkout when needed. It cannot prove provenance or Codex compatibility. Older runtimes may lack these commands.

Inspect only the selected target. Respect `AGENT_DEV_CONFIG` and command-specific overrides under the default `~/.agents/ai-dotfiles/` setup. A `managedBy: "ai-dotfiles/agent-dev"` marker identifies a management workflow. It cannot authenticate the writer. Missing or unreadable ownership evidence grants no authority to take over.

## Execute and verify

Prefer explicit targets and actions. Use the owning manager. If a step requires an interactive terminal, give the exact command and prerequisites. Never synthesize confirmation, edit managed state by hand or invoke a helper to bypass a refusal.

Check the requested result at its destination. A saved configuration, a published package and an enabled installation establish different facts. After interruption or failure, reconcile completed effects before retrying. Continue independent work within scope. Report the target, actual effects and material warnings. Explain a remaining step when needed. Keep credentials, private source paths and conversation content out of shared reports.

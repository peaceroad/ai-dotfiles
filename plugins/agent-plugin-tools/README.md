# Agent Plugin Tools

Build a plugin from a skill or MCP server, check a package before sharing it, or maintain a Marketplace. The [plugin-creator-agent-plugins skill](skills/plugin-creator-agent-plugins/SKILL.md) includes Node.js tools and templates. Install `agent-plugin-tools` from a Marketplace that offers it, or run the tools from a checkout. Standalone use requires no ai-dotfiles installation.

Use the latest stable Node.js 26.x (recommended) or 24.x. The reference catalog command uses `import.meta.main`, available in the 24.x line from 24.2.0.

[Package format](#choose-the-package-format) · [Local validation](#check-a-package) · [Developer installation](#try-a-developer-source-in-codex) · [Distribution](#select-a-workflow) · [日本語ガイド](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-plugin-tools/README.md)

## Try a first request

> $plugin-creator-agent-plugins Package the supplied skill for Codex in a new directory. Include its references, run the package validator, and tell me what remains untested. Leave the source intact. Do not install or publish anything.

Expect a package directory, a validation result and any remaining client checks. You can [run the validator yourself](#check-a-package) without connecting to a client.

## Choose the package format

**New plugins target Codex by default.** The manifest declares [Agent Plugins 1.0.0](skills/plugin-creator-agent-plugins/references/authoring.md#pluginjson). The package uses root `plugin.json`, `skills/<name>/SKILL.md` for each skill and `mcp.json` for optional servers. Existing packages keep their declared format.

For a compatible target, ask for Agent Plugins 1.1.0 explicitly. It adds [portable hooks](skills/plugin-creator-agent-plugins/references/authoring.md#portable-hooks), presentation and policy fields, an icon convention and server-level extensions. The package release number is independent of the schema. Check installation and skill discovery in the intended client. In the [Windows test with Codex CLI 0.180.0](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-plugin-tools/history/astra-review.md#090の既定形式と互換性), the client installed the 1.0.0 sample. It listed the 1.1.0 sample but rejected installation.

Package creation and validation have no model prerequisite. When designing a skill, preserve its intended runtime. Use `skill-creator` for its structure and, when available, `prompt-design` or `agent-workflow-design` for instructions and workflow controls.

OpenAI clients also document `extensions["com.openai"]` in the root manifest. Before adding it, check whether the package already uses `.codex-plugin/plugin.json`. An inline object replaces the full compatibility overlay, even if you set only one field. The [authoring guide](skills/plugin-creator-agent-plugins/references/authoring.md#openai-settings-and-fallback) covers the distinction between portable features and client settings. Use the [migration guide](skills/plugin-creator-agent-plugins/references/codex-migration.md) for an intentional conversion. For a requested compatibility-format source, use the client's creator when available.

## Local development

Run the examples from `skills/plugin-creator-agent-plugins/` inside this package. In an ai-dotfiles checkout, start at the repository root and run `cd plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins`. Substitute your package or repository paths.

### Check a package

```sh
node scripts/validate-agent-plugin.mjs ../..
```

This example checks Agent Plugin Tools itself. Replace `../..` with another plugin root as needed. The [validator](skills/plugin-creator-agent-plugins/references/validation.md) selects 1.0.0 or 1.1.0 offline and checks component schemas, basic skill frontmatter, MCP and hook configuration, icon paths and package links. It never runs handlers or servers. Use a repository's own validation command for additional checks. Ask explicitly for local installation or shared distribution when needed.

### Try a developer source in Codex

Identify the [existing manager](skills/plugin-creator-agent-plugins/references/management-boundaries.md) first. For standalone setup, both the development manager and repository scaffold expect a [local catalog entry](skills/plugin-creator-agent-plugins/references/codex-integration.md#provide-the-developer-source-catalog-entry) pointing directly to the source. Put it under `<marketplace-root>/.agents/plugins/marketplace.json`. The entry's `source.path` is relative to the Marketplace root.

Inspect a source and its reported installation with the following command.

```powershell
node scripts/manage-local-agent-plugin.mjs status 'C:\path\to\plugin-root'
```

When installation is requested and the version should stay the same, use the following command.

```powershell
node scripts/manage-local-agent-plugin.mjs install 'C:\path\to\plugin-root' --keep-version
```

Installation includes validation and can register the local Marketplace. Use the repository's version policy. When none exists and no version change was requested, keep the current version. Reserve `--bump-version` for an intended development-version change.

Use the [consumer installation steps](skills/plugin-creator-agent-plugins/references/codex-integration.md#register-and-install) for assembled copies. An external assembly definition can leave a distribution with no local `config.json`. The developer installer and scaffold check for the assembly directory itself.

The manager checks registration before changing a version. It compares the installation result with the source and checks a reported source path when available. Use `status` to inspect the enabled flag. Test discovery and representative behavior in a new task when relevant. Keep one active path per skill name. Serialize installations. After interruption, inspect completed effects before retrying the same version. See [Codex integration and recovery](skills/plugin-creator-agent-plugins/references/codex-integration.md).

### Keep project checks with the repository

Use the optional [repository runner](skills/plugin-creator-agent-plugins/references/repository-management.md) for repeatable project checks and version policy. Keep the runner and its validator together. When adopting a template update, `refresh --check` compares generated files. Run repository checks separately. Preserve an existing manager when it provides additional guarantees.

## Select a workflow

A Marketplace can contain similar-looking JSON files with different owners. Check the selected root before changing one.

| What should change? | Tool and verification |
| --- | --- |
| A local developer-source registration | Use the [development manager](skills/plugin-creator-agent-plugins/references/codex-integration.md). Verify the intended source, version and client state. |
| Copies of plugins or standalone Skills on disk, Git or NAS | Use the [filesystem assembler](skills/plugin-creator-agent-plugins/references/marketplace-distribution.md). Sync and check the requested scope. Use the [orchestrator](skills/plugin-creator-agent-plugins/references/marketplace-orchestration.md) for private definitions or multiple contributors. |
| A human-owned list of GitHub plugin references | Use the [catalog helper](skills/plugin-creator-agent-plugins/references/marketplace-catalog.md) with an explicit format. Inspect the preview. After applying, check the native JSON and the selected entry. |
| An ai-dotfiles-managed target | Use [ai-dotfiles-cli](https://github.com/peaceroad/ai-dotfiles/tree/main/plugins/ai-dotfiles-cli) or the existing manager's help for source links, shared copies and consumer installation. |

For example, preview an addition to an existing, human-owned Codex catalog without changing any files.

```sh
node scripts/manage-marketplace-catalog.mjs add ./catalog widget --format codex --repo example/widget --ref main --dry-run
```

A catalog check is offline. It cannot establish access to the remote repository or successful installation. The helper does not publish the catalog. For installation from assembled copies, register the assembled root with the client and select the package by name and Marketplace.

## Compatibility and maintenance notes

For legacy filesystem Marketplaces using `sha256:` package digests, update consumers to support `sha256-tree-v2:` before distributing a new catalog. Run a full sync in the original environment before moving across operating systems. The current [digest format](skills/plugin-creator-agent-plugins/references/marketplace-distribution.md#distribution-boundary) tracks package content and excludes permission bits. Manage permission-only changes locally.

The scaffold, assembler and built-in instruction probe shorten paths to `~` or `[external]/<name>` where appropriate. Use the actual input path for later file operations. The probe's JSON `skillPath` is a display label. Its verdict describes instruction text only.

The [versioned design and compatibility records in Japanese](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-plugin-tools/history/astra-review.md) describe the evaluated versions, cases and verification limits.

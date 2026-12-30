# Migrate a Codex Plugin to Agent Plugins v1

Use for conversion from a `.codex-plugin/plugin.json` source to a portable Agent Plugins source. This mapping does not cover arbitrary client formats. A model-only instruction update does not require package-format migration.

## Establish the requested result

Identify the source, active consumers, and capabilities to preserve. Use version control or an authorized temporary location outside the plugin root to keep the starting package recoverable. Inspect client registration and installed state when they are part of the migration outcome, without changing them during baseline collection.

For a source-only request, finish portable conversion and source validation, and report client operation as untested. When installation or continued client operation is requested, also use [Codex integration](codex-integration.md) for that client.

## Map components without losing requirements

| Existing artifact | Destination or decision |
| --- | --- |
| Portable root `plugin.json` | Final portable manifest; preserve if already present. |
| `skills/<name>/SKILL.md` and its resources | Preserve as contained Agent Skills after validation. |
| `.codex-plugin/plugin.json` | Inspect the effective fallback and any existing inline OpenAI object. Remove the fallback from a portable-only target after accounting for required settings. |
| `.mcp.json` | Convert supported configuration to root `mcp.json`; validate fields and semantics rather than only renaming. |
| `.app.json`, onboarding or presentation | Check [OpenAI settings and fallback](authoring.md#openai-settings-and-fallback). Inventory referenced files and existing inline settings. Preserve the effective configuration without reviving inactive fallback fields. |
| Native hooks | Identify explicit paths and implicit discovery. Preserve required Codex behavior by default. For a requested [portable 1.1.0 hook](authoring.md#portable-hooks), map the event, invocation, result and error behavior. Prevent duplicate dispatch. |
| Commands, custom agents, submission-specific server fields and other native features | Use a documented extension or a separate derived client package. Ask only if omission or separation changes the requested result and intent remains unclear. |
| Skill-local `agents/openai.yaml` | Optional client metadata may remain inside its skill; it is not a portable root component or invented extension. |
| Repository Marketplace and development configuration | Remain outside the portable package contract. |
| Installed cache or `${PLUGIN_ROOT}` | Installation evidence only; never reverse-copy into the source. |

Use [authoring.md](authoring.md) for portable metadata and component rules. A root manifest with an OpenAI fallback can already be a functioning package. Do not convert it solely because both files exist. When replacing the fallback, compare the effective settings before and after. An inline `extensions["com.openai"]` object replaces all fallback settings at once. Keep unknown client fields out of portable core metadata.

## Construct and verify the candidate

For a new Codex target start with Agent Plugins 1.0.0. Keep an existing portable schema unless a version migration is requested. Build root `plugin.json` and the selected components with matching schemas. Preserve development and distribution settings in their owning locations. Validate the portable source while the original package remains recoverable.

Before a portable-only client test, remove `.codex-plugin/plugin.json` and any obsolete native fallback configuration from the candidate. Keep the recoverable baseline outside that package; renaming a manifest inside the root can leave the test ambiguous. Maintain a still-required native distribution separately from the portable source.

## Interpret evidence and recover

The published Agent Plugins specification defines portable conformance. Current official OpenAI documentation describes a client contract; installed CLI help describes that build's available commands; installation and a new task show actual behavior on the tested surface. These may disagree. Record the build and evidence that matter to the result instead of asserting universal support or rejection.

If a portable-only test fails, inspect manifest validation, Marketplace source selection, snapshot version, cache freshness, CLI build, and client configuration. A document describing only the native format is insufficient evidence of runtime rejection; a successful local test is insufficient evidence for untested versions or publication surfaces.

Reconcile completed effects before retrying, using the integration recovery guidance. Restore an affected working deployment only within the authorized scope. If continued native compatibility is required, maintain a separate derived package; do not silently reintroduce a second manifest into the portable source and call the migration complete.

When a specification lookup or required client check is unavailable, apply [validation.md](validation.md#missing-evidence-and-failures). Preserve completed source work and explain the particular compatibility property left unresolved.

## Completion

The final portable source contains root `plugin.json` and no `.codex-plugin/plugin.json`. Account for converted, removed, or separately distributed native capabilities and any unresolved compatibility or documentation/runtime mismatch. Apply the repository's version policy through the integration workflow; never recreate a native manifest as a cachebuster.

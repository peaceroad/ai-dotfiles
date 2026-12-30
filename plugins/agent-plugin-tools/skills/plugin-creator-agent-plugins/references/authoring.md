# Author and Maintain Agent Plugins v1

Use this reference when creating, updating, or reviewing the structure of a portable plugin. The current Agent Plugins specification remains normative; this file covers recurring authoring decisions.

## Portable package

Start with root `plugin.json` and include only the requested components. Default to Codex for new work. Preserve an existing target during routine edits. Select a schema per package, even when a Marketplace contains both versions.

```text
my-plugin/
├── plugin.json                 required
├── skills/                    when the plugin provides Agent Skills
│   └── my-skill/
│       └── SKILL.md
├── mcp.json                   when the plugin provides MCP servers
├── hooks.json                 portable handlers in 1.1.0
├── assets/icon.png            optional plugin icon in 1.1.0
└── com.example.client/        only for a client-defined namespace
```

Keep custom agents, commands, LSP integrations, client UI and Marketplace data out of portable component definitions.

## `plugin.json`

Use this minimal [1.0.0 manifest](https://agent-plugins.org/schemas/1.0.0/plugin.schema.json) for a new Codex plugin.

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  "name": "my-plugin"
}
```

Both versions require `$schema` and `name`. The shared optional keys are `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords` and `extensions`. Components are discovered at fixed locations. Omit component paths from the manifest.

For [1.1.0](https://agent-plugins.org/schemas/1.1.0/plugin.schema.json), set `$schema` to `https://agent-plugins.org/schemas/1.1.0/plugin.schema.json`. The additional optional strings are `displayName`, `privacyPolicyUrl` and `termsOfServiceUrl`. Keep the package identity in `name`. Use the same schema release in every portable component file. A migration also requires reviewing fields, paths, handlers and [client support](codex-integration.md#establish-the-installation-inputs).

In 1.1.0 reserve root `assets/` for lowercase `icon.<format>` files. Prefer `assets/icon.png` for broad support. Keep skill resources under the skill's own `assets/` and client files in their documented location. Rendering is optional.

A plugin name is 1 to 64 characters and may contain lowercase ASCII letters, digits, hyphens, and periods. It must begin and end with a letter or digit and must not contain `--` or `..`. The specification does not require the directory name to match, but matching them is the safer default for distribution and discovery.

Add only metadata backed by real project information. Agent Plugins v1 does not itself require `version` to use SemVer, so do not invent a stricter requirement unless the repository or distribution channel imposes one.

## Agent Skills

Place each plugin-provided skill directly under `skills/`:

```text
skills/
└── my-skill/
    ├── SKILL.md
    ├── scripts/
    ├── references/
    └── assets/
```

Match the `name` in `SKILL.md` to its parent directory and make the `description` state both capability and trigger conditions. Keep skill-specific executable code, execution references, and output assets inside that skill directory. The Agent Skills specification permits additional files and directories, but `SKILL.md` should make their purpose and loading conditions discoverable.

Place documentation by its role, loading cost, and distribution needs. Keep required instructions, contracts, evidence, and source links in the relevant skill or execution reference, with conditions for reading or verifying them. Prefer the plugin-root `README.md` for concise background sources and explanations; use suitable project notes for detailed rationale and evaluation records, or for background to standalone skills without a plugin. Reuse existing documents and keep background reading optional. Before moving material, inspect its callers, preserve constraints and attribution, and check access from the installed package. Link to published project notes by URL when they are not bundled.

Agent Plugins discovers plugin skills only from immediate children of the plugin's `skills/` directory. Other skill scanners may use different discovery behavior. Do not vendor another complete skill with a nested `SKILL.md` merely as a reusable reference. Install it separately when it must remain an independent skill, or incorporate only the necessary guidance into ordinary reference files while respecting its license.

Use `skill-creator` when creating or structurally revising a contained skill. Check its trigger against neighboring skills and review the instructions and resources affected by the change.

When writing contained instructions, preserve their intended models, runtime, and output contract. Use `prompt-design` when available for instruction design, including its target-selection rule. When working standalone without an established target, write model-independent instructions unless a required capability depends on the deployment. Check that capability against the intended model's guidance. For an explicit migration, review affected references and examples for the destination model as well as the entrypoint.

Use `agent-workflow-design` when available if the deliverable also includes workflow controls. Packaging or validating existing components requires no model selection.

Skill-local client metadata such as `skills/<name>/agents/openai.yaml` may remain when the Agent Skills package permits additional files and clients that do not understand it can safely ignore it. Treat that file as optional metadata for the named client, not as an Agent Plugins core component or a root `plugin.json` extension. Do not invent a root extension namespace merely to reclassify existing skill-local metadata.

Repository-wide development, release, and evaluation scripts may remain outside the distributed plugin when they are not needed at runtime.

When repeatable local plugin management needs repository-specific tests or version policy, keep that development contract outside portable `plugin.json`. Use [repository-management.md](repository-management.md) for the optional per-plugin `.agents/plugin-development/<plugin-name>.json` scaffold; do not require it for a simple package.

When local discovery through source links is part of the request, use [Codex integration](codex-integration.md#choose-the-source-and-execution-path).

## MCP servers

Add a root `mcp.json` only when the plugin provides MCP servers:

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcpServers": {
    "example": {
      "type": "stdio",
      "command": "node",
      "args": ["${PLUGIN_ROOT}/server/index.js"],
      "cwd": "${PLUGIN_ROOT}"
    }
  }
}
```

Both [1.0.0](https://agent-plugins.org/schemas/1.0.0/mcp.schema.json) and [1.1.0](https://agent-plugins.org/schemas/1.1.0/mcp.schema.json) support `stdio`, `streamable-http` and legacy `sse`. Match the MCP identifier to the manifest. Only 1.1.0 allows a per-server `extensions` object with reverse-domain keys and object values. Prefer `streamable-http` for new remote integrations. Support for `sse` is optional.

Use a single executable in `command`. Supply arguments separately. Use a `./` path inside the plugin root for bundled executables and a bare name for external executables. Use only absolute HTTP or HTTPS URLs, require HTTPS outside loopback, omit fragments and user information, and do not embed credentials in the package. Use `${PLUGIN_ROOT}` for read-only package resources and `${PLUGIN_DATA}` in supported fields for persistent writable state. Keep `cwd` within the selected root after resolving `.` and `..` segments.

Validate affected packaged startup and representative calls using [validation.md](validation.md).

## Portable hooks

Use root [`hooks.json`](https://agent-plugins.org/schemas/1.1.0/hooks.schema.json) only for Agent Plugins 1.1.0. Confirm that the target supports the requested event. For Codex-native hooks check [OpenAI settings](#openai-settings-and-fallback) and implicit discovery before choosing a location. Avoid wiring the same action twice.

This example requires a packaged `hooks/session-start.mjs` and a client with Node.js available.

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.1.0/hooks.schema.json",
  "hooks": {
    "SessionStart": [
      { "command": "node", "args": ["${PLUGIN_ROOT}/hooks/session-start.mjs"] }
    ]
  }
}
```

`hooks` may be empty. Each listed event takes a nonempty array. The event names are `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse` and `Stop`. A handler has one executable `command` as for stdio MCP, optional string-array `args` and optional namespaced `extensions`. Only `args` expands `${PLUGIN_ROOT}` and `${PLUGIN_DATA}`. Omit native fields such as `type`, `matcher`, `timeout`, `cwd` and `env`.

Check the event's input, result and failure rules in the [specification](https://agent-plugins.org/specification) section 7.3. Each invocation runs independently in the plugin root. Read one UTF-8 JSON event through EOF, ignore unknown input properties and treat the event's `cwd` as the client's directory. Keep diagnostics off stdout. Exit zero with empty stdout for no opinion or with one valid result object. `{}` is invalid. A nonzero exit signals failure. Avoid relying on handler order.

For the example above, a minimal `hooks/session-start.mjs` can supply context without logging session data.

```js
import { readFileSync } from "node:fs";

const event = JSON.parse(readFileSync(0, "utf8"));
if (event.hook_event_name === "SessionStart") {
  process.stdout.write(JSON.stringify({ additional_context: "Use the project glossary for product names." }));
}
```

## Client-specific features

Use a reverse-domain namespace only when the target client owns and documents it. Put manifest data under the same namespace in `plugin.json` `extensions`, and put extension files in a top-level directory named with that namespace when the client requires files. Some extensions use only one of those surfaces, so follow the target client's specification. A namespace or behavior invented by a plugin author will not become recognized merely by appearing in the package.

If no documented namespace exists, maintain a separate derived client-specific package when that client is required. For conversion to a portable source, use [codex-migration.md](codex-migration.md) to account for client-native features and remove the old manifest from the final portable package. Do not silently discard a required capability or invent an extension to preserve it.

### OpenAI settings and fallback

Check [OpenAI's package guide](https://developers.openai.com/plugins/build/plugins#add-openai-specific-metadata) for the intended client. In root `plugin.json`, the key is `extensions["com.openai"]` (one literal namespace). It can carry presentation, registered server mappings, hooks and onboarding. Keep portable identity and version at the root. Referenced package paths start with `./` and resolve from the plugin root. Skill-local `agents/openai.yaml` has a separate role.

An inline object, **even an empty one**, takes precedence over the entire OpenAI compatibility overlay in `.codex-plugin/plugin.json`. There is no field-by-field merge. Before adding the object, inventory the settings and resources still needed from the fallback. Carry those settings together or retain the existing fallback until migration is in scope. Check implicit hook discovery as well as explicit paths.

Distinguish the manifest extension from a server-level extension. [OpenAI's remote MCP guidance](https://developers.openai.com/plugins/build/plugins#configure-mcp-authentication) describes extra fields for specific submission workflows. The portable 1.0.0 validator rejects a server-level `extensions` key. Acceptance of its shape in 1.1.0 says nothing about client authentication support. Preserve required client-only settings in a separately validated target build when necessary. Keep secrets out of headers.

## Repository and distribution data

Marketplace catalogs, signing, installation policy, evaluations, and release automation can live outside the portable package. Their presence at the repository root is compatible with Agent Plugins as long as the marketplace points to a conforming plugin directory.

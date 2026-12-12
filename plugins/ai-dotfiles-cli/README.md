# ai-dotfiles-cli

Skills for using the separately installed ai-dotfiles `agent` command and consulting its saved Codex conversation exports. This plugin contains instructions only: it does not install a CLI, start an MCP server, grant filesystem access, or change user configuration.

## Choose the skill

- [ai-dotfiles-cli](skills/ai-dotfiles-cli/SKILL.md): operate existing ai-dotfiles development targets, source links, shared Marketplaces, consumer Skill copies, and Codex maintenance tools.
- [codex-history](skills/codex-history/SKILL.md): search, read, and summarize already exported conversations, with file/line evidence and coverage warnings. It does not export, archive, delete, or restore sessions.

Generic plugin authoring remains in the independent `agent-plugin-tools` plugin. Prompt and workflow design remain in `agent-design-tools`. These are optional tools for different outcomes, not required dependencies for everyday CLI operation. CLI use is also distinct from implementing the CLI's source code or exporting this repository's dotfiles with `export.js`.

Examples of requests:

- Check this configured Marketplace for drift without changing it.
- Sync only my assigned plugin while preserving other Marketplace entries.
- Preview a GitHub-reference catalog change without copying, publishing, or installing plugins.
- Preview an export of sessions older than four weeks to my selected directory; keep originals.
- Find the decision about a feature in my existing session exports.

## Install the runtime and instructions separately

The runtime requires Node.js 24 or later; compressed Codex history requires Node.js 26.10.0 or later (stable release); acceptance tests have been run on 26.10.0. Existing v2 exports remain readable, and new v3 exports retain original plain/zstd files alongside searchable Markdown. From a user-selected ai-dotfiles checkout, inspect the installer and run:

```sh
node scripts/install-agent.mjs --dry-run
node scripts/install-agent.mjs
agent --help
```

The [CLI installation guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-development.md#配置とインストール) covers Windows PATH registration and Unix launchers. The runtime is copied to `~/.agents/ai-dotfiles/runtime/`; the checkout is not needed to execute that installed copy. Codex maintenance tools have additional per-operation requirements shown in their help. Plugin installation does not satisfy those requirements automatically.

Install this plugin from a Marketplace that publishes it, or explicitly register a local developer-source catalog entry and install through the client's current plugin tools. A checkout containing `plugins/ai-dotfiles-cli/` alone is not a Marketplace registration. Do not invent a Marketplace name or edit a generated catalog to install it. The [developer-source setup guidance](https://github.com/peaceroad/ai-dotfiles/blob/main/plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins/references/codex-integration.md) describes that optional path without making the other plugin a runtime dependency.

For standalone use, install the complete selected directory under `skills/`, including its references, through an existing Skill installer or the [source-link workflow](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/skill-links.md). Both distribution paths use this package's source; do not maintain a second editable copy. Keep only one active discovery path per skill name.

### Existing standalone codex-history installations

Earlier CLI installers copied `codex-history` into `~/.agents/skills/`. The current installer neither creates nor updates/removes any Skill. An existing copy remains intact, but is no longer updated by reinstalling the CLI.

Before switching to this plugin, inspect the same-named standalone skills, their source-link declarations, and any local edits. Preserve them in a known location outside active skill discovery and update a link manager's declaration when needed. Install the plugin and verify discovery in a new task. If verification fails, deactivate the plugin copy before restoring the previous path. Do not remove unrelated skills or rely on duplicate-name precedence. This is an explicit switch, not an automatic migration.

The CLI remains usable without either skill. If only this plugin is installed, CLI operations require a compatible runtime; supplied saved files can still be read as unverified reference material when tooling is unavailable. No software is installed implicitly to answer a history question.

## GitHub-reference catalogs

`agent dev marketplace catalog --help` describes catalog-only authoring. Unlike
copy distribution, this workflow edits one human-owned native manifest directly,
without development-target configuration or source checkouts. Choose `--format
codex` or `--format claude` explicitly. `list` and `check` inspect; `init`, `add`,
`update`, and `remove` prepare or apply changes with preview/confirmation controls.
See the bundled [catalog guidance](skills/ai-dotfiles-cli/references/marketplace-catalog.md).

An update changes the catalog reference, not upstream code or installed plugins.
Removal affects only the listing. Git review/publication and host import/sync are
separate steps. Native format validation is not proof of private access, plugin
compatibility, or automatic refresh when only an upstream repository changes.
Do not mix this workflow with an assembler-managed generated catalog.

## Marketplace temporary files

Development Marketplace sync keeps a single bounded owner record (host, PID, start time, and unique ID) in `<marketplace>/.agents/marketplace-development/agent-dev-sync.lock/owner.json`, outside all plugin packages. This is temporary state, not an append-only log: successful sync removes it, interrupted sync leaves at most one record, and recovery does not create backup histories. Metadata reads are limited to 4 KiB. Host and PID are visible to people with access to the shared Marketplace; no source paths or command lines are recorded.

When `agent dev marketplace sync` finds a lock in an interactive terminal, it reports the available owner information and can ask whether to remove a stale lock and retry, defaulting to No. Confirm only after checking that no computer is syncing. A running local PID or an inconclusive local process check blocks recovery; a stopped PID is not proof that a child process or another computer has stopped. Non-interactive execution never recovers a lock, even with piped `y`. Empty locks from older versions can be recovered; malformed metadata, unexpected contents, and redirected paths require manual inspection. PID reuse and duplicate host names can conservatively block recovery; time elapsed never authorizes deletion.

The CLI checks the lock again after confirmation and serializes lock acquisition, replacement, and release through a short-lived sibling directory, `agent-dev-sync.lock.guard`. No guard is held while asking the user or assembling packages. A crash inside that short mutation window can leave the guard; retry first, then inspect it manually only after all writers have stopped. The guard is not automatically removed by age and no guard history accumulates. Older CLI versions do not honor this guard, so they must also be stopped before recovery. These safeguards do not replace coordination with other writers or guarantee recovery from arbitrary NAS failures.

On Windows, `agent codex marketplace-staging status` inspects leftover
`openai-bundled.staging-<UUID>` directories. After closing Codex/ChatGPT Desktop,
CLI and IDE clients, run `agent codex marketplace-staging clean` from an external
interactive terminal to review and permanently delete eligible directories.
The tool requires at least 24 hours since the newest creation/modification in
each tree, rejects links and locks, and rechecks metadata after confirmation.
It preserves the canonical marketplace, installed plugins, user Skills and
sessions. Cleanup does not fix the upstream updater or prevent recurrence.
See the [cleanup note](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/codex/troubleshooting/codex-marketplace-staging-cleanup.md)
for scope, observed evidence and limitations.

## Permission and approval diagnostics

Use `agent codex permission status` to compare config files, Desktop saved choices,
and a task's recorded permissions. In a terminal, running it without options opens
a picker for up to 12 recent sessions, showing project, title, and update time.
Select a number, choose `m` to enter the task ID and project manually, or press
Enter/`q` to cancel. This also works from the `agent codex` interactive menu.

The picker reads titles, working directories and activity times from the SQLite
state index. It sorts active sessions by `recency_at_ms`, falling back to their
indexed update times. It checks that each current history file can be located
under `sessions/` without reading the conversation body. If the index is
unavailable or your task is missing, use manual entry.

Explicit options and redirected input/output never open a picker. Without
`--thread`, that mode uses `CODEX_THREAD_ID`; outside a Codex task, pass the ID.
Use `--turn UUID` to inspect an exact turn and
`--project DIRECTORY` when its project differs from the current directory.

```sh
agent codex permission status --thread UUID --project DIRECTORY
agent codex permission status --thread UUID --turn UUID --json
```

`permissions` remains an alias for `permission`, including in the interactive menu.
The diagnostic requires Python 3.11+ (`python` on PATH) in addition to Node.js 24.
It uses the standard TOML parser without third-party dependencies. Before installing
an updated runtime, run `node tools/agent/agent.mjs codex permission status` from
the checkout. `--codex-home DIRECTORY` overrides `CODEX_HOME` or `~/.codex`.
`--profile NAME` is an inspection assumption, not proof of the app's active profile.

The command is read-only. It does not start an app-server, request elevated access,
change app modes, or repair saved state. JSON includes full recorded filesystem
entries with home paths shortened to `~`, but excludes conversation bodies and
unrelated task entries. Treat directory names and task IDs as potentially private.
Config layers are reported independently; the tool does not reproduce Codex's
configuration resolver. Management file locations are candidates, not an exhaustive
search. Missing or malformed records are reported as unavailable evidence.

Exit code 3 means differences or incomplete evidence; it does not mean corruption.
The current diagnostic always reports gaps for live app feature flags, runtime
management/model requirements, launch overrides, and model-facing instructions.
Exit code 1 means inspection/runtime failure and 2 means invalid arguments.
There is no automatic repair. Do not replace the global state file or rewrite
heartbeat permission snapshots based solely on a difference report. The
[Desktop permission troubleshooting note](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/codex/troubleshooting/codex-desktop-permission-diagnostics.md)
describes a locally observed menu-based correction, its verification steps, and
the distinction between configuration layers, app selections, and recorded permissions.

## Operational limits and updates

Installed command help is the authority for syntax and supported features. Check the actual entrypoint: another executable named `agent` is not the ai-dotfiles CLI. Update this plugin and the CLI separately when needed; do not bypass a version, ownership, integrity, or permission refusal to match an example.

Session export, archive and deletion depend on internal Codex storage formats.
An export is a private reference copy and cannot restore a session. Archive and
deletion require Windows, closed clients and a verified Codex CLI startup
profile. The tested versions are 0.159.2, 0.160.1 and 0.162.1. Check
`agent codex session help` for the profiles your installed runtime accepts.
You can still export supported data and read saved exports with an unlisted CLI.

Unreviewed session data or attached threads can block maintenance even with
a supported CLI. Keep the originals when coverage is uncertain. Deletion needs
separate authorization and confirmation. Use an external terminal for operations
that require Codex clients to be closed.

For command details and validation limits, see [Codex maintenance](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-codex.md) and [session-management notes](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/codex/codex-session-management.md). These human-facing guides are not required reading for every skill invocation; execution guidance is bundled in the relevant skill references.

For an authorized move of saved exports within one filesystem, use `agent codex session relocate --from <directory> --to <directory> --dry-run`. Confirmation approves both the move and the default-directory update. The command preserves snapshots, batch receipts, and unfinished output; it compares every file's hash before and after moving. Stop other saved-export operations first. After interruption, keep both locations intact and review the same paths with `--resume --dry-run`. Unknown entries, changed contents, links, collisions, and cross-filesystem moves stop the operation. Relocation does not repair old coverage or authorize deleting original sessions.

## Maintenance

Runtime code stays in `tools/agent/`. Generic manager/validator/assembler sources stay with `agent-plugin-tools`; the CLI installer takes its own version-matched runtime copies and never imports an installed plugin cache. User settings, revision state, exports, and private paths do not belong in this package.

Run `npm run check:plugins` and relevant CLI installer tests from the repository root after changes. Package/link checks establish distribution integrity, not skill-selection quality or live client discovery. Preserve those separate validation boundaries when reporting a release.

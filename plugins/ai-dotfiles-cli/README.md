# ai-dotfiles-cli

Use these two skills to manage ai-dotfiles targets, maintain Codex sessions or find messages in the current chat, other local conversations and saved exports. Install the `agent` CLI separately to run commands.

[Installation](#install-the-runtime-and-instructions-separately) · [Development](#choose-a-development-command) · [Conversations](#codex-sessions-and-saved-history) · [Windows launcher](#windows-app-launch) · [Permissions](#permission-and-approval-diagnostics) · [日本語ガイド](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/cli/README.md)

| What you want | Skill | Example request |
| --- | --- | --- |
| Inspect a development target or publish selected packages | [ai-dotfiles-cli](skills/ai-dotfiles-cli/SKILL.md) | “Check my assigned plugin for drift. Leave the shared copy unchanged.” |
| Diagnose Codex or manage sessions and export storage | [ai-dotfiles-cli](skills/ai-dotfiles-cli/SKILL.md) | “Preview an export of sessions older than four weeks. Keep the originals.” |
| Look up current or past conversations, or verify saved exports | [codex-history](skills/codex-history/SKILL.md) | “Find where we chose this approach before compaction in this chat.” |

To create a portable plugin, start with [Agent Plugin Tools](https://github.com/peaceroad/ai-dotfiles/tree/main/plugins/agent-plugin-tools). The commands here operate existing targets. The repository’s [dotfile export](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/export.md) copies selected settings into `home/` for review. It runs separately from session export and Marketplace distribution.

## Install the runtime and instructions separately

**Runtime.** Use the latest stable Node.js 26.x (recommended) or 24.x. Compressed Codex history requires stable Node.js 26.10.0 or later. From an ai-dotfiles checkout, preview the installer and review its destinations before installing.

```sh
node scripts/install-agent.mjs --dry-run
```

On Windows, preview the PowerShell installer with `.\scripts\install-agent.ps1 -WhatIf`. Check that it targets the intended profile. Run `.\scripts\install-agent.ps1` to install, then open a new terminal if PATH changed. On macOS or Linux, use `node scripts/install-agent.mjs` after the preview and check that `~/.local/bin` is on PATH. Support for those two platforms is experimental.

Check the result from the checkout root.

```sh
node tools/agent/agent.mjs --version
agent --version
agent info
```

Follow the [installation guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-development.md#配置とインストール) for Windows PATH registration or Unix launchers. By default, the installed copy in `~/.agents/ai-dotfiles/runtime/` runs without the checkout. The two version IDs should match after installation. They identify the runtime and schemas independently of the plugin version. After a checkout update, linked skills follow the source files, but you must rerun the installer to update the runtime.

On Windows, if the PowerShell installer reports that `USERPROFILE` differs from the account profile, locate the intended installation with `Get-Command agent.cmd`. Pass the same explicit `-AgentsRoot` (the parent of `scripts/`) to the preview with `-WhatIf` and the installation. Use `-SkipPathRegistration` to keep PATH unchanged.

**Instructions.** Install `ai-dotfiles-cli` from a Marketplace that offers it, or use a [local developer-source entry](https://github.com/peaceroad/ai-dotfiles/blob/main/plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins/references/codex-integration.md#provide-the-developer-source-catalog-entry). A checkout by itself does not register a Marketplace. For standalone use in Codex, copy or [link](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/skill-links.md) the complete `skills/ai-dotfiles-cli/` or `skills/codex-history/` directory under `~/.agents/skills/`. Keep the references with each skill.

You can use the CLI without the skills. Without the runtime, an agent can still read a supplied conversation file as unverified material. Installing this plugin adds no server, filesystem permissions or user configuration.

### Existing standalone codex-history installations

Older CLI installers copied `codex-history` into `~/.agents/skills/`. Reinstalling the CLI leaves all skills untouched. Before switching to the plugin, check for same-named skills, local edits and link declarations. Preserve existing contents outside active discovery, use the link manager to update any affected declarations, and keep one active copy per skill. Verify discovery in a new task. If switching fails, deactivate the plugin copy before restoring the original path.

## Choose a development command

The following examples inspect state. Use `agent dev status` to find the local target keys. In these examples, `widget` is a development plugin and `team` is a Marketplace. The [command guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-development.md#共有する範囲を指定する) shows how to limit a check or sync to one assignment.

```sh
agent dev skill link status
agent dev plugin check widget
agent dev marketplace check team --plugin widget
agent marketplace skill list team
```

- **[Development targets](skills/ai-dotfiles-cli/references/development.md)** — a link points to editable source. Developer plugin sync installs a local copy in Codex and can change the source version under the configured policy.
- **[Shared copies](skills/ai-dotfiles-cli/references/marketplace.md)** — `agent dev marketplace sync` publishes selected copies. Scope checks to the same assignment. An unscoped contributor sync can finish some assignments before another fails. Consumers use `agent marketplace skill` for standalone copies and Codex for plugins.
- **[GitHub-reference catalogs](skills/ai-dotfiles-cli/references/marketplace-catalog.md)** — `agent dev marketplace catalog` edits one human-owned native manifest. Preview with `--dry-run`. Choose `--format codex` or `--format claude`. The change stays local until published and imported. A reference check cannot prove remote access or client compatibility.

### Interrupted shared sync

The shared lock under `.agents/marketplace-development/agent-dev-sync.lock/owner.json` records host, PID, start time and a unique ID. People with share access can see these details. The CLI reads up to 4 KiB of owner metadata. Successful sync removes the lock. Recovery keeps no backup history.

If you intend to repeat the same sync, [interactive recovery](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-development.md#中断した同期を再開するとき) can offer to remove a stale lock and retry. The default is No. Confirm all writers have stopped, including older clients, child processes and other computers. A running or uncertain local PID blocks recovery. PID reuse or duplicate host names can also block it. A stopped PID or elapsed time cannot prove safety. Non-interactive sync never removes a stale lock.

A short-lived sibling `agent-dev-sync.lock.guard` serializes lock changes. It is released during prompts and assembly. Retry a busy guard after the active writer finishes. Investigate a persistent guard, malformed metadata, redirected paths or unexpected files manually. The lock cannot guarantee recovery from a NAS failure.

## Codex sessions and saved history

### Search local conversations

Use `session search` and `session read` for messages already written to the local Codex store. No export or external drive is required. Check `agent codex session search --help`. If your installed CLI predates this feature, you can substitute `node tools/agent/agent.mjs` for `agent` from the root of an up-to-date checkout.

```sh
agent codex session search "design decision" --current --json
agent codex session read --current --last 20
agent codex session search "design decision" --cwd . --limit 10
```

Keep `--current` for this conversation. It requires a valid `CODEX_THREAD_ID` and stops if the thread cannot be identified. For a known thread use `session search "phrase" --thread <UUID>` and `session read <UUID> --from <line> --lines 20`. Without a selector, search covers **all active local sessions**. Use `--cwd` for an exact working directory and `--include-archived` to include archives. `session list` shows metadata, ordered by size.

Local line numbers refer to recorded user and assistant text, including verified inherited prefixes. A message may appear as both an event and a response. A running client may have newer text. Review `skipped` and `warnings` on exit 3. If a writer interrupted the read, retry the same selection after it settles. For `unsupported-inherited-history`, check the ai-dotfiles runtime first. Local lookup reads the records directly and does not check the Codex CLI version.

### Search and verify exports

Use `history` to search or verify an export as it was captured. The following commands preview an export and inspect existing copies. They make no changes.

```sh
agent codex session plan export --before 4w
agent codex history search "design decision" --json
agent codex history check --all-versions
```

Use `history read <snapshot-key> --from <line> --lines 20` with the key and Markdown line from `history search`. Both local and saved searches set `limitReached` when more hits may exist. Treat all retrieved text as private historical evidence.

An export retains private reference files, including original plain or compressed history. Keep the originals for conversations you want to resume. The tools can read v2 and v3 snapshots but cannot restore a session. Check coverage before drawing conclusions from missing hits.

If a saved search or export exits with code 3, inspect `agent codex history check <snapshot-key> --in <directory> --json`. A `multiple-record-representations` warning means a message may appear twice. A `lineage-boundary-unverified` warning blocks deletion even if the file hashes match. Updating the CLI preserves old snapshots and their warnings. After a fresh export, use the new batch ID for review.

### Change the export location

`--output` overrides a single export. `session config --output` changes future defaults. `history check --in <directory>` checks a different location for one run. To move existing exports on one filesystem and change the default, preview `agent codex session relocate --from <old> --to <new> --dry-run`. Stop other export and history operations first. For an interrupted relocation, keep both locations intact and use the same paths with `--resume --dry-run`. See [session operations](skills/ai-dotfiles-cli/references/codex-sessions.md).

### What does “compress a session” mean?

- **Free up context in the current chat.** Use [`/compact` in Codex](https://learn.chatgpt.com/docs/developer-commands?surface=cli). Earlier messages can still be found with `session search --current` if they remain in the local record.
- **Reduce disk usage.** Codex manages [local file compression](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-codex.md#圧縮履歴の対応範囲). `agent codex session` can read and export existing `.jsonl.zst` files. It cannot force compression of a selected thread.

### Archive or delete originals

Listing, searching, reading, planning and exporting work locally without starting Codex. After confirmation, `agent codex session archive` and `agent codex session delete` call the [official Codex CLI](https://learn.chatgpt.com/docs/developer-commands?surface=cli) and verify the outcome. These two operations require Windows, PowerShell 7, closed clients and a tested CLI and database combination. Check `agent codex session help` for supported combinations.

Archiving keeps the files and uses the same disk space. Use `codex unarchive` to restore an archived session to the active list. Deletion is permanent. For compressed sessions and attached forks, the wrapper blocks direct archive and delete. Deleting these or paginated sessions requires a verified export. Review `agent codex session plan delete --exported <batch-id> --in <directory>` before authorizing deletion. The CLI also compares the originals with the saved batch. See [coverage and protection](skills/ai-dotfiles-cli/references/session-coverage.md).

## Windows app launch

The PowerShell 7 shortcut `codexapp` runs `agent codex app launch`. Close Codex and run it from an external terminal. If the shortcut is missing or the launcher reports an ambiguous desktop entry, see [Windows app launch diagnostics](skills/ai-dotfiles-cli/references/codex-maintenance.md#windows-app-launch).

## Permission and approval diagnostics

`agent codex permission status` compares config files, Desktop choices and recorded turn permissions. In a terminal the picker lists up to 12 recent sessions by indexed activity. Select a number, enter `m` for manual entry or press Enter to cancel. Explicit options and redirected output skip the picker.

```sh
agent codex permission status --thread UUID --project DIRECTORY
agent codex permission status --thread UUID --turn UUID --json
```

The diagnostic requires Python 3.11+ on PATH as `python`. Outside the picker, specify `--thread` if `CODEX_THREAD_ID` is unavailable. `--profile` is an inspection assumption. Exit 3 is expected for incomplete runtime evidence. Differences alone cannot establish corruption. Review the [permission guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/codex/troubleshooting/codex-desktop-permission-diagnostics.md) before correcting settings. Keep task IDs and paths private.

For storage pressure, temporary Marketplace staging files, diagnostic log retention and the legacy validator patch, see [Codex diagnostics](skills/ai-dotfiles-cli/references/codex-maintenance.md). Start with the selected status command. A recognized upstream UTF-8 fix needs no patch. The [Codex guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-codex.md) covers individual commands, limitations and recovery.

## Maintenance

For a checkout, the [maintenance guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/maintenance/README.md) lists tests by change. The [CLI compatibility record](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/cli/history/codex-compatibility.md) identifies the versions used for earlier history checks. Recheck discovery and command behavior in the installed client after an update.

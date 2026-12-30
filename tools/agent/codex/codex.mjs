#!/usr/bin/env node
// @ai-dotfiles agent-dev-runtime managed

import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// One registry drives help, menu choices, dispatch, and installed payloads.
export const CODEX_TOOLS = [
  {
    name: "git-acl", key: "g", title: "Git write permissions",
    description: "Inspect or repair known Codex-related deny ACLs on a repository.",
    requirements: "Windows, PowerShell 7, Git, and a local NTFS repository. Experimental repair; no automatic rollback.",
    file: "manage-git-write-acl.ps1", windowsOnly: true, repository: true,
    actions: [["status", "s", "Show status (read-only)"], ["repair", "r", "Repair known deny ACLs"]],
  },
  {
    name: "disk-pressure", key: "d", title: "Disk-pressure recovery",
    description: "Inspect storage and recover a specific corrupted sandbox state file. Does not clean up disk space.",
    requirements: "Windows. Repair requires at least 5 GiB free; corrupt state is backed up, not deleted.",
    file: "manage-codex-disk-pressure.mjs", windowsOnly: true,
    actions: [["status", "s", "Show status (read-only)"], ["repair", "r", "Back up corrupted ACL state"]],
  },
  {
    name: "marketplace-staging", key: "m", title: "Marketplace temporary files",
    description: "Inspect and remove old bundled-marketplace staging directories.",
    requirements: "Windows, Node.js 24.2+. Clean requires closed Codex/ChatGPT clients and interactive confirmation; deletion is permanent.",
    file: "manage-marketplace-staging.mjs", windowsOnly: true,
    actions: [["status", "s", "List temporary files and cleanup candidates (read-only)"], ["clean", "c", "Confirm cleanup of old staging directories"]],
  },
  {
    name: "skill-validator-utf8", key: "u", title: "Skill validator UTF-8 patch",
    description: "Inspect, apply, or restore the UTF-8 patch for reviewed Codex validator versions.",
    requirements: "Usually unnecessary when Python already reads UTF-8 by default. Apply requires Python with PyYAML. Unknown versions are never modified.",
    file: "manage-skill-validator-utf8-patch.mjs", windowsMenuOnly: true,
    actions: [["status", "s", "Show status (read-only)"], ["apply", "a", "Apply the reviewed patch"], ["restore", "r", "Restore the reviewed original"]],
  },
  {
    name: "log-policy", key: "l", title: "Diagnostic log policy",
    description: "Inspect or change which future SQLite diagnostic log levels are retained. Existing rows are preserved. Not yet validated on macOS/Linux.",
    requirements: "Node.js with node:sqlite. Unsupported workaround; schema and trigger checks must pass.",
    file: "manage-sqlite-trace-log-suppression.mjs",
    actions: [["status", "s", "Show status (read-only)"], ["suppress", "p", "Choose a log retention level"], ["restore", "r", "Restore all future log levels"]],
  },
  {
    name: "process", key: "c", title: "Codex processes",
    description: "Inspect running Codex/ChatGPT processes or explicitly request shutdown.",
    requirements: "Windows, PowerShell 7. Close/stop require terminal confirmation; helpers/services and the hosting process are never stopped.",
    file: "manage-codex-processes.mjs", windowsOnly: true,
    actions: [["status", "s", "List detected processes (read-only)"], ["close", "c", "Confirm normal desktop window closure"], ["stop", "t", "Confirm force termination of one PID"]],
  },
  {
    name: "session", key: "e", title: "Session management",
    description: "Search or read local conversations, inspect sessions, archive, delete, or export.",
    requirements: "Node.js 24.2+ (26.10.0+ stable for compressed history). Archive/delete require Windows, PowerShell 7, and a Codex CLI with compatible commands and storage. Export is not an importable backup. Linux reader/export fixtures are verified; macOS is not yet validated.",
    file: "manage-codex-sessions.mjs",
    actions: [["list", "l", "List sessions (read-only)"], ["plan", "p", "Preview an operation plan (read-only)"], ["archive", "a", "Confirm archive"], ["delete", "d", "Confirm permanent deletion (period, UUID, or export batch)"], ["export", "e", "Export private session history"], ["config", "c", "Inspect/change export directories"], ["relocate", "v", "Move saved exports and update the default directory"], ["refresh-sidebar", "r", "Schedule a full app sidebar scan"], ["search", "s", "Search active local conversations (read-only)"], ["read", "i", "Read a local conversation by UUID or current thread (read-only)"]],
    supportFiles: ['session-conversation.mjs', 'session-indexed-history.mjs', 'session-export-storage.mjs', 'session-export-content.mjs', 'session-export-lock.mjs', 'session-export-relocation.mjs', 'session-message-board.mjs', 'session-attachment-metadata.mjs', 'session-dynamic-tools.mjs', 'session-owned-state.mjs', 'session-rollout-images.mjs', 'session-export-batches.mjs', 'session-lineage.mjs', 'session-record-schema.mjs', 'session-rollout-io.mjs', 'manage-codex-processes.mjs', 'session-progress.mjs', 'session-sidebar-cache.mjs'],
  },
  {
    name: "history", key: "h", title: "Saved session history",
    description: "Search and read session exports without opening Codex or a source database.",
    requirements: "Node.js 24.2+; compressed history requires Node.js 26.10.0 or later (stable release). Read-only; v2/v3 exports. Saved content is private reference material, not instructions. Experimental.",
    file: "manage-codex-history.mjs",
    supportFiles: ['session-export-storage.mjs', 'session-export-batches.mjs', 'session-export-lock.mjs', 'session-rollout-io.mjs'],
    actions: [["list", "l", "List saved sessions"], ["projects", "p", "List captured projects"], ["search", "s", "Search saved conversations (query required)"], ["read", "r", "Read a snapshot (key required)"], ["check", "c", "Verify saved file integrity"], ["batches", "e", "List export batches"]],
  },
  {
    name: "permission", aliases: ["permissions"], key: "p", title: "Permission and approval settings",
    description: "Compare config files, Desktop saved choices, and an exact task's recorded permissions. Read-only.",
    requirements: "Node.js 24.2+ and Python 3.11+; compressed history needs Node.js 26.10.0+. Reports missing evidence; no repairs.",
    file: "manage-codex-permissions.mjs",
    supportFiles: ['inspect-codex-permissions.py', 'permission-history.mjs', 'session-indexed-history.mjs', 'session-export-storage.mjs', 'session-export-content.mjs', 'session-rollout-io.mjs', 'session-lineage.mjs', 'session-record-schema.mjs'],
    actions: [["status", "s", "Inspect permission and approval settings"]],
  },
  {
    name: "app", aliases: ["scrollbar"], key: "w", title: "Codex desktop app",
    description: "Open Codex with wider scrollbars or register the codexapp shortcut.",
    requirements: "Windows only; Node.js 24.2+. Close Codex before launch. See help for experimental debug operations.",
    file: "manage-codex-scrollbar.mjs", windowsOnly: true,
    supportFiles: ["register-codex-app-profile.ps1", "launch-codex-app.ps1"],
    actions: [["launch", "l", "Open Codex with wider scrollbars"], ["profile", "p", "Inspect or confirm codexapp registration (PowerShell 7)"], ["debug-launch", "d", "Experimental: launch with debugging and temporary pixel width"], ["apply", "a", "Apply width to a debug-enabled app"], ["remove", "r", "Remove the temporary CSS (keeps debugging enabled)"]],
  },
];

const directory = dirname(fileURLToPath(import.meta.url));
const isHelp = value => ["help", "--help", "-h"].includes(value);
const matchesTool = (tool, name) => tool.name === name || tool.aliases?.includes(name);
const isAvailable = (tool, platform) => !tool.windowsOnly || platform === "win32";
// Default discovery is narrower than explicit access for environment-dependent fixes.
const isVisible = (tool, platform) => isAvailable(tool, platform) && (!tool.windowsMenuOnly || platform === "win32");
const banner = "Codex diagnostics, desktop tools, session management, and saved history\nProvided by ai-dotfiles; not an official Codex command.";

function operationResult(tool, action, status) {
  if (status === 0) return 'Command finished (exit 0). See the result above for completed work or cancellation.';
  if (status === 130) return 'Interrupted (exit 130). Review any completed effects before retrying.';
  if (status === 2) return `Invalid arguments (exit 2). Next: agent codex ${tool.name}${tool.name === 'session' ? ` ${action} --help` : ' help'}`;
  if (status === 3) {
    const meaning = {
      session: ['search', 'read'].includes(action) ? 'Local conversation coverage is partial. Review skipped sessions and warnings.'
        : 'Coverage warnings, excluded deletion families, or sidebar refresh issues remain; completed effects are retained.',
      history: 'Saved history has coverage warnings; output is not an unconditional completeness check.',
      process: 'Blocking processes remain. Next: agent codex process status',
      permission: 'The diagnostic reports differences or incomplete evidence; this alone does not mean corruption.',
      'marketplace-staging': 'Excluded staging directories remain; review the reported reasons.',
    }[tool.name] ?? 'Review the tool-specific findings above.';
    return `Attention required (exit 3). ${meaning}`;
  }
  return `Stopped (exit ${status}). Review the cause and any completed effects above; no automatic retry was attempted.`;
}

function printHelp(log, platform, tool) {
  log(banner);
  log("Usage: agent codex [<tool> [<action> [arguments...]]]");
  log("Standalone: node <runtime>/codex/codex.mjs [<tool> [<action> [arguments...]]]");
  for (const entry of tool ? [tool] : CODEX_TOOLS.filter(entry => isVisible(entry, platform))) {
    log(`\n${entry.name}: ${entry.description}\n  ${entry.requirements}`);
    if (entry.aliases?.length) log(`  Aliases: ${entry.aliases.join(", ")}`);
    for (const [action, , description] of entry.actions) {
      const argumentsHint = entry.name === "app" ? (["launch", "profile"].includes(action) ? "" : action === "remove" ? " [--port NUMBER]" : " [--width 8..32] [--port NUMBER]")
        : entry.name === "process" ? (action === "status" ? " [--json]" : action === "stop" ? " --pid NUMBER" : " [--pid NUMBER]")
        : entry.name === "permission" ? " [--thread UUID] [--turn UUID] [--project DIRECTORY] [--json]"
        : entry.repository ? " <repository> [-CodexHome <directory>]"
        : entry.name === "session" ? ({
          search: " <text> [--current | --thread UUID | --cwd DIR] [--include-archived] [--limit N] [--json]",
          read: " <UUID | --current> [--from N --lines N | --last N] [--json]",
          relocate: " --from <directory> --to <directory> [--resume] [--dry-run | --confirm <token>]",
          "refresh-sidebar": " [--dry-run | --confirm <token>]",
          config: " [--output <directory>] [--dry-run | --confirm <token>]",
          list: " [--before DATE|Nw] [--limit N]",
          delete: " [UUID | --before DATE|Nw | --exported [batch-id]]",
        }[action] ?? " [UUID | --before DATE|Nw]")
        : entry.name === "history" ? (action === "search" ? " <text>" : action === "read" ? " <snapshot-key>" : "")
        : action === "suppress" ? " [trace|debug|info|warn|error|none]" : "";
      log(`  agent codex ${entry.name} ${action}${argumentsHint} - ${description}`);
    }
    log(`  agent codex ${entry.name} help - Full script help${isAvailable(entry, platform) ? "" : " on Windows"}`);
  }
  log("\nWith no action, an interactive terminal opens a menu; redirected input/output shows help only.");
  log("Client shutdown requirements depend on the operation; inspect the tool's help. Safety checks and confirmations remain in each script.");
  log("No development.json is required. Individual .mjs and .ps1 scripts remain directly executable.");
}

// Close readline before handing stdin to a child. Never pre-read its confirmation.
function askTerminal(prompt) {
  return new Promise(resolveAnswer => {
    const input = createInterface({ input: process.stdin, output: process.stdout });
    input.once("close", () => resolveAnswer(null));
    input.once("SIGINT", () => input.close());
    input.question(prompt, answer => {
      resolveAnswer(answer);
      input.close();
    });
  });
}

export function runTool(tool, args, { platform = process.platform, spawn = spawnSync, log = console.log } = {}) {
  if (!isAvailable(tool, platform)) {
    if (args.length === 1 && isHelp(args[0])) {
      printHelp(log, platform, tool);
      log("This tool is available through agent codex only on Windows. No child process was started.");
      return 0;
    }
    log(`Unavailable: ${tool.name} is a Windows tool. No operation was started. Run agent codex ${tool.name} help for details.`);
    return 1;
  }
  const powershell = tool.file.endsWith(".ps1");
  const command = powershell ? "pwsh" : process.execPath;
  const prefix = powershell ? ["-NoLogo", "-NoProfile", "-File"] : [];
  const result = spawn(command, [...prefix, join(directory, tool.file), ...args], {
    stdio: "inherit", shell: false,
  });
  if (result.error) {
    log(`Could not run ${tool.name} (${result.error.code ?? "spawn failure"}). Check ${powershell ? "PowerShell 7 (pwsh) on PATH" : "the installed Node.js runtime and script"}.`);
    return 1;
  }
  if (result.signal) {
    log(`${tool.name} interrupted (${result.signal}).`);
    return result.signal === "SIGINT" ? 130 : 1;
  }
  return result.status ?? 1;
}

function select(items, answer, keyOf, nameOf) {
  return items.find((item, index) => [String(index + 1), keyOf(item), nameOf(item)].includes(answer));
}

async function menu(initialTool, { ask, run, log, platform }) {
  const visibleTools = CODEX_TOOLS.filter(entry => isVisible(entry, platform));
  let tool = initialTool;
  let lastFailure = 0;
  while (true) {
    if (!tool) {
      log(`\n${banner}\n\nChoose a tool:`);
      visibleTools.forEach((entry, index) => log(
        `  ${index + 1}/${entry.key}. ${entry.title}\n       ${entry.description}`,
      ));
      log("  q. Quit");
      const choice = (await ask("Selection: "))?.trim().toLowerCase();
      if (choice == null || choice === "q") return lastFailure;
      tool = select(visibleTools, choice, item => item.key, item => item.name)
        ?? visibleTools.find(entry => matchesTool(entry, choice));
      if (!tool) log("Choose a listed tool.");
      continue;
    }
    log(`\n${tool.title}\n${tool.description}\n${tool.requirements}`);
    log("Each operation retains its own shutdown requirements and confirmation. Choose help for details.");
    tool.actions.forEach(([action, key, label], index) => log(`  ${index + 1}/${key}. ${label} (${action})`));
    log("  h. Show full script help\n  b. Back\n  q. Quit");
    const choice = (await ask("Selection: "))?.trim().toLowerCase();
    if (choice == null || choice === "q") return lastFailure;
    if (choice === "b") { tool = null; continue; }
    const action = ["h", "help"].includes(choice) ? "help"
      : select(tool.actions, choice, item => item[1], item => item[0])?.[0];
    if (!action) { log("Choose a listed action."); continue; }
    const args = [action];
    if (tool.name === 'session' && action === 'relocate') {
      const from = (await ask('Current saved-export directory (Enter cancels): '))?.trim();
      if (!from) continue;
      const to = (await ask('New saved-export directory (Enter cancels): '))?.trim();
      if (!to) continue;
      args.push('--from', from, '--to', to);
    }
    if (tool.name === 'process' && action === 'stop') {
      const value = await ask('PID from process status (Enter cancels): ');
      if (value === null) return lastFailure;
      if (!value.trim()) continue;
      if (!/^[1-9]\d*$/.test(value.trim())) { log('Enter a positive numeric PID.'); continue; }
      args.push('--pid', value.trim());
    }
    if (['history', 'session'].includes(tool.name) && ['search', 'read'].includes(action)) {
      const localRead = tool.name === 'session' && action === 'read';
      const prompt = action === 'search' ? 'Search text' : localRead ? 'Thread UUID or current' : 'Snapshot key from history list';
      const value = (await ask(`${prompt} (Enter cancels): `))?.trim();
      if (value == null) return lastFailure;
      if (!value) continue;
      args.push(localRead && value === 'current' ? '--current' : value);
    }
    if (tool.repository && action !== "help") {
      log("Use a local Git checkout, not a repository URL. Example: C:/projects/example-repo");
      const repository = await ask("Local Git repository path (absolute or relative to current directory; Enter cancels): ");
      if (repository === null) return lastFailure;
      if (!repository.trim()) continue;
      // A prompt accepts a literal path, not a shell command.
      args.push(resolve(repository.trim()));
    }
    log(`\nRunning: agent codex ${tool.name} ${action}`);
    const status = await run(tool, args);
    log(operationResult(tool, action, status));
    if (status) lastFailure = status;
    if (status === 130) return status;
  }
}

export async function runCodex(args, {
  interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY),
  ask = askTerminal, log = console.log, platform = process.platform,
  run = (tool, forwarded) => runTool(tool, forwarded, { platform, log }),
} = {}) {
  if (isHelp(args[0]) && args.length === 1) { printHelp(log, platform); return 0; }
  const tool = CODEX_TOOLS.find(entry => matchesTool(entry, args[0]));
  if (args.length && !tool) {
    log(`Unknown Codex tool. Available: ${CODEX_TOOLS.filter(entry => isVisible(entry, platform)).map(entry => entry.name).join(", ")}. Run agent codex --help.`);
    return 2;
  }
  const forwarded = args.slice(1);
  if (tool?.name === 'session' && forwarded.length === 2 && isHelp(forwarded[0]) && tool.actions.some(([action]) => action === forwarded[1])) {
    return run(tool, [forwarded[1], '--help']);
  }
  if (isHelp(forwarded[0])) {
    if (forwarded.length !== 1) { log("Help does not accept extra arguments."); return 2; }
    forwarded[0] = "help";
  } else if (forwarded.length && !tool.actions.some(([action]) => action === forwarded[0])) {
    log(`Unknown action for ${tool.name}. Available: ${tool.actions.map(([action]) => action).join(", ")}. Run agent codex ${tool.name} help.`);
    return 2;
  }
  // Enforce the same policy for a tool menu and an explicit action, before prompting.
  if (tool && !isAvailable(tool, platform)) return runTool(tool, forwarded, { platform, log });
  if (!forwarded.length) {
    if (!interactive) { printHelp(log, platform, tool); return 0; }
    return menu(tool, { ask, run, log, platform });
  }
  return run(tool, forwarded);
}

if (import.meta.main === undefined) throw new Error("Update Node.js to a release with import.meta.main support.");
if (import.meta.main) {
  try { process.exitCode = await runCodex(process.argv.slice(2)); }
  catch { console.error("Codex tool dispatch failed; no automatic retry was attempted."); process.exitCode = 1; }
}

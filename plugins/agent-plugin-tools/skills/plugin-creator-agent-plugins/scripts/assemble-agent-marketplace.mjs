#!/usr/bin/env node

// @plugin-creator-agent-plugins managed-marketplace-assembler v1

import { createHash, randomUUID } from "node:crypto";
import { homedir } from "node:os";
import {
  cp,
  lstat,
  mkdir,
  open,
  readFile,
  realpath,
  readdir,
  readlink,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validatePlugin, validateSkillFrontmatter } from "./validate-agent-plugin.mjs";

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(SCRIPT_PATH);
const SKILL_ROOT = path.dirname(SCRIPT_DIR);
const SCHEMA_TEMPLATE = path.join(
  SKILL_ROOT,
  "assets",
  "marketplace-distribution",
  "marketplace-development.schema.json",
);
const DEVELOPMENT_DIRECTORY = path.join(".agents", "marketplace-development");
const LEGACY_DEVELOPMENT_DIRECTORY = path.join(".agents", "plugin-marketplace-development");
const CONFIG_RELATIVE_PATH = path.join(DEVELOPMENT_DIRECTORY, "config.json");
const SCHEMA_RELATIVE_PATH = path.join(DEVELOPMENT_DIRECTORY, "schema.json");
const STATE_RELATIVE_PATH = path.join(DEVELOPMENT_DIRECTORY, "state.json");
const CATALOG_RELATIVE_PATH = path.join(".agents", "plugins", "marketplace.json");
const SKILL_CATALOG_RELATIVE_PATH = path.join(".agents", "skills", "catalog.json");
const PLUGINS_RELATIVE_PATH = "plugins";
const SKILLS_RELATIVE_PATH = "skills";
const STATE_MARKER = "@plugin-creator-agent-plugins managed-marketplace-state v1";
const SCHEMA_MARKER = "@plugin-creator-agent-plugins managed-marketplace-schema v2";
const LEGACY_SCHEMA_MARKER = "@plugin-creator-agent-plugins managed-marketplace-schema v1";
const NAME_PATTERN = /^(?!.*(?:--|\.\.))[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/u;
const COMMANDS = new Set(["init", "add", "sync", "check"]);
const CONFIG_KEYS = new Set(["$schema", "schemaVersion", "name", "displayName", "plugins", "skills"]);
const PLUGIN_CONFIG_KEYS = new Set(["source", "category"]);
const SKILL_CONFIG_KEYS = new Set(["source", "sourceUrl"]);
const SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

function help() {
  console.log(`Assemble a filesystem-backed Agent Marketplace distribution

Usage:
  node assemble-agent-marketplace.mjs init <marketplace-root> --name <name> --display-name <label> [--plugin <plugin-root> ... --category <category>]
  node assemble-agent-marketplace.mjs add <marketplace-root> <plugin-root> --category <category>
  node assemble-agent-marketplace.mjs sync <marketplace-root> [--config <configuration>] [--plugin <name> | --skill <name>]
  node assemble-agent-marketplace.mjs check <marketplace-root> [--config <configuration>] [--plugin <name> | --skill <name>]

Commands:
  init   Create the human-owned configuration and managed schema. With
         --plugin, validate and add one or more initial plugin sources.
  add    Validate one plugin source and add it to the configuration.
  sync   Validate sources, safely copy configured plugins and standalone
         Skills, and generate their catalogs. Git and publication are not modified.
  check  Validate sources and report distribution drift without writing.

Options:
  --name <name>             Stable Marketplace identifier for init.
  --display-name <label>    Marketplace label shown by Codex for init.
  --plugin <plugin-root>    Initial plugin source; repeatable with init.
  --plugin <name>           Limit sync or check to one configured plugin.
  --skill <name>            Limit sync or check to one configured Skill.
  --merge                   Preserve other Marketplace entries while adding or
                            updating --plugin or --skill. Requires --config and
                            one selected package.
  --category <category>     Category for add or all initial plugins.
  --config <configuration>  Read an alternate assembly definition for sync or
                            check. Relative package sources still resolve from
                            the Marketplace root.
  -h, --help                Show this help.

The Marketplace root may be a local directory, a checked-out Git repository,
or an accessible network filesystem path. Relative package sources are resolved
from that root. Running without arguments displays this help and makes no writes.`);
}

function fail(message) {
  const error = new Error(message);
  error.expected = true;
  throw error;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeText(value, label) {
  if (typeof value !== "string" || value.trim() === "") fail(`${label} must be a non-empty string.`);
  return value.trim();
}

function validateName(value, label) {
  const name = normalizeText(value, label);
  if (name.length > 64 || !NAME_PATTERN.test(name)) {
    fail(`${label} must use the Agent Plugin name form and be at most 64 characters.`);
  }
  return name;
}

function validateSkillName(value, label) {
  const name = normalizeText(value, label);
  if (name.length > 64 || !SKILL_NAME_PATTERN.test(name)) {
    fail(`${label} must use lowercase letters, numbers, and single hyphens, and be at most 64 characters.`);
  }
  return name;
}

function validateSourceUrl(value, label) {
  const sourceUrl = normalizeText(value, label);
  let parsed;
  try {
    parsed = new URL(sourceUrl);
  } catch {
    fail(`${label} must be an absolute HTTP or HTTPS URL.`);
  }
  if (
    !["http:", "https:"].includes(parsed.protocol)
    || parsed.username
    || parsed.password
    || parsed.search
    || parsed.hash
  ) {
    fail(`${label} must be an HTTP or HTTPS URL without credentials, query parameters, or a fragment.`);
  }
  return sourceUrl;
}

function parseArgs(argv) {
  if (argv.length === 0 || argv[0] === "-h" || argv[0] === "--help") return { command: "help" };
  const [command, ...rest] = argv;
  if (!COMMANDS.has(command)) fail(`Unknown command: ${command}`);
  if (rest.length === 0) fail(`Specify the Marketplace root for ${command}.`);

  const options = {
    command,
    root: path.resolve(rest[0]),
    name: null,
    displayName: null,
    category: null,
    config: null,
    plugins: [],
    selectedPlugin: null,
    selectedSkill: null,
    merge: false,
  };
  let index = 1;
  if (command === "add") {
    if (!rest[index] || rest[index].startsWith("--")) fail("Specify the plugin root for add.");
    options.plugins.push(rest[index]);
    index += 1;
  }
  while (index < rest.length) {
    const option = rest[index];
    if (option === "-h" || option === "--help") return { command: "help" };
    if (option === "--merge" && (command === "sync" || command === "check")) {
      options.merge = true;
      index += 1;
      continue;
    }
    const value = rest[index + 1];
    if (!value) fail(`Missing value for ${option}.`);
    if (option === "--name") options.name = value;
    else if (option === "--display-name") options.displayName = value;
    else if (option === "--category") options.category = value;
    else if (option === "--config" && (command === "sync" || command === "check")) {
      options.config = path.resolve(value);
    }
    else if (option === "--plugin" && command === "init") options.plugins.push(value);
    else if (option === "--plugin" && (command === "sync" || command === "check")) {
      if (options.selectedPlugin !== null) fail("--plugin may be specified only once.");
      options.selectedPlugin = validateName(value, "--plugin");
    }
    else if (option === "--skill" && (command === "sync" || command === "check")) {
      if (options.selectedSkill !== null) fail("--skill may be specified only once.");
      options.selectedSkill = validateSkillName(value, "--skill");
    }
    else fail(`Unknown option for ${command}: ${option}`);
    index += 2;
  }

  if (command === "init") {
    options.name = validateName(options.name, "--name");
    options.displayName = normalizeText(options.displayName, "--display-name");
    if (options.plugins.length > 0) options.category = normalizeText(options.category, "--category");
    else if (options.category !== null) fail("--category requires at least one --plugin during init.");
  } else if (command === "add") {
    options.category = normalizeText(options.category, "--category");
    if (options.name !== null || options.displayName !== null) fail("--name and --display-name are valid only with init.");
  } else if (options.name !== null || options.displayName !== null || options.category !== null || options.plugins.length > 0) {
    fail(`${command} accepts only the Marketplace root, optional --config, and one optional --plugin or --skill.`);
  }
  if (options.selectedPlugin !== null && options.selectedSkill !== null) {
    fail("Specify either --plugin or --skill, not both.");
  }
  if (options.merge && (!options.config || (options.selectedPlugin === null && options.selectedSkill === null))) {
    fail("--merge requires --config and either --plugin or --skill.");
  }
  return options;
}

async function pathType(target) {
  try {
    const stats = await lstat(target);
    if (stats.isDirectory()) return "directory";
    if (stats.isFile()) return "file";
    if (stats.isSymbolicLink()) return "link";
    return "other";
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

// Canonicalize only the explicitly selected root, including a missing suffix.
// Symlinks below that boundary remain disallowed for managed destinations.
async function canonicalRoot(root) {
  try { return await realpath(root); }
  catch (error) {
    if (error.code !== "ENOENT" || path.dirname(root) === root) throw error;
    return path.join(await canonicalRoot(path.dirname(root)), path.basename(root));
  }
}

async function assertDestinationPath(root, target) {
  if (!isWithin(root, target)) fail("Managed destination escapes the Marketplace root.");
  let current = root;
  const parts = path.relative(root, target).split(path.sep).filter(Boolean);
  for (let index = -1; index < parts.length; index += 1) {
    if (index >= 0) current = path.join(current, parts[index]);
    const type = await pathType(current);
    if (type === null) return null;
    if (type === "link" || (index < parts.length - 1 && type !== "directory")) {
      fail(`Managed destination has a redirected or non-directory ancestor: ${path.relative(root, current) || "."}`);
    }
    if (index === parts.length - 1) return type;
  }
}

async function assertOutputBoundary(root) {
  for (const output of ["plugins", "skills", DEVELOPMENT_DIRECTORY,
    CONFIG_RELATIVE_PATH, SCHEMA_RELATIVE_PATH, STATE_RELATIVE_PATH,
    CATALOG_RELATIVE_PATH, SKILL_CATALOG_RELATIVE_PATH]) {
    await assertDestinationPath(root, path.join(root, output));
  }
}

async function assertSourceBoundary(root, source, kind, name, allowGeneratedSource) {
  const canonical = pathKey(await realpath(source));
  for (const output of ["plugins", "skills", ".agents"]) {
    const destination = pathKey(path.join(root, output));
    if (!isWithin(canonical, destination) && !isWithin(destination, canonical)) continue;
    // A scoped merge may use exactly an unselected generated package as context.
    if (allowGeneratedSource && output === kind
      && canonical === pathKey(path.join(destination, name))) return;
    fail(`Package source overlaps managed Marketplace output: ${displayPath(source)}`);
  }
}

function displayPath(value) {
  const absolute = path.resolve(value);
  const home = path.resolve(homedir());
  return isWithin(home, absolute)
    ? `~${absolute === home ? "" : `/${path.relative(home, absolute).replaceAll(path.sep, "/")}`}`
    : `[external]/${path.basename(absolute)}`;
}

function publicMessage(value, paths = []) {
  let message = String(value);
  for (const value of paths.filter(value => typeof value === "string").sort((a, b) => b.length - a.length)) {
    message = message.replaceAll(value, displayPath(value));
  }
  return message.replaceAll(path.resolve(homedir()), "~")
    .replaceAll(path.resolve(homedir()).replaceAll("\\", "/"), "~");
}

async function readJson(file, label) {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") fail(`${label} does not exist: ${displayPath(file)}`);
    throw error;
  }
  return parseJson(text, label);
}

function parseJson(text, label) {
  try {
    return JSON.parse(text);
  } catch {
    fail(`${label} is not valid JSON.`);
  }
}

function jsonText(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (isObject(value)) {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function normalizeConfigSource(root, source) {
  const resolved = path.resolve(root, source);
  const relative = path.relative(root, resolved);
  if (path.isAbsolute(relative)) return resolved;
  return relative === "" ? "." : relative.replaceAll(path.sep, "/");
}

function resolveConfigSource(root, source) {
  return path.isAbsolute(source) ? path.normalize(source) : path.resolve(root, source);
}

function pathKey(value) {
  const normalized = path.normalize(value);
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

function isWithin(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function reportedErrorPath(error) {
  if (typeof error?.dest === "string") return path.resolve(error.dest);
  if (typeof error?.path === "string") return path.resolve(error.path);
  return undefined;
}

function rerunInstruction(options) {
  const command = options?.command;
  return command && command !== "help"
    ? `then rerun the same ${command} command.`
    : "then rerun the same command.";
}

export function filesystemGuidance(error, options) {
  if (!error || typeof error.code !== "string") return undefined;
  const failedPath = reportedErrorPath(error);
  const root = options?.root;
  const isMarketplacePath = Boolean(
    failedPath
    && root
    && isWithin(pathKey(path.resolve(root)), pathKey(failedPath)),
  );
  const location = failedPath ? `\nReported path: ${displayPath(failedPath)}` : "";
  const retry = rerunInstruction(options);

  if (error.code === "EACCES" || error.code === "EPERM" || error.code === "EROFS") {
    const subject = isMarketplacePath
      ? "The Marketplace destination is not writable."
      : "The reported source or destination is not accessible.";
    return `${subject}${location}\n`
      + "For a network share, connect or authenticate outside this script and verify both share and filesystem permissions. "
      + `This script does not change credentials, mappings, or permissions; restore access and ${retry}`;
  }
  if (error.code === "ENOSPC" || error.code === "EDQUOT") {
    return `The destination has insufficient free space or has reached its storage quota.${location}\n`
      + `Free space or raise the quota, ${retry}`;
  }
  if (error.code === "EBUSY" || error.code === "ENOTEMPTY") {
    return `A file or directory needed for Marketplace replacement is busy or changed concurrently.${location}\n`
      + `Close processes using the path, ensure that no other init, add, or sync command is writing this Marketplace, and ${retry}`;
  }
  if (error.code === "ENOENT") {
    return `A source, destination, or network-share path disappeared during the operation.${location}\n`
      + `Confirm that the path still exists and the share is connected, ensure that no other writer is changing it, and ${retry}`;
  }
  if (["ENETUNREACH", "EHOSTUNREACH", "ECONNRESET", "ETIMEDOUT", "ENOTCONN"].includes(error.code)) {
    return `The network filesystem became unavailable during the operation.${location}\n`
      + `Restore network and share access outside this script, ${retry}`;
  }
  if (error.code === "EIO" || error.code === "UNKNOWN") {
    return `The filesystem reported an I/O failure.${location}\n`
      + `If this path is on a network share, verify the NAS, network, and share connection; ${retry}`;
  }
  return undefined;
}

function addSecondaryFailure(primaryError, action, target, secondaryError) {
  primaryError.secondaryFailures ??= [];
  primaryError.secondaryFailures.push({ action, target, error: secondaryError });
}

async function removeAfterOperation(root, target, options, primaryError) {
  try {
    await assertDestinationPath(root, target);
    await rm(target, options);
  } catch (error) {
    if (!primaryError) throw error;
    addSecondaryFailure(primaryError, "cleanup", target, error);
  }
}

async function restoreBackup(root, backup, destination, primaryError) {
  try {
    await assertDestinationPath(root, backup);
    await assertDestinationPath(root, destination);
    if ((await pathType(backup)) !== null) await rename(backup, destination);
  } catch (error) {
    addSecondaryFailure(primaryError, "rollback", backup, error);
  }
}

function validateConfig(config, root) {
  if (!isObject(config)) fail("The Marketplace development configuration must be an object.");
  if (config.managedBy !== undefined) {
    fail("The Marketplace reference configuration is generated by another workflow. Use that workflow, or pass its materialized source configuration with --config.");
  }
  for (const key of Object.keys(config)) if (!CONFIG_KEYS.has(key)) fail(`Unsupported configuration key: ${key}`);
  if (config.schemaVersion !== 2) fail("config.json.schemaVersion must be 2.");
  config.name = validateName(config.name, "config.json.name");
  config.displayName = normalizeText(config.displayName, "config.json.displayName");
  if (!Array.isArray(config.plugins)) fail("config.json.plugins must be an array.");
  if (!Array.isArray(config.skills)) fail("config.json.skills must be an array.");
  const sources = new Set();
  for (const [index, plugin] of config.plugins.entries()) {
    if (!isObject(plugin)) fail(`config.json.plugins[${index}] must be an object.`);
    for (const key of Object.keys(plugin)) {
      if (!PLUGIN_CONFIG_KEYS.has(key)) fail(`Unsupported plugin configuration key: plugins[${index}].${key}`);
    }
    plugin.source = normalizeText(plugin.source, `plugins[${index}].source`);
    plugin.category = normalizeText(plugin.category, `plugins[${index}].category`);
    const resolved = pathKey(resolveConfigSource(root, plugin.source));
    if (sources.has(resolved)) fail(`Duplicate plugin source: ${displayPath(resolveConfigSource(root, plugin.source))}`);
    sources.add(resolved);
  }
  const skillSources = new Set();
  for (const [index, skill] of config.skills.entries()) {
    if (!isObject(skill)) fail(`config.json.skills[${index}] must be an object.`);
    for (const key of Object.keys(skill)) {
      if (!SKILL_CONFIG_KEYS.has(key)) fail(`Unsupported Skill configuration key: skills[${index}].${key}`);
    }
    skill.source = normalizeText(skill.source, `skills[${index}].source`);
    if (skill.sourceUrl !== undefined) skill.sourceUrl = validateSourceUrl(skill.sourceUrl, `skills[${index}].sourceUrl`);
    const resolved = pathKey(resolveConfigSource(root, skill.source));
    if (skillSources.has(resolved)) fail(`Duplicate Skill source: ${displayPath(resolveConfigSource(root, skill.source))}`);
    skillSources.add(resolved);
  }
  return config;
}

async function runValidator(pluginRoot, expectedName) {
  const { result, name } = await validatePlugin(pluginRoot);
  if (!result.ok) {
    const detail = publicMessage(result.errors.join("\n"), [pluginRoot, SCRIPT_DIR]);
    fail(`Plugin validation failed for ${result.root}.\n${detail}`);
  }
  if (name !== expectedName) fail("Plugin name changed during inspection.");
}

async function inspectPlugin(root, entry, {
  validate = true,
  includeDigest = true,
  allowGeneratedSource = false,
} = {}) {
  const source = resolveConfigSource(root, entry.source);
  if (!allowGeneratedSource && isWithin(path.join(root, PLUGINS_RELATIVE_PATH), source)) {
    fail(`Plugin source must not be inside the generated plugins directory: ${displayPath(source)}`);
  }
  if ((await pathType(source)) !== "directory") fail(`Plugin source is not a directory: ${displayPath(source)}`);
  const manifest = await readJson(path.join(source, "plugin.json"), "plugin.json");
  const name = validateName(manifest.name, `${displayPath(source)}/plugin.json.name`);
  await assertSourceBoundary(root, source, "plugins", name, allowGeneratedSource);
  const plugin = { ...entry, source, name };
  if (includeDigest) plugin.digest = await treeDigest(source);
  else if (validate) await assertDistributionTree(source);
  if (validate) await runValidator(source, name);
  return plugin;
}

async function inspectPackages(config, root, kind, inspectionOptions) {
  const [inspect, label] = kind === "plugins" ? [inspectPlugin, "plugin"] : [inspectSkill, "Skill"];
  const items = [];
  const names = new Set();
  for (const entry of config[kind]) {
    const item = await inspect(root, entry, inspectionOptions);
    if (names.has(item.name)) fail(`Multiple configured sources use the ${label} name ${item.name}.`);
    names.add(item.name);
    items.push(item);
  }
  return items;
}

async function inspectSkill(root, entry, {
  nameOnly = false,
  allowGeneratedSource = false,
} = {}) {
  const source = resolveConfigSource(root, entry.source);
  if (!allowGeneratedSource && isWithin(path.join(root, SKILLS_RELATIVE_PATH), source)) {
    fail(`Skill source must not be inside the generated skills directory: ${displayPath(source)}`);
  }
  if ((await pathType(source)) !== "directory") fail(`Skill source is not a directory: ${displayPath(source)}`);
  const skillFile = path.join(source, "SKILL.md");
  if ((await pathType(skillFile)) !== "file") fail(`Skill source has no SKILL.md: ${displayPath(source)}`);
  const text = await readFile(skillFile, "utf8");
  // The scoped inventory checks identity only. The selected source and
  // every staged copy still go through the full check with a digest.
  const { name, errors } = validateSkillFrontmatter(text, path.basename(source),
    `${displayPath(source)}/SKILL.md`, { nameOnly });
  if (errors.length) fail(errors.join("\n"));
  await assertSourceBoundary(root, source, "skills", name, allowGeneratedSource);
  const skill = { ...entry, source, name };
  if (!nameOnly) skill.digest = await treeDigest(source);
  return skill;
}

async function distributionEntries(directory, root) {
  const entries = await readdir(directory, { withFileTypes: true });
  if (entries.some((entry) => entry.name.toLowerCase() === ".git")) {
    fail(`Package contains Git administrative metadata: ${displayPath(root)}. Select an explicit distribution root without .git files or directories; no files are silently excluded.`);
  }
  return entries;
}

async function assertDistributionTree(root, directory = root) {
  for (const entry of await distributionEntries(directory, root)) {
    if (entry.isDirectory()) await assertDistributionTree(root, path.join(directory, entry.name));
  }
}

export async function treeDigest(root, legacy = false) {
  const hash = createHash("sha256");
  const realRoot = await realpath(root);
  // Modern files are hashed independently. Bound memory and open handles,
  // and keep legacy bytes in the single shared hash in traversal order.
  const buffers = [];
  async function fileDigest(target, relative, slot) {
    const stats = await lstat(target);
    if (!stats.isFile()) fail(`File changed during inspection: ${relative}`);
    if (legacy) hash.update(`f\0${relative}\0${stats.mode & 0o777}\0`);
    const content = legacy ? hash : createHash("sha256");
    const buffer = buffers[slot] ??= Buffer.allocUnsafe(256 * 1024);
    const file = await open(target, "r");
    try {
      while (true) {
        const { bytesRead } = await file.read(buffer, 0, buffer.length, null);
        if (!bytesRead) break;
        content.update(buffer.subarray(0, bytesRead));
      }
    } finally { await file.close(); }
    return legacy ? "\0" : `f\0${relative}\0${content.digest("hex")}\0`;
  }
  async function visit(directory, relativeDirectory) {
    const entries = await distributionEntries(directory, root);
    // Encode each name once, preserving byte order and the legacy collation.
    if (legacy) entries.sort((a, b) => a.name.localeCompare(b.name, "en"));
    else if (entries.length > 1) {
      const keys = new Map(entries.map(entry => [entry, Buffer.from(entry.name)]));
      entries.sort((a, b) => Buffer.compare(keys.get(a), keys.get(b)));
    }
    const prefix = relativeDirectory ? relativeDirectory + "/" : "";
    for (let index = 0; index < entries.length;) {
      const entry = entries[index++];
      const relative = prefix + entry.name;
      const target = path.join(directory, entry.name);
      if (entry.isFile()) {
        if (legacy || !entries[index]?.isFile()) {
          hash.update(await fileDigest(target, relative, 0));
          continue;
        }
        const files = [fileDigest(target, relative, 0)];
        while (files.length < 4 && entries[index]?.isFile()) {
          const { name } = entries[index++];
          files.push(fileDigest(path.join(directory, name), prefix + name, files.length));
        }
        // Drain every opened file even on failure. Fold in sorted order.
        for (const result of await Promise.allSettled(files)) {
          if (result.status === "rejected") throw result.reason;
          hash.update(result.value);
        }
        continue;
      }
      const stats = await lstat(target);
      if (stats.isDirectory()) {
        hash.update(legacy ? `d\0${relative}\0${stats.mode & 0o777}\0` : `d\0${relative}\0`);
        await visit(target, relative);
      } else if (stats.isSymbolicLink()) {
        const linkTarget = await readlink(target);
        let resolvedTarget;
        try {
          resolvedTarget = await realpath(target);
        } catch (error) {
          fail(`Package contains an unreadable symbolic link: ${relative} (${error.code || error.message}).`);
        }
        if (path.isAbsolute(linkTarget) || !isWithin(realRoot, resolvedTarget)) {
          fail(`Package contains a symbolic link outside its root: ${relative}.`);
        }
        hash.update(`l\0${relative}\0${linkTarget}\0`);
      } else {
        fail(`Unsupported filesystem entry in plugin ${displayPath(root)}: ${relative}`);
      }
    }
  }
  await visit(root, "");
  return `${legacy ? "sha256" : "sha256-tree-v2"}:${hash.digest("hex")}`;
}

function byteDigest(value) {
  return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}

function marketplaceDocument(config, plugins) {
  return {
    name: config.name,
    interface: { displayName: config.displayName },
    plugins: plugins.map((plugin) => ({
      name: plugin.name,
      source: { source: "local", path: `./plugins/${plugin.name}` },
      policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
      category: plugin.category,
    })),
  };
}

function skillCatalogDocument(config, skills) {
  return {
    $comment: "@plugin-creator-agent-plugins managed-skill-catalog v1",
    schemaVersion: 1,
    marketplace: { name: config.name, displayName: config.displayName },
    skills: skills.map((skill) => ({
      name: skill.name,
      path: `../../skills/${skill.name}`,
      digest: skill.digest,
      ...(skill.sourceUrl ? { sourceUrl: skill.sourceUrl } : {}),
    })),
  };
}

async function loadConfiguration(root, configurationPath = null) {
  return validateConfig(
    await readJson(configurationPath ?? path.join(root, CONFIG_RELATIVE_PATH), "Marketplace development configuration"),
    root,
  );
}

async function readOutput(root, relative) {
  const file = path.join(root, relative);
  const type = await assertDestinationPath(root, file);
  if (type === null) return null;
  if (type !== "file") fail(`Managed output is not a file: ${displayPath(file)}`);
  return readFile(file);
}

async function assertUnchanged(root, relative, expected) {
  const current = await readOutput(root, relative);
  if (expected === null ? current !== null : !current?.equals(expected)) {
    fail(`Managed output changed during assembly: ${relative.replaceAll(path.sep, "/")}. Inspect before retrying.`);
  }
}

function parseState(root, bytes) {
  if (bytes === null) return null;
  const file = path.join(root, STATE_RELATIVE_PATH);
  const state = parseJson(bytes, "Marketplace generation state");
  if (
    !isObject(state)
    || state.$comment !== STATE_MARKER
    || state.schemaVersion !== 1
    || typeof state.marketplaceDigest !== "string"
    || !isObject(state.plugins)
    || Object.values(state.plugins).some((plugin) => !isObject(plugin) || typeof plugin.digest !== "string")
    || (state.skillCatalogDigest !== undefined && typeof state.skillCatalogDigest !== "string")
    || (state.skills !== undefined && (!isObject(state.skills)
      || Object.values(state.skills).some((skill) => !isObject(skill) || typeof skill.digest !== "string")))
  ) {
    fail(`Refusing an invalid or unmanaged generation state: ${displayPath(file)}`);
  }
  return state;
}

function assertSchemaManaged(root, current, templateText) {
  if (current && !current.equals(Buffer.from(templateText)) && !current.includes(SCHEMA_MARKER) && !current.includes(LEGACY_SCHEMA_MARKER)) {
    fail(`Refusing to overwrite an unmanaged schema: ${displayPath(path.join(root, SCHEMA_RELATIVE_PATH))}`);
  }
}

function assertManagedFileSafe(current, expectedText, previousDigest, label) {
  if (current && !current.equals(Buffer.from(expectedText)) && previousDigest !== byteDigest(current)) {
    fail(`Refusing to overwrite a ${label} changed outside this assembler.`);
  }
}

async function planCopies(root, plugins, skills, state) {
  const pending = [];
  for (const [kind, label, packages] of [
    [PLUGINS_RELATIVE_PATH, "plugin", plugins],
    [SKILLS_RELATIVE_PATH, "Skill", skills],
  ]) {
    for (const item of packages) {
      const destination = path.join(root, kind, item.name);
      const type = await assertDestinationPath(root, destination);
      let baseline = null;
      if (type !== null) {
        if (type !== "directory") fail(`${label} destination is not a directory: ${displayPath(destination)}`);
        const current = await treeDigest(destination);
        if (current === item.digest) continue;
        const recorded = state?.[kind]?.[item.name]?.digest;
        if (current !== recorded && !(recorded?.startsWith("sha256:") && recorded === await treeDigest(destination, true))) {
          fail(`Refusing to overwrite a ${label} changed outside this assembler: ${displayPath(destination)}`);
        }
        baseline = current;
      }
      pending.push({ kind, label, item, destination, baseline });
    }
  }
  return pending;
}

async function writeAtomic(root, file, content, baseline) {
  await assertDestinationPath(root, file);
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp-${process.pid}-${randomUUID()}`;
  const backup = `${file}.bak-${process.pid}-${randomUUID()}`;
  const handle = await open(temporary, "wx"); // Own the file before cleanup is enabled.
  let primaryError;
  try {
    try { await handle.writeFile(content); }
    catch (error) { primaryError = error; throw error; }
    finally {
      try { await handle.close(); }
      catch (error) {
        if (!primaryError) throw error;
        addSecondaryFailure(primaryError, "close", temporary, error);
      }
    }
    if ((await pathType(backup)) !== null) fail(`Backup path already exists: ${displayPath(backup)}`);
    await assertUnchanged(root, path.relative(root, file), baseline);
    const exists = baseline !== null;
    if (exists) await rename(file, backup);
    try {
      await rename(temporary, file);
    } catch (error) {
      if (exists) await restoreBackup(root, backup, file, error);
      throw error;
    }
    if (exists) await removeAfterOperation(root, backup, { force: true });
  } catch (error) {
    primaryError ??= error;
    throw error;
  } finally {
    await removeAfterOperation(root, temporary, { force: true }, primaryError);
  }
}

async function replaceDirectory(root, staged, destination, baseline) {
  await assertDestinationPath(root, staged);
  await assertDestinationPath(root, destination);
  await mkdir(path.dirname(destination), { recursive: true });
  const backup = `${destination}.bak-${process.pid}-${randomUUID()}`;
  if ((await pathType(backup)) !== null) fail(`Backup path already exists: ${displayPath(backup)}`);
  const type = await pathType(destination);
  const exists = baseline !== null;
  const unchanged = exists
    ? type === "directory" && await treeDigest(destination) === baseline
    : type === null;
  if (!unchanged) {
    fail(`Package destination changed during assembly: ${displayPath(destination)}. Inspect before retrying.`);
  }
  if (exists) await rename(destination, backup);
  try {
    await rename(staged, destination);
  } catch (error) {
    if (exists) await restoreBackup(root, backup, destination, error);
    throw error;
  }
  if (exists) await removeAfterOperation(root, backup, { recursive: true, force: true });
}

async function runInit(options) {
  const rootType = await pathType(options.root);
  if (rootType !== null && rootType !== "directory") fail(`Marketplace root is not a directory: ${displayPath(options.root)}`);
  await mkdir(options.root, { recursive: true });
  const configPath = path.join(options.root, CONFIG_RELATIVE_PATH);
  if ((await pathType(configPath)) !== null) fail(`${CONFIG_RELATIVE_PATH.replaceAll(path.sep, "/")} already exists.`);

  const entries = options.plugins.map((source) => ({
    source: normalizeConfigSource(options.root, source),
    category: options.category,
  }));
  const config = validateConfig({
    $schema: "./schema.json",
    schemaVersion: 2,
    name: options.name,
    displayName: options.displayName,
    plugins: entries,
    skills: [],
  }, options.root);
  await inspectPackages(config, options.root, "plugins", { includeDigest: false });
  const schemaText = await readFile(SCHEMA_TEMPLATE, "utf8");
  const schemaCurrent = await readOutput(options.root, SCHEMA_RELATIVE_PATH);
  assertSchemaManaged(options.root, schemaCurrent, schemaText);
  await assertDestinationPath(options.root, configPath);
  await mkdir(path.dirname(configPath), { recursive: true });
  const schemaPath = path.join(options.root, SCHEMA_RELATIVE_PATH);
  const schemaAction = schemaCurrent === null
    ? "Created"
    : schemaCurrent.equals(Buffer.from(schemaText)) ? "Reused" : "Updated";
  if (schemaAction !== "Reused") await writeAtomic(options.root, schemaPath, schemaText, schemaCurrent);
  try {
    await assertDestinationPath(options.root, configPath);
    await writeFile(configPath, jsonText(config), { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST") {
      await removeAfterOperation(options.root, configPath, { force: true }, error);
    }
    if (schemaCurrent === null) await removeAfterOperation(options.root, schemaPath, { force: true }, error);
    throw error;
  }
  console.log(`Created: ${CONFIG_RELATIVE_PATH.replaceAll(path.sep, "/")}`);
  console.log(`${schemaAction}: ${SCHEMA_RELATIVE_PATH.replaceAll(path.sep, "/")}`);
  if (entries.length > 0) console.log(`Configured plugins: ${entries.length}. Run sync to assemble the Marketplace.`);
}

async function runAdd(options) {
  const file = path.join(options.root, CONFIG_RELATIVE_PATH);
  const baseline = await readOutput(options.root, CONFIG_RELATIVE_PATH);
  if (!baseline) fail(`Marketplace development configuration does not exist: ${displayPath(file)}`);
  const config = validateConfig(parseJson(baseline, "Marketplace development configuration"), options.root);
  const entry = {
    source: normalizeConfigSource(options.root, options.plugins[0]),
    category: options.category,
  };
  const inspected = await inspectPlugin(options.root, entry, { includeDigest: false });
  const existing = await inspectPackages(config, options.root, "plugins", {
    validate: false,
    includeDigest: false,
  });
  if (existing.some((plugin) => plugin.name === inspected.name)) fail(`Plugin ${inspected.name} is already configured.`);
  config.plugins.push(entry);
  await writeAtomic(options.root, file, jsonText(config), baseline);
  console.log(`Added: ${inspected.name}`);
  console.log("Run sync to update the Marketplace distribution.");
}

async function evaluate({ root, config: configurationPath, selectedPlugin, selectedSkill }) {
  const config = await loadConfiguration(root, configurationPath);
  const scoped = Boolean(selectedPlugin || selectedSkill);
  const stateBytes = await readOutput(root, STATE_RELATIVE_PATH);
  const state = parseState(root, stateBytes);
  const [catalogPlugins, inspectedSkills] = await Promise.all([
    inspectPackages(config, root, "plugins", scoped
      ? { validate: false, includeDigest: false, allowGeneratedSource: true }
      : undefined),
    inspectPackages(config, root, "skills", {
      nameOnly: scoped,
      allowGeneratedSource: scoped,
    }),
  ]);
  let plugins = scoped ? [] : catalogPlugins;
  if (selectedPlugin) {
    const index = catalogPlugins.findIndex((plugin) => plugin.name === selectedPlugin);
    if (index < 0) {
      fail(`Plugin ${selectedPlugin} is not configured in this Marketplace.`);
    }
    const selected = await inspectPlugin(root, config.plugins[index]);
    if (selected.name !== selectedPlugin) fail("Selected plugin name changed during inspection.");
    plugins = [selected];
  }
  let catalogSkills = inspectedSkills;
  let skills = inspectedSkills;
  if (scoped) {
    let selected;
    if (selectedSkill) {
      const index = inspectedSkills.findIndex((skill) => skill.name === selectedSkill);
      if (index < 0) fail(`Skill ${selectedSkill} is not configured in this Marketplace.`);
      selected = await inspectSkill(root, config.skills[index]);
    }
    skills = selected ? [selected] : [];
    // Unselected sources contribute catalog metadata only. Keep their last published digests.
    catalogSkills = inspectedSkills.map((skill) => {
      if (skill.name === selectedSkill) return selected;
      const digest = state?.skills?.[skill.name]?.digest;
      if (!digest) fail(`Skill ${skill.name} has no synchronized digest. Run a full sync first.`);
      return { ...skill, digest };
    });
  }
  const catalogText = jsonText(marketplaceDocument(config, catalogPlugins));
  const catalogDigest = byteDigest(catalogText);
  const skillCatalogText = jsonText(skillCatalogDocument(config, catalogSkills));
  const skillCatalogDigest = byteDigest(skillCatalogText);
  const schemaText = await readFile(SCHEMA_TEMPLATE, "utf8");
  return {
    plugins,
    skills,
    catalogText,
    catalogDigest,
    skillCatalogText,
    skillCatalogDigest,
    schemaText,
    stateBytes,
    state,
  };
}

async function assertMarketplaceLayoutCurrent(root) {
  if ((await pathType(path.join(root, LEGACY_DEVELOPMENT_DIRECTORY))) === null) return;
  fail(
    "This Marketplace still uses .agents/plugin-marketplace-development. "
    + "Rename that directory to .agents/marketplace-development before continuing.",
  );
}

function withoutSelected(document, field, name, label) {
  if (!isObject(document) || !Array.isArray(document[field])) fail(`${label} is not a valid catalog.`);
  const remaining = document[field].filter(entry => !isObject(entry) || entry.name !== name);
  if (document[field].length - remaining.length > 1) fail(`${label} contains duplicate entries for ${name}.`);
  return { ...document, [field]: remaining };
}

function assertScopedCatalog(current, { label, field, selected, allowMerge, expected, digest, recorded }) {
  const stale = `${label} catalog structure is not current. Run a full sync before a scoped operation.`;
  if (!current) fail(stale);
  const identical = current.equals(Buffer.from(expected));
  if (!identical && !allowMerge) fail(stale);
  if (recorded !== (identical ? digest : byteDigest(current))) {
    fail(`Marketplace state does not match the ${label} catalog. Run a full sync before a scoped operation.`);
  }
  if (identical) return;

  // A merge can change only the selected entry. If the selection belongs
  // to the other catalog, compare the entire document.
  const remainder = (text, role) => {
    let document;
    try { document = JSON.parse(text); }
    catch { fail(`${label} catalog is not valid JSON. Run a full sync before a scoped operation.`); }
    return selected ? withoutSelected(document, field, selected, `${role} ${label} catalog`) : document;
  };
  if (canonicalJson(remainder(current, "Current")) !== canonicalJson(remainder(expected, "Expected"))) {
    fail(`${label} entries outside the selected target changed. Reconnect or retry from the latest Marketplace state.`);
  }
}

function assertScopedBaseline({ merge, selectedPlugin, selectedSkill }, inspection, schema, catalog, skillCatalog) {
  const { state, schemaText, catalogText, catalogDigest, skillCatalogText, skillCatalogDigest } = inspection;
  if (!state) fail("Scoped operation requires an existing full Marketplace sync.");
  if (!schema?.equals(Buffer.from(schemaText))) {
    fail("Marketplace schema is not current. Run a full sync before a scoped operation.");
  }
  assertScopedCatalog(catalog, {
    label: "Marketplace", field: "plugins", selected: selectedPlugin, allowMerge: merge,
    expected: catalogText, digest: catalogDigest, recorded: state.marketplaceDigest,
  });
  // The Skill catalog embeds a content digest even for an ordinary scoped sync.
  assertScopedCatalog(skillCatalog, {
    label: "Skill", field: "skills", selected: selectedSkill, allowMerge: merge || selectedSkill,
    expected: skillCatalogText, digest: skillCatalogDigest, recorded: state.skillCatalogDigest,
  });
}

async function writeIfChanged(root, relative, text, baseline) {
  const file = path.join(root, relative);
  if (baseline?.equals(Buffer.from(text))) return;
  await writeAtomic(root, file, text, baseline);
  console.log(`Updated: ${relative.replaceAll(path.sep, "/")}`);
}

async function packageState(root, state, kind, items, scoped) {
  const entries = { ...state?.[kind] };
  const retained = [];
  for (const item of items) entries[item.name] = { digest: item.digest };
  if (!scoped) {
    const configured = new Set(items.map((item) => item.name));
    for (const name of Object.keys(entries).sort()) {
      if (configured.has(name)) continue;
      if (await pathType(path.join(root, kind, name)) === null) delete entries[name];
      else retained.push(name);
    }
  }
  return { entries, retained };
}

async function runSync(options) {
  const inspection = await evaluate(options);
  const { plugins, skills, catalogText, catalogDigest, skillCatalogText, skillCatalogDigest, schemaText, state } = inspection;
  const selected = options.selectedPlugin ?? options.selectedSkill;
  await assertOutputBoundary(options.root);
  const [schema, catalog, skillCatalog] = await Promise.all([
    readOutput(options.root, SCHEMA_RELATIVE_PATH),
    readOutput(options.root, CATALOG_RELATIVE_PATH),
    readOutput(options.root, SKILL_CATALOG_RELATIVE_PATH),
  ]);
  if (selected) {
    assertScopedBaseline(options, inspection, schema, catalog, skillCatalog);
  } else {
    assertSchemaManaged(options.root, schema, schemaText);
    assertManagedFileSafe(catalog, catalogText, state?.marketplaceDigest, "Marketplace catalog");
    assertManagedFileSafe(skillCatalog, skillCatalogText, state?.skillCatalogDigest, "Skill catalog");
  }
  const changed = await planCopies(options.root, plugins, skills, state);

  const stagingRoot = path.join(
    options.root,
    DEVELOPMENT_DIRECTORY,
    `.staging-${process.pid}-${randomUUID()}`,
  );
  let stagingOwned = false;
  async function prepareStaging(staged) {
    await assertDestinationPath(options.root, staged);
    if (!stagingOwned) {
      await mkdir(path.dirname(stagingRoot), { recursive: true });
      await mkdir(stagingRoot);
      stagingOwned = true;
    }
    await mkdir(path.dirname(staged), { recursive: true });
  }
  let primaryError;
  try {
    for (const { kind, label, item } of changed) {
      const staged = path.join(stagingRoot, kind, item.name);
      await prepareStaging(staged);
      await cp(item.source, staged, { recursive: true, force: false, errorOnExist: true, verbatimSymlinks: true });
      let digest;
      if (kind === PLUGINS_RELATIVE_PATH) {
        await runValidator(staged, item.name);
        digest = await treeDigest(staged);
      } else {
        const copy = await inspectSkill(stagingRoot, { source: path.relative(stagingRoot, staged) }, { allowGeneratedSource: true });
        digest = copy.digest;
      }
      if (digest !== item.digest) fail(`Staged ${label} copy differs from its source: ${item.name}`);
    }

    // Catch metadata edits during staging before publishing any package.
    // Individual writes also recheck the exact bytes before replacement.
    if (changed.length) {
      await Promise.all([
        assertUnchanged(options.root, SCHEMA_RELATIVE_PATH, schema),
        assertUnchanged(options.root, CATALOG_RELATIVE_PATH, catalog),
        assertUnchanged(options.root, SKILL_CATALOG_RELATIVE_PATH, skillCatalog),
        assertUnchanged(options.root, STATE_RELATIVE_PATH, inspection.stateBytes),
      ]);
    }
    for (const { kind, item, destination, baseline } of changed) {
      await replaceDirectory(options.root, path.join(stagingRoot, kind, item.name), destination, baseline);
      console.log(`Synced: ${kind}/${item.name}`);
    }

    if (!selected) {
      await writeIfChanged(options.root, SCHEMA_RELATIVE_PATH, schemaText, schema);
    }
    if (!selected || options.merge) {
      await writeIfChanged(options.root, CATALOG_RELATIVE_PATH, catalogText, catalog);
    }
    if (!selected || options.merge || options.selectedSkill) {
      await writeIfChanged(options.root, SKILL_CATALOG_RELATIVE_PATH, skillCatalogText, skillCatalog);
    }

    const pluginState = await packageState(options.root, state, PLUGINS_RELATIVE_PATH, plugins, selected);
    const skillState = await packageState(options.root, state, SKILLS_RELATIVE_PATH, skills, selected);
    const stateDocument = {
      $comment: STATE_MARKER,
      schemaVersion: 1,
      marketplaceDigest: catalogDigest,
      skillCatalogDigest,
      plugins: pluginState.entries,
      skills: skillState.entries,
    };
    await writeIfChanged(options.root, STATE_RELATIVE_PATH, jsonText(stateDocument), inspection.stateBytes);
    for (const name of pluginState.retained) console.log(`WARNING: Retained unreferenced generated plugin: plugins/${name}`);
    for (const name of skillState.retained) console.log(`WARNING: Retained unreferenced generated Skill: skills/${name}`);
    if (!changed.length && !selected) console.log("Plugin copies are current; Skill copies are current.");
    console.log(options.selectedPlugin
      ? `Marketplace plugin sync complete: ${options.selectedPlugin}. Other plugin copies were not checked; Skill copies were not checked.`
      : options.selectedSkill
        ? `Marketplace Skill sync complete: ${options.selectedSkill}. Other Marketplace copies were not checked.`
      : "Marketplace sync complete.");
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    if (stagingOwned) await removeAfterOperation(options.root, stagingRoot, { recursive: true, force: true }, primaryError);
  }
}

async function runCheck(options) {
  const { plugins, skills, catalogText, catalogDigest, skillCatalogText, skillCatalogDigest, schemaText, state } = await evaluate(options);
  const drift = [];
  for (const [relative, expected] of [
    [SCHEMA_RELATIVE_PATH, schemaText],
    [CATALOG_RELATIVE_PATH, catalogText],
    [SKILL_CATALOG_RELATIVE_PATH, skillCatalogText],
  ]) {
    const file = path.join(options.root, relative);
    if (await pathType(file) !== "file" || !(await readFile(file)).equals(Buffer.from(expected))) {
      drift.push(`Changed: ${relative.replaceAll(path.sep, "/")}`);
    }
  }
  const groups = [[PLUGINS_RELATIVE_PATH, plugins], [SKILLS_RELATIVE_PATH, skills]];
  for (const [kind, items] of groups) {
    for (const item of items) {
      const destination = path.join(options.root, kind, item.name);
      if (await pathType(destination) !== "directory" || await treeDigest(destination) !== item.digest) {
        drift.push(`Changed: ${kind}/${item.name}`);
      }
    }
  }
  if (!state) drift.push(`Missing: ${STATE_RELATIVE_PATH.replaceAll(path.sep, "/")}`);
  else {
    if (state.marketplaceDigest !== catalogDigest) {
      drift.push(`Changed: ${STATE_RELATIVE_PATH.replaceAll(path.sep, "/")} Marketplace digest`);
    }
    if (state.skillCatalogDigest !== skillCatalogDigest) {
      drift.push(`Changed: ${STATE_RELATIVE_PATH.replaceAll(path.sep, "/")} Skill catalog digest`);
    }
    for (const [kind, items] of groups) {
      for (const item of items) {
        if (state[kind]?.[item.name]?.digest !== item.digest) {
          drift.push(`Changed: ${STATE_RELATIVE_PATH.replaceAll(path.sep, "/")} ${item.name} digest`);
        }
      }
    }
  }
  if (drift.length > 0) {
    for (const message of drift) console.error(message);
    process.exitCode = 1;
    return;
  }
  console.log(options.selectedPlugin
    ? `Marketplace plugin is current: ${options.selectedPlugin}. Other plugin copies were not checked; Skill copies were not checked.`
    : options.selectedSkill
      ? `Marketplace Skill is current: ${options.selectedSkill}. Other Marketplace copies were not checked.`
    : "Marketplace distribution is current.");
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  try {
    if (options.command === "help") {
      help();
      return;
    }
    options.root = await canonicalRoot(options.root);
    await assertOutputBoundary(options.root);
    await assertMarketplaceLayoutCurrent(options.root);
    if (options.command === "init") await runInit(options);
    else if (options.command === "add") await runAdd(options);
    else if (options.command === "sync") await runSync(options);
    else await runCheck(options);
  } catch (error) {
    error.marketplaceOptions ??= options;
    throw error;
  }
}

function reportFailure(error) {
  const prefix = error.expected ? "assemble-agent-marketplace" : "assemble-agent-marketplace unexpected error";
  const code = typeof error.code === "string" ? ` [${error.code}]` : "";
  console.error(`${prefix}${code}: ${publicMessage(error.message, [error.path, error.dest])}`);
  for (const failure of error.secondaryFailures ?? []) {
    const secondaryCode = typeof failure.error?.code === "string" ? ` [${failure.error.code}]` : "";
    console.error(`Additional ${failure.action} failure${secondaryCode} at ${displayPath(failure.target)}: ${publicMessage(failure.error?.message ?? failure.error, [failure.error?.path, failure.error?.dest])}`);
  }
  const guidance = filesystemGuidance(
    error,
    error.marketplaceOptions,
  ) ?? filesystemGuidance(error.secondaryFailures?.[0]?.error, error.marketplaceOptions);
  if (guidance) console.error(guidance);
  process.exitCode = 1;
}

async function isDirectInvocation(argumentPath) {
  if (!argumentPath) return false;
  let invokedPath = path.resolve(argumentPath);
  let scriptPath = path.resolve(SCRIPT_PATH);
  if (pathKey(invokedPath) === pathKey(scriptPath)) return true;
  try {
    [invokedPath, scriptPath] = await Promise.all([
      realpath(invokedPath),
      realpath(scriptPath),
    ]);
  } catch {
    // Preserve the normal comparison when either path disappears during startup.
  }
  return pathKey(invokedPath) === pathKey(scriptPath);
}

if (await isDirectInvocation(process.argv[1])) {
  main().catch(reportFailure);
}

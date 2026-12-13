import {
  lstat,
  mkdir,
  open,
  readFile,
  readdir,
  realpath,
  rename,
  rmdir,
  unlink,
} from "node:fs/promises";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const REPOSITORY_ROOT = await realpath(path.dirname(fileURLToPath(import.meta.url)));
const REPOSITORY_HOME_ROOT = path.join(REPOSITORY_ROOT, "home");
const CONFIG_PATH = path.join(REPOSITORY_ROOT, "export.yaml");
const HOME_DIRECTORY = os.homedir();
const LOCAL_USER_NAME = path.basename(HOME_DIRECTORY);
const MAX_SCAN_BYTES = 5 * 1024 * 1024;
const IO_CONCURRENCY = 16;
const TEXT_DECODERS = {
  utf8: new TextDecoder("utf-8", { fatal: true }),
  le: new TextDecoder("utf-16le", { fatal: true }),
  be: new TextDecoder("utf-16be", { fatal: true }),
};
const SHARED_SECTION_START = "# Shared settings start here.";
const SHARED_SECTION_END = "# Shared settings end here.";
const CODEX_CONFIG_PATH = ".codex/config.toml";
const SKILL_LINKS_PATH = ".agents/ai-dotfiles/skill-links.json";
// Public filtering rules must also apply on case-insensitive filesystems.
const LOCAL_ONLY_EXPORT_PATHS = [
  ".codex/auth.json", ".codex/sessions", ".codex/archived_sessions", ".codex/attachments",
  ".codex/history.jsonl", ".codex/session_index.jsonl",
  ".agents/development.json", ".agents/ai-dotfiles/development.json", ".agents/ai-dotfiles/state",
  ".agents/ai-dotfiles/codex-session-export.json",
  ".agents/skill-links.json",
];
const CODEX_COMPUTER_USE_NOTIFY_PATTERN =
  /^\s*notify\s*=\s*\[\s*"[^"\r\n]*[\\/]codex-computer-use\.exe"\s*,\s*"turn-ended"\s*,?\s*\]\s*(?:#.*)?$/i;
const TOML_TABLE_PATTERN = /^\s*\[([^\]]+)\]\s*(?:#.*)?$/;
const CODEX_WINDOWS_SANDBOX_PATTERN = /^\s*sandbox\s*=/;
const NON_SECRET_VALUE_PREFIX = String.raw`\$\{|\$env:|%[A-Z_][A-Z0-9_]*%|<|your[-_ ]|example|dummy|replace|redacted|xxxx|process\.env\b|import\.meta\.env\b|Deno\.env\b|System\.getenv\b|os\.(?:getenv|environ)\b`;

function credentialAssignmentPattern(namePattern) {
  return new RegExp(
    String.raw`\b(?:${namePattern})\b\s*["']?\s*[:=]\s*["']?(?!${NON_SECRET_VALUE_PREFIX})[^\s"'#]{8,}`,
    "i",
  );
}

const SECRET_PATTERNS = [
  {
    label: "PEM private key",
    pattern: /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/,
  },
  {
    label: "PGP private key",
    pattern: /-----BEGIN PGP PRIVATE KEY BLOCK-----/,
  },
  {
    label: "sk-prefixed API key",
    pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/,
  },
  {
    label: "GitHub token",
    pattern: /\b(?:gh[oprsu]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  },
  {
    label: "AWS access credential ID",
    pattern: /\b(?:ABIA|ACCA|AKIA|ASIA)[A-Z0-9]{16}\b/,
  },
  {
    label: "Google API key",
    pattern: /\bAIza[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/,
  },
  {
    label: "PuTTY private key",
    pattern: /^PuTTY-User-Key-File-\d+:/,
  },
  {
    label: "Azure Storage account key",
    pattern:
      /\bAccountKey\s*=\s*(?!\$\{|<|your[-_ ]|example|dummy|replace|redacted|xxxx)[A-Za-z0-9+/]{40,}={0,2}/i,
  },
  {
    label: "Azure shared access signature",
    pattern:
      /\bSharedAccessSignature\s*=\s*(?!\$\{|<|your[-_ ]|example|dummy|replace|redacted|xxxx)[^\s"'#]{16,}/i,
  },
  {
    label: "Azure SAS signature",
    pattern:
      /[?&]sig=(?!\$\{|<|your[-_ ]|example|dummy|replace|redacted|xxxx)[A-Za-z0-9%+/]{16,}(?:%3D|=)?/i,
  },
  {
    label: "Azure credential assignment",
    pattern: credentialAssignmentPattern(
      String.raw`AZURE(?:_[A-Z0-9]+)*_(?:CONNECTION_STRING|KEY|SAS|SECRET|TOKEN)`,
    ),
  },
  {
    label: "credential-like assignment",
    pattern: credentialAssignmentPattern(
      String.raw`(?:[A-Za-z][A-Za-z0-9]*[_-])*(?:api[_-]?key|secret[_-]?access[_-]?key|access[_-]?key|access[_-]?token|session[_-]?token|auth[_-]?token|client[_-]?secret|password|passwd|private[_-]?key|secret|token)`,
    ),
  },
  {
    label: "bearer token",
    pattern: new RegExp(
      String.raw`\b(?:authorization\s*[:=]\s*)?bearer\s+(?!${NON_SECRET_VALUE_PREFIX})[A-Za-z0-9._~+/-]{16,}`,
      "i",
    ),
  },
];

const SENSITIVE_FILE_NAMES = [
  /^\.env(?:\.|$)/i,
  /^id_(?:rsa|dsa|ecdsa|ed25519)(?:_sk)?$/i,
  /^(?:credentials?|secrets?)(?:\.|$)/i,
  /\.(?:key|p12|pfx|pem|ppk)$/i,
];
const IGNORED_OS_METADATA_NAMES = new Set([
  ".ds_store",
  "desktop.ini",
  "thumbs.db",
]);

function isIgnoredOsMetadataFile(relativePath) {
  return IGNORED_OS_METADATA_NAMES.has(
    path.basename(relativePath).toLowerCase(),
  );
}

const ANSI = {
  reset: "\u001b[0m",
  bold: "\u001b[1m",
  red: "\u001b[31m",
  yellow: "\u001b[33m",
  green: "\u001b[32m",
  cyan: "\u001b[36m",
};

function colorEnabled(stream) {
  return process.env.FORCE_COLOR !== undefined
    ? process.env.FORCE_COLOR !== "0"
    : process.env.NO_COLOR === undefined && stream.isTTY;
}

function styledFor(text, stream, ...codes) {
  if (!colorEnabled(stream) || codes.length === 0) {
    return text;
  }
  return `${codes.join("")}${text}${ANSI.reset}`;
}

function styled(text, ...codes) {
  return styledFor(text, process.stdout, ...codes);
}

function styledError(text, ...codes) {
  return styledFor(text, process.stderr, ...codes);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function pathPatterns(root) {
  return [...new Set([root, root.replaceAll("\\", "/")])].map(
    (value) => new RegExp(escapeRegExp(value), "gi"),
  );
}

const DISPLAY_PATH_RULES = [
  { label: ".", patterns: pathPatterns(REPOSITORY_ROOT) },
  { label: "~", patterns: pathPatterns(HOME_DIRECTORY) },
];

function displayPath(filePath, root, prefix) {
  const relativePath = path.relative(root, filePath);
  return relativePath === ""
    ? prefix
    : `${prefix}/${relativePath.split(path.sep).join("/")}`;
}

function redactDisplayPaths(text) {
  let result = String(text);
  for (const { label, patterns } of DISPLAY_PATH_RULES) {
    for (const pattern of patterns) {
      result = result.replace(pattern, label);
    }
  }
  return result;
}

function usage() {
  console.log(`Usage:
  npm run check:export      Scan sources and preview additions, updates and removals
  npm run build             Scan and copy source files into this repository's home/ mirror

Direct usage:
  node export.js --dry-run
  node export.js --write
  node export.js --dry-run --verbose
  node export.js --help

The scan checks sensitive filenames and text content for the local username,
home-directory paths, and common credential patterns. Shared settings boundaries
export only section interiors, omitting the markers and outside comments. Blank
and decorative boundary lines are trimmed. The first section may start implicitly
at the beginning of the file and end at the first end marker; its leading
decoration is preserved. .codex/config.toml requires Shared settings sections.
On comments starting
with the exact uppercase prefix "# ENV:" or "# NOTE:", an occurrence of the local
username is treated as intentional.
Other checks still apply to those lines. Configured directories are synchronized:
dry runs list obsolete destination entries, and writes remove them.

Only skill links into this repository are published. Configuration, JSON, Markdown
and module files require valid UTF-8 or BOM-marked UTF-16 text. Protected paths
are checked regardless of case. Dry runs compare the filtered bytes with home/.

OS metadata files such as Desktop.ini, .DS_Store, and Thumbs.db are skipped.
Existing destination metadata and its containing directories are retained;
conflicting file/directory replacements stop the plan before any changes.
Use --verbose to list the skipped paths.

The command stops before writing or deleting anything when a scan finds a potential
issue. Interactive terminals use ANSI colors; set NO_COLOR=1 to disable them or
FORCE_COLOR=1 to force them.`);
}

function parseArguments(arguments_) {
  const supported = new Set([
    "--dry-run",
    "--help",
    "--verbose",
    "--write",
  ]);
  const unknown = arguments_.filter((argument) => !supported.has(argument));

  if (unknown.length > 0) {
    throw new Error(`Unknown option: ${unknown.join(", ")}`);
  }

  if (arguments_.length === 0 || arguments_.includes("--help")) {
    usage();
    return null;
  }

  if (
    arguments_.includes("--dry-run") &&
    arguments_.includes("--write")
  ) {
    throw new Error("--dry-run and --write cannot be used together");
  }

  return {
    verbose: arguments_.includes("--verbose"),
    write: arguments_.includes("--write"),
  };
}

function parseSimpleYaml(source) {
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  const paths = [];
  let inPaths = false;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();

    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }

    if (trimmed === "paths:") {
      if (inPaths) {
        throw new Error(`export.yaml:${index + 1}: duplicate paths section`);
      }
      inPaths = true;
      continue;
    }

    if (!inPaths) {
      throw new Error(
        `export.yaml:${index + 1}: expected \"paths:\" before entries`,
      );
    }

    const match = line.match(/^\s+-\s+(.+?)\s*$/);
    if (!match) {
      throw new Error(
        `export.yaml:${index + 1}: expected \"  - relative/path\"`,
      );
    }

    let value = match[1];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (value === "") {
      throw new Error(`export.yaml:${index + 1}: path must not be empty`);
    }
    paths.push(value);
  }

  if (!inPaths) {
    throw new Error('export.yaml: missing "paths:" section');
  }

  return paths;
}

function normalizeConfiguredPath(configuredPath) {
  const normalized = configuredPath.replaceAll("\\", "/").replace(/^\.\//, "");
  const segments = normalized.split("/");

  if (
    normalized === "" ||
    path.isAbsolute(configuredPath) ||
    /^[A-Za-z]:/.test(normalized) ||
    (process.platform === "win32" && segments.some((segment) => /[. ]$|:/.test(segment))) ||
    segments.some((segment) => segment === "" || segment === "." || segment === "..")
  ) {
    throw new Error(`Unsafe configured path: ${configuredPath}`);
  }

  if (
    !normalized.startsWith(".agents/") &&
    !normalized.startsWith(".codex/")
  ) {
    throw new Error(
      `Configured path must be below .agents/ or .codex/: ${configuredPath}`,
    );
  }

  return normalized;
}

function resolveContained(root, relativePath) {
  const resolved = path.resolve(root, ...relativePath.split("/"));
  const relative = path.relative(root, resolved);

  if (
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`Path escapes its root: ${relativePath}`);
  }

  return resolved;
}

function assertNoOverlappingPaths(paths) {
  for (const parent of paths) {
    const parentKey = pathComparisonKey(parent);
    const child = paths.find(
      (candidate) =>
        candidate !== parent &&
        pathComparisonKey(candidate).startsWith(`${parentKey}/`),
    );
    if (child) {
      throw new Error(`Configured paths overlap: ${parent} and ${child}`);
    }
  }
}

function pathComparisonKey(value) {
  return process.platform === "win32" ? value.toLowerCase() : value;
}

async function mapWithConcurrency(items, concurrency, operation) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await operation(items[index]);
    }
  }

  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

async function collectFiles(
  sourcePath,
  relativePath,
  directories,
  skippedFiles,
) {
  const metadata = await lstat(sourcePath);

  if (metadata.isSymbolicLink()) {
    throw new Error(`Symbolic links are not allowed: ${relativePath}`);
  }

  if (metadata.isFile()) {
    if (isIgnoredOsMetadataFile(relativePath)) {
      skippedFiles.push(relativePath);
      return [];
    }
    return [
      {
        sourcePath,
        relativePath,
        size: metadata.size,
        content: null,
      },
    ];
  }

  if (!metadata.isDirectory()) {
    throw new Error(`Unsupported file type: ${relativePath}`);
  }

  directories.add(relativePath);
  const entries = await readdir(sourcePath);
  const files = [];

  for (const entryName of entries.sort((left, right) => left.localeCompare(right))) {
    const childRelativePath = `${relativePath}/${entryName}`;
    const childSourcePath = path.join(sourcePath, entryName);
    files.push(...(await collectFiles(
      childSourcePath,
      childRelativePath,
      directories,
      skippedFiles,
    )));
  }

  return files;
}

async function collectDestinationDirectory(
  destinationPath,
  relativePath,
  knownMetadata,
) {
  let metadata = knownMetadata;
  if (metadata === undefined) {
    try {
      metadata = await lstat(destinationPath);
    } catch (error) {
      if (error.code === "ENOENT") {
        return { exists: false, files: [], directories: [] };
      }
      throw error;
    }
  }

  if (metadata.isSymbolicLink()) {
    throw new Error(`Destination contains a symbolic link: ${relativePath}`);
  }
  if (!metadata.isDirectory()) {
    throw new Error(
      `Directory export destination is not a directory: ${relativePath}`,
    );
  }

  const files = [];
  const directories = [];
  const entries = await readdir(destinationPath);

  for (const entryName of entries.sort((left, right) => left.localeCompare(right))) {
    const childDestinationPath = path.join(destinationPath, entryName);
    const childRelativePath = `${relativePath}/${entryName}`;
    const childMetadata = await lstat(childDestinationPath);

    if (childMetadata.isSymbolicLink()) {
      throw new Error(
        `Destination contains a symbolic link: ${childRelativePath}`,
      );
    }
    if (childMetadata.isFile()) {
      files.push({
        destinationPath: childDestinationPath,
        relativePath: childRelativePath,
        retained: isIgnoredOsMetadataFile(childRelativePath),
      });
      continue;
    }
    if (!childMetadata.isDirectory()) {
      throw new Error(`Unsupported destination type: ${childRelativePath}`);
    }

    const children = await collectDestinationDirectory(
      childDestinationPath,
      childRelativePath,
      childMetadata,
    );
    files.push(...children.files);
    directories.push(...children.directories, {
      destinationPath: childDestinationPath,
      relativePath: childRelativePath,
    });
  }

  return { exists: true, files, directories };
}

function escapeRegularExpression(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildPersonalPatterns() {
  const patterns = [];

  if (
    LOCAL_USER_NAME.length >= 3 &&
    !/^(?:user|admin|owner)$/i.test(LOCAL_USER_NAME)
  ) {
    patterns.push({
      label: "local username",
      pattern: new RegExp(escapeRegularExpression(LOCAL_USER_NAME), "i"),
    });
  }

  const homeVariants = new Set([
    HOME_DIRECTORY,
    HOME_DIRECTORY.replaceAll("\\", "/"),
  ]);
  for (const homeVariant of homeVariants) {
    patterns.push({
      label: "absolute home-directory path",
      pattern: new RegExp(escapeRegularExpression(homeVariant), "i"),
    });
  }

  return patterns;
}

const SCAN_PATTERNS = [...buildPersonalPatterns(), ...SECRET_PATTERNS];

function isAllowedUsernameMetadataLine(text, label) {
  if (label !== "local username") {
    return false;
  }

  return /^\s*#\s*(?:ENV|NOTE):\s+\S/.test(text);
}

function decodeText(buffer, relativePath) {
  const required = /\.(?:json|toml|md|mjs)$/i.test(relativePath);
  const encoding = buffer[0] === 0xff && buffer[1] === 0xfe ? "le"
    : buffer[0] === 0xfe && buffer[1] === 0xff ? "be" : "utf8";
  if (!required && encoding === "utf8") {
    return buffer.includes(0) ? null : buffer.toString("utf8").replace(/^\uFEFF/, "");
  }
  try {
    const text = TEXT_DECODERS[encoding].decode(buffer);
    if (!text.includes("\0")) return text;
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
  }
  throw new Error(`${relativePath}: expected valid text (UTF-8 or UTF-16 with BOM), without NUL characters`);
}

function oversizedFileResult(file, size, findings) {
  return {
    findings: [
      ...findings,
      {
        relativePath: file.relativePath,
        label: `file is too large to scan (${Math.ceil(size / 1024 / 1024)} MiB)`,
      },
    ],
    content: null,
    ranges: [],
    skippedBinary: false,
  };
}

async function resolveDeclaredTarget(targetPath) {
  const missingSegments = [];
  let existingPath = targetPath;
  while (true) {
    try {
      await lstat(existingPath);
      break;
    } catch (error) {
      const parentPath = path.dirname(existingPath);
      if (error.code !== "ENOENT" || parentPath === existingPath) throw error;
      missingSegments.unshift(path.basename(existingPath));
      existingPath = parentPath;
    }
  }
  // Declarations may precede installation, but any existing alias must be resolved.
  // A dangling link or unreadable ancestor fails closed rather than becoming lexical.
  const resolved = await realpath(existingPath);
  if (missingSegments.length && !(await lstat(resolved)).isDirectory()) {
    throw Object.assign(new Error('Skill target ancestor is not a directory'), { code: 'ENOTDIR' });
  }
  return path.join(resolved, ...missingSegments);
}

async function selectRepositorySkillLinks(content, relativePath) {
  let manifest;
  try {
    manifest = JSON.parse(content);
  } catch {
    throw new Error(`${relativePath}: invalid JSON`);
  }

  if (
    manifest === null ||
    typeof manifest !== "object" ||
    Array.isArray(manifest) ||
    manifest.skills === null ||
    typeof manifest.skills !== "object" ||
    Array.isArray(manifest.skills)
  ) {
    throw new Error(`${relativePath}: manifest and skills must be objects`);
  }
  const allowedFields = new Set(["schemaVersion", "linkRoot", "skills"]);
  const unknownFields = Object.keys(manifest).filter(
    (field) => !allowedFields.has(field),
  );
  if (unknownFields.length > 0) {
    throw new Error(
      `${relativePath}: unknown manifest field: ${unknownFields.join(", ")}`,
    );
  }

  const skills = {};
  for (const [name, target] of Object.entries(manifest.skills)) {
    if (typeof target !== "string" || !target.startsWith("~/")) {
      throw new Error(`${relativePath}: skills.${name} must use a ~/ path`);
    }

    let targetPath;
    try {
      targetPath = await resolveDeclaredTarget(path.resolve(HOME_DIRECTORY, target.slice(2)));
    } catch (error) {
      // A ~/ declaration can traverse outside HOME; never echo a raw resolver path.
      throw new Error(`${relativePath}: could not resolve a skill target (${error.code ?? "filesystem error"})`);
    }
    const relativeTarget = path.relative(REPOSITORY_ROOT, targetPath);
    if (
      relativeTarget !== "" &&
      relativeTarget !== ".." &&
      !relativeTarget.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relativeTarget)
    ) {
      skills[name] = target;
    }
  }

  return `${JSON.stringify({
    schemaVersion: manifest.schemaVersion,
    linkRoot: manifest.linkRoot,
    skills,
  }, null, 2)}\n`;
}

function selectSharedSections(content, relativePath) {
  const sourceLines = content.split(/\r\n|[\n\r]/);
  const markerPairs = [];
  let startIndex = null;

  for (let index = 0; index < sourceLines.length; index += 1) {
    const trimmed = sourceLines[index].trim();
    const lineNumber = index + 1;

    if (trimmed === SHARED_SECTION_START) {
      if (startIndex !== null) {
        throw new Error(
          `${relativePath}:${lineNumber}: nested Shared settings start marker`,
        );
      }
      startIndex = index;
      continue;
    }

    if (trimmed === SHARED_SECTION_END) {
      if (startIndex === null) {
        if (markerPairs.length === 0) {
          markerPairs.push({ startIndex: -1, endIndex: index });
          continue;
        }
        throw new Error(
          `${relativePath}:${lineNumber}: Shared settings end marker without a start marker`,
        );
      }
      markerPairs.push({ startIndex, endIndex: index });
      startIndex = null;
    }
  }

  if (startIndex !== null) {
    throw new Error(
      `${relativePath}:${startIndex + 1}: Shared settings start marker without an end marker`,
    );
  }

  if (markerPairs.length === 0) {
    return null;
  }

  const isDecorativeSeparator = (line) => /^#{3,}\s*$/.test(line.trim());
  const trimSectionBoundary = (lines, preserveLeadingDecoration) => {
    while (
      lines.length > 0 &&
      (lines[0].text.trim() === "" ||
        (!preserveLeadingDecoration && isDecorativeSeparator(lines[0].text)))
    ) {
      lines.shift();
    }
    while (
      lines.length > 0 &&
      (lines.at(-1).text.trim() === "" || isDecorativeSeparator(lines.at(-1).text))
    ) {
      lines.pop();
    }
    return lines;
  };
  const sections = [];

  for (const markerPair of markerPairs) {
    const lines = trimSectionBoundary(sourceLines
      .slice(markerPair.startIndex + 1, markerPair.endIndex)
      .map((text, lineIndex) => ({
        text,
        lineNumber: markerPair.startIndex + lineIndex + 2,
      })), markerPair.startIndex === -1);
    if (lines.length === 0) {
      throw new Error(
        `${relativePath}:${Math.max(1, markerPair.startIndex + 1)}: Shared settings section is empty`,
      );
    }
    sections.push({
      lines,
      startLine: lines[0].lineNumber,
      endLine: lines.at(-1).lineNumber,
    });
  }

  return {
    content: `${sections
      .map((section) => section.lines.map(({ text }) => text).join("\n"))
      .join("\n\n")}\n`,
    lines: sections.flatMap((section) => section.lines),
    ranges: sections.map(({ startLine, endLine }) => ({ startLine, endLine })),
  };
}

async function scanFile(file) {
  const findings = [];
  const fileName = path.basename(file.sourcePath);

  if (SENSITIVE_FILE_NAMES.some((pattern) => pattern.test(fileName))) {
    findings.push({ relativePath: file.relativePath, label: "sensitive filename" });
  }

  if (file.size > MAX_SCAN_BYTES) {
    return oversizedFileResult(file, file.size, findings);
  }

  const buffer = await readFile(file.sourcePath);
  if (buffer.byteLength > MAX_SCAN_BYTES) {
    return oversizedFileResult(file, buffer.byteLength, findings);
  }

  const key = file.relativePath.toLowerCase();
  const isCodexConfig = key === CODEX_CONFIG_PATH;
  const decodedContent = decodeText(buffer, file.relativePath);
  const content = key === SKILL_LINKS_PATH
    ? await selectRepositorySkillLinks(decodedContent, file.relativePath)
    : decodedContent;
  if (content === null) {
    return {
      findings,
      content: buffer,
      ranges: [],
      skippedBinary: true,
    };
  }

  const hasSharedMarker =
    content.includes(SHARED_SECTION_START) ||
    content.includes(SHARED_SECTION_END);
  const sharedSections = hasSharedMarker
    ? selectSharedSections(content, file.relativePath)
    : null;
  if (sharedSections === null && isCodexConfig) {
    throw new Error(
      `${file.relativePath}: Shared settings markers are required`,
    );
  }
  const lines = sharedSections === null
    ? content
      .split(/\r\n|[\n\r]/)
      .map((text, index) => ({ text, lineNumber: index + 1 }))
    : sharedSections.lines;

  let currentTomlTable = null;
  for (const { text, lineNumber } of lines) {
    if (isCodexConfig) {
      const tableMatch = text.match(TOML_TABLE_PATTERN);
      if (tableMatch !== null) {
        currentTomlTable = tableMatch[1].trim();
      } else if (
        CODEX_WINDOWS_SANDBOX_PATTERN.test(text) &&
        currentTomlTable !== "windows"
      ) {
        findings.push({
          relativePath: file.relativePath,
          line: lineNumber,
          label:
            "Windows sandbox setting is exported without its [windows] table; include the table and setting in the same Shared settings section",
        });
      }
    }
    if (
      isCodexConfig &&
      CODEX_COMPUTER_USE_NOTIFY_PATTERN.test(text)
    ) {
      findings.push({
        relativePath: file.relativePath,
        line: lineNumber,
        label:
          "Codex-managed Computer Use notify is inside an exported Shared settings section; leave the generated setting unchanged and exclude it from Shared settings",
      });
      continue;
    }
    for (const { label, pattern } of SCAN_PATTERNS) {
      if (
        pattern.test(text) &&
        !isAllowedUsernameMetadataLine(text, label)
      ) {
        findings.push({
          relativePath: file.relativePath,
          line: lineNumber,
          label,
        });
      }
    }
  }

  let exportContent = buffer;
  if (sharedSections !== null) {
    exportContent = Buffer.from(sharedSections.content, "utf8");
  } else if (content !== decodedContent) {
    exportContent = Buffer.from(content, "utf8");
  }

  return {
    findings,
    content: exportContent,
    ranges: sharedSections?.ranges ?? [],
    skippedBinary: false,
  };
}

async function assertNoDestinationSymbolicLinks(destinationPath) {
  // Every mutation, including cleanup, must stay beneath the resolved mirror root.
  resolveContained(REPOSITORY_HOME_ROOT, path.relative(REPOSITORY_HOME_ROOT, destinationPath));
  const relative = path.relative(REPOSITORY_ROOT, destinationPath);
  let currentPath = REPOSITORY_ROOT;

  for (const segment of ["", ...relative.split(path.sep)]) {
    currentPath = path.join(currentPath, segment);
    try {
      if ((await lstat(currentPath)).isSymbolicLink()) {
        throw new Error(
          `Destination contains a symbolic link: ${path.relative(REPOSITORY_ROOT, currentPath)}`,
        );
      }
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") {
        return;
      }
      throw error;
    }
  }
}

async function assertSourceOutsideMirror(sourcePath, relativePath) {
  const canonicalSource = await realpath(sourcePath);
  let canonicalMirror;
  try {
    canonicalMirror = await realpath(REPOSITORY_HOME_ROOT);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    canonicalMirror = REPOSITORY_HOME_ROOT;
  }
  const overlaps = [
    path.relative(canonicalMirror, canonicalSource),
    path.relative(canonicalSource, canonicalMirror),
  ].some(relative => relative === "" || (
    relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
  ));
  if (overlaps) {
    throw new Error(`Source overlaps the repository home/ mirror: ${relativePath}`);
  }
}

async function destinationAction(destinationPath, content) {
  let metadata;
  try {
    metadata = await lstat(destinationPath);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return "add";
    throw error;
  }
  if (metadata.isDirectory()) return "add"; // Planned type change within a synced directory.
  if (!metadata.isFile()) throw new Error(`Destination is not a regular file: ${path.relative(REPOSITORY_ROOT, destinationPath)}`);
  if (metadata.size !== content.byteLength) return "update";
  return (await readFile(destinationPath)).equals(content) ? "current" : "update";
}

async function assertSelectedFileDestination(destinationPath, relativePath) {
  // A selected file has no directory sync plan that could remove this conflict.
  for (let current = destinationPath; ; current = path.dirname(current)) {
    let metadata;
    try {
      metadata = await lstat(current);
    } catch (error) {
      if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
    }
    if (metadata !== undefined) {
      const target = current === destinationPath;
      if (metadata.isSymbolicLink() || !(target ? metadata.isFile() : metadata.isDirectory())) {
        throw new Error(target
          ? `File export destination is not a file: ${relativePath}`
          : `File export destination parent is not a directory: ${relativePath}`);
      }
      return;
    }
    if (current === REPOSITORY_HOME_ROOT) return;
  }
}

async function buildDirectorySyncPlan(
  destinationPath,
  relativePath,
  sourceFiles,
  sourceDirectories,
) {
  const destination = await collectDestinationDirectory(
    destinationPath,
    relativePath,
  );
  const expectedFiles = new Set(
    sourceFiles.map(({ relativePath: filePath }) => pathComparisonKey(filePath)),
  );
  const expectedDirectories = new Set(
    [...sourceDirectories].map(pathComparisonKey),
  );
  const retainedDirectories = new Set();
  for (const { relativePath: filePath, retained } of destination.files) {
    if (!retained) continue;
    if (expectedDirectories.has(pathComparisonKey(filePath))) {
      throw new Error(`Retained OS metadata blocks a destination directory: ${filePath}`);
    }
    for (let parent = path.posix.dirname(filePath); parent !== "."; parent = path.posix.dirname(parent)) {
      retainedDirectories.add(pathComparisonKey(parent));
    }
  }
  for (const { relativePath: directoryPath } of destination.directories) {
    const key = pathComparisonKey(directoryPath);
    if (retainedDirectories.has(key) && expectedFiles.has(key)) {
      throw new Error(`Retained OS metadata blocks a destination file: ${directoryPath}`);
    }
  }
  const existingDirectories = new Set([
    ...(destination.exists ? [relativePath] : []),
    ...destination.directories.map(({ relativePath: directoryPath }) =>
      directoryPath),
  ].map(pathComparisonKey));

  return {
    directoriesToCreate: [...sourceDirectories]
      .filter((directoryRelativePath) =>
        !existingDirectories.has(pathComparisonKey(directoryRelativePath)))
      .map((directoryRelativePath) =>
        resolveContained(REPOSITORY_HOME_ROOT, directoryRelativePath)),
    obsoleteFiles: destination.files.filter(
      ({ relativePath: filePath, retained }) =>
        !retained && !expectedFiles.has(pathComparisonKey(filePath)),
    ),
    obsoleteDirectories: destination.directories.filter(
      ({ relativePath: directoryRelativePath }) =>
        !expectedDirectories.has(pathComparisonKey(directoryRelativePath))
        && !retainedDirectories.has(pathComparisonKey(directoryRelativePath)),
    ),
  };
}

function combineDirectorySyncPlans(plans) {
  return {
    directoriesToCreate: plans.flatMap(
      ({ directoriesToCreate: entries }) => entries,
    ),
    obsoleteDirectories: plans.flatMap(
      ({ obsoleteDirectories: entries }) => entries,
    ),
    obsoleteFiles: plans.flatMap(({ obsoleteFiles: entries }) => entries),
  };
}

async function validateObsoleteEntries(obsoleteFiles, obsoleteDirectories) {
  await mapWithConcurrency(
    obsoleteFiles,
    IO_CONCURRENCY,
    async ({ destinationPath, relativePath }) => {
      await assertNoDestinationSymbolicLinks(destinationPath);
      const metadata = await lstat(destinationPath);
      if (!metadata.isFile() || metadata.isSymbolicLink()) {
        throw new Error(`Obsolete destination is not a file: ${relativePath}`);
      }
    },
  );

  await mapWithConcurrency(
    obsoleteDirectories,
    IO_CONCURRENCY,
    async ({ destinationPath, relativePath }) => {
      await assertNoDestinationSymbolicLinks(destinationPath);
      const metadata = await lstat(destinationPath);
      if (!metadata.isDirectory() || metadata.isSymbolicLink()) {
        throw new Error(
          `Obsolete destination is not a directory: ${relativePath}`,
        );
      }
    },
  );
}

async function removeObsoleteEntries(obsoleteFiles, obsoleteDirectories) {
  await validateObsoleteEntries(obsoleteFiles, obsoleteDirectories);
  await mapWithConcurrency(
    obsoleteFiles,
    IO_CONCURRENCY,
    async ({ destinationPath }) => {
      await assertNoDestinationSymbolicLinks(destinationPath);
      await unlink(destinationPath);
    },
  );

  for (const { destinationPath } of obsoleteDirectories) {
    await assertNoDestinationSymbolicLinks(destinationPath);
    await rmdir(destinationPath);
  }
}

async function replaceDestinationFile(destinationPath, content) {
  const parentPath = path.dirname(destinationPath);
  await assertNoDestinationSymbolicLinks(parentPath);
  await mkdir(parentPath, { recursive: true });
  await assertNoDestinationSymbolicLinks(destinationPath);
  let metadata;
  try {
    metadata = await lstat(destinationPath);
    if (!metadata.isFile()) {
      throw new Error(`Destination is not a file: ${path.relative(REPOSITORY_ROOT, destinationPath)}`);
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const temporaryPath = path.join(parentPath, `.export-${randomUUID()}.tmp`);
  // Never truncate an existing inode: the destination may be a hard link to a source.
  const handle = await open(temporaryPath, "wx");
  let committed = false;
  try {
    try {
      await handle.writeFile(content);
      if (metadata !== undefined) await handle.chmod(metadata.mode & 0o777);
    } finally {
      await handle.close();
    }
    await assertNoDestinationSymbolicLinks(destinationPath);
    await rename(temporaryPath, destinationPath);
    committed = true;
  } finally {
    if (!committed) {
      await assertNoDestinationSymbolicLinks(temporaryPath);
      await unlink(temporaryPath);
    }
  }
}

async function planFileWrites(files) {
  const plan = await mapWithConcurrency(files, IO_CONCURRENCY, async ({ relativePath, content }) => {
    const destinationPath = resolveContained(REPOSITORY_HOME_ROOT, relativePath);
    await assertNoDestinationSymbolicLinks(destinationPath);
    return { relativePath, destinationPath, content, action: await destinationAction(destinationPath, content) };
  });
  const changedFiles = plan.filter(({ action }) => action !== "current");
  return { changedFiles, unchangedCount: plan.length - changedFiles.length };
}

async function writeFiles(changedFiles, directorySyncPlan, exports) {
  // Validate all selected roots before the first side effect, even with zero files.
  for (const { destinationPath, sourcePath, relativePath, directorySyncPlan: plan, files: selectedFiles } of exports) {
    await assertNoDestinationSymbolicLinks(destinationPath);
    await assertSourceOutsideMirror(sourcePath, relativePath);
    if (plan === null && selectedFiles.length) await assertSelectedFileDestination(destinationPath, relativePath);
  }
  const {
    directoriesToCreate,
    obsoleteDirectories,
    obsoleteFiles,
  } = directorySyncPlan;

  await mapWithConcurrency(directoriesToCreate, IO_CONCURRENCY, assertNoDestinationSymbolicLinks);
  await removeObsoleteEntries(obsoleteFiles, obsoleteDirectories);

  for (const destinationPath of directoriesToCreate) {
    await assertNoDestinationSymbolicLinks(destinationPath);
    await mkdir(destinationPath, { recursive: true });
  }

  await mapWithConcurrency(changedFiles, IO_CONCURRENCY, async ({
    content,
    destinationPath,
  }) => {
    await replaceDestinationFile(destinationPath, content);
  });
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options === null) {
    return;
  }
  const { verbose, write } = options;
  const configuredPaths = parseSimpleYaml(await readFile(CONFIG_PATH, "utf8"));
  const normalizedPaths = configuredPaths.map(normalizeConfiguredPath);

  for (const relativePath of normalizedPaths) {
    const key = relativePath.toLowerCase();
    if (LOCAL_ONLY_EXPORT_PATHS.some(local => key === local || key.startsWith(`${local}/`) || local.startsWith(`${key}/`))) {
      throw new Error(
        `${relativePath} contains machine-specific agent settings or state and must not be exported`,
      );
    }
  }

  if (
    new Set(normalizedPaths.map(pathComparisonKey)).size !==
    normalizedPaths.length
  ) {
    throw new Error("export.yaml contains duplicate paths");
  }
  assertNoOverlappingPaths(normalizedPaths);

  if (normalizedPaths.length === 0) {
    console.log("No paths are configured in export.yaml.");
    return;
  }

  console.log(
    styled(
      write ? "Export plan:" : "Dry-run export plan:",
      ANSI.bold,
      ANSI.cyan,
    ),
  );

  const exports = await mapWithConcurrency(
    normalizedPaths,
    IO_CONCURRENCY,
    async (relativePath) => {
      const sourcePath = resolveContained(HOME_DIRECTORY, relativePath);
      const destinationPath = resolveContained(REPOSITORY_HOME_ROOT, relativePath);
      await assertNoDestinationSymbolicLinks(destinationPath);
      await assertSourceOutsideMirror(sourcePath, relativePath);
      const sourceDirectories = new Set();
      const skippedFiles = [];
      const files = await collectFiles(
        sourcePath,
        relativePath,
        sourceDirectories,
        skippedFiles,
      );
      if (sourceDirectories.size === 0 && files.length) {
        await assertSelectedFileDestination(destinationPath, relativePath);
      }
      const directorySyncPlan = sourceDirectories.size > 0
        ? await buildDirectorySyncPlan(
          destinationPath,
          relativePath,
          files,
          sourceDirectories,
        )
        : null;

      return {
        destinationPath,
        directorySyncPlan,
        files,
        sourcePath,
        relativePath,
        skippedFiles,
      };
    },
  );

  for (const { destinationPath, files, sourcePath } of exports) {
    console.log(`  ${displayPath(sourcePath, HOME_DIRECTORY, "~")}`);
    console.log(
      `    -> ${displayPath(destinationPath, REPOSITORY_ROOT, ".")} (${files.length} file(s))`,
    );
  }

  const files = exports.flatMap(({ files: entries }) => entries);
  const skippedFiles = exports.flatMap(
    ({ skippedFiles: entries }) => entries,
  );
  const directorySyncPlan = combineDirectorySyncPlans(
    exports
      .map(({ directorySyncPlan: plan }) => plan)
      .filter((plan) => plan !== null),
  );
  const { obsoleteDirectories, obsoleteFiles } = directorySyncPlan;
  if (skippedFiles.length > 0) {
    const skippedFileNames = [...new Set(
      skippedFiles.map((relativePath) => path.basename(relativePath)),
    )].sort((left, right) => left.localeCompare(right));
    console.log(
      `\n${styled(
        `Skipped ${skippedFiles.length} built-in ignored OS metadata file(s) from export: ${skippedFileNames.join(", ")}`,
        ANSI.yellow,
      )}`,
    );
    if (verbose) {
      for (const relativePath of skippedFiles) {
        console.log(`  ${relativePath}`);
      }
    }
  }
  if (obsoleteFiles.length > 0 || obsoleteDirectories.length > 0) {
    console.log(
      `\n${styled("Obsolete destination entries to remove:", ANSI.yellow)}`,
    );
    for (const { relativePath } of obsoleteFiles) {
      console.log(`  ${relativePath}`);
    }
    for (const { relativePath } of obsoleteDirectories) {
      console.log(`  ${relativePath}/`);
    }
  }

  console.log(
    `\n${styled("Checking for personal and sensitive information...", ANSI.cyan)}`,
  );
  const scanResults = await mapWithConcurrency(files, IO_CONCURRENCY, scanFile);
  for (let index = 0; index < files.length; index += 1) {
    files[index].content = scanResults[index].content;
    if (scanResults[index].ranges.length > 0) {
      const ranges = scanResults[index].ranges
        .map(({ startLine, endLine }) => `${startLine}-${endLine}`)
        .join(", ");
      console.log(
        `  ${files[index].relativePath}: selected ${scanResults[index].ranges.length} Shared settings section(s) (lines ${ranges})`,
      );
    }
  }
  const findings = scanResults.flatMap((result) => result.findings);
  const skippedBinaryCount = scanResults.filter(
    (result) => result.skippedBinary,
  ).length;

  if (findings.length > 0) {
    const issueLabel = findings.length === 1
      ? "potential issue"
      : "potential issues";
    console.error();
    console.error(
      styledError(
        `Export aborted: ${findings.length} ${issueLabel} found; no files were changed.`,
        ANSI.bold,
        ANSI.red,
      ),
    );
    for (const finding of findings) {
      const location = finding.line
        ? `${finding.relativePath}:${finding.line}`
        : finding.relativePath;
      console.error(styledError(`  ${location}: ${finding.label}`, ANSI.red));
    }
    console.error(
      styledError(
        `Fix the finding(s) above and rerun "${write ? "npm run build" : "npm run check:export"}".`,
        ANSI.yellow,
      ),
    );
    process.exitCode = 1;
    return;
  }

  console.log(styled("No potential issues found.", ANSI.green));
  if (skippedBinaryCount > 0) {
    console.log(
      styled(
        `Skipped content scanning for ${skippedBinaryCount} binary file(s); filenames were still checked.`,
        ANSI.yellow,
      ),
    );
  }

  const { changedFiles, unchangedCount } = await planFileWrites(files);
  const { directoriesToCreate } = directorySyncPlan;
  if (!write) {
    for (const directory of directoriesToCreate) {
      console.log(`Would create directory: ${path.relative(REPOSITORY_HOME_ROOT, directory).split(path.sep).join("/")}/`);
    }
    for (const { relativePath, action } of changedFiles) {
      console.log(`Would ${action}: ${relativePath}`);
    }
    console.log(`${unchangedCount} file(s) unchanged.`);
    const changed = changedFiles.length || directoriesToCreate.length || obsoleteFiles.length || obsoleteDirectories.length;
    console.log(`\n${styled("Dry run only.", ANSI.cyan)} ${changed ? 'Run "npm run build" to apply this plan.' : "No changes."}`);
    return;
  }

  await writeFiles(changedFiles, directorySyncPlan, exports);
  const updatedFiles = changedFiles.map(({ relativePath }) => relativePath);
  const removedFileCount = obsoleteFiles.length;
  const removedDirectoryCount = obsoleteDirectories.length;
  const updatedCount = updatedFiles.length;
  if (
    directoriesToCreate.length === 0 &&
    updatedCount === 0 &&
    removedFileCount === 0 &&
    removedDirectoryCount === 0
  ) {
    console.log(
      styled(
        `\nAll ${unchangedCount} file(s) are already up to date.`,
        ANSI.green,
      ),
    );
    return;
  }

  if (updatedCount > 0) {
    console.log(
      styled(
        `\nUpdated ${updatedCount} file(s):`,
        ANSI.green,
      ),
    );
    for (const relativePath of updatedFiles) {
      console.log(`  ${relativePath}`);
    }
  } else {
    console.log("\nNo files updated.");
  }
  console.log(`${unchangedCount} file(s) unchanged.`);
  if (removedFileCount > 0 || removedDirectoryCount > 0) {
    console.log(
      styled(
        `Removed ${removedFileCount} obsolete file(s) and ${removedDirectoryCount} obsolete directory/directories.`,
        ANSI.yellow,
      ),
    );
  }
  console.log(
    'Review the result with "git status --short" and, for tracked files, "git diff".',
  );
}

main().catch((error) => {
  console.error(styledError(`Error: ${redactDisplayPaths(error.message)}`, ANSI.bold, ANSI.red));
  process.exitCode = 1;
});

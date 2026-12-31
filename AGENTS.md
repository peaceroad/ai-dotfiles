# Working on ai-dotfiles

Edit this file for repository-wide instructions. [home/.codex/AGENTS.md](home/.codex/AGENTS.md) is a public copy of the user's shared Codex instructions. To update it, follow [Public exports](#public-exports).

## Documentation

- The [root README](README.md) helps users choose plugins, skills, and tools and try a first task. Keep [docs/README.md](docs/README.md) focused on the directory structure. List each top-level topic and guide there by name.
- Use `docs/<topic>/README.md` for current usage on `main` and links to detailed guides. Keep applicable compatibility limits, migration steps, and safety conditions with the task.
- Put past investigations, comparisons, and decisions in the topic's `history/`. Identify the scope by the verified date, version, or experiment. Link to the record from the current guide. Keep implementation plans and acceptance criteria in [docs/plans/](docs/plans/README.md).
- When moving a page, update its callers and preserve entry points used by distributed packages, including linked headings.

## CLI and plugin ownership

- Edit plugin source under `plugins/<plugin>/`. Preserve `$schema` unless migrating the format. For new plugins, use the [Codex default](plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins/references/authoring.md#pluginjson) unless the target requires another format.
- Before recommending a version bump, compare the package with the last distributed release and check for a pending bump. For a requested release bump, change `version` in `plugin.json`. The CLI has a separate [runtime ID](docs/agent-development.md#実行中のcliを確認する).
- Installation and publication are separate operations. Use the existing manager for installation tests and updates. Leave installed copies, Codex caches, and assembled Marketplace packages to their managers.
- Keep the CLI runtime in [tools/agent/](tools/agent/). Put reusable validators, local installation helpers, and Marketplace authoring tools in [agent-plugin-tools](plugins/agent-plugin-tools/). These tools must work without the CLI and respect any existing manager.
- Keep ai-dotfiles-specific operating instructions and the `codex-history` skill in [ai-dotfiles-cli](plugins/ai-dotfiles-cli/). Link to those procedures from generic tools as needed.
- [The installer](scripts/install-agent.mjs) copies a matching set of runtime files, helpers, and schemas. Keep the installed CLI independent of plugin caches and skill discovery paths. Preserve settings, standalone skills, and local edits. Switching between standalone and plugin discovery requires a separate, explicit migration.
- Prefer standard modules. Add an external dependency only for a clear unmet need.

## Skill and plugin reference placement

- **Skill names** — Choose a name that conveys the task on its own. By default, [Codex CLI 0.176.0 and later](https://learn.chatgpt.com/docs/build-skills#skill-descriptions-in-codex-cli) shows the model only skill names and locations in the initial list. Keep the required `description` concise and explain when to use the skill.
- **Runtime** — Keep the entry point and routine decisions in `SKILL.md`. Bundle specialized instructions, contracts, evidence, and source links with the skill. Say when to read each reference or verify a source.
- **Plugin users** — Put setup, usage, and concise background in `plugins/<plugin>/README.md`. Keep README files out of individual skill roots. An asset or template may have its own README.
- **Maintainers** — Use existing [project notes](docs/README.md) for standalone skill background, design rationale, and evaluation write-ups. Links from skills to this background should be optional.

Before moving or removing material, check the contents and callers. Preserve requirements and attribution. Verify that both packaged and supported standalone installations can reach every runtime dependency.

Default to English for this file and plugin descriptions, instructions, references, READMEs, UI metadata, and generic templates. Default to Japanese for the root README and for user guides, public notes, and evaluation write-ups under `docs/`. Preserve the language required by examples, quotations, evaluation inputs, and translation targets. Maintain parallel translations only for a concrete reader need.

## Privacy of repository content

Keep real environment details private even after anonymization unless the user explicitly requests their inclusion. This applies to every file, including tests, examples, notes, and exports. Omit local inventories, configuration details, diagnostic logs, operational timestamps, file counts, storage use, and machine benchmarks. Use synthetic fixtures for environment-specific examples. Express reusable findings as behavior, requirements, or verification methods. Cite public sources for platform facts where appropriate.

For skills, instructions, and workflows maintained here, store publishable evaluation definitions and behavioral evidence in [evals/](evals/README.md). Put interpretation and maintenance rationale in `docs/`. Other projects follow their owners' policies even when using this repository's evaluator.

- Retain evidence that informs a maintenance decision, including baselines, regressions, accepted or rejected changes, evaluator defects, and decisions to keep the current behavior.
- Keep raw runtime records outside the repository by default. Screen inputs, responses, criteria, judgments, and source versions for personal information, secrets, private task material, and environment details before selecting evidence from a run.
- Label excerpts, transformations, and synthetic examples. Preserve provenance and meaning, and identify missing conditions that limit interpretation. Never report invented output as an observation.

## Public exports

[export.yaml](export.yaml) selects files from the user's home. [export.js](export.js) writes public copies under `home/.agents/` and `home/.codex/`. Make lasting changes at the authorized source first. The repository's own `.agents/` and `.codex/` have project scope.

Keep usernames, machine-specific absolute paths, and credentials out of public files. In exported scripts, resolve real paths internally and use public-safe forms such as `~` in output, help, and errors. Preserve the sensitive-information checks. Limit any necessary exception to a specific target and check.

When exporting real settings, follow the [export guide](docs/export.md).

1. Run `npm run check:export` against the intended home files. Review planned copies and deletions. Check shared sections for private notes that automated scans may miss. Resolve findings before writing.
2. Run `npm run build` to write the public copies. On Windows, sandboxed writes can fail with `EPERM`. Use an authorized run outside the sandbox when available. If blocked, ask the user to run the command.
3. Inspect the generated diff and any untracked files before publication. Run `npm run check:export` again and confirm that no changes remain.

## Validation by change

Use the [package scripts](package.json) from the repository root. Prefer the latest stable Node.js 26.x. Test runtime and entry point changes on the latest stable releases of both 24.x and 26.x. Keep the [compressed history requirement](docs/agent-codex.md#圧縮履歴の対応範囲) separate.

- **Documentation** — Run `node --test scripts/project-docs.test.mjs` for root guides, non-dot guides under `docs/`, Markdown in [examples/](examples/README.md), and the agent improvement evaluation guides. Check affected commands and incoming links from outside that scope.
- **Plugin packages** — `npm run check:plugins` validates manifests and isolated package contents. Both checks resolve relative links and Markdown heading fragments within the tested tree. They also check GitHub links to files and directories on this repository's `main` branch against the checkout. Verify other URLs separately when relevant.
- **CLI and shared tools** — `npm run check` covers the CLI, skill links, plugin helpers, package tests, and exports from synthetic inputs. For the narrower [maintenance workflow](.github/workflows/maintenance.yml), run `npm run check:maintenance`. Windows installer tests require PowerShell 7 (`pwsh`).
- **Windows shell tests** — Isolate profile and command lookup in disposable fixtures. If a shell times out under load, rerun the affected test in isolation and then its suite before changing runtime timeouts. Check for partial effects before retrying a write or launch.
- **Shared plugin helpers** — Run `npm run check:plugin-tools` for focused tests. Exercise affected standalone, generated, and installed entry points in disposable directories. For writes, test that changes after inspection are detected before replacement and that cleanup or rollback preserves unrelated work.
- **ES module entry points** — Use `import.meta.main` for modules that also run as commands. Verify the output and exit status through a real path and a linked checkout, and check that imports do not start commands. See [entry point tests](scripts/cli-entrypoints.test.mjs).
- **Export code or selection** — After changing `export.js` or `export.yaml`, run `node --check export.js` and `npm run check`.
- **Skill behavior** — Compare results on the same inputs before and after the change. Choose relevant [evaluation cases](evals/README.md) and an environment where the behavior is observable.
- **Skill selection** — Before testing, use the request, each skill's scope, and the test objective to decide which skills or combinations are required, optional, or excluded in each case. Note which metadata fields the model could see and what remains unknown. Evaluate skill selection separately from task success.
- **Evaluation runner or its test cases** — Run `npm run check:eval-tools`.
- **Agent improvement workflow** — Run `npm run check:agent-improvement` for the [example and recorded comparisons](evals/examples/agent-improvement/README.md#保存した結果を検算する).
- **dot instructions, setup, or cases** — Run `npm run check:dot-toolkit`. See [dot source checks](docs/dot-toolkit/source-checks.md) for `npm run check:dot-sources` and the acceptance suite.

Report what the checks exercised. Package tests establish structure. Claims about model or host behavior need evidence from the relevant execution path. Identify unverified conditions, including [platform-specific, opt-in, and skipped tests](docs/agent-development.md#検証範囲と実環境での確認).

## Codex session maintenance

Before changing session export or deletion, read the [current contract](docs/agent-codex.md) and the relevant [preservation acceptance conditions](docs/plans/ai-dotfiles-session-preservation-plan.md). Review selection, saved coverage, pre-operation checks, post-operation verification, and retry together.

- Verify the physical file inventory and rollout IDs. Treat unreadable inventories as unknown. Reuse an inventory within one inspection and rebuild it at confirmation and mutation boundaries.
- Preserve thread-owned message boards and attachment membership rows across export, pre-delete comparison, completion checks, and retry. Treat referenced paths as opaque.
- Test failed synchronization before deletion separately from hash integrity. Distinguish an accepted OS flush from any claim of device durability after power loss.
- Run regression and real CLI compatibility checks in disposable synthetic homes. Verify actual startup and completed deletion. A fake CLI or successful exit code alone is insufficient. Record supported and unverified conditions separately. Mark a plan complete only for acceptance conditions actually verified.

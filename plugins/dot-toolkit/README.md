# dot-toolkit

An unofficial, experimental plugin for dot setup, cloud-managed skills, collaboration across dots and Work/Codex, and frontend development. It supports complete cloud-managed plugin packages and standalone skills.

The plugin contains six sibling skills under `skills/`, each with its own `SKILL.md` entrypoint and conditional references:

- [dot-guidelines](skills/dot-guidelines/SKILL.md): ordinary operating- and task-skill selection and requested cloud skill/plugin setup, inspection, maintenance, or migration.
- [dot-configuration](skills/dot-configuration/SKILL.md): first-use guided setup and requested custom-instruction, private-guidance, scheduled/event-triggered task, and operational-Page configuration, inspection, or recovery, with reusable templates.
- [dot-codex-workflow](skills/dot-codex-workflow/SKILL.md): authorized consultations and handoffs across dots and Work/Codex, request/result correlation, routes, waiting, and recovery.
- [dot-directory-management](skills/dot-directory-management/SKILL.md): requested work on optional participant directories; a directory is unnecessary when the participants and route are already clear.
- [dot-work-priority](skills/dot-work-priority/SKILL.md): priority, deferral, and ownership when work competes; it uses the adopted runtime or Page, with an optional Linux local coordinator.
- [dot-frontend-development](skills/dot-frontend-development/SKILL.md): frontend implementation, browser verification, local HTML/PDF rendering, and state preservation for applicable development work.

The collaboration, directory, and work-priority skills carry the former dot-handoff plugin's common functionality. All six share one distribution and update source, while remaining separate skill entrypoints.

The main-dot-only scope belongs to dot-guidelines. Other agents can use an applicable collaboration skill without loading main-dot setup or cloud-management guidance. Installation does not require reading all six skills. Respect explicit skill exclusions; do not bypass them through an old package, INDEX entry, or backup.

The package does not bundle your actual private instructions, task registrations, or additional plugins. Ordinary work does not load configuration procedures. The dot-guidelines entrypoint contains ordinary skill selection, read reuse, backup resolution, and missing-guidance decisions; no separate selection reference is required. Setup, diagnostics, maintenance, migration, and configuration references are loaded only for their applicable operations. The four SKILL.md files under template assets are output templates, not additional toolkit entrypoints.

The single [full custom-instruction template](skills/dot-configuration/assets/templates/custom-instructions.md) includes common preferences, cloud references, authorization, confidentiality, GitHub actions, private instruction backups, dot collaboration, and Slack materials. During [guided initial setup](skills/dot-configuration/references/initial-setup.md), customize selected sections and remove unused integrations before adoption. An explicit choice of all applicable setup options retains those sections without repeated questions. Keep one complete editable source in the user's designated private location; preserve existing configured conditions. The [Japanese translation and adoption guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/custom-instructions.md) covers the complete template.

Keep common rules and adopted service permissions and information-protection conditions directly in dot's custom-instruction settings. The completed document routes ordinary work to dot-guidelines for [skill selection](skills/dot-guidelines/SKILL.md#normal-work) and package management, and requested configuration to dot-configuration. Public and private operating skills share one INDEX with task skills; no separate AGENTS-private.md router is needed. Do not index or reread the templates during ordinary work. Installing or updating the plugin does not adopt its standing permissions, change app settings, or overwrite a configured source.

Install a version containing the required references and verify access before relying on this route. The client-provided entrypoint does not need INDEX to discover itself. The route does not install packages or change permissions. When replacing an existing private router, preserve all adopted conditions and verify replacement skills and affected task/recovery definitions before retiring the old route.

The [file-operations template](skills/dot-configuration/assets/templates/skills/dot-file-operations/SKILL.md) supplies optional storage conventions. Customize it in editable source, adopt it as a standalone skill or in a private package, and select it through INDEX. Its trigger covers task files, not reading instructions or catalogs alone. Do not load every template or every private skill on ordinary work.

Custom instructions also own the normal reference root and any backup read route. If they authorize this environment's backup under `/workspace/scratch/*/ai-dotfiles/`, use its instructions, INDEX, and selected resources consistently while preserving external references and write destinations. Reading the backup does not authorize synchronization or restoration. The read-only helpers still inspect the shared layout only.

## Adopt 0.6

Version **0.6.0** consolidates skill selection, configuration, private operating-skill templates, maintenance, the three former dot-handoff skills, and frontend development in one package. Collaboration and development guidance remain task-specific. Filled private settings stay in their designated private source, independently of these package boundaries.

Version **0.6.1** makes bot membership within a designated workspace the default channel scope for new Slack setups. Eligible requesters, triggers, and reply permissions remain explicit; actual receiving routes must support the selected scope. Existing restrictions and registrations stay in place unless their change is authorized. Updating from 0.6.0 does not require repeating setup.

Version **0.6.3** names the helper plugins in the opening setup menu and explains when they can be added. The custom-instruction template tells dot to create the local temporary directory only when it needs to write a temporary file. To adopt this rule in an existing setup, update the local-computer paragraph and keep any directory already chosen by the user or project.

Version **0.6.2** clarifies storage on the user's local computer. Maintained sources, deliverables, and reusable tests stay in their normal locations; temporary work uses the designated directory, defaulting to `<project>/.tmp/`. Task writes outside the project require user authorization, while existing shared tools and caches retain their established controls. Setup preserves an adopted temporary-directory choice or uses the default without another question, then explains how to change it later. When adopting the new custom-instruction paragraph, preserve existing permissions and locations; installing the plugin alone does not replace configured instructions.

For an existing environment, use [0.6 adoption](references/migration-0.6.md). Keep a working shared-root layout and apply only missing changes. Older layouts can migrate directly without installing intermediate versions. Preserve adopted permissions and settings; do not repeat first-use setup or reset integrations.

The normal root remains `/workspace/shared/ai-dotfiles/{codex,agents}/`; the former `/workspace/.codex/` and `/workspace/.agents/` are migration sources or rollback material, not parallel active roots. INDEX grammar and existing adoption records remain supported. New records use compact schema 3; legacy schema 1 stays readable without a bulk conversion.

This is a toolkit convention, not native Codex discovery or a sandbox repair. Before live adoption, establish an authorized, supported route and verify actual loading. A plugin update alone does not authorize copying protected guidance or changing settings. Reuse existing authorization; if a required route is unavailable, leave only dependent adoption pending and do not circumvent a denial.

## Install and start

Install **dot-toolkit itself in ChatGPT Web**, using a ZIP or a shared plugin supplied by its maintainer. Use the account and workspace where you use dot. Uploading a ZIP and installing the plugin are separate steps; attaching a ZIP to a conversation or extracting it into the cloud is not installation. Availability and upload permissions depend on the workspace. See OpenAI's [plugin installation guide](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt).

Then ask your main dot:

> Check that you can read the installed dot-toolkit's dot-guidelines.

Check the actual installed entrypoint and the bundled resources needed for the task, including the intended version where available. Reading repository files or a local Codex installation does not establish availability in dot. Reuse a current successful check unless access, version, or environment changes.

If you want private instructions or additional skills managed as cloud files, ask:

> Set up your cloud with dot-toolkit.

When dot-toolkit is first introduced, dot offers [guided initial setup](skills/dot-configuration/references/initial-setup.md) once. Options 1–5 set common instructions for responses, work habits, file handling, and external sharing. Before applying them, dot summarizes the new defaults or what will change in your current settings. Choose 1 for basic setup without external integrations. To add individual integrations, choose 2 for private GitHub storage, 3 for Slack, or 4 for collaboration with another dot. You can combine these choices. Choose 5 to set up all three integrations, the three helper plugins, and applicable backups, maintenance, and event receipt. Choose 6 to exit with existing settings and registrations intact.

The [Japanese and English opening messages](skills/dot-configuration/references/setup-messages.md) explain each integration’s prerequisites and name the three helper plugins and their purposes immediately after option 6. With basic setup, you decide during setup whether to add the helpers. If you ask for “everything” before hearing the scope, dot explains what it includes and confirms any newly described scope together with the missing details. Once you choose option 5 after the explanation, dot reuses known settings and asks for any missing details in one exchange, such as where to save backups, who can access them, and when they should run. If you say “everything, but Slack later,” dot leaves Slack out of this setup and proceeds with the rest. Later menus cover only choices you have left open.

You can ask to resume setup or add a deferred integration later. A new conversation, missing history, or a newly available service does not restart setup. See the [Japanese setup guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/setup.md) for the full flow.

Route the request by scope: `dot-configuration` handles private instructions and task registration; `dot-guidelines` handles package setup. You can choose private instructions and additional skill candidates independently: provide them now, defer them, or skip them. There is no need to create empty instructions or a private router. The common package candidates cover workflow design (`agent-workflow-design`), prompt design (`prompt-design`), evaluation (`agent-improve`), and plugin authoring (`plugin-creator-agent-plugins`). They are proposals, not automatic installations.

dot identifies each candidate's purpose, source and resolved revision, requirements, and proposed changes. For a plugin source, it preserves the **whole package**, including its manifest, skills, references, scripts, and any MCP or extension files. You choose which of its skills belong in the ordinary selection list. Package placement and skill selection are separate decisions.

Once the needed guidance is available, ask for the work itself. For example, after selecting `prompt-design`, ask “Make this request clearer and less ambiguous.” Routine requests use skill selection without repeating initial setup or inspecting every installed package. Task files follow the adopted file-operations skill selected through INDEX. Project-related documents and deliverables stay in the existing project layout; standalone document directories are optional.

## Collaboration and optional helpers

Read [dot-codex-workflow](skills/dot-codex-workflow/SKILL.md) for applicable collaboration and its task-specific references. Existing approved dot-to-dot work needs no renewed approval; separate user-accessible Work/Codex tasks still require explicit target and scope authorization. Ordinary independent work needs no handoff task, queue entry, directory, or additional registration.

[dot-directory-management](skills/dot-directory-management/SKILL.md) owns the participant JSON contract and optional Python 3 validator. [dot-work-priority](skills/dot-work-priority/SKILL.md) owns competing-work coordination; its optional Python coordinator requires Linux. Neither helper is required for ordinary toolkit use. An unavailable adopted Page is not permission to switch to a local ledger. No MCP server, scheduler, or delivery service is bundled.

Package-wide transition guidance lives in `references/`; procedures, scripts, and templates with one owning skill stay under that skill. [Full Japanese collaboration translations](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/collaboration/README.md) are optional reader documentation. Synthetic helper tests live in `evals/dot-toolkit/helpers/` in the source repository; they do not establish real delivery or cross-host ownership.

## Frontend development

Use [dot-frontend-development](skills/dot-frontend-development/SKILL.md) to build, change, debug, or review browser interfaces and HTML/CSS rendering, including local previews, browser-driven PDF output, and save compatibility. It is project- and framework-independent and uses the environment's applicable design, browser, rendering, and hosting tools. Read its detailed references only for the affected work; ordinary toolkit use does not load them.

Examples: “Fix this page's narrow-screen layout”, “Check all app entrypoints after this initialization change”, or “Preserve newer saves when opening an older app version”. Existing project guidance and permissions still govern the work. The skill does not authorize publication or external transmission. The [full Japanese translation](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-frontend-development/README.md) covers the skill and its references.

## Managed cloud files

The [configuration skill](skills/dot-configuration/SKILL.md) provides the full custom-instruction template, file/Slack/handoff/private-configuration skill templates and scheduled/event-triggered task templates under its `assets/templates/`. Configure only needed templates in the user's designated editable source, then adopt the completed skills through package maintenance and INDEX. Unfilled templates are not active skills or catalog entries. Filled definitions, saved runtime registrations, and execution records are different states; package updates do not synchronize them.

Optional [operational Page templates](skills/dot-configuration/references/operational-pages.md) cover deferred work, priority/ownership coordination, and maintenance records. Configure only the record needed by the selected workflow, reusing an existing Page or other system of record. Normal work follows the adopted operating skill and actual Page; templates are neither INDEX entries nor per-run dependencies. The [complete Japanese translation](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/operational-pages.md) covers the setup procedure and all three templates.

For GitHub collaboration, the [handoff operating-skill template](skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md) uses this package's `dot-codex-workflow`. Setup reuses the available bundled skill and verifies any missing access; it does not request another collaboration-plugin installation. An existing authorized communication repository and intake PR can be reused; they need not be the package source. The configured skill keeps participant, route, and adopted case-lifecycle settings. Message correlation follows the workflow's comment contract; the optional standing-intake pattern uses its bundled `references/intake-and-cases.md`. Common procedures are not copied into the template.

The [cloud-maintenance template](skills/dot-configuration/assets/templates/automations/cloud-maintenance.md) is a specialized unfilled definition with its own existence checks, recovery targets, and update slots; those rules are not defaults for every automation. No registration scripts or scheduler are bundled.

When repository backup is selected, save adopted instructions in the user's designated private repository, separately from their cloud deployment. The cloud directory name `ai-dotfiles` does not make its contents public repository material. Nonpublic templates and plugin-specific procedures stay private even with identifying fields removed. Public skill templates may point to separately adopted plugins without reproducing their nonpublic procedures. This package includes only generic templates that can be shared.

These paths are conventions for **dot's cloud**, not the user's computer or ChatGPT's complete plugin inventory:

| Path | Purpose |
| --- | --- |
| `/workspace/shared/ai-dotfiles/agents/plugins/<plugin-name>/` | Complete adopted plugin package, preserving source layout |
| `/workspace/shared/ai-dotfiles/agents/plugins-state/manifests/<plugin-name>.json` | Package source and last adopted commit |
| `/workspace/shared/ai-dotfiles/agents/skills/<skill-name>/` | Complete adopted standalone skills |
| `/workspace/shared/ai-dotfiles/agents/skills-state/manifests/<skill-name>.json` | Standalone source and last adopted commit; legacy records remain readable |
| `/workspace/shared/ai-dotfiles/agents/skills-state/INDEX.md` | One selected catalog for public/private operating and task skills |

Plugin catalog entries use `plugin-name:skill-name` and link to `../plugins/plugin-name/skills/skill-name/SKILL.md`. Standalone entries retain `../skills/skill-name/SKILL.md`. The qualified catalog name does not change the source skill's frontmatter `name`. Each entry retains the full parsed description so dot can select relevant guidance.

A provenance record is separate from the upstream `plugin.json`; it does not rewrite the package or select every bundled skill. INDEX is not regenerated from all installed packages or records. If multiple applicable sources remain ambiguous, identify the intended source rather than silently combining them. An explicitly requested source takes precedence; otherwise deliberately selected cloud guidance takes precedence over an applicable same-name client copy.

Existing standalone packages keep their format and content. Use the [0.6 migration guide](references/migration-0.6.md) for the current transition. It covers only the changes the actual prior configuration needs; no intermediate release is required. Known missing, partial, or unreadable prior configuration remains migration pending; do not silently fall back to old paths or reconstruct selection from manifests.

## Updates and maintenance

A location migration preserves adopted versions, local edits, and deliberately selected membership. Package updates and selection changes remain separate operations. Keep the old source until verification and any separately authorized retirement; rollback also needs an available old entrypoint and preservation of changes made after switching.

Authorized package updates and latest-source rebuilds track `main` by default, while preserving explicit version choices. Each attempt uses one verified source commit. After interruption, dot reconciles the actual state; if the tracked branch has advanced, it prepares and validates the affected complete target again from the latest commit. It does not mix new files into the remainder of an old attempt or overwrite unexplained edits. Repair and reproduction of a previous version still use that version.

Before replacement, compare installed files with the previously adopted source to preserve local edits. Verify placement against the prepared candidate, including those edits. Reuse recoverable source and existing preservation records rather than making a full backup for every update; preserve changes that upstream cannot reproduce and retain existing backups. Per-file hash inventories are no longer required; source records keep the repository, path, ref, and last adopted commit. INDEX checks are independent of those records; `check-skill-index.mjs --records` optionally checks them during maintenance.

Recurring updates need an authorized schedule and named targets. The saved task lists the cloud-managed packages it may recover or update, along with their source refs. Only listed packages that are still selected are eligible. With a fresh setup that adds only the three helper plugins, those three are the maintenance targets. The Web-installed dot-toolkit follows its provider’s update process. This plugin supplies the maintenance procedure, not a scheduler or automatic updater, and does not select newly bundled skills. Existing scheduling instructions, including narrower retry rules, remain effective until explicitly changed. See the [source and update policy](skills/dot-guidelines/references/skills-maintenance.md#source-and-update-policy).

For repository source work, dot reuses the intended checkout or prefers ordinary Git when the requested access and transport are already available. Connector access alone does not establish shell Git access. A connector snapshot can support scoped work, but missing files, history, and metadata remain explicit verification limits. Source checkouts may retain `.git`; adopted skill/plugin packages do not include it. See [source acquisition and Git access](skills/dot-guidelines/references/computer-checks.md#repository-source-acquisition-and-git-access). These instructions do not provision credentials or change host-managed access.

Plugin updates replace the package as a coordinated unit, while selection stays per skill. New bundled skills are not selected automatically. If an update removes or renames a selected skill, dot confirms how to handle that selection before applying the update. Selection-only changes leave package contents and adopted versions unchanged. Dependencies outside the package are considered separately.

Updating the Web-installed dot-toolkit does not update private files, task registrations, or cloud-managed packages. Likewise, copying a package into the cloud does not update its Web installation. Verify the provider-managed plugin's source/ref and supported update or sync controls separately; do not install a second local copy to replace an unverified provider update. See the bundled [maintenance procedure](skills/dot-guidelines/references/skills-maintenance.md) for the record and preservation contracts.

## MCP and other executable components

Preserving MCP configuration, server code, or extension files does not register, start, or authenticate them. Enabling a component requires a separate request and the permissions supported by the target environment.

Keep these checks distinct: cloud file placement, Web plugin installation, a local MCP protocol test, and a tool actually being available in the dot conversation. Success at one does not establish the others. A CLI run is also not an MCP tool call. dot-toolkit itself includes no MCP server or hooks.

An optional [skill-diff example](https://github.com/peaceroad/ai-dotfiles/tree/main/examples/skill-diff-plugin) demonstrates a separate plugin with one skill, shared comparison logic, a CLI, and a stdio MCP adapter. It compares local snapshots supplied by dot; it is not required for setup and is not included in this package.

## Inspection and verification

The [read-only helpers](skills/dot-guidelines/references/computer-checks.md) require **Node.js 24 or later** and use built-in modules only:

- `inspect-computer.mjs`: checks current managed paths and runtime availability. Only `--migration-source` checks legacy paths, including retired private-router files; neither mode reads their contents.
- `check-skill-index.mjs`: checks catalog structure and linked targets for standalone and plugin skills; `--records` also validates selected adoption records when needed during maintenance.
- `verify-skill-files.mjs`: compares one installed skill or plugin directly with a complete reference tree. Use `--skill <name>` or `--plugin <name>` together with `--against <absolute-package-tree>`. It reads no adoption record or hash inventory. The previous bulk and manifest-only invocation forms are unsupported.

They emit JSON and never write, fetch, install, repair, or change selection. Exit `0` means complete or verified within the requested scope, `1` a mismatch, and `2` unverified evidence or an error. Passing checks do not establish description semantics, write permission, automatic loading, persistence, or MCP availability.

Actual main-dot selection and continuity require separate observations. Source tests and synthetic cases do not establish those behaviors; see the [acceptance guide](https://github.com/peaceroad/ai-dotfiles/blob/main/evals/dot-toolkit/README.md).

## Package from source

Check out the tag or commit specified by the maintainer, or the commit containing this guide. From the repository root, create the ZIP with one command. It writes to the parent directory. If that filename is already in use, choose a different output name before running it.

```sh
git -c core.autocrlf=false archive --format=zip --output=../dot-toolkit-0.6.3.zip HEAD:plugins/dot-toolkit
```

The command preserves the committed line endings for this archive. Its root contains `plugin.json`, `README.md`, `references/`, and `skills/` from the selected commit. Before distributing, check that `plugin.json` declares `0.6.3`. Keep the source commit and ZIP SHA-256 with the verification results so that candidates sharing a version can be distinguished. Keep generated ZIPs and private files out of the repository.

## Scope and background

`dot-guidelines` applies to the ongoing main dot, not ordinary Codex tasks or other agents. When delegating, pass the task, relevant conditions, intended project/output locations, and needed task skills rather than imposing all main-dot guidance. The receiving agent verifies access to the needed resources in its environment before dependent work. Task skills may still apply to delegated work. A role label or matching path alone does not establish the environment, access, or authority. Private instructions, actual inventories, and environment observations stay outside public source and packages. This toolkit does not replace built-in settings, permissions, or memory.

The [Japanese guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/README.md) covers setup and everyday use; [earlier release notes](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/history.md) are separate from current procedures. Repository pages may be newer than an installed package. Product help: [Getting started with your dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) and the [privacy and safety FAQ](https://help.openai.com/en/articles/20001529-dots-privacy-security-and-safety-faqs).

The package format follows [Agent Plugins v1](https://agent-plugins.org/specification) and [Agent Skills](https://agentskills.io/specification); the cloud layout and management records are dot-toolkit conventions.

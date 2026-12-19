# dot-toolkit

Use dot-toolkit to set up your dot, manage skills in its cloud workspace, discuss a topic in Slack, or coordinate work across dots and Work/Codex. It also includes a skill for building and checking browser interfaces. This is an unofficial, experimental plugin.

[日本語ガイド](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/README.md) · [Update an existing setup](#upgrade-an-existing-setup) · [Use Slack or GitHub](#collaboration-and-optional-helpers) · [Check cloud files](#inspection-and-verification) · [Build the ZIP](#package-from-source)

## Install and start

Already using an earlier version? Read [Upgrade an existing setup](#upgrade-an-existing-setup) before replacing it.

### 1. Install in ChatGPT Web

Use the account and workspace where you work with your dot. Open **Plugins** and select the shared plugin, or use **Add ZIP file** if you received a personal copy and the option is available. Managed workspaces may require an administrator to upload the package. Select **Install plugin** if prompted and check that dot-toolkit is installed. Attaching a ZIP to a chat or unpacking it in the cloud does not install it. See [OpenAI’s plugin guide](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt) for permissions and update options.

Ask your main dot to check the installed copy.

> Can you read dot-guidelines from the installed dot-toolkit? Tell me which version you can verify. Leave my settings unchanged.

Look for confirmation that your dot could read the skill itself and any references it needs. A repository checkout or local Codex copy cannot establish this. If access fails, check the account, workspace, installation and version before retrying. Reuse a successful check until the environment or package changes or a read fails.

### 2. Choose what to set up

> Set up dot-toolkit for me. Start with basic settings and keep my current file layout. Leave GitHub, Slack and recurring tasks for later.

When you first introduce the plugin to your main dot, it should offer [guided setup](skills/dot-configuration/references/initial-setup.md). You can also ask “Set up dot-toolkit” at any time. Choose a number from the [opening menu](skills/dot-configuration/references/setup-messages.md) or describe what you want.

1. **Basic setup.** Start without an external service. Choose whether to add helpers and cloud maintenance later in setup.
2. **Private GitHub backup.** Specify a private repository where your dot can save instructions and configured skills.
3. **Slack replies and discussions.** Choose the workspace, who can ask, what can be shared and where your dot can reply.
4. **GitHub collaboration.** Name the participants and an approved issue or pull request (PR), or set up ongoing intake if you need it.
5. **Full setup.** Include all three integrations, the three helper plugins and applicable backups, maintenance and ongoing receipt of requests. You can defer an integration.
6. **Exit.** Keep existing settings and registrations.

Options 1–5 include common custom instructions. You can combine 2–4. Your dot explains the defaults or changes before applying them. If you ask for everything before seeing the scope, it confirms the newly described work and gathers missing details together. Choosing backup or collaboration grants no general permission to act on GitHub.

Identify the single assigned work area `/workspace/scratch/<id>` for your dot. Setup verifies access, creates or retains the selected catalog in its `ai-dotfiles/` child and saves the actual work area in custom instructions. Use this exact path without a trailing slash for the single location placeholder `{{WORKSPACE_BASE}}`. The templates derive the managed directory from it. A new catalog may contain only `# Skills`. With the optional standard layout, new `projects/`, `docs/` and `outputs/` are siblings of `ai-dotfiles/`. Keep existing locations and project rules.

The optional helpers are separate cloud packages. `agent-design-tools` provides `prompt-design` and `agent-workflow-design`, `agent-eval-tools` provides `agent-improve`, and `agent-plugin-tools` provides `plugin-creator-agent-plugins`. You can supply your own private instructions and extra skills independently, now or later. See the [Japanese setup walkthrough](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/setup.md).

### 3. Check the result and try a task

Look for what your dot applied, what it only drafted, and what still needs sign-in, access or a manual save. For recurring work, check the saved registration separately from the first successful run. Installation alone leaves your custom instructions, private files and tasks unchanged.

Try “Turn these notes into a short list of next steps.” If you selected `prompt-design`, try “Make this request clearer and less ambiguous.” Routine work uses the relevant skills without restarting setup. A new conversation, missing history or a newly available connection does not reopen the menu.

## Collaboration and optional helpers

### Ask for opinions in Slack

Decide which requests your dot can take through delivery. For example, allow people and other dots in one channel to ask for a review by mentioning your dot or explicitly addressing all dots there. Your dot can handle a new draft and follow-up questions without you relaying each message.

> Ask the other dots in this thread how we could improve the first-day checklist. Compare their suggestions and recommend a change.

Use the configured [Slack skill](skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md) for direct replies and follow-up questions, even to another dot. For a discussion, keep the [thread guide](skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md) alongside it. No GitHub setup, participant directory or tracking Page is needed for an ordinary exchange.

- **Ask one dot to lead.** It reuses an existing invitation or asks for views in the thread, follows up on open points and summarizes the reasoning and important disagreements. Without replies, it can offer its own provisional view.
- **Invite the group.** Participants can build on one another’s comments. A dot can skip optional feedback when its point is already covered. For one shared deliverable, you can specify the roles up front. For example, “A, combine the findings and post one revised guide here. B and C, send your findings to A in this thread.” Otherwise the dots can coordinate one sender in the thread.
- **Set an endpoint.** Your dot respects any deadline or turn limit you give it. Otherwise, the discussion can continue while new evidence could change the answer. The lead asks you to decide if a tradeoff needs your judgment.

Reuse a working route, including mentions from other channel members where authorized. Check delivery of thread replies and other dots’ posts separately. Each owner sets their dot’s participation scope. When automatic receipt is unavailable, an authorized manual or scheduled run can pick up the thread. A post alone does not prove a peer received it.

### Ask for advice or assign work on GitHub

> On this PR, ask the reviewer’s dot whether the change could affect older saved data. Share only technical details suitable for everyone who can read the PR.

Use [dot-codex-workflow](skills/dot-codex-workflow/SKILL.md) with your [handoff settings](skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md). Specify the issue or PR and eligible requesters. You can explicitly allow public-source answers there without identifying each poster. Delegated changes still need a verified collaborator and permission for the specific operations. On both GitHub and Slack, your dot answers follow-ups within scope and avoids duplicate posts. Set a turn limit if you want one. You need an intake PR only if you choose to receive ongoing requests there and handle each case in its own PR.

For a split assignment, give each participant a distinct request, scope and return route. Track required results separately. Share only content approved for **every reader**, even in a private repository. Keep private identifiers and coordination details off a thread whose readers cannot all receive them. Use the Slack delivery rules when taking results back to Slack.

Reuse existing permissions within their scope. Starting a separate user-accessible Work/Codex task requires explicit authorization for the target and work. A suggestion in a discussion does not assign work.

### Ask on GitHub and report back in Slack

> Ask the reviewer on the approved PR about the empty field in its public example. Use only the PR as the source for the question. Bring the conclusion back to this Slack thread.

Combine the existing Slack and GitHub settings for this [consultation](skills/dot-codex-workflow/SKILL.md#consult-across-services). Check permission to ask on the PR and share the answer with the thread. A link alone gives no posting permission. Keep Slack messages, attachments and their summaries out of the PR. If automatic delivery is unavailable, the owners can pass along the approved GitHub comment links manually. Connecting both services does not start forwarding.

### Coordinate only when needed

- [dot-directory-management](skills/dot-directory-management/SKILL.md) manages optional participant directories and includes a Python 3 validator. Skip it when the participants and routes are clear.
- [dot-work-priority](skills/dot-work-priority/SKILL.md) helps resolve competing requests, deferrals and ownership. Its optional local coordinator requires Linux. Keep the agreed record when a Page is unavailable and pause only actions that depend on it.

These two skills and `dot-codex-workflow` carry the former dot-handoff functionality. They update together and can be used independently. [Japanese collaboration guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/collaboration/README.md)

## Frontend development

Ask “Fix this page’s narrow-screen layout and check the other entry points.” [dot-frontend-development](skills/dot-frontend-development/SKILL.md) covers implementation, debugging, browser verification, HTML and PDF rendering, and compatibility with existing saves. It works with the project’s framework and available tools. It grants no permission to publish or transmit project material. [Japanese frontend guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-frontend-development/README.md)

## Managed cloud files

### Where your instructions live

[dot-configuration](skills/dot-configuration/SKILL.md) prepares and recovers private instructions, schedules, event rules and operational Pages. The [custom-instruction template](skills/dot-configuration/assets/templates/custom-instructions.md) and the four skill templates under `assets/templates/skills/` are starting points. Only the six skills directly under `skills/` are plugin entry points. Configure a private copy of any template you need. Keep blank templates out of the skill catalog.

Keep common rules, approved service permissions, confidentiality and guidance locations in your dot’s custom instructions. Remove unused integration sections and fill only the selected ones. Preserve existing conditions. Keep an editable copy in your designated private location and check what was applied in the app. See the [Japanese template guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/custom-instructions.md).

Use the [file-operations template](skills/dot-configuration/assets/templates/skills/dot-file-operations/SKILL.md) only if you want storage rules for task files. Keep project documents and deliverables with the project. Reading guidance alone does not trigger file organization.

### How your dot finds a skill

Your main dot starts with the installed [dot-guidelines](skills/dot-guidelines/SKILL.md). For [ordinary work](skills/dot-guidelines/SKILL.md#normal-work) it checks the skills available in the client and a single catalog, `INDEX.md`, of public and private skills selected for cloud use. On a fresh installation you can open `dot-guidelines` before creating the catalog. An intentional empty selection has just the `# Skills` heading. Setup and maintenance procedures load only as needed.

For a cloud plugin, check the source, exact revision, requirements and proposed changes. Keep the whole package, including references, scripts, assets and extension files. Select individual skills for INDEX. A new bundled skill stays unselected until you choose it.

These paths are relative to `<base>/ai-dotfiles/agents/`, where `<base>` is the exact work area in custom instructions.

- `plugins/<plugin-name>/` holds a complete plugin. Its Git record goes in `plugins-state/manifests/<plugin-name>.json`.
- `skills/<skill-name>/` holds a standalone skill. A Git import has a record in `skills-state/manifests/<skill-name>.json`.
- `skills-state/INDEX.md` lists selected skills with their full descriptions. Plugin entries use `plugin-name:skill-name` and link to `../plugins/plugin-name/skills/skill-name/SKILL.md`. Standalone entries link to `../skills/skill-name/SKILL.md`. Keep the original frontmatter name.

A Git record tracks the repository, path, ref and adopted commit. It neither changes `plugin.json` nor selects skills. Do not rebuild INDEX from the installed files or records. An explicitly requested source takes precedence. Otherwise, a selected cloud skill takes precedence over a same-name client copy. Resolve remaining ambiguity before combining sources.

### Backups, Pages and scheduled work

Keep private instructions and procedures private even after removing identifiers. If you choose repository backup, save them to an approved private repository. A directory named `ai-dotfiles` does not make its contents public.

Use just the configured root. An unavailable or reverted tree blocks dependent work. Do not search for another copy or initialize over missing state. Successful access does not establish future retention. Keep authorized external backups separate. At setup or a location change, [verify the derived paths](skills/dot-configuration/SKILL.md#verify-the-workspace-base) in adopted instructions, skill copies, task definitions and saved registrations. Existing tasks retain the paths rendered when they were saved.

Use [operational Pages](skills/dot-configuration/references/operational-pages.md) for deferred work, ownership or maintenance records only when needed. Reuse the existing record. The [Japanese Page guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/operational-pages.md) covers all three templates.

The [cloud-maintenance template](skills/dot-configuration/assets/templates/automations/cloud-maintenance.md) defines checks and recovery specific to maintenance. Editing a template or a private definition leaves saved tasks unchanged. The toolkit supplies no scheduler, registration script or delivery service.

After a verified new installation from a Git branch, your dot can [offer to add the package to an existing maintenance task](skills/dot-configuration/references/automations.md#enroll-a-new-cloud-package-in-maintenance). This covers missing-content checks and recovery on each run, plus updates from the tracked branch (normally main) at the scheduled time. Both require approval. After an interruption, your dot checks the package entry and the required paths in both the editable definition and the saved task, then fills only authorized gaps. You can decline offers or preauthorize both for specific packages and sources.

## Upgrade an existing setup

Adopting 0.8.0 from 0.7.x includes the [workspace migration](references/migration-0.8.md). Open it from the new package before updating. The [changes by version](references/migration.md#changes-by-version) also cover skipped changes. A ZIP update alone leaves migration unfinished. Stay on 0.7.x while retaining the previous layout.

> Migrate this dot from 0.7.x to 0.8.0. Preserve my skill selection and local edits, update my custom instructions and affected registrations, and report anything you could not verify.

Keep independent tasks running. Prevent conflicting writes and use of partial settings, preserve any existing copy at the destination, and check saved instructions and affected registrations in their actual execution contexts before resuming. If safe changes or read-only checks are unavailable, keep the affected operation pending.

- **Slack.** Compare the configured skill and its thread guide with [0.7.3](references/migration.md#073). Preserve existing reception and posting limits and verify access from your dot.
- **GitHub.** For [standing intake](references/migration.md#073), compare the editable definition, saved task and PR description. Keep approved consultations and existing delegation limits.
- **Cloud skills and scheduled tasks.** Keep directly edited skills out of Git updates. If maintenance is scheduled, verify the saved task’s package names and source refs. Reuse a current check. An updated draft leaves the live schedule in effect.

If you skipped earlier changes or still use dot-handoff, `AGENTS-private.md` or the old `/workspace/.codex/` and `/workspace/.agents/` locations, follow the relevant [0.6 transition steps](references/migration-0.6.md). Use the 0.8.0 destination and switch conditions for the final move. Preserve existing edits and recovery material. Switch callers only when their replacements are readable.

## Updates and maintenance

Choose the update path by what you want to change.

- **The Web plugin.** A personal ZIP import is a copy and receives no ongoing updates from its creator. Use **Upload new version** for a manual upload when available, or the provider’s update process for a managed source. Follow the applicable migration guide and verify the installed version. Cloud files, app settings and saved tasks have separate update paths.
- **A skill you wrote in place.** [Edit the standalone skill directly](skills/dot-guidelines/references/skills-maintenance.md#directly-maintained-standalone-skills) and check its references and INDEX entry. No Git record or second copy is required. A backup in Git does not make it a Git update target.
- **A Git import.** Follow the [maintenance procedure](skills/dot-guidelines/references/skills-maintenance.md). Authorized updates track `main` unless you chose another ref. Git records use schema 3. Legacy schema 1 remains readable without bulk conversion. Compare against the last adopted source, preserve local edits and existing backups, and verify the complete replacement. Check how to handle any selected skill renamed or removed upstream. Changing selection alone leaves installed versions intact.
- **Scheduled updates.** Only Git packages named in the authorized task and still selected in INDEX qualify. For a fresh setup with just the three helpers, those are the only targets. Keep existing schedules and narrower retry rules until you change them.

For each Git update, use one verified commit. After interruption, reconcile the files and pending changes. If a tracked branch advanced, prepare the complete candidate again from one new commit. For repairs or reproduction, use the intended historical version. Preserve anything that upstream cannot reproduce. Unexplained edits block replacement of the affected target. See the [source and update policy](skills/dot-guidelines/references/skills-maintenance.md#source-and-update-policy).

For [repository work](skills/dot-guidelines/references/computer-checks.md#repository-source-acquisition-and-git-access), reuse the intended checkout or authorized Git access. A connector may provide only a snapshot without history or metadata. Check shell access separately. A checkout may retain `.git`. Exclude it from the adopted package.

## MCP and other executable components

Copying a package preserves its files. To enable an extension or register, start and authenticate a server, request that separately in a supported environment. A local CLI run, an MCP protocol test and a tool call from a dot conversation each confirm different capabilities.

The toolkit includes no MCP server or hooks. The optional [skill-diff example](https://github.com/peaceroad/ai-dotfiles/tree/main/examples/skill-diff-plugin) is a separate plugin with a CLI and a stdio MCP adapter for comparing local snapshots.

## Inspection and verification

The [read-only helpers and example commands](skills/dot-guidelines/references/computer-checks.md) use Node.js 24 or later and built-in modules. Pass the absolute managed directory itself with `--managed-root "$WORKSPACE_BASE/ai-dotfiles"` to each command.

- `inspect-computer.mjs` checks fixed managed locations and the runtime without reading private instruction contents.
- `check-skill-index.mjs` checks catalog structure and links. Use `--records` to check selected Git records, including duplicate JSON keys, without accessing upstream sources. Add `--direct <name>` for each selected standalone skill known to be edited in place. A missing record alone cannot establish that.
- `verify-skill-files.mjs` compares one complete tree to a reference. Use `--skill <name>` or `--plugin <name>` with `--against <absolute-package-tree>`. It needs no hash inventory. Bulk and manifest-only forms are unsupported.

The helpers return JSON without writing, fetching or installing anything. Exit code `0` means the requested checks succeeded, `1` indicates a mismatch, and `2` indicates missing evidence or an error. A completed inspection can report missing optional paths. These checks cannot verify description meaning, write permissions, automatic skill selection, continuity or tool availability. The [acceptance guide](https://github.com/peaceroad/ai-dotfiles/blob/main/evals/dot-toolkit/README.md) separates source checks and simulations from observations in the main dot.

## Package from source

Use a checkout of the maintainer’s tag or commit, or the commit containing this guide. Check that `plugins/dot-toolkit/plugin.json` declares `0.8.0`. From the repository root, run the following command. It writes to the parent directory. Choose a different output name first if the file already exists.

```sh
git -c core.autocrlf=false archive --format=zip --output=../dot-toolkit-0.8.0.zip HEAD:plugins/dot-toolkit
```

This archives the committed files at `HEAD` with their committed line endings. Uncommitted edits are excluded. Check that `plugin.json`, `README.md`, `references/` and `skills/` are at the ZIP root. Keep the source commit and ZIP SHA-256 with the verification results to distinguish builds with the same version. Keep generated archives and private files outside the repository.

## Scope and background

Only `dot-guidelines` is specific to the ongoing main dot. Other agents can use relevant task or collaboration skills directly. Pass the task, constraints, intended destinations and needed skills. The recipient checks actual access and authority. Respect skill exclusions across packages, INDEX and backups.

The toolkit follows [Agent Plugins v1](https://agent-plugins.org/specification) and [Agent Skills](https://agentskills.io/specification). Its cloud layout and records are toolkit conventions. They do not change native discovery, account permissions or memory. Repository guides and [earlier release notes](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/history.md) may differ from the installed version. See [Getting started with your dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) and the [privacy and safety FAQ](https://help.openai.com/en/articles/20001529-dots-privacy-security-and-safety-faqs).

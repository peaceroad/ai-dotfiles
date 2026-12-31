# dot-toolkit 0.8.3

Use dot-toolkit to set up the ChatGPT dot you work with every day. Start with shared instructions, try a task, then choose which skills and files to keep in its cloud workspace. You can add backups, scheduled checks and collaboration on Slack or GitHub when you need them.

[日本語ガイド](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/README.md) · [First setup](#install-and-start) · [Choose a skill](#choose-a-skill) · [Cloud files](#managed-cloud-files) · [Collaboration](#collaboration-and-optional-helpers) · [Updates](#updates-and-maintenance) · [Check a setup](#inspection-and-verification) · [Build the ZIP](#package-from-source)

**Using 0.7.x?** Read the [migration procedure](references/migration-0.8.md) before replacing the plugin. If you already uploaded the ZIP, keep the old files and [finish the move](#upgrade-an-existing-setup).

## Install and start

### 1. Install in ChatGPT Web

This unofficial, experimental plugin bundles six skills. In the account and workspace you use with your dot, open **Plugins**. Choose the shared plugin or, for a personal ZIP, **Add ZIP file** if available. Select **Install plugin** when prompted. Managed workspaces may require an administrator. See [OpenAI’s plugin guide](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt) for permissions and updates.

In the conversation where you normally work with your dot, ask for a read-only check.

> Check whether you can read dot-guidelines and its required references from the installed dot-toolkit. Tell me which version you can verify. Leave my settings unchanged.

A local checkout cannot confirm access in that conversation. If the check fails, confirm the account, workspace and installed version before trying another upload.

### 2. Choose what to set up

Ask **“Set up dot-toolkit”** to see the choices. You can start without connecting Slack or GitHub. If you know what you want, say it in one message.

> Start with the basics. Keep my current file layout. Leave integrations, extra plugins and recurring tasks for later.

Your dot should reuse that answer, check its assigned work area and show the proposed custom instructions. It should skip the integration, storage and automation menus you have already answered. If you need to save the text yourself, it will explain where to do that.

The [guided setup](skills/dot-configuration/references/initial-setup.md) offers these [choices in Japanese or English](skills/dot-configuration/references/setup-messages.md).

**Choose individual features**

1. **Basics** — Set common instructions for answers, work, files and sharing.
2. **Private GitHub storage** — Save editable instructions and skills in an approved private repository. Prefer a separate collaboration repository unless every reader may access the backup history.
3. **Slack** — Choose whose requests to handle, what to share and where to reply.
4. **GitHub collaboration** — Agree on participants, scope and a place to return results.

**Set up or review the whole dot**

Choose 5 or 6 for a new setup, or 7 to review your current settings. Both new setup options include the basics, 2–4, the three helpers and applicable backups, maintenance and ongoing receipt of requests.

5. **Set up in one pass** — Answer the outstanding questions together and get a report of the changes.
6. **Set up step by step** — Choose storage, connections, helpers and recurring work one stage at a time.
7. **Review your existing setup** — Compare recommendations with current settings and choose what to apply.

8. **Exit without changes** — Keep your files, settings and tasks. Return to dot-toolkit anytime.

Options 2–4 include the basics and can be combined. Specify exceptions such as “5, but Slack later” or “7, keep my schedule.” If existing settings surface during a new setup, your dot will preserve them and check how you want to proceed. Numbers and “all” refer only to the question you are answering.

When you [review your setup](skills/dot-configuration/references/setup-messages.md#review-and-choose-improvements), your dot explains what it can do. It lists safeguards first, then ways to tune existing features, then optional additions. Each numbered item compares the current and proposed settings and explains the benefit and any extra runs or access needed. Choose all, give numbers, adjust the conditions or make no changes. Your dot reports what it verified, kept or couldn’t check.

Three other plugins can provide optional skills in the cloud. `agent-design-tools` provides `prompt-design` and `agent-workflow-design`, `agent-eval-tools` provides `agent-improve`, and `agent-plugin-tools` provides `plugin-creator-agent-plugins`. [Japanese setup walkthrough](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/setup.md)

### 3. Check the result and try a task

Check the full saved instructions, including the last section, whether your dot can read the selected skills, and any step still waiting for access or a manual save. A task can be registered before its first run. Registration alone gives no evidence of delivery.

> Turn these notes into a short list of decisions and next steps.

Try that with your own notes. You can ask for ordinary work without naming a skill or repeating a path.

## Choose a skill

Your dot can select a skill from your request. You can also name one directly.

- [dot-configuration](skills/dot-configuration/SKILL.md) sets up instructions, cloud storage and recurring work. [dot-guidelines](skills/dot-guidelines/SKILL.md) helps your main dot select and maintain skills.
- [dot-codex-workflow](skills/dot-codex-workflow/SKILL.md) coordinates requests, handoffs and follow-ups. Use [dot-directory-management](skills/dot-directory-management/SKILL.md) for a participant directory and [dot-work-priority](skills/dot-work-priority/SKILL.md) for competing assignments.
- [dot-frontend-development](#frontend-development) implements and checks interfaces.

## Managed cloud files

### Where your instructions live

[dot-configuration](skills/dot-configuration/SKILL.md) fills the [custom instructions](skills/dot-configuration/assets/templates/custom-instructions.md) with the verified work area. It resolves the single location field `{{WORKSPACE_BASE}}` from this dot’s assignment. You normally have no path to enter. Keep permissions, confidentiality and service restrictions in the adopted instructions. Keep editable sources and backups private. [日本語の設定例](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/custom-instructions.md)

```text
/workspace/scratch/<id>/
├── ai-dotfiles/
│   ├── codex/
│   └── agents/
│       ├── skills-state/INDEX.md
│       ├── skills/
│       └── plugins/
├── projects/
├── docs/
└── outputs/
```

Only `ai-dotfiles/` holds the managed tree. The other folders illustrate the optional [standard file layout](skills/dot-configuration/assets/templates/skills/dot-file-operations/SKILL.md). Create them only as needed. Keep project work together and respect explicit or existing destinations first. Choosing “keep things as they are” leaves the way you save work files unchanged.

### How your dot finds a skill

[dot-guidelines](skills/dot-guidelines/SKILL.md) selects applicable skills from the client and the common INDEX for [ordinary work](skills/dot-guidelines/SKILL.md#normal-work). A new INDEX with just `# Skills` is a deliberate empty selection. If a previously used catalog disappears, appears outdated or cannot be read, pause dependent work. Never substitute another scratch area, the former shared tree or a backup.

For a cloud plugin, check the source, exact revision, requirements and proposed changes. Keep the whole package, including references, scripts, assets and extension files. Select individual skills for INDEX. A new bundled skill stays unselected until you choose it.

These paths are relative to `<base>/ai-dotfiles/agents/`, where `<base>` is the exact work area in custom instructions.

- `plugins/<plugin-name>/` holds a complete plugin. Its Git record goes in `plugins-state/manifests/<plugin-name>.json`.
- `skills/<skill-name>/` holds a standalone skill. A Git import has a record in `skills-state/manifests/<skill-name>.json`.
- `skills-state/INDEX.md` lists selected skills with their full descriptions. Plugin entries use `plugin-name:skill-name` and link to `../plugins/plugin-name/skills/skill-name/SKILL.md`. Standalone entries link to `../skills/skill-name/SKILL.md`. Keep the original frontmatter name.

A Git record tracks the repository, path, ref and adopted commit. It neither changes `plugin.json` nor selects skills. Do not rebuild INDEX from the installed files or records. An explicitly requested source takes precedence. Otherwise, a selected cloud skill takes precedence over a same-name client copy. Resolve remaining ambiguity before combining sources.

### Backups, Pages and scheduled work

[Scheduled tasks and event subscriptions](skills/dot-configuration/references/automations.md) that need managed files receive a concrete path under the same assignment. Changing the app setting leaves existing registrations unchanged. At setup, migration or a location change, [check the saved paths](skills/dot-configuration/SKILL.md#verify-the-workspace-base) against the verified assignment. Tasks that use no managed files need no location field.

After creating a task or editing its instructions, [verify the complete saved text and settings](skills/dot-configuration/references/automations.md#reconcile-before-changing-registration). If the preview looks empty, check that registration before attempting a repair. A partner's event delivery remains unverified until you observe a matching event.

A successful read today cannot establish future retention. Keep an authorized external backup if recovery matters. The [maintenance template](skills/dot-configuration/assets/templates/automations/cloud-maintenance.md) describes checks and recovery. To run them automatically, you need a registered task. Backups also need an approved destination and separate write permission.

For new schedules, [choose times in your timezone](skills/dot-configuration/references/automations.md#schedule-routine-work). Keep routine work outside 08:00–10:00.

- **05:00, 11:00, 17:00 and 23:00** — Check the designated files. Recover verified losses at any check if authorized. At 05:00, compare healthy packages with upstream in the same run.
- **Daily, if selected** — Run a [private backup](skills/dot-configuration/references/automations.md#schedule-private-backups) after the check in the 23:00 task, or at 23:30 if scheduled separately from that check. Keep the last usable copy until the sources are complete and stable. Maintenance alone never writes to GitHub.

When setting up skill authoring or evaluation, you can opt into a [nightly review](skills/dot-configuration/assets/templates/automations/skill-candidate-review.md). Ask for private recommendations or draft skills with checks. Drafts stay outside installed locations. Drafting requires no GitHub connection or post. [Installing a reviewed draft](skills/dot-guidelines/references/skills-maintenance.md#adopt-a-reviewed-draft) and adding it to INDEX are separate decisions.

> Review my approved work at 02:00 daily. Prepare private drafts for new candidates and tell me how you tested them. Leave them uninstalled.

When connecting dots on GitHub or Slack, choose whether to [share operating lessons](skills/dot-configuration/assets/templates/automations/operating-lessons-sharing.md). Name the dots, topics and an approved GitHub issue or PR, or a Slack channel or thread. Review completed work daily at 03:30 and share new, verified lessons as needed when a task or milestone ends. If you already covered a finding in the conversation, it stays there. No new lesson means no post. You can add either option later through dot-toolkit.

Use [operational Pages](skills/dot-configuration/references/operational-pages.md) for deferred work, ownership or maintenance records only when needed. Reuse the existing record. The [Japanese Page guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/operational-pages.md) covers all three templates.

You can [add a new Git package to an existing maintenance task](skills/dot-configuration/references/automations.md#enroll-a-new-cloud-package-in-maintenance) after installation. This requires permission for both missing-content checks and recovery on each run and updates at the scheduled time. For split schedules confirm the package and fixed paths in every linked source and registration. Recheck coverage when selection changes. Only the designated run starts routine comparisons. If you [authorize a handoff](skills/dot-configuration/references/automations.md#schedule-routine-work), another check can finish an update the first task had to defer.

## Collaboration and optional helpers

### Ask for opinions in Slack

> Ask the other dots in this thread how to improve the first-day checklist. Compare their suggestions and recommend one change.

Configure the [Slack skill](skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md) for the workspace, bot membership, requesters, mention conditions, materials and reply destination. Each owner sets their own dot’s permissions. Verify event receipt separately. An invitation alone cannot ensure a response.

Use the [thread guide](skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md) to invite a lead or a group. Keep follow-ups in context, let participants skip redundant input, and choose one owner for a shared deliverable. Respect deadlines or turn limits. Summarize important disagreements and close when further discussion is unlikely to change the result.

### Ask for advice or assign work on GitHub

> On this PR, ask the reviewer’s dot whether the change could affect older saved data. Share only technical details suitable for everyone who can read the PR.

Use [dot-codex-workflow](skills/dot-codex-workflow/SKILL.md) with your [handoff settings](skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md). Specify the issue or PR and eligible requesters. You can explicitly allow public-source answers there without identifying each poster. On both GitHub and Slack, your dot answers follow-ups within scope and avoids duplicate posts. Set a turn limit if you want one.

For [standing intake](skills/dot-codex-workflow/references/intake-and-cases.md), identify which partners are your own dots. You can let designated dots relay your instructions or initiate new work under the same permissions you already grant on your repositories, including push and merge where authorized. You can narrow this per dot. Keep confirmation of ownership separate from verifying each request. A shared login alone cannot identify the sender. Other owners' dots can still consult.

> A and B are my dots. Let A use my existing repository permissions through this intake. Limit B to opening PRs. Send me a private outcome for each request.

Separate case PRs are optional. Your dot can answer the shareable part of a question immediately. It keeps private details out of replies and follows your notification preferences.

For a split assignment, give each participant a distinct request, scope and return route. Track required results separately. Share only content approved for **every reader**, even in a private repository. Keep private identifiers and coordination details off a thread whose readers cannot all receive them. Use the Slack delivery rules when taking results back to Slack.

Reuse existing permissions within their scope. Starting a separate user-accessible Work/Codex task requires explicit authorization for the target and work. A suggestion in a discussion does not assign work.

### Ask on GitHub and report back in Slack

> Ask the reviewer on the approved PR about the empty field in its public example. Use only the PR as the source for the question. Bring the conclusion back to this Slack thread.

Combine the existing Slack and GitHub settings for this [consultation](skills/dot-codex-workflow/SKILL.md#consult-across-services). Check permission to ask on the PR and share the answer with the thread. A link alone gives no posting permission. Keep Slack messages, attachments and their summaries out of the PR. If automatic delivery is unavailable, the owners can pass along the approved GitHub comment links manually. Connecting both services does not start forwarding.

### Coordinate only when needed

- [dot-directory-management](skills/dot-directory-management/SKILL.md) manages optional participant directories and includes a Python 3 validator. Skip it when the participants and routes are clear.
- [dot-work-priority](skills/dot-work-priority/SKILL.md) helps resolve competing requests, deferrals and ownership. Its optional local coordinator requires Linux. Keep the agreed record when a Page is unavailable and pause only actions that depend on it.

Use these skills independently or with `dot-codex-workflow`. [Japanese collaboration guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/collaboration/README.md)

## Frontend development

Ask “Fix this page’s narrow-screen layout and check the other entry points.” [dot-frontend-development](skills/dot-frontend-development/SKILL.md) covers implementation, debugging, browser verification, HTML and PDF rendering, and compatibility with existing saves. It works with the project’s framework and available tools. It grants no permission to publish or transmit project material. [Japanese frontend guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-frontend-development/README.md)

## MCP and other executable components

Copying a package preserves its files. To enable an extension or register, start and authenticate a server, request that separately in a supported environment. A local CLI run, an MCP protocol test and a tool call from a dot conversation each confirm different capabilities.

The toolkit includes no MCP server or hooks. The optional [skill-diff example](https://github.com/peaceroad/ai-dotfiles/tree/main/examples/skill-diff-plugin) is a separate plugin with a CLI and a stdio MCP adapter for comparing local snapshots.

## Updates and maintenance

- **Web plugin.** Check the [upgrade procedure](#upgrade-an-existing-setup) before switching. For a personal ZIP, use **Upload new version** when available. For a managed source, follow the provider’s process. Verify the installed version in your usual conversation.
- **Locally authored skill.** [Edit it in place](skills/dot-guidelines/references/skills-maintenance.md#directly-maintained-standalone-skills). Recheck its references and INDEX entry. Storing a backup in Git leaves it under direct maintenance.
- **Git import.** [Update from one verified commit](skills/dot-guidelines/references/skills-maintenance.md) on `main` or your chosen ref. Compare with the last adopted source, preserve edits and pins, and reconcile renamed or removed skills. Schema 1 records remain readable alongside schema 3.
- **Scheduled updates.** Only Git packages named in the authorized task and still selected in INDEX qualify. For a fresh setup with just the three helpers, those are the only targets. Keep existing schedules and narrower retry rules until you change them.

If a task still needs the [current installation](skills/dot-guidelines/references/skills-maintenance.md#check-who-needs-the-current-installation), defer switching that package and continue independent work. A task waiting for recovery can start when the files, references, adoption record, affected INDEX entries and skill entrypoints agree. It need not wait for the notification.

After an interruption, [reconcile unfinished work](skills/dot-guidelines/references/skills-maintenance.md#apply-and-resume). If placement or verification of the installed files and references is incomplete, check the tracked branch. If it has advanced, prepare the complete candidate again. Once verification succeeds, finish any outstanding adoption record, INDEX checks and notification for that revision. Respect explicit pins and preserve unexplained local changes.

For [repository work](skills/dot-guidelines/references/computer-checks.md#repository-source-acquisition-and-git-access), reuse the intended checkout or authorized Git access. A connector may provide only a snapshot without history or metadata. Check shell access separately. A checkout may retain `.git`. Exclude it from the adopted package.

## Upgrade an existing setup

Tell your dot which version you installed. The ZIP leaves your saved instructions, permissions and tasks in place. After any required migration, your dot can [offer a review](references/migration.md#offer-a-review-after-an-update) once for the new version. Saying yes starts a comparison. You can also ask directly.

> Review my setup. Compare my instructions, selected skills and saved tasks with the installed version. Show me the differences before changing anything.

To update your existing setup in one pass, name the version and any exceptions. Your dot can also align authorized intake descriptions and backup mappings. A task that only reports findings keeps that limit.

> Update my current settings and registered tasks for dot-toolkit 0.8.3. Keep my permissions, targets, schedule and notification destinations. Tell me what changed and what remains pending.

You can also limit the update to one area.

> Apply only safeguards for my existing maintenance tasks. Keep the same permissions, targets, schedule and notification destinations. List any other suggestions for later.

- **From [0.8.x](references/migration.md#083) with the same workspace** — Keep your files in place. Compare the saved maintenance tasks with the template, including how they handle deferred updates, reappearing files and empty selected `SKILL.md` files. You can update those rules without changing the schedule.
- **From [0.7.x](references/migration-0.8.md)** — Move the managed files, custom instructions, operating skills and affected tasks together. Use available controls to protect the affected changes and check safe resumption or rollback before restricting conflicting work. Apply independently safe differences without re-asking. If the ZIP changed first, resume from the last verified step.
- **If the assigned workspace changes later** — Follow the [same move procedure](references/migration-0.8.md) with your current version. Check both editable definitions and saved registrations before resuming work.

> Check what remains to move this dot from 0.7.x to 0.8.3. Show me which settings and tasks would change, what can keep running and how to roll back. Make no changes yet.

For skipped versions or earlier layouts, use the [bundled migration guide](references/migration.md#changes-by-version). You can read it directly from the ZIP even when the old skill catalog is unavailable.

## Inspection and verification

For the [read-only helpers and example commands](skills/dot-guidelines/references/computer-checks.md), use the latest stable release of Node.js 26.x or 24.x. The helpers use built-in modules. Pass the absolute managed directory itself with `--managed-root "$WORKSPACE_BASE/ai-dotfiles"` to each command.

- `inspect-computer.mjs` checks fixed managed locations and the runtime without reading private instruction contents.
- `check-skill-index.mjs` checks catalog structure and links. Use `--records` to check selected Git records, including duplicate JSON keys, without accessing upstream sources. Add `--direct <name>` for each selected standalone skill known to be edited in place. A missing record alone cannot establish that.
- `verify-skill-files.mjs` compares one complete tree to a reference. Use `--skill <name>` or `--plugin <name>` with `--against <absolute-package-tree>`. It needs no hash inventory. Bulk and manifest-only forms are unsupported.

The helpers return JSON. Exit codes are `0` for a completed check, `1` for a mismatch and `2` for an error or insufficient evidence. Read the individual findings. A valid INDEX in the wrong directory can pass. Check the path against the assignment separately. The [acceptance guide](https://github.com/peaceroad/ai-dotfiles/blob/main/evals/dot-toolkit/README.md) covers selection and continuity in the actual dot.

## Package from source

Check out the intended tag or commit. Confirm that `plugins/dot-toolkit/plugin.json` declares `0.8.3`. From the repository root, use the latest stable Node.js 26.x or 24.x, Git and Python 3. Choose a new output name in both commands if the ZIP already exists.

```sh
node evals/dot-toolkit/suite.mjs check
git -c core.autocrlf=false archive --format=zip --output=../dot-toolkit-0.8.3.zip HEAD:plugins/dot-toolkit
python -B evals/dot-toolkit/test_distribution_zip.py --verify-zip ../dot-toolkit-0.8.3.zip
```

The archive contains the committed files at `HEAD`, with `plugin.json`, `README.md`, `references/` and `skills/` at its root. Uncommitted edits are excluded. The final command checks the ZIP against the committed package and the verification manifest. Keep the reported commit and ZIP SHA-256 to distinguish builds with the same version. Distribute only a verified ZIP. Keep archives and private files outside the repository.

## Scope and background

Only `dot-guidelines` is specific to the ongoing main dot. Other agents can use relevant task or collaboration skills directly. Pass the task, constraints, intended destinations and needed skills. The recipient checks actual access and authority. Respect skill exclusions across packages, INDEX and backups.

The toolkit follows [Agent Plugins v1](https://agent-plugins.org/specification) and [Agent Skills](https://agentskills.io/specification). Its cloud layout and records are toolkit conventions. They do not change native discovery, account permissions or memory. Repository guides and [earlier release notes](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/dot-toolkit/history/README.md) may differ from the installed version. See [Getting started with your dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) and the [privacy and safety FAQ](https://help.openai.com/en/articles/20001529-dots-privacy-security-and-safety-faqs).

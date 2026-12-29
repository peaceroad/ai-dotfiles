# agent-design-tools

Use `agent-design-tools` to write a reusable prompt, review existing instructions, or design how an agent coordinates work. Tell the agent **where the instructions will run** and **what you want back**. Ask for findings, text you can paste, or changes to specific files.

[Choose a skill](#choose-a-skill) · [Try an example](#example-requests) · [Install or update](#installation-and-updates) · [Choose a Gemini product](#how-gemini-design-works) · [日本語の使い分けガイド](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/skill-creator-prompt-design-agent-workflow-design.md)

## Choose a skill

- **[prompt-design](skills/prompt-design/SKILL.md)** writes and reviews prompts, `AGENTS.md`, skill instructions, and tool descriptions. Use it to specify what evidence to trust, what to preserve, and what to return.
- **[agent-workflow-design](skills/agent-workflow-design/SKILL.md)** designs schedules, handoffs, retries, and recovery. It draws on `prompt-design` when the workflow also needs instructions for a worker.
- **[gemini-instruction-design](skills/gemini-instruction-design/SKILL.md)** writes and reviews instructions for Gemini, including reusable Skills and media prompts. It uses the shared prompt design method and selects guidance for the destination.

To create a Codex skill or change its structure, start with Codex’s built-in `skill-creator`. It is separate from this package. For a one-off task such as summarizing a report, ask for the summary directly.

## Example requests

In Codex, type `$` to select an available skill. Here are three ways to ask for help with a library’s document copy service.

### Write a prompt for a notification

> $prompt-design Write a reusable prompt for a model that turns an application for a copy of a library document into a short notice for the applicant. The model must return a single JSON object with just `id` (the application number as a string, including any leading zeros) and `message`. Use confirmed corrections and keep internal notes private. Give me just the prompt.

Try the prompt on a record with ID `0042`. Check that the number stays a string. If staff corrected a deadline, the notice should use the new date. If the applicant has already collected the copy, the notice can simply confirm delivery.

### Design the workflow behind the same notice

> $agent-workflow-design Design the library’s verification process. One branch lets us look up requests by receipt number at a specified time. Another sends the full result and forbids lookups. Some applications change while a check is running. Explain how to resume after a disconnect without creating duplicate requests. Do not submit or send anything.

A useful design says how each branch delivers results, how to match a result to the current application, and what to do while another request is pending. If you also need the notification prompt, ask for both in one request.

### Adapt an existing Gem

> $gemini-instruction-design Adapt our library’s Gem into a Gemini Apps Skill. Staff will supply one application record at a time. The Skill should draft a notice using confirmed corrections, leave out internal notes, and never send it. Give me the name, description, and instructions to paste into the editor. List any files I need to share separately.

Supply the Gem’s instructions and identify its resources. Keep individual records out of the shared Skill. If staff will draft in Gmail, ask for a [Workspace Studio Skill](#reuse-a-task-in-apps-or-workspace) and identify the Drive files they may use.

## Installation and updates

Install [the package](plugin.json) through a host that supports Agent Plugins v1. All three skills and their references ship together. The package requires no MCP server. The plugin supplies no connector for saving Skills, calling an API, or generating media. For local development with ai-dotfiles, see the [development guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-development.md).

For standalone use, install each complete skill directory under the host’s skill root. Keep companions together or discoverable through the host’s catalog.

- For prompt writing, install `prompt-design`.
- For workflow design, install `agent-workflow-design`. Include `prompt-design` when writing worker prompts.
- For Gemini instructions, install `gemini-instruction-design` and `prompt-design`. Add `agent-workflow-design` when designing triggers, delegation, waiting, retries, cancellation, or recovery.

These dependencies belong to the authoring environment. A Gemini Apps Skill you deliver should work with the resources available to its recipient.

Keep one active installation per skill name. Apply updates through the manager that owns that installation. Since version 0.4.0, `gemini-instruction-design` replaces `prompt-gemini-reference`. Update older invocations and replace the old installation through its manager.

## Model targeting

For Codex or OpenAI instructions with no established destination, `prompt-design` writes for **GPT-6.3 Astra**. A wording fix for a GPT-6.2 Sol worker keeps Sol as the target. A Gemini prompt still targets Gemini when you write it in Codex. If the same prompt serves multiple models, keep the requirements of each one.

The host sets the model and reasoning effort for each run. `agent-workflow-design` has no default worker model. It preserves assigned or inherited settings. If choosing workers is part of the task, weigh capabilities, difficulty, latency, and cost against the [runtime’s assignment options](skills/agent-workflow-design/references/loop-patterns-and-control.md#parallel-work-and-resource-control).

For a migration, try the existing prompt first. Narrow broad style rules one at a time and compare on the same inputs with the reasoning settings you use in production. Preserve required output formats, tests, and design constraints. See the notes for [GPT-6.3 Astra](skills/prompt-design/references/openai-gpt-6.3-astra-prompt-design.md) and [GPT-6.2 Sol](skills/prompt-design/references/openai-gpt-6.2-sol-prompt-design.md).

For long jobs, describe how to verify the result, which methods can change, and which operations need approval. Distinguish work that can [continue within a turn](skills/agent-workflow-design/references/loop-patterns-and-control.md#sustained-work-within-a-turn) from a recurring schedule. Check [Responses API limits](skills/prompt-design/references/openai-tools-and-runtime.md#persistent-reasoning-in-responses) before combining persistent reasoning with other features. An expired deadline alone cannot tell you whether a tool stopped.

## How Gemini design works

For a text prompt, describe the job and the result you need. When a product feature affects the answer, name the product and the artifact. General model guidance covers Gemini Carbon, Neon, Hydrogen, and Helium. Argon is outside the maintained scope.

### Reuse a task in Apps or Workspace

- **[Gemini Apps](skills/gemini-instruction-design/references/apps-skills.md)** accepts editor text or a single Skill package. For an [existing Gem](skills/gemini-instruction-design/references/apps-skills.md#adapt-an-existing-gem), compare any converted Skill with the original files and tools. A Labs Gem made with Opal needs a separate redesign.
- **[Workspace Studio](skills/gemini-instruction-design/references/workspace-agents.md)** uses Drive links in Skill instructions. For the library example, link the terminology guide and check that staff can open it. Before another branch copies the Skill, review any addresses and referenced flows that will travel with it.

If staff request drafts by hand, leave scheduling out. For a weekly report, specify who runs it and which files they may read. A mini is a specialized agent, a routine starts work on a schedule or event, and a flow defines fixed steps. Check which features the account supports. When designing the automation, explain who approves the report and how to stop an active job or disable future runs.

### Choose the right command or API

- **[Gemini CLI](skills/gemini-instruction-design/references/cli-instructions.md)** (`gemini`) reads project context such as `GEMINI.md`. Ask for a project rule or a Skill that loads for a particular task.
- **[Antigravity App, CLI, or IDE](skills/gemini-instruction-design/references/antigravity-instructions.md)** has its own Rules, Skill discovery, and [model controls](skills/gemini-instruction-design/references/antigravity-instructions.md#respect-model-and-continuation-controls). When moving a file reference, say whether the agent needs a path or the file’s contents.
- **[Gemini API](skills/gemini-instruction-design/references/api-instructions.md)** guidance also covers the `gemini-api` command, [managed agents](skills/gemini-instruction-design/references/api-instructions.md#managed-antigravity-agents), Live sessions, and Decisions. For a managed agent, check which files the running environment actually mounted. For Interactions, distinguish [asking a follow-up question](skills/gemini-instruction-design/references/api-instructions.md#start-a-new-turn) from [continuing one long answer](skills/gemini-instruction-design/references/api-instructions.md#continue-a-single-response).

### Analyze a source or write a media prompt

For [multimodal inputs](skills/gemini-instruction-design/references/multimodal-inputs.md), say what the answer must establish. A transcript can tell you what someone said. To check whether a warning appeared on screen, the model needs the relevant frames.

For a [Nano Banana 3 edit](skills/gemini-instruction-design/references/image-prompts.md), identify the base image, references, and what may change. Specify any mask, transparency, layer, SVG, or upscaling requirements. If you need an Apps Skill that writes these prompts, the agent combines the Apps and image guides.

For [Omni 1.2 Flash or a specified Cloud Veo model](skills/gemini-instruction-design/references/video-prompts.md), say whether you want a new clip, an edit, or an extension. For an Omni extension with dialogue, say whether you’re uploading a file or continuing from a stored generation. That distinction affects what speech you can add.

## Design sources

The skills use bundled guidance for routine work. Check the current product documentation for migrations, feature combinations, and limits.

- OpenAI’s [GPT-6.3 guide](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.3-astra#prompting-best-practices) and [GPT-6.2 Sol model page](https://developers.openai.com/api/docs/models/gpt-6.2-sol) inform the migration checks.
- For [skill discovery](skills/prompt-design/references/skill-description-review.md), check which metadata the client exposes. [Codex CLI](https://learn.chatgpt.com/docs/build-skills#skill-descriptions-in-codex-cli) and [Claude Code](https://code.claude.com/docs/en/skills) differ here.
- Google’s guides for [Carbon](https://aistudio.google.com/learn/gemini-4-carbon-developer-guide), [Neon](https://aistudio.google.com/docs/whats-new-gemini-4-neon), [Hydrogen](https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen), and [Helium](https://aistudio.google.com/docs/whats-new-gemini-helium) inform the Gemini references. See the [Argon migration notice](https://aistudio.google.com/docs/whats-new-gemini-4-argon) for older deployments.
- The [workflow improvement notes](skills/agent-workflow-design/references/agent-improvement-and-rsi.md) draw on [OpenAI’s research workflows](https://openai.com/index/research-acceleration-view-inside-openai/), [agent evaluation](https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop), [development with Codex](https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex), [Warp’s use of feedback](https://claude.com/blog/how-warp-builds-self-improving-agents-on-claude), and [Anthropic’s harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps).

## Design and evaluation records

These Japanese notes describe what was checked and which version was used.

- The [GPT-6.3 review](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gpt-6.3-design-review.md) covers passenger notices, interruptions during verification, and waiting. In the color proofing exercise, the revised procedure explained when to use a result included in a notification. Workers following either version chose the correct action in all four scenarios.
- The [prompt design guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/README.md) links to a [GPT-6.2 comparison](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gpt-6.2-design-review.md#スキル有無による下流比較) that shows how a prompt can change the meaning of an ambiguous quantity.
- The [workflow design guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-workflow-design/README.md#共用pcの空き枠に応じた切り替え) explains how to replay a queue test on a simulated shared PC. With and without the skill, workers adjusted the schedule to the available capacity and passed all four runs in each group.
- The [Gemini review](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gemini-instruction-review.md) explains the changes based on Google’s documentation and [paired Codex trials](https://github.com/peaceroad/ai-dotfiles/blob/main/evals/agent-design-tools/gemini-instruction-design/december-surface-checks.md). Earlier checks covered [runtime and media cases](https://github.com/peaceroad/ai-dotfiles/blob/main/evals/agent-design-tools/gemini-instruction-design/runtime-and-media-checks.md), [Workspace tasks](https://github.com/peaceroad/ai-dotfiles/blob/main/evals/agent-design-tools/gemini-instruction-design/workspace-forward-checks.json), [Neon](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gemini-4-neon-review.md), and the [Gemini 4 redesign](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/history/gemini-4-rewrite.md). Import, automatic selection, sharing, and execution in Gemini products remain untested.

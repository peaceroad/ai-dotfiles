# agent-design-tools

Use `agent-design-tools` to write prompts, review instructions, or plan how an agent will work with people and tools. Say what you want back, whether that’s a review, text you can paste, or changes to specific files. You can design a task without running it.

[Choose a skill](#choose-a-skill) · [Try an example](#example-requests) · [Install or update](#installation-and-updates) · [日本語で使い分けを読む](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/skill-creator-prompt-design-agent-workflow-design.md)

## Choose a skill

- **[prompt-design](skills/prompt-design/SKILL.md)** writes and reviews prompts, `AGENTS.md`, skill instructions, and tool descriptions. Use it to decide what evidence the model should trust, which requirements it must preserve, and what it should return.
- **[agent-workflow-design](skills/agent-workflow-design/SKILL.md)** designs the steps around a task. Use it to plan schedules, handoffs, retries, and recovery after interruptions. It uses `prompt-design` when you also need instructions for the people or agents doing the work.
- **[gemini-instruction-design](skills/gemini-instruction-design/SKILL.md)** adapts instructions for Gemini Apps, Workspace, Gemini CLI, Antigravity, and the Gemini API. Start here for product-specific instructions or prompts for images and video.

To create a Codex skill or change its structure, start with Codex’s built-in `skill-creator`. It is separate from the three skills in this package. Use `prompt-design` for the wording and add workflow design if the skill must coordinate work.

## Example requests

In Codex, you can name a skill with `$`. Include your current instructions, a sample input, or an example of what went wrong when you have one.

### Write a prompt for a notification

> $prompt-design Write a reusable prompt for a model that turns a library record into a short notice for the applicant. The model must return a single JSON object with just `id` (the application number as a string, including any leading zeros) and `message`. Use confirmed corrections and keep internal notes private. Give me just the prompt.

Test the prompt on both a completed application and one that needs a correction. An applicant who has already collected a copy may need only confirmation. Someone correcting a form needs to know which field to change, where, and by when. If the record omits the deadline, check that the notice avoids claiming the library has yet to set one.

### Design the workflow behind the same notice

> $agent-workflow-design Design the library’s verification process. One branch lets us look up requests by receipt number at a specified time. Another sends the full result and forbids lookups. Some applications change while a check is running. Explain how to resume after a disconnect without creating duplicate requests. Do not submit or send anything.

A useful design says how each branch delivers results, how to match a result to the current application, and what to do while another request is pending. If you also need the notification prompt, ask for both in one request.

### Adapt an existing Gem

> $gemini-instruction-design Turn our press-briefing Gem into a Gemini Apps Skill for two editors. Give me the text to paste into the editor and list the source files and access each editor will need.

Attach the Gem instructions and identify the resources it uses. Importing or sharing the resulting Skill is a separate step in the destination product.

## Installation and updates

Install [the package](plugin.json) through a host that supports Agent Plugins v1. All three skills and their references ship together. No MCP server or separate service is required. For local development with ai-dotfiles, see the [development guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-development.md).

For a standalone installation, place the complete skill directories under the host’s skill root. Keep companion skills together or make them discoverable through the host’s catalog.

- For prompt writing alone, install `prompt-design`.
- For a workflow that includes worker prompts, install `agent-workflow-design` and `prompt-design`.
- For Gemini, install `gemini-instruction-design` and `prompt-design`. Include `agent-workflow-design` for delegation, scheduling, waiting, or recovery.

Keep one active installation per skill name. Apply updates through the manager that owns that installation. Since version 0.4.0, `gemini-instruction-design` replaces `prompt-gemini-reference`. Update older invocations and replace the old installation through its manager.

## Model targeting

When you ask for Codex or OpenAI instructions and the target model is unspecified, `prompt-design` writes for **GPT-6.3 Astra**. If a worker already runs GPT-6.2 Sol, a wording fix keeps Sol as the target. Asking to migrate that worker’s instructions to GPT-6.3 Astra changes the target. Shared prompts must still serve every intended model.

The host sets the model and reasoning effort for each run. `agent-workflow-design` has no default worker model. It preserves assigned or inherited settings. If choosing workers is part of the task, weigh capabilities, difficulty, latency, and cost against the [runtime’s assignment options](skills/agent-workflow-design/references/loop-patterns-and-control.md#parallel-work-and-resource-control).

For a migration, try the existing prompt first. Narrow broad style rules one at a time and compare on the same inputs with the reasoning settings you use in production. Preserve required output formats, tests, and design constraints. See the notes for [GPT-6.3 Astra](skills/prompt-design/references/openai-gpt-6.3-astra-prompt-design.md), [GPT-6.2 Astra and Sol](skills/prompt-design/references/openai-gpt-6.2-prompt-design.md), and [GPT-6 Astra](skills/prompt-design/references/openai-gpt-6-astra-prompt-design.md).

For long jobs, describe how to verify the result, which methods can change, and which operations need approval. Distinguish work that can [continue within a turn](skills/agent-workflow-design/references/loop-patterns-and-control.md#sustained-work-within-a-turn) from a recurring schedule. Check [Responses API limits](skills/prompt-design/references/openai-tools-and-runtime.md#persistent-reasoning-in-responses) before combining persistent reasoning with other features. An expired deadline alone cannot tell you whether a tool stopped.

## How Gemini design works

For a plain text prompt, the shared method usually suffices. For product-specific work, tell the agent where the instructions will run.

- For **[Gemini Apps](skills/gemini-instruction-design/references/apps-skills.md#adapt-an-existing-gem)**, ask for text to paste into the editor or a package to import. Adapting a Labs Gem built in Opal requires rebuilding its workflow.
- For **[Workspace and minis](skills/gemini-instruction-design/references/workspace-agents.md)**, specify whether you need a reusable Skill, standing instructions, a routine, or a flow. For a weekly recap, say whose Drive files the agent may read, who approves the result, and how to stop the current task or future runs. Mini availability depends on the account and rollout.
- **[Gemini CLI](skills/gemini-instruction-design/references/cli-instructions.md) and [Antigravity](skills/gemini-instruction-design/references/antigravity-instructions.md#respect-model-and-continuation-controls)** use different project instructions and controls. Name the client when asking for Rules or Skills. Antigravity model and thinking settings depend on the client and plan.
- **[Gemini API](skills/gemini-instruction-design/references/api-instructions.md)** requests can include tool choice, state, and [multimodal inputs](skills/gemini-instruction-design/references/multimodal-inputs.md). For a chart in a long report, ask for both the prompt and the page selection.

The general model guidance covers Gemini 4 Carbon, Neon, and Hydrogen. Argon is outside the maintained scope.

The [image guide](skills/gemini-instruction-design/references/image-prompts.md) covers Nano Banana 3, including masks, transparency, raster layers, editable SVG, and upscaling. The [video guide](skills/gemini-instruction-design/references/video-prompts.md) starts with Omni 1.2 Flash and covers Cloud Veo on request. For an Apps Skill that writes image prompts, combine the Apps and image guides. Check what the destination account and client support before deployment.

## Design sources

The skills use bundled guidance for routine work. Check the current product documentation for migrations, feature combinations, and limits.

- OpenAI’s [GPT-6.3 guide](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.3-astra#prompting-best-practices), [GPT-6.2 guide](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.2-astra#prompting-best-practices), [Codex examples](https://learn.chatgpt.com/guides/prompting-gpt-6-2-astra), and [earlier Astra guidance](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra) inform the migration checks.
- Google’s guides for [Carbon](https://aistudio.google.com/learn/gemini-4-carbon-developer-guide), [Neon](https://aistudio.google.com/docs/whats-new-gemini-4-neon), [Hydrogen](https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen), and [migration from Argon](https://aistudio.google.com/docs/whats-new-gemini-4-argon) inform the Gemini references.
- The [workflow improvement notes](skills/agent-workflow-design/references/agent-improvement-and-rsi.md) draw on [OpenAI’s research workflows](https://openai.com/index/research-acceleration-view-inside-openai/), [agent evaluation](https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop), [development with Codex](https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex), [Warp’s use of feedback](https://claude.com/blog/how-warp-builds-self-improving-agents-on-claude), and [Anthropic’s harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps).

## Design and evaluation records

These Japanese notes separate what the generated instructions said from what another worker actually did with them.

- The [GPT-6.3 review](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gpt-6.3-design-review.md) covers passenger notices, interruptions during verification, and waiting. In the color proofing exercise, the revised procedure explained when to use a result included in a notification. Workers following either version chose the correct action in all four scenarios.
- The [prompt design guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/README.md) links to a [GPT-6.2 comparison](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gpt-6.2-design-review.md#スキル有無による下流比較) that shows how a prompt can change the meaning of an ambiguous quantity.
- The [workflow design guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-workflow-design/README.md#共用pcの空き枠に応じた切り替え) explains how to replay a queue test on a simulated shared PC. With and without the skill, workers adjusted the schedule to the available capacity and passed all four runs in each group.
- The [Gemini review](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gemini-instruction-review.md), [Neon checks](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gemini-4-neon-review.md), and [earlier Gemini 4 work](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/history/gemini-4-rewrite.md) cover skill selection and tests of generated instructions in Codex.
- The [Workspace cases](https://github.com/peaceroad/ai-dotfiles/blob/main/evals/agent-design-tools/gemini-instruction-design/workspace-forward-checks.json) show how a manual writing Skill and a recurring team mini differ in their access, approval, and stopping conditions.

These checks did not test import, automatic selection, sharing, or execution in live Gemini products.

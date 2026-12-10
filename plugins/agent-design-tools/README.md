# agent-design-tools

Use this plugin to write instructions an agent can follow or to design how an agent will carry out a recurring job. It bundles three skills in an [Agent Plugins v1 package](plugin.json).

## Choose a skill

- **[prompt-design](skills/prompt-design/SKILL.md)** writes and reviews prompts, `AGENTS.md`, skill instructions, and tool descriptions. Choose it when the work depends on what the model should understand, preserve, or return.
- **[agent-workflow-design](skills/agent-workflow-design/SKILL.md)** designs how work starts, who does it, when to wait, how to resume, and what counts as done. Choose it when those decisions affect the outcome. It uses `prompt-design` if the workflow also needs instructions for a worker.
- **[gemini-instruction-design](skills/gemini-instruction-design/SKILL.md)** writes instructions for Gemini Apps, Workspace Skills and minis, Gemini CLI, Antigravity, and the API, including prompts for images and video. Start here for Gemini work that needs product-specific instructions. It uses `prompt-design` and adds `agent-workflow-design` when the task involves scheduling, delegation, or recovery.

For a new Codex skill or a change to its structure, start with Codex’s separately provided `skill-creator` and use `prompt-design` for the instructions.

## Example requests

- “Rewrite this system prompt so that a missing record and a negative finding produce distinct results. Preserve the JSON output format.”
- “Design a weekly documentation check that can resume after an interruption without publishing the same update twice.”
- “Turn our press-briefing Gem into a Gemini Apps Skill that two editors can share. Give me the text to paste into the editor and tell me which source files they need.”
- “Design a Workspace mini's weekly project recap using our shared Drive sources. Separate the reusable skill from the routine, and explain how to review and stop its work.”

Include the existing instructions or an example of the problem when you have one. Say whether you want findings, revised text, or files. In Codex you can also name a skill explicitly, for example `$prompt-design`.

## Model targeting

If you ask Codex to “write a prompt” or “write instructions for a skill” and the destination is unspecified, `prompt-design` designs for **GPT-6.2 Astra**. A model established by the request, conversation, or existing deployment takes precedence. A migration uses the requested destination. Shared instructions must work for all their intended models.

GPT-6.2 Sol uses the same family guide, with observations specific to Astra identified separately. Choose GPT-6 Astra when maintaining instructions for that earlier model. This choice determines which design guidance the author uses. The host controls which model actually runs. [GPT-6.2 family notes](skills/prompt-design/references/openai-gpt-6.2-prompt-design.md) · [GPT-6 Astra notes](skills/prompt-design/references/openai-gpt-6-astra-prompt-design.md)

`agent-workflow-design` has no default worker model. It preserves assigned models and starts from configured or inherited settings. When choosing a model is part of the task and the runtime allows it, it weighs the subtask’s difficulty, required capabilities, latency, and cost. Both Astra and Sol can be considered where available. [Worker assignment guidance](skills/agent-workflow-design/references/loop-patterns-and-control.md#parallel-work-and-resource-control)

## How Gemini design works

Name the product and the artifact you want the agent to return. For a plain text prompt, the shared design method usually suffices.

- **Gemini Apps.** Ask for text to paste into the skill editor or a package to import. When adapting a Gem, include its instructions and identify the files, tools, and sharing arrangements the new skill needs. A Gem made by Labs (Opal) needs its workflow rebuilt. [Apps Skills and Gem migration](skills/gemini-instruction-design/references/apps-skills.md#adapt-an-existing-gem)
- **Workspace and minis.** Specify whether you need a Workspace Skill, standing agent instructions, or a recurring job. The guide separates Skills, routines, and flows; checks the agent's identity, resources, and supported actions; and uses Workspace's approval and task controls. Mini availability depends on the account and rollout. [Workspace agent guidance](skills/gemini-instruction-design/references/workspace-agents.md)
- **Gemini CLI and Antigravity.** Specify the client when requesting project instructions, Rules, or Skills. Antigravity model and thinking settings depend on the client and plan. [Gemini CLI instructions](skills/gemini-instruction-design/references/cli-instructions.md) · [Antigravity controls](skills/gemini-instruction-design/references/antigravity-instructions.md#respect-model-and-continuation-controls)
- **Gemini API.** Specify the API when tool selection, state, or file processing matters. For example, a request to read a chart from a long report can include both the prompt and the page-selection settings. [API instructions](skills/gemini-instruction-design/references/api-instructions.md) · [Multimodal inputs](skills/gemini-instruction-design/references/multimodal-inputs.md)

The general-purpose guidance targets **Gemini 4 Carbon, Neon, and Hydrogen**. Argon is outside the maintained skill scope. The image guide targets **Nano Banana 3**. It distinguishes ordinary edits, masks, transparent assets, raster layers, editable layered SVG, and upscaling, with controls checked for the selected product. For video, the guide starts with Omni 1.2 Flash and covers Cloud Veo when explicitly selected. An Apps Skill that writes image prompts uses both the Apps and image guidance. Importing a skill or generating media requires access to the destination product. [Image prompts](skills/gemini-instruction-design/references/image-prompts.md) · [Video prompts](skills/gemini-instruction-design/references/video-prompts.md)

## Installation and updates

Install `agent-design-tools` through a host that supports Agent Plugins v1 to get all three skills and their references. The package requires no MCP server or separate service configuration. For a source managed with ai-dotfiles, follow the [development guide](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-development.md).

For a standalone installation, place each complete skill directory under the host’s skill root. Gemini design requires `prompt-design`. Add `agent-workflow-design` when designing delegation, waiting, retries, or recovery. Install companions as siblings or make them discoverable through the host’s skill catalog. Keep one active installation per skill name and use its manager to apply updates.

## Design sources

For ordinary work, each skill selects its bundled references. For a migration, a request for current guidance, or a consequential question about a product capability, verify the guidance for the intended model and product.

- OpenAI’s prompting guides inform the model-specific advice on writing, preserving requirements, and completing delegated work. [GPT-6.2 prompting guide](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.2-astra#prompting-best-practices) · [Prompting in Codex](https://learn.chatgpt.com/guides/prompting-gpt-6-2-astra) · [Rethinking skills and prompts for GPT-6 Astra](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra)
- Google’s developer guides inform the Gemini references on model selection, migration, and API settings. Each bundled reference lists the sources for its product or medium. [Carbon](https://aistudio.google.com/learn/gemini-4-carbon-developer-guide) · [Neon](https://aistudio.google.com/docs/whats-new-gemini-4-neon) · [Hydrogen](https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen). For background on the excluded model, see [Argon deprecation and migration](https://aistudio.google.com/docs/whats-new-gemini-4-argon).
- The [workflow improvement reference](skills/agent-workflow-design/references/agent-improvement-and-rsi.md) draws on published examples of evaluation, human review, and changes informed by execution evidence. [OpenAI research acceleration](https://openai.com/index/research-acceleration-view-inside-openai/) · [Agent Improvement Loop](https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop) · [Iterating Development Workflows with Codex](https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex) · [Warp’s use of feedback](https://claude.com/blog/how-warp-builds-self-improving-agents-on-claude) · [Anthropic’s harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps)

## Design and evaluation records

The Japanese evaluation records describe the tasks, observed results, and limits of each check.

The [Gemini whole-skill review](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gemini-instruction-review.md) explains the retained architecture, corrected product contracts, catalog-limited selection check, and execution of a generated image-prompt Skill in Codex.

- **Prompt design.** GPT-6.2 Astra generated prompts with and without the skill, then separate Astra runs used those prompts on the same tasks. The sheet-labeling task exposed a difference in how prompts handled an ambiguous quantity. Both conditions preserved supplied identifiers and publication requirements. [Downstream comparison](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gpt-6.2-design-review.md#スキル有無による下流比較) · [Earlier evaluations](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/README.md)
- **Workflow design.** A shared-PC regression exercised scheduling with unknown spare capacity and with two guaranteed slots. Procedures generated with the skill passed all four runs, as did procedures generated without it. [Cases, results, and replay instructions](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/agent-workflow-design/README.md#共用pcの空き枠に応じた切り替え)
- **Gemini instruction design.** Checks covered choosing among the three skills, adapting a Gem, separating Antigravity Rules from model settings, and writing file-processing and tool-selection instructions. A separate Codex run used the generated Apps Skill instructions on two press briefings. Live Gemini Apps import, sharing, and automatic selection remain unverified. [Gemini review and regression records](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/gemini-4-neon-review.md) · [Earlier Gemini 4 review](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/history/gemini-4-rewrite.md)
- **Workspace and minis.** Two authoring trials covered a manual writing Skill and a recurring team mini. The designs separated data access, Skills libraries, approval, and stopping tasks from stopping future runs. Live Workspace deployment and execution remain unverified. [Inputs, response excerpts, and judgments](https://github.com/peaceroad/ai-dotfiles/blob/main/evals/agent-design-tools/gemini-instruction-design/workspace-forward-checks.json)

For more examples, see [how the design skills work together](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/prompt-design/skill-creator-prompt-design-agent-workflow-design.md).

**Upgrading from `prompt-gemini-reference`?** The skill has been named `gemini-instruction-design` since 0.4.0. Update invocations that use the old name and replace the old installation through its manager.

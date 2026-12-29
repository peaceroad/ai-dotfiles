---
name: gemini-instruction-design
description: "Use when writing or reviewing Gemini prompts, Gemini API instructions, Apps or Workspace Skills, or instructions for minis, Gemini CLI or Antigravity. Includes adapting Gems and designing Nano Banana 3 or Omni prompts. Skip general product questions, ordinary task execution and media generation itself."
---

# Gemini Instruction Design

Write or review instructions for the Gemini product that will use them. Preserve the chosen model and deployment unless the user asks to change them. General text guidance covers Carbon, Neon, Hydrogen and Helium. Check the specific model and operation for media, live sessions and managed agents.

## Load the design method

Read [prompt-design](../prompt-design/SKILL.md) once for the shared method and applicable references. This skill supplies the Gemini guidance. For Gemini-only prompts, skip the OpenAI model notes even when writing in Codex. Follow the shared targeting rules for migrations and instructions used by multiple models.

When designing schedules, event triggers, delegation, waiting, retries, cancellation or recovery, also read `agent-workflow-design/SKILL.md` and its relevant references. A prompt used by an existing schedule, a completion criterion or the choice of Antigravity alone does not require workflow design.

Resolve companions yourself from sibling directories or the installed skill catalog. If one is unavailable, report the gap and complete independent work. Keep these authoring dependencies out of generated Gemini instructions.

## Load task-specific knowledge

Infer the artifact and product from context. Read each applicable reference completely. Ordinary text prompts need only the shared method unless a product capability affects the result.

| Reference | When to use it |
| --- | --- |
| [Gemini Apps Skills](references/apps-skills.md) | Skill selection, resources, sharing, adapting Gems and the personal Apps agent chat |
| [Gemini in Workspace](references/workspace-agents.md) | Skills, minis, agent identity, routines, flows, approvals and task lifecycle. Add Apps guidance when adapting an Apps artifact or targeting both products. |
| [Gemini CLI](references/cli-instructions.md) (`gemini`) | Project context and on-demand skills |
| [Antigravity App, CLI and IDE](references/antigravity-instructions.md) | Rules, Skills and client controls |
| [Gemini API](references/api-instructions.md) | System instructions, tools, schemas, settings, state and migration. Includes `gemini-api`, managed Antigravity agents, Live APIs and Decisions. |
| [Multimodal inputs](references/multimodal-inputs.md) | Extracting or interpreting evidence from images, documents, audio and video. Include it for PDF or video processing defaults and Transcribe. |
| [Image prompts](references/image-prompts.md) | Nano Banana 3 creation, editing, segmentation and reference roles |
| [Video prompts](references/video-prompts.md) | Creation, editing, interpolation and extension |

Combine references for mixed work. An Apps Skill that writes image prompts needs Apps and image guidance. A visual reference alone does not require input-analysis guidance. Check that the product exposes the requested operation and use that operation's input rules even when the general API accepts more fields.

## Produce the artifact

For a review, lead with findings and their impact. For authoring, return the requested prompt or files. Keep any necessary asset roles and setup notes separate. When an operation accepts no prompt, give the input mapping and settings. Make generated skill dependencies resolvable in their destination. Naming settings, files or tools in prose cannot configure them.

Use bundled guidance for ordinary design. Verify official sources for migrations, explicit latest-guidance requests, or consequential uncertain capabilities, settings, and limits; reuse sufficient current evidence. Finish independent work when verification is unavailable and identify the unresolved condition.

This skill supplies no connector. Instruction authoring does not save a Skill, generate media, or change a deployment. When execution is also requested, use available tools for the selected surface without substituting another provider. Report prepared artifacts and observed execution results distinctly.

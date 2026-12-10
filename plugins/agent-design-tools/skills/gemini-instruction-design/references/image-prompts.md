# Nano Banana 3 image prompts

Use for new-image and image-editing instructions. Inspect supplied images when available before describing them; otherwise use the user's descriptions or explicit asset placeholders. An attachment used as a visual reference does not by itself require the input-analysis reference.

## Select the operation and reference roles

Distinguish a new composition using references from an edit of a base image. Identify each input as the base, subject/product reference, style reference, composition/pose reference, or element to insert. Say which properties transfer: a layout reference need not transfer its text, identity, or colors.

Describe purpose, subject, setting, composition, lighting, materials, and style only where they affect the intended result. Organize detailed briefs; use compatible creative detail for open briefs. Preserve fixed names, identities, copy, and scene requirements. Do not force every prompt into a fixed template.

Use stable names for recurring characters or objects. Distinguish separate image variants from a contact sheet. For diagrams or factual illustrations, supply the relationships, labels, and grounded data; an attractive rendering does not establish correct facts or quantitative proportions.

## Target model and surface

This guide targets Nano Banana 3 (`gemini-nano-banana-3`) for image generation and editing. Use the requested surface and its supported controls.

Nano Banana 3 supports native alpha transparency, object cutouts, raster layer decomposition, editable layered SVG, and hard mask editing. Its thinking settings are `minimal`, `medium` (default), and `high`; use supported controls when tuning is in scope, not Gemini 4 text-model settings. Simple drafts need not use `high`; dense typography and aligned layers can benefit from it.

The API model list does not prove availability in Apps or an agent's image tool. Establish the surface's actual options before promising a model selection, reference capacity, or generation control.

## Text, edits, and iteration

For lettering, supply exact wording and language; specify capitalization, line breaks, location, hierarchy, and typography when significant. Use HEX colors, named fonts, or typeface specimens for brand requirements, then verify the result rather than promising exact font or color reproduction. Distinguish final copy from copy the user wants developed. Localization changes the specified language and regional details while preserving the requested design; the language of the prompt need not match the lettering language.

For edits, state the change and the preservation conditions that matter. Leave requested changes possible: relighting must be able to alter shadows, and restyling must be able to alter texture. An inserted element should match perspective, scale, lighting, and contact shadows when blending is intended. Use “keep everything else” only when that reflects the actual scope.

For example, “Replace the package label with the supplied Japanese copy; preserve package geometry and camera angle; adjust lettering layout to fit” permits the needed text-layout change. Requiring every pixel to remain identical would contradict the edit.

Track which version is being edited and carry forward relevant constraints. Use focused follow-ups; group related edits when they must work together. Branch variants from an approved master instead of accumulating long correction chains, and upscale the accepted result last. If edits drift, return to that master or original references. For API conversations, preserve the returned history and thought signatures with `generateContent`, or use `previous_interaction_id` with Interactions; an image re-upload alone does not preserve the conversation state.

## Match the operation to its controls

Use the following distinctions when the requested output needs them. Configure the selected surface separately from writing its prompt. Apps supports prompt-based transparency and object selection in its editor; that does not establish that every API operation or setting is exposed there.

- **Localized edits:** Identify the target by position, reference number, or visual annotation. Explain what colored marks mean and request their removal from the result. Use a prompt or sketch for flexible changes; use a hard mask when surrounding pixels must be preserved. The API requires a same-size binary PNG mask: white edits, black preserves. Distinguish the base image, mask, and inserted subject reference. Include the old object's shadow/reflection in the editable region when removing it; do not expand into protected content without resolving that conflict. Hard mask edits are limited to 2K-class inputs; use a separate upscale for larger delivery and verify current size limits for the chosen API.
- **Transparent assets and cutouts:** Specify the isolated subject, edge treatment, interior gaps, and whether hidden parts should be reconstructed. Choose no shadow or a soft, partially transparent shadow deliberately. Request native transparency using the available background control and PNG output. Avoid checkerboard or solid-background cues. Inspect actual alpha values and edges on a contrasting background; an RGBA file can still be fully opaque.
- **Raster layer decomposition:** Name each layer, its order, and any hidden areas to reconstruct. Preserve the source canvas, positions, and scale instead of recentering cutouts. Keep the background layer opaque and foreground layers transparent: leave the API background setting automatic/unset rather than forcing every layer transparent. Inspect alignment by recompositing the layers. The inpainted background is regenerated; decomposition alone does not guarantee unchanged source pixels.
- **Editable layered SVG:** Request separate background, movable objects, and live text; quote each text block with its role. Use the dedicated SVG mode where available. Layered SVG can contain raster imagery and is not necessarily an all-vector trace. Raster decomposition does not produce editable text. Verify current mode constraints before promising follow-up edits or upscaling; the API's SVG mode is single-turn and its embedded raster layers cap at 2K.
- **High-resolution delivery:** Distinguish native 1K/2K generation from upscaling to 4K/8K. Use the upscale operation to enlarge an accepted image without asking for a new composition. Direct Interactions upsampling accepts images or prior interaction state without user text or an explicit `aspect_ratio`; either addition is rejected. Follow the selected API's promptless-input contract rather than sending a new editing prompt. Check input-size requirements before direct 8K upscaling; a smaller source can need an intermediate 2K step. Choose a predictable aspect ratio for a new composition, while preserving the existing frame on a small in-place edit.

Treat exact pixels, aspect ratio, alpha transparency, format, and count as output requirements to implement with supported controls or an authorized processing step. Writing “4K” or drawing a checkerboard is not proof of file properties. Do not invent a universal negative-prompt field or copy another provider's image controls.

## Deliver and review

Return the prompt and attachment-role mapping, with setup requirements separate. For prompt-only work, check intent, compatible constraints, and consequential capability assumptions. When generation is also authorized and accessible, inspect the actual result for identity, geometry, lettering, composition, factual content, count, and requested file properties. Search grounding can help supply current facts or visual references, but generated numbers and labels still need checking. Distinguish reviewed wording from verified image quality.

## Sources and refresh conditions

Recheck for a model change, reference limits, repeated editing, output controls, or target-surface availability.

- [Nano Banana 3 model](https://aistudio.google.com/docs/models/gemini-nano-banana-3): model identity, thinking levels, and supported operations.
- [Nano Banana generation and editing](https://aistudio.google.com/docs/image-generation): Gemini API controls, masks, alpha, layers, state, and output limits; verify the request fields for the chosen API.
- [Nano Banana 3 prompting guide](https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana?hl=en): operation-specific briefs, reference roles, brand control, and iteration.
- [Cloud image best practices](https://docs.cloud.google.com/gemini/platform/models/capabilities/gemini-image-generation-best-practices): Cloud-specific settings and production workflows; do not assume Cloud delivery options exist in the developer API or Apps.
- [DeepMind image prompt guide](https://deepmind.google/models/nano-banana/prompt-guide/): supplementary visual vocabulary, not proof of API availability.
- [Apps image generation and editing](https://support.google.com/gemini/answer/14286560): verify Apps-specific capabilities when that is the target.

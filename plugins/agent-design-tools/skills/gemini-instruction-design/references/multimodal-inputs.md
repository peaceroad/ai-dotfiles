# Multimodal input instructions

Use when the deliverable instructs Gemini to extract, compare, summarize, or interpret supplied images, documents, audio, or video. Input understanding is separate from media generation: accepting an image or video does not imply producing one. Add API guidance only when the integration or model controls affect the design.

## Define the evidence and the answer

Name the question and relevant evidence rather than requiring exhaustive description of every attachment. For extraction, define fields and how to represent unreadable, absent, and not-applicable values. For interpretation, separate observations from inference. Require source labels, page locations, or timestamps when the result must be traceable.

For audio/video, identify whether the question depends on speech, other sounds, visible action, on-screen text, or their relationship. A transcript cannot prove a visual event; a still image cannot establish motion or speech. If only excerpts or sampled frames are supplied, limit completeness claims accordingly.

## Preserve input relationships

Assign stable labels to multiple sources and connect questions to the intended inputs. Keep related text and media together when their interleaving matters. Distinguish governing instructions from source evidence; choose input order for the task rather than imposing one universal layout.

A local path or label does not supply the asset to Gemini. Establish how the selected surface receives it. For comparisons, identify whether images show different objects, stages of one process, or alternative versions; otherwise an apparent change may be misattributed.

The Gemini 4 API in Google AI Studio and Gemini Enterprise Agent Platform accepts supported Office and OpenDocument files natively. Check the format and transport for the selected surface, including files returned by tools. Gemini Apps has its own attachment rules. Preserve sheet, page, and source labels if conversion is needed.

For example, a scanned invoice extraction instruction can request the amount and page location, with an unreadable marker for an obscured digit. It should not infer a plausible digit merely to complete a numeric schema. For video-to-storyboard work, mark observed events separately from the new creative transitions requested for generation.

## Diagnose perception and coverage

When outputs miss source evidence, inspect whether the source was available and legible before adding elaborate reasoning instructions. Ask for relevant observations before a conclusion when that helps isolate a perception failure; do not require a complete narration or hidden reasoning trace.

When only part of a large file matters, use Gemini 4 API processing controls to select pages, cells, or time intervals and the relevant content layer. If the location is unknown, a text or low-resolution pass can locate candidate pages for a closer visual read of the same file. Use the known range directly when available. Match coverage to the requested claim: a text pass can miss an unlabeled chart, and a sample cannot establish that every page was visually checked.

Keep range and resolution settings in the API request. In a prompt-only surface, ask for the relevant evidence by location or use a supplied excerpt with its original source label. Prompt wording does not set processing bounds. If a detail is unreadable, use a clearer source or report the gap. Lowering the sampling temperature cannot recover missing evidence.

For [PDFs](https://aistudio.google.com/docs/document-processing#page-options), distinguish reading text on a rendered page from accessing embedded text. Helium defaults to rendered pages alone even when processing is omitted. To compare the two representations, request `content_layers: ["page_image", "page_text"]` and ask for each value separately on the same page. Text alone drops the page image. Report missing or unreadable values without filling one from the other.

For [Gemini Transcribe 1](https://aistudio.google.com/docs/transcribe#limitations), preserve quotations in a verbatim pass. Smart mode can apply spoken editing commands and cannot return word timestamps or speaker labels. Use a separate copy for editing. Word timing supports up to eight hours, but speaker labeling supports up to eight speakers in at most 15 minutes per request. If splitting, preserve original time offsets and verify speaker identity across segments.

For recorded video in the Gemini API, choose processing to match the claim.

- In [Interactions](https://aistudio.google.com/docs/video-understanding#set-processing-mode), Helium defaults to `auto` on supported Google GenAI SDK versions. Short clips use static processing and long recordings use agentic processing. Direct REST and older clients default to static, as do earlier models. Set `processing` on each video part when a particular mode matters.
- Static processing defaults to one frame per second plus audio. A brief warning can fall between frames. Inspect the relevant interval at a suitable sampling rate or request the source frames. Report any coverage gap before claiming an event never occurred.
- Agentic processing can locate relevant moments in long recordings. Check which segments and layers support the answer. A timestamp in a transcript can locate a passage without establishing what appeared on screen or which sounds accompanied it.
- For stateless Interactions, replay all returned steps, including `processing_call` and `processing_result`. Omitting them can silently lose video context. Use the processing controls for the selected API.

Check whether the final instruction preserves uncertainty, source boundaries, and the user's intended degree of interpretation. Actual extraction accuracy requires testing against supplied media; reviewing the prompt alone cannot establish it.

## Sources and refresh conditions

Use these official entry points when input support or coverage controls affect the task. Recheck the selected Gemini 4 model and surface rather than adopting mixed-generation workarounds from generic examples.

- [Image understanding](https://aistudio.google.com/docs/image-understanding)
- [Video understanding](https://aistudio.google.com/docs/video-understanding)
- [Audio understanding](https://aistudio.google.com/docs/audio)
- [Document understanding](https://aistudio.google.com/docs/document-processing) and [file slicing across Gemini 4 inputs](https://blog.google/innovation-and-ai/technology/developers-tools/file-slicing-controls/)

Use the selected model's specification, such as [Neon](https://aistudio.google.com/docs/models/gemini-4-neon) or [Hydrogen](https://aistudio.google.com/docs/models/gemini-4-hydrogen), to verify input/output modalities. Check exact file limits and sampling controls for the selected surface when they affect coverage. The [Cloud Neon guide](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/guides/gemini-4-neon) documents Enterprise Agent Platform file inputs; it is not an Apps upload contract.

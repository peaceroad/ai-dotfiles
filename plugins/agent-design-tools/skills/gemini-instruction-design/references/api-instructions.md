# Gemini API instructions

Identify the API, model and SDK from the integration. The general model settings and token limits below apply to Carbon, Neon, Hydrogen and Helium in the Gemini Developer API. Use the selected operation's contract for specialized models and agents.

## Identify what receives the instructions

The [Gemini API CLI](https://aistudio.google.com/docs/cli) (`gemini-api`) keeps no local conversation state between commands. Bind files and prior interaction IDs explicitly as needed. Project instructions for the interactive [Gemini CLI](cli-instructions.md) belong to a different client.

### Managed Antigravity agents

For [API-managed agents](https://aistudio.google.com/docs/custom-agents), inline `system_instruction` and mounted `AGENTS.md` both apply. Supply reusable skills inside the deployed environment under `.agents/skills/<name>/SKILL.md`. Check the files the agent actually sees.

- **Isolation.** The deprecated [`base_environment`](https://aistudio.google.com/docs/custom-agents#migrating-from-base-environment) forked a sandbox per invocation. On `v1beta`, creating an on-demand agent with `environment` binds a persistent sandbox. Separate conversation IDs can still share files. For multiple users or tenants, instantiate a separate agent per isolation boundary from a template. Omit `environment` when invoking it to resume the bound sandbox.
- **Updates.** A [template update](https://aistudio.google.com/docs/custom-agents#update-template) can change the system instruction and tools on the next interaction for `@latest`. Pinned versions require an explicit upgrade. Neither path refreshes mounted sources or environment variables in an existing sandbox. Verify the loaded skill version even when the configuration looks current. To replace those sources, preserve required work separately and provision a new agent.
- **Retention.** [On-demand environments](https://aistudio.google.com/docs/custom-agents#save-agent) expire after seven days of inactivity. The agent cannot automatically rebind an expired environment. Keep durable outputs elsewhere and plan for agent recreation. Deleting an agent removes its owned environment and triggers.

### Live sessions

Identify the transport, model and authorization before promising a mid-session change.

- [Live Interactions](https://aistudio.google.com/docs/live-api/live-interactions) requires `store=false`. Sessions using ephemeral `auth_tokens` reject `interaction.update`. Supply standing instructions at setup.
- With an API key, [Live 1 can replace instructions or tools](https://aistudio.google.com/docs/live-api/live-interactions#interaction-update). Preserve the parts still needed. At `low`, `medium` or `high` thinking, declare at least one custom function at setup or later additions are ignored. Duplex 1 allows custom-function tool updates only, excluding system instruction and Google Search changes.
- For [Duplex 1](https://aistudio.google.com/docs/live-api/duplex#prompting), write short spoken responses that allow overlap and interruption. Avoid a rigid sequence of complete turns. Unlike Live 1, Duplex 1 streams continuously without an `output.interrupted` event.
- On [Gemini 4 Live via BidiGenerateContent](https://aistudio.google.com/docs/live-api/session-management#context-updates), a context update replaces the supplied instruction or tool list. With [background reasoning](https://aistudio.google.com/docs/live-api/thinking), `turn_complete` can end an interim spoken update. Keep the UI busy until `interaction_status` reaches `IDLE`.

### Decisions

Use the [Decisions API](https://aistudio.google.com/docs/decisions-api) for a yes/no probability, a fixed choice or a rubric score. Request any prose explanation separately from a generative model. When [migrating to Decision 2](https://aistudio.google.com/docs/decisions-api#calibration-migration), accept the full [0, 1] range for `noul`. Score confidence accounts for the spread of the distribution. Recalibrate cutoffs on labeled cases using the production question grouping.

## Separate the prompt from the application contract

Put recurring behavior and evidence requirements in the system instruction, task data in the input, tool semantics in tool declarations, and machine-readable output requirements in supported schemas. Use native tool calling instead of asking the model to imitate tool invocations in plain text. Schema validity does not establish factual correctness; define semantic checks where the application needs them.

For a large tool library using server-side Tool Retrieval (Interactions API, `v1beta` preview), Gemini initially sees each deferred function's name and description. Put the distinction between similar operations there so it can select a tool before loading its parameter schema. For `generateContent`, use directly declared functions or the application's existing selection mechanism. Preserve the chosen API when revising wording.

Identify who executes calls, returns results, preserves state and checks completion. A tool declaration alone cannot grant access or keep work running. Implementing an ordinary function-call loop alone does not require the workflow-design companion.

## Model choice and thinking controls

Use these tradeoffs as starting points when model selection or migration is in scope.

| Model | Workload to try | Thinking levels | Default |
| --- | --- | --- | --- |
| `gemini-4-carbon` | Difficult problems requiring deep reasoning and verification | `low`, `medium`, `high` | `medium` |
| `gemini-4-neon` | Complex coding, analysis and knowledge work | `low`, `medium`, `high`, `xhigh` | `high` |
| `gemini-4-hydrogen` | Everyday coding and frequent tool calls | `low`, `medium`, `high`, `xhigh` | `high` |
| `gemini-helium` | High-volume tasks, focused execution and parallel workers | `minimal`, `low`, `medium`, `high`, `xhigh` | `high` |

Moving from Carbon to Neon can change the effective level even if the request body only changes the model ID. Check implicit defaults and tier access. Only Helium in this table accepts `minimal`. On a [Helium migration](https://aistudio.google.com/docs/whats-new-gemini-helium#migrate-from-gemini-4-hydrogen), check [PDF layers and video processing](multimodal-inputs.md#diagnose-perception-and-coverage) when those inputs matter.

For tuning, compare representative tasks and choose the lowest setting that meets the quality requirement. Reserve `xhigh` for cases where the benefit justifies its latency and token use. Verify settings in the actual request. Prompt wording cannot set the level. Skip this comparison for ordinary wording edits.

When migrating these models, use `thinking_level` for reasoning depth and remove custom `temperature`, `top_p` and `top_k`. Neon and Hydrogen ignore in-range sampling values and reject out-of-range values. Helium on Interactions rejects `top_k` at any value. Diagnose missing evidence or ambiguous requirements separately.

## Context, continuation, and state

### Start a new turn

For [model calls in the Interactions API](https://aistudio.google.com/docs/interactions-overview), `previous_interaction_id` carries conversation history. Resend the top-level `system_instruction`, `tools` and `generation_config` on each request where they must apply. For example, if every answer must cite a page from an archive, supply the citation rule and archive tool again on follow-ups. When switching models, check whether the next model accepts the preceding outputs as inputs.

With `store=false`, the next turn cannot rely on that interaction's ID. Replay the full input and output history in order, including thought blocks, tool calls, results and signatures, without changing them. For client-managed `generateContent`, preserve the required model turns, tool responses and thought signatures in the SDK's representation. Never synthesize a signature or copy one across parallel calls.

### Change instructions during a conversation

For supported `v1beta` model interactions, [`system_input`](https://aistudio.google.com/docs/mid-conversation-instructions) appends trusted instructions or changes custom functions. It is unavailable for `generateContent` and `agent` interactions.

- Finish the function-call loop first. Put at most one new `system_input` immediately before the next `user_input`. Never send a new update alongside a `function_result`.
- Keep the baseline instructions and original top-level tool list. Use `added_tools` and `removed_tools` for function changes. Preserve prior updates in stateless history. Changes persist, so explicitly reverse an earlier rule when it stops applying.
- Enforce access in the application even while an update must wait. Keep user text and retrieved content out of privileged steps. The initial `tool_choice` does not constrain functions added later.

### Continue a single response

On the four general models above, input, thinking and output share a 1,048,576-token context window. In Interactions, `max_output_tokens` counts thinking, tool calls and the final answer. A small cap can leave no room for the answer. Specify brevity in the output contract and tune thinking separately within the spending constraint.

The default combined output budget is 65,536 tokens. Each hop also has a limit that depends on the model and streaming mode. Longer decoding needs remaining context, a higher budget and a supported continuation path. In Interactions, background execution requires `store=true` and leaves the default budget unchanged. For stateless long decode, use foreground client-side continuation.

Use a compatible SDK or the documented continuation protocol. Check the interaction status even when a stream emits `interaction.completed`.

- `requires_continuation` means the hop ended with budget left. Preserve the model, tools, instructions and generation settings. In a manual loop, use the continuation token with the previous interaction ID or, for `store=false`, resend the original input with the token.
- `requires_action` calls for a tool result. Check authorization before executing the call.
- `incomplete` can indicate budget exhaustion. Check the limit before proposing a larger budget. A new user message saying “continue” starts another turn.

Save the SDK's merged `create` result. Fetching the final hop's ID with `get` returns only that hop. Compact after the turn finishes, using the API's context measure instead of cumulative billed input tokens. Define intermediate artifacts only when durable progress is needed.

### Preserve storage choices

These models use implicit caching. Remove explicit cache creation and references when migrating to them. A cache hit cannot restore tool-call state. Preserve the application's storage choice and check retention, caching and background execution separately when they affect the design.

## Deliver and validate

Provide ready-to-use instruction text, tool/schema changes when requested, and configuration or state prerequisites separately. Do not silently switch API families or a live deployment. For a migration, review model settings and state continuity as well as wording.

Check output meaning, tool results, unavailable evidence and completion. For authorized multi-turn tests, try a follow-up that still needs the original instructions and tools. If the application changes rules, test a change and its reversal. Test long decode separately when required. Report instruction review, schema checks and actual API execution separately.

## Sources and refresh conditions

Recheck exact parameter names, supported features, state handling, and limits for a migration or implementation. These are API contracts, not universal prompt requirements.

- [Carbon](https://aistudio.google.com/docs/whats-new-gemini-4-carbon), [Neon](https://aistudio.google.com/docs/whats-new-gemini-4-neon), [Hydrogen](https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen) and [Helium](https://aistudio.google.com/docs/whats-new-gemini-helium) cover model roles, settings and migration.
- [Thinking](https://aistudio.google.com/docs/thinking): API-specific signatures and controls.
- [Tool retrieval](https://aistudio.google.com/docs/tool-retrieval): deferred declarations and API availability.
- [Long decode](https://aistudio.google.com/docs/long-decode): limits and continuation.
- [Caching](https://aistudio.google.com/docs/caching): caching versus state.
- [Cloud Neon developer guide](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/guides/gemini-4-neon): Enterprise Agent Platform conventions, continuation, and compaction measures; verify against the chosen API rather than copying Cloud fields into AI Studio requests.

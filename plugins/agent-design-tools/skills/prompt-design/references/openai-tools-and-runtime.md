# OpenAI tools and runtime boundaries

Use for API routing, asynchronous execution, multi-agent coordination, conversation state, media inputs, persistent reasoning, caching, or migration that affects instruction design. For managed products such as Codex, use their exposed contracts and documentation instead. This is a decision aid, not an integration manual.

Verify the relevant official documentation before prescribing fields or compatibility. Individual feature support does not establish that a combination works.

## Tool contracts and routing

Put selection guidance, arguments, useful return fields, material errors, side effects, and retry behavior in tool definitions when supported. The application validates arguments and permissions for each call. Retain broad outcome and approval rules in their governing layer.

| Route | Suitable stage | Required boundary |
| --- | --- | --- |
| Direct call | One operation, adaptive retrieval, semantic judgment, approval-sensitive action, or native output inspection | Inspect evidence before dependent decisions |
| Programmatic Tool Calling (PTC) | Predictable data flow that code can filter, join, sort, deduplicate, aggregate, or validate into a smaller result | Eligible tools, result shape, evidence fields, failure behavior, and return to model judgment |
| Async direct tool | Slow client-executed function/custom tool with useful independent work | Pending-job tracking and a wait before relying on an unavailable result |
| Subagent | Bounded work benefiting from independent execution or context | Delegation policy, resource ownership, configured limits, and final integration |

Multiple calls alone do not justify PTC or subagents. Parallelize independent reads when allowed; keep dependent decisions and required approvals ordered. Define the handoff and fallback where routes meet so completed work is not repeated. Respect actual tool and application limits when proposing a routing design.

In the API, PTC runs JavaScript in isolated hosted V8; do not assume Node.js, filesystem access, direct networking, or persistent JavaScript state. The application still executes client-owned calls. Deferred tools must be discovered before a program that needs them starts.

Preserve source identifiers, evidence, citations, and native artifacts needed for the final result. Test `program_output` and the final assistant message separately. Compare direct and programmatic routes on the same cases; smaller intermediate output is useful only if the final answer remains correct, complete, and evidenced.

## Async work and steering

With async tool calling, the application marks supported function/custom tools `async: true`, executes and tracks jobs, and returns results with the original `call_id`. It does not move those jobs to OpenAI or make hosted built-in tools asynchronous.

Specify what can progress independently, which results the next decision needs, and what constitutes completion. Dispatch is not success. A wait tool is application-defined; use the actual runtime contract rather than assuming a built-in `wait_for_tasks`. In the documented pattern, unique handles map to original calls/jobs and results arrive on their original calls before wait status. The application owns failures, duplicate handling, cancellation, and job lifetime.

Async tools use direct calls and cannot be configured for PTC. In API Multi-agent mode, do not combine async tools with parallel tool calls. Verify these gates before adopting a combination; do not apply them as blanket restrictions on another runtime's tools.

On supported GPT-6-family models, mid-turn steering accepts user updates during Responses generation over WebSocket. Acceptance queues an update; it does not prove application by the model. Steering neither reverses earlier actions nor cancels started tools.

The prompt reconciles new requirements with completed and pending work. The application tracks acknowledgments, required tool results or approvals, continuations, and disconnect recovery. Do not duplicate accepted steering or assume pending input survived a lost connection. Reconcile actual state before replaying side effects.

For workflow architecture, use an applicable workflow-design skill for state transitions and recovery instead of reproducing a complete orchestrator in a prompt.

## Persistent reasoning in Responses

Use [persistent reasoning](https://developers.openai.com/api/docs/guides/persistent-reasoning) for sustained attempts with useful feedback, when the application supports the mode and accepts the cost. A background request addresses transport and waiting separately. Verify the beta contract for the deployment.

- With GPT-6.3 Astra, set `reasoning.experimental.persistent.deadline` to `"24h"`, include the hosted `clock` tool and omit `reasoning.effort`. The documented mode excludes Responses Multi-agent, the Conversations API and `truncation`. If an existing integration depends on one of these, keep a compatible execution path or agree on a redesign.
- Repeat the original settings and tools on continuations. Preserve the response chain or replay the required items in order, including timing items. Track the absolute cutoff from `reasoning_deadline`. Mid-turn steering, returning tool results and compaction do not extend it, even if compaction emits `activated` again.
- Tool waits count. A step may finish late. Check for `incomplete` with `reasoning_deadline_exceeded` and reconcile external effects. A late tool result alone can be rejected. To continue that turn when renewal is authorized, send the result followed by the documented `configuration_update` in the same input. Repeating top-level settings alone does not renew it. A new user turn after a final answer starts a fresh window.

## Recording inputs in Responses

Use [audio input](https://developers.openai.com/api/docs/guides/audio-understanding) when the sound itself matters. For [video](https://developers.openai.com/api/docs/guides/tools-video-understanding), pair a video reference with `video_read`. Choose hosted reads or have the application serve the requested intervals and modalities. Preserve the original media for authorized rereads. Distinguish a failed read, a silent source and a sampled interval with no observed event.

Check decoded audio limits across turns and tool results, including the soundtrack. Repeated reads can incur repeated input charges. Verify data retention, background execution and replay requirements before choosing a route.

## State and caching

Separate visible history, opaque reasoning/compaction state, and durable task evidence. Preserve the requirements, decisions, pending dependencies, authorization scope, citations, and outputs needed for continuation or audit in the runtime or an authorized artifact location. A separate state file is not required for every task.

For manually managed API history, preserve required items in order, including tool relationships, encrypted reasoning, and assistant `phase`. Request-level `instructions` are not automatically inherited through `previous_response_id`. In Responses from GPT-6.2 onward, editing earlier history or changing the safety identifier can drop reasoning items, as can changing model families, downgrading or switching users or organizations. Append new guidance. When continuity is in doubt, inspect `input_transformations` before attributing a regression to the prompt.

Use compaction when context growth justifies it and the configured features support it. Treat returned items as opaque and follow the endpoint's output contract. Standalone compact output is the next context window; do not arbitrarily prune it.

For prompt caching, keep reusable instructions and tool definitions stable and append changing content. Distinguish supplied tools from currently callable tools; use supported selection or deferred loading where useful. Measure input, cache reads/writes, latency, and cost together. Neither fewer prompt tokens nor a higher hit rate alone establishes improvement. Do not add irrelevant text merely to reach a cache threshold.

In Responses from GPT-6.2 onward, put reusable developer instructions in the first developer message at the start of `input` for cache eligibility. Top-level `instructions` follow `input` and suit request-specific guidance. Their position does not change their developer authority.

## Reasoning and migration

Keep model, effort/mode, verbosity, and output schemas in supported runtime controls. Preserve task-specific requirements in the prompt. For an API migration, consult the destination model's guide and model page:

- For a controlled comparison, preserve the effective effort where supported. Keep product and harness settings separate. Check the [GPT-6.3 Astra model page](https://developers.openai.com/api/docs/models/gpt-6.3-astra) for supported controls.
- [Moving from GPT-6.2 Astra to GPT-6.3 Astra](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.3-astra) rules out Pro and Ultrafast. Remove `reasoning.mode: "pro"`. In Responses, replace `service_tier: "ultrafast"` with `"fast"` or omit the tier. In Agents, change a saved Ultrafast tier in the same request as the model. Use `service_tier` (`"fast"` or `"auto"`) for future sessions or `agent.service_tier` (`"fast"` or `null`) for an existing session.
- GPT-6 Astra and GPT-6.2 Astra/Sol require Responses for tool calling. Remove unsupported sampling/log-probability parameters as documented for the selected endpoint.
- Evaluate prompt, model, and effort changes separately. Explore other supported efforts when measured quality, latency, or cost justifies it; do not mandate an effort sweep for a wording edit.
- Verify processing-mode and data-residency compatibility when relevant. Keep current pricing, availability, and latency claims out of durable instructions.

On supported models in standard, single-agent Responses mode, append a `configuration_update` before the next user message to change effort or output format while keeping the request-level setting stable. Preserve updates in order on replay. The reported request-level effort can differ from the effective effort. Automatic compaction via `context_management` reissues the latest settings; after an explicit `compaction_trigger`, restate changed settings before the next user message. Automatic truncation and standalone `/responses/compact` reject histories containing configuration updates. Follow the compaction guide for preparation when using that endpoint.

## Runtime stops

Distinguish clarification from a permission denial, required approval, or safety block. Autonomy instructions cannot bypass these controls.

Misalignment monitoring can flag or stop consequential workflows asynchronously. A flag requires review and does not by itself establish misconduct; a stop does not undo earlier actions. On a blocking `misalignment_policy_violation`, stop dispatching, avoid automatic retries of the blocked workflow, preserve relevant records under the application's data policy, and surface the available error for review.

## Official sources

- [Programmatic Tool Calling](https://developers.openai.com/api/docs/guides/tools-programmatic-tool-calling)
- [Tool search](https://developers.openai.com/api/docs/guides/tools-tool-search)
- [Multi-agent](https://developers.openai.com/api/docs/guides/responses-multi-agent)
- [Async tool calling](https://developers.openai.com/api/docs/guides/async-tool-calling)
- [Mid-turn steering](https://developers.openai.com/api/docs/guides/steering)
- [Reasoning item removal](https://developers.openai.com/api/docs/guides/reasoning#reasoning-item-removal-across-requests)
- [Conversation state](https://developers.openai.com/api/docs/guides/conversation-state)
- [Compaction](https://developers.openai.com/api/docs/guides/compaction)
- [Prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching)
- [GPT-6.2 migration guide](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.2-astra), [Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra), and [Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol)
- [GPT-6 Astra guide](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6-astra) and [model page](https://developers.openai.com/api/docs/models/gpt-6-astra)
- [Keep the prefix unchanged](https://developers.openai.com/api/docs/guides/keep-prefix-unchanged)
- [Configuration updates](https://developers.openai.com/api/docs/guides/reasoning#change-reasoning-mid-conversation)
- [Misalignment monitoring](https://developers.openai.com/api/docs/guides/safety-checks/misalignment-monitoring)

# GPT-6.3 Astra prompt design

Use these decisions selectively. The [GPT-6.3 guide](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.3-astra#prompting-best-practices) offers Codex examples for behaviors you need to tune. Avoid turning the examples into a common preamble.

## Migrating an existing prompt

Start by trying the intact prompt on Astra when execution is available and in scope. Preserve the application's output contract, repository conventions, compatibility, required tests and design requirements. Try removing a broad formatting, coding style or frontend rule one at a time. Check the cases it hinders **and** those it protects. Narrow it to the latter if needed.

For instance, a shared request for an explanation after every answer breaks a field consumed as a single identifier. Scope the explanation to the review screen. Test both the parsed field and the reviewer's view, including a missing identifier.

Compare the same inputs with the production reasoning settings, tools, permissions and context held steady. Measure prompt changes separately from changing effort or enabling Persistent mode. For generated instructions, test what a fresh recipient does with them. If execution is unavailable, report the textual finding and the trial still needed.

## Collaboration and delivery

- **Challenges.** Distinguish a preference, a new constraint, a question about the reasoning and a claim of error. Test a disputed fact against the evidence. Explain a supported decision, investigate a material gap, or identify and correct the specific mistake and any dependent results. A request for an explanation alone leaves the task intact.
- **Delegated work.** Define what proves the requested result. Let the agent change an unsuccessful approach within scope. When one part is blocked, complete the rest and explain the missing check or result and why it is missing. Get agreement before substituting a different deliverable unless the user has already accepted that fallback. A diagnostic report alone cannot satisfy a request for a working fix.
- **Progress.** If the surface shows updates, choose timing and content that let the user act. A short initial approach, a material finding or a change of direction can be useful. Respect requested intervals. Skip unchanged waits when permitted. Keep progress separate from constrained output and make the final result understandable on its own.
- **Writing for others.** Name the recipient and what they need to understand or do. Keep internal debate, unverified explanations and irrelevant details out. Omit a missing fact or describe the gap when it matters. Say a decision is pending only if the source establishes that status. Carry these distinctions into the instructions you write. Preserve required notices and actions. Tie optional follow-up to what this recipient can usefully do, even when some information is missing. Allow an informational message to end without inventing a task for the reader.

## Time-based evidence

For code-driven animation, specify the motion and what should stay consistent across frames. Name technologies as examples unless required. If rendering and inspection are possible, check the sequence at playback speed and revisit the critical interval. A wheel can look correct in every still yet slide along the road during playback.

For recording analysis, establish what the target can see and hear. Ask for the relevant interval, visible or audible evidence, and any inference separately when timing matters. Revisit brief events at an appropriate sampling rate if supported. A timestamp alone establishes neither audio access nor full coverage. Verify consequential details against the original or corroborating evidence.

See [Analyzing uploaded videos](https://help.openai.com/en/articles/20001708-analyze-uploaded-videos-with-video-understanding) and [Long-running work in Codex](https://learn.chatgpt.com/docs/long-running-work#use-persistent-mode). For API integration, use the [runtime notes](openai-tools-and-runtime.md).

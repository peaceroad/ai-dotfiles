# GPT-6.2 Sol prompt design

Use these notes for [GPT-6.2 Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol). It accepts text and images and produces text. For API tool use, see [tools and runtime boundaries](openai-tools-and-runtime.md). Base changes to writing style or completion behavior on representative Sol output.

## Writing and completion

Revisit inherited brevity instructions if the answer loses evidence, qualifications, or context the reader needs. For delegated or sustained work, check that the reader can understand the final deliverable without seeing progress messages or knowing the workers' shorthand. When editing supplied text, preserve the author's claims, degree of certainty, and wording outside the requested changes.

If the agent stops at a proposal when the user delegated execution, specify the observable outcome, decisions the agent can make on reversible assumptions, and decisions reserved to the user. If a clarification tool allows work to continue, identify what can proceed independently. For a review-only request, the findings themselves can be the completed deliverable.

## Coding and visual work

Give the agent project conventions it cannot infer and behavior that existing callers rely on. Define how it can check the affected outcome. Add a regression test when it protects behavior the existing suite misses or the project requires it. Capture recurring constraints in repository-wide instructions. Keep a particular change's acceptance criteria with the task.

For a visual target, provide a reference or specify the imagery, typography, and interface copy that matter to the user. Where the runtime supports it, have the agent inspect the result at its intended display size, try the interactions the user will rely on, and refine it if those checks reveal a mismatch.

## Codex and migration

For independent work that would benefit from delegation, make the permission and expected integrated result clear when the host supports it. Choose reasoning effort through the host's supported control according to the depth of investigation and final checks, even when the deliverable is short. The Codex and API surfaces have their own settings and tool contracts.

For a migration review, distinguish requirements you can check in the text from behavior that needs a destination-model trial. When testing is available and in scope, run the existing instructions and the revision on that target with comparable effort, tools, and inputs. For a shared prompt, include each materially different target in the checks that support a cross-model claim.

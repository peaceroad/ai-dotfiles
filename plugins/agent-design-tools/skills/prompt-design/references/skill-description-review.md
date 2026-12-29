# Skill discovery review

Use this reference to review a skill's name, description and boundaries with nearby skills. Start with `skill-creator` for Codex skill creation or structural changes. For a tool description, apply the selection questions under the tool's own metadata contract.

## Check what the model can see

Identify the client, version, configuration and invocation mode. An explicit mention can work even when automatic selection is disabled. Check whether the skill is eligible and present in the model's initial list. Distinguish an absent skill, an omitted field, a truncated description and a visible entry that the model passed over. A picker or a source file alone cannot establish what the model saw.

- [Codex CLI since 0.176.0](https://learn.chatgpt.com/docs/build-skills#skill-descriptions-in-codex-cli) initially shows the model names and locations by default. A description edit alone cannot change that list. Descriptions can be enabled with `omit_skill_descriptions = false` under `[features]`. Check the effective setting and list budget before diagnosing a miss.
- [Claude Code](https://code.claude.com/docs/en/skills) uses descriptions to decide when to load eligible skills. In any client that shows descriptions, check the visible wording against neighboring entries.

## Choose a name

- Use a short name that conveys the task and its object or domain even without a description. Compare it with its closest neighbors. For example, `prompt-design` covers instruction wording and `agent-workflow-design` covers how work proceeds across steps.
- Keep the lowercase, hyphenated `name` identical to the folder name. A UI `display_name` can use spaces.
- Before renaming, compare the existing name and a candidate on the same requests. Weigh any gain against changes to explicit mentions such as `$name`, links, dependent instructions and installation paths. Keep a clear, established name when the alternative shows no benefit.

## Write the description

The [Agent Skills specification](https://agentskills.io/specification#description-field) requires a non-empty `description` of at most 1024 characters. Usually one to three sentences suffice. Keep `agents/openai.yaml` aligned when present. Its `short_description` can summarize the purpose for people.

1. Lead with the user's intent and deliverable, for example “Use when…”. Name the artifacts, tools or contexts that distinguish the task.
2. Clarify the main use while preserving valid secondary uses. Add exclusions where an adjacent skill or an ordinary writing or coding request could be mistaken for this task. Name a companion skill only when its order matters.
3. Keep workflows, checklists and output policy in the body or references. A condition found only in the body cannot guide the initial choice.

## Test selection

Try unprompted selection on realistic requests, near misses and cases where no skill should run. Include casual wording, typos and tasks embedded in larger requests. Keep fresh cases aside when tuning. Test explicit invocation separately. Report whether you observed the target client or supplied a list of names or descriptions yourself. If the actual list is unavailable, qualify the diagnosis.

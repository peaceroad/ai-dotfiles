# Gemini Apps Skills

Use for reusable Gemini Apps instructions, including the personal Apps agent chat. For Skills inside Gmail, Docs or Workspace Studio, or for Workspace agents and minis, use [Workspace guidance](workspace-agents.md). Apps packaging and attachments do not establish Workspace support. An Apps Skill that writes prompts for another tool needs that tool's prompt guidance too. Check execution support separately.

## Design selection and the recurring job

Choose a coherent recurring outcome. Write the name and description so Gemini can recognize requests that need this skill without reading its body. The checked Apps guidance describes metadata first, instructions when relevant, then resources as needed. It recommends a short description of one or two sentences, within 1,024 characters.

Distinguish what the skill does from what its output does. A skill that *writes meeting-summary prompts* should not activate simply to summarize meeting notes. Use realistic user phrasing and a nearby exclusion when needed; avoid broad descriptions such as “help with Gemini” or “use for all documents.”

Put recurring behavior, essential constraints, output expectations, and resource-selection conditions in the instructions. An enabled skill can work alongside others in an existing chat. Scope its behavior to its own task even if the original Gem assumed a dedicated chat. If timed or event-triggered execution is requested, the schedule provides the trigger. Keep each request's source material and changing preferences in the task input. Preserve the difference between a requirement and a default that users may override. Treat an editor's automatic rewrite as a draft and compare it against that contract.

## Adapt an existing Gem

For an ordinary Gem, start from its recurring job and any Skill Google already created. Compare instructions, knowledge files, and default tools against what the job needs. Automatic migration can omit unsupported files and drop the largest files first above the total size limit. If an essential source is missing, identify it and adapt the affected output. Verify feature support for tools such as Deep Research before promising the same behavior.

Use the [Gemini Apps transition guide](https://support.google.com/gemini/answer/18560919?hl=en) for personal-account dates and recovery options, and the [Workspace transition guide](https://knowledge.workspace.google.com/admin/generative-ai/gemini-app/about-the-transition-to-skills) for managed accounts. A converted Gem lives in Gemini Apps; use the Workspace route above when adapting it for Gmail or Docs. For a [Gem made by Labs (Opal)](https://developers.google.com/opal/faq), recover the prompts from the original Drive file and redesign any tool or media steps the user still needs. Opal mini-apps do not convert automatically.

## Assign resources a role

Use references for substantial criteria, terminology, examples, and background. Name the situation in which each is needed and distinguish governing guidance from evidence or examples. Keep the essential condition of a rule in the instructions, its detail in one reference. Split material for meaningful conditional use, not to satisfy a file-count target.

If the skill relies on another skill, establish its availability to the recipient and when it is needed; check enablement before relying on automatic selection. Otherwise include the necessary guidance in the deliverable. Naming a companion does not establish that it is imported, enabled, or read. Do not emit links to the author's `prompt-design` installation or Codex-specific tools. A reference filename is a reading instruction, not proof that the material was retrieved.

## Personal agent chat and controls

Scope instructions to the matching task in the [ongoing agent chat](https://support.google.com/gemini/answer/19051148). Other tasks can run in the same thread. [Ending a Live conversation](https://gemini.google/release-notes/) can leave background work running. Use Activity to inspect or stop the intended task, and manage future scheduled runs separately.

The Apps UI controls the model and thinking level. For personal accounts, Auto can choose Helium or a lightweight model and adjust reasoning per prompt. Manual selection offers Low, Medium and High, defaulting to Low when no level is chosen. Verify account options before promising a setting.

## Deliver the requested form

For editor content, provide the name, description, instructions and any necessary attachment mapping. For a portable file package, place `SKILL.md` at its root with YAML `name` and `description` followed by Markdown instructions. Match the folder name to the skill name, using at most 64 characters in lowercase words separated by hyphens. Use relative paths for bundled resources. Check support for optional Agent Skills fields and leave out Codex's `agents/openai.yaml`.

Apps can create and update a skill conversationally. Activation, deactivation, and deletion use the Skills page; creating or editing in chat does not establish enablement. Give these setup steps only when the requested delivery includes operating Apps.

The upload contract accepts one skill at a time as a file, folder, or ZIP, with `SKILL.md` at the skill root. Limits are 100 files per skill, 10 MB for `SKILL.md`, and 100 MB total; these are ceilings, not useful instruction-length targets. A multi-skill repository or plugin is not one Apps upload. Import companions separately and exclude build/cache artifacts and nested archives. ZIP packaging does not make archives valid reference attachments.

Check every resource's format: `.py` and `.js` are supported, while `.ts`, `.tsx`, `.jsx`, `.sql`, audio/video, and legacy Office files are among the unsupported types. Adapt an unsupported resource to a usable supported form; renaming its extension does not make code executable. Scripts cannot depend on internet access. Skills work with Keep Activity off, but connected features requiring it do not.

The help documents Drive, Photos, and Notebooks attachment selectors. Downloaded ZIPs exclude connected Drive files and notebooks, so identify those dependencies separately rather than claiming the ZIP contains everything needed. The help gives differing instructions for updating files; verify the target UI when that operation matters. For text-only authorship, keep setup uncertainty in delivery notes.

On automatic Gem conversion, existing sharing permissions carry over. A recipient's shared skill starts inactive and needs review and acceptance before automatic use. Viewers can read the instructions and uploaded files. Check access to connected files separately. When sharing a new Apps Skill, an attached notebook currently prevents sharing; choose a shareable source with the user if that material is essential.

Distinguish a shared skill from a separately saved copy. A copy does not automatically receive changes to the original; preserve that distinction when planning updates for collaborators.

## Check selection separately from task success

Review the generated instructions against an ordinary request, a nearby non-target request, missing material, conflicting reference content, and a permitted user preference change when relevant. Check whether the output can be used without inaccessible dependencies. For example, a brand-writing skill needs both the required brand passages and a way to handle a missing approved product claim.

When Apps execution is authorized and available, distinguish import, save, enablement, automatic selection, reference use, and task completion. Explicitly invoking a skill does not test automatic selection; a prepared ZIP does not prove successful import. Report the stage actually observed.

## Sources and refresh conditions

Recheck for import, sharing, connected sources, execution capabilities, or changed UI behavior; ordinary wording can use the bundled design guidance.

- [Writing effective skills](https://support.google.com/gemini/answer/17102773?hl=en): selection, focus, description, and resource loading.
- [Create and manage skills](https://support.google.com/gemini/answer/17094296?hl=en): supported uploads, connected sources, downloads, sharing, and execution restrictions.
- [Transfer skills](https://support.google.com/gemini/answer/18977944?hl=en): single-skill packaging, file counts, and upload limits.
- [About Gemini models](https://support.google.com/gemini/answer/18648722?hl=en): Apps-specific model and thinking controls; account-dependent availability.
- [Agent Skills specification](https://agentskills.io/specification): portable file structure and metadata; optional fields still need destination support.

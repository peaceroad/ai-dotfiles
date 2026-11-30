# Custom instructions and private operating skills

Use for requested creation, changes, adoption, inspection, or recovery of custom instructions and private operating instructions. Overall onboarding uses [guided initial setup](initial-setup.md); a scoped change does not restart it. Read the affected current instructions and required references completely; preserve their conditions without loading unrelated private material. Attachment alone is not an apply request.

## Custom instructions

For new instructions, start with the single [full template](../assets/templates/custom-instructions.md). Keep common preferences, cloud references, authorization, confidentiality, and separate-task approval. Customize the selected GitHub, private-backup, dot-collaboration, and Slack sections; remove unused sections and their placeholders before adoption. An explicit request for all applicable options retains the described permissions without repeated per-feature questions. Even whole setup does not infer general repository-action standing permission from instruction-backup or collaboration choices; retain it only when already adopted or explicitly selected with its scope explained. Use known choices and resolve only unanswered choices relevant to the request; do not infer them from available connections. Preserve an existing configured source and its adopted conditions, integrating requested differences rather than replacing it with a new template.

Keep common rules and adopted service-specific permissions and information-protection conditions directly in the completed settings text. Put channel IDs, eligible requesters, routes, and other operating details in the applicable configured skills below. For ongoing Slack handling, align its material-handling conditions with its operating skill before dependent work; a connection alone requires no automatic-response registration. Use the designated private source location; a repository is needed only if repository backup is selected.

Replace `{{DOT_NAME}}` and only the placeholders in selected clauses: `{{GITHUB_OWNER}}`, `{{PARTNER_DOT_NAME}}`, `{{HANDOFF_REPOSITORY}}`, `{{HANDOFF_INTAKE_PR_NUMBER}}`, and `{{PRIVATE_BACKUP_REPOSITORY}}`. Repository values use `owner/repo`; the PR number is digits only. Repository ownership need not match the authenticated login. Collaboration and backups may share a repository, but the backup destination must be private. The collaboration clause assumes another user-owned dot and a GitHub login shared with local Codex; retain or adjust those relationships to the actual requested configuration, not merely the names.

Keep the toolkit's `/workspace/shared/ai-dotfiles/` root and `/workspace/scratch/*/ai-dotfiles/` backup pattern. The wildcard identifies this environment's designated backup if available, not an arbitrary checkout or a synchronization job. Service and toolkit skill names are not placeholders.

Prepare one complete editable document. Keep setup questions and editing notes out of the settings text. Instruction-backup and collaboration permissions do not require general GitHub action permission; remove only the sections the user chose not to adopt. Before adoption, check selected permissions, sharing conditions, cross-references, and required operating skills together. An unadopted template grants no permission; existing user-approved standing permissions need no renewed approval within their scope. Apply completed text to app settings only within the request, distinguish saved source from confirmed adoption, and retain adoption evidence in existing private records or PRs. Template or plugin updates do not overwrite configured source or app settings.

## Prepare source and templates

Use the user's designated private source and backup locations. Keep work-specific instructions as skills with explicit descriptions, selected through the common INDEX. Preserve actual names, scope, approvals, sharing boundaries, external destinations, and systems of record. A skill can contain settings and instructions without scripts. Keep substantial conditional procedures in bundled references; short skills need no extra routing files.

Use only needed templates from `assets/templates/skills/`:

- [dot-file-operations](../assets/templates/skills/dot-file-operations/SKILL.md): cloud storage and preservation conventions. Preserve explicit destinations and usable existing project layouts; otherwise use the template defaults. Describe them with the setup proposal, without a separate location menu or confirmation for each folder. Create locations only when needed, not the entire example tree.
- [dot-slack-operations](../assets/templates/skills/dot-slack-operations/SKILL.md): eligible requests, sources, approval and reply routes.
- [dot-handoff-operations](../assets/templates/skills/dot-handoff-operations/SKILL.md): local collaboration settings for `dot-codex-workflow`, bundled with dot-toolkit. Reuse the available skill and resolve any missing access. Its source repository and communication destination can differ.
- [dot-private-configuration](../assets/templates/skills/dot-private-configuration/SKILL.md): private source, backup, deployment and recovery settings; used only for requested maintenance.

These are output templates, not active toolkit skills or INDEX candidates. Configure only requested capabilities in editable private source; resolve or remove optional placeholders before adoption. Never index the template paths or infer authority from filled fields. Do not edit installed templates in place or overwrite a configured skill with a newer blank template. Generic redistributable templates may be public; actual settings and nonpublic source procedures remain private. Removing identifiers alone does not make a nonpublic editorial workflow publishable.

For handoff configuration, keep participants, destinations, notification routes, and any adopted case reception, closure, and restart policy in the configured skill. Use `dot-codex-workflow`'s `references/comment-contract.md` for GitHub message correlation and, only for an adopted standing intake with case PRs, `references/intake-and-cases.md` for the lifecycle. Reuse known instructions and settings when filling the template; resolve only material gaps, not each field as a new approval. Preserve existing closure/restart conditions rather than copying another dot's policy.

For several collaborators, use distinct participant IDs and align each collaborator's consultation, work, reception, and restart scope with adopted custom rules; a single-partner clause does not authorize additional partners. Keep case assignments and the closing owner in the case record, not a new configuration ledger.

Confirm the required references are available in the adopted workflow using current read evidence; if a required resource is missing, prepare an authorized update of the existing package or report the dependency. Do not create a duplicate installation or restart setup. Do not copy the shared procedure into private settings or the public template.

Before new placement, establish an authorized, supported route and verify that the intended reader can access it. A writable directory or readable backup does not authorize relocating protected guidance. Requested toolkit migrations and changes to adopted instruction locations use the [migration guide](../../../references/migration-0.6.md); ordinary configuration changes do not require a migration review.

When configuring a workflow that needs a persistent management Page, use [operational Pages](operational-pages.md) and only the needed template. Reuse its existing system of record and bind the completed Page in the private operating skill; ordinary readers do not return to configuration.

## Placement and selection

Use [skills maintenance](../../dot-guidelines/references/skills-maintenance.md) for authorized package placement, source/version records and INDEX changes. This applies equally to own or third-party sources, public or private. Standalone skills go under `agents/skills/<name>/`; complete plugins go under `agents/plugins/<plugin-name>/`, preserving internal layout. Both use the single `agents/skills-state/INDEX.md` under the adopted root. Cloud placement and Web-client installation are separate.

Place each adopted skill's full frontmatter description in INDEX. Make its target and trigger visible there, including preconditions for dependent operations. A task may require both an operating skill and a production skill. Check representative requests and near misses, without loading all private bodies. Do not introduce a second private catalog or duplicate the trigger list in custom instructions. Custom instructions keep universal permissions, confidentiality and the route to dot-guidelines.

When replacing adopted instructions, preserve their conditions and prepare the affected skills, references, callers, INDEX entries, and recovery sources before retiring the superseded reading route. Verify the new route within the authorized scope and preserve unrelated selection. Unreadability does not cancel adopted conditions or justify empty replacements; do not restore superseded instructions during recovery.

## Preserve, back up and recover

Keep editable source, deployed instructions, backups and unapplied proposals distinct. Use designated private storage and, for repository backups, the designated repository paths; preserve package-relative references. A cloud directory named `ai-dotfiles` does not make its contents public source material. Establish sharing authority for the actual instruction files and required settings; a destination alone is not permission. Keep credentials, raw source messages, attachments and unrelated private data out of instruction backups. Live state belongs in its existing Page or runtime, not in skills or a replacement ledger.

Compare deployed and backup versions before an authorized update, preserving intervening edits. Keep unapplied proposals on a working branch or designated draft path without replacing recoverable adopted content. Identify adoption from existing evidence; the latest commit alone does not prove deployment. Do not invent source commits or manifests for uncommitted candidates. Backup updates do not authorize deployment, restoration or recurring synchronization.

Prepare concrete proposed changes before any missing approval. Before writing, compare current state again and reconcile intervening edits. Read back changed files and check references and relevant selection conditions. Test only authorized read routes; no message, task or subscription is needed merely to validate instructions.

Recovery uses the specified source and adopted version for confirmed missing content. An access failure is not absence. Preserve known newer instructions and unexplained differences; pause only dependencies that cannot be recovered. Include new package paths, references and INDEX membership in the existing recovery definition when authorized. Report runtime registrations still needing changes: editing their source does not update a saved task. Reading scratch, restoring files and changing registrations remain separate operations.

Report changed sources, preserved conditions, checks and adoption gaps without exposing private content. Structural checks do not establish automatic selection in every execution context.

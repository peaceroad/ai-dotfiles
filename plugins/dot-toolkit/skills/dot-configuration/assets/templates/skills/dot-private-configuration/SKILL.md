---
name: dot-private-configuration
description: "Use for requested setup, inspection, changes, backup, or recovery of the configured dot's private operating skills, custom instructions, or selected catalog. Supplies adopted identities, information scope, and source/deployment/backup locations. Not for ordinary tasks or unrelated package updates."
---

# Private instruction configuration

## Adopted settings

- Target dot: {{DOT_IDENTITY}}
- Private editable source, backup destination, and authorized content: {{SOURCE_AND_BACKUP}}
- Assigned work area: `{{WORKSPACE_BASE}}`. Derive the managed root from its `ai-dotfiles/` child. When changing the assignment, reconcile affected skills, task sources and saved registrations through `dot-configuration`.
- Cloud package or standalone skill destinations: {{DEPLOYMENT_PATHS}}
- Custom-instruction source and adoption evidence: {{CUSTOM_INSTRUCTIONS_AND_ADOPTION}}
- Existing authorized external backup and recovery definition, if adopted: {{RECOVERY_REFERENCE_OR_REMOVE}}

These fields record adopted targets and scope; filling them does not authorize placement, sharing, restoration, or registration. Missing settings pause only dependent work. Use the current user request and custom instructions for authority.

For requested setup, inspection, changes, or recovery of instructions or backup methods, use `dot-toolkit:dot-configuration` and its applicable procedures. For routine execution of an adopted backup, use its execution instructions and these storage settings without reopening configuration. Package placement, provenance, and INDEX changes use `dot-toolkit:dot-guidelines`. Keep backup and recovery sources separate from the active root. Never substitute them for task guidance.

For requested setup, changes, or recovery of a referenced operational Page, use dot-configuration's `references/operational-pages.md`. Preserve existing Page identities and work state; routine reads and updates follow the operating skill, not the setup procedure.

Keep operational state in its existing system of record, not in skill sources. For instruction backups, include only authorized instructions, necessary settings, and operational identifiers; exclude credentials, raw source messages, attachments, and unrelated private data. Preserve nonpublic source procedures according to their sharing restrictions.

Record the recovery source and coverage for operational Page state in the existing recovery settings, or mark it unestablished. Instruction backups do not contain that state by implication. Exporting a minimal recovery snapshot needs authorization for its content and private destination; keep any adopted copy outside skill sources, preserve it on read failure, and do not treat it as current ownership or send status.

File backup, deployment, restoration, recurring synchronization, and runtime registration are separate operations; permission for one does not authorize the others.

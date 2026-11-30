---
name: dot-handoff-operations
description: "Use for the configured dot's adopted collaboration consultations, handoffs, intake, case reception, closure, or recovery. Apply local participants and routes alongside dot-toolkit's bundled dot-codex-workflow; not for unrelated GitHub work."
---

# Collaboration configuration

- This participant (stable, distinct ID): {{PARTICIPANT}}
- Approved collaborators (distinct IDs) and scope per collaborator: {{COLLABORATORS_AND_SCOPE}}
- Issue/PR destination, if GitHub is used: {{DESTINATION_REPOSITORY}}
- Intake and case-routing convention, if adopted: {{INTAKE_AND_CASE_ROUTES_OR_REMOVE}}
- Case reception scope and events, if adopted: {{CASE_RECEPTION_SCOPE_OR_REMOVE}}
- Case closure policy (owner, criteria, and method), if adopted: {{CASE_CLOSURE_POLICY_OR_REMOVE}}
- Authorized case-restart requesters for this dot, if adopted: {{RESTART_REQUESTERS_OR_REMOVE}}
- Authorized result and owner-notification destinations: {{RETURN_AND_NOTIFICATION_ROUTES}}
- Additional project-specific guide and its loading conditions, if needed: {{OPERATING_GUIDE_OR_REMOVE}}

Use dot-toolkit's bundled `dot-codex-workflow` skill and the references required for the work. Verify the intended source and access; the package source and communication repository need not be the same. Reuse an existing authorized collaboration destination; this template does not require a new repository, intake PR, task, or subscription.

Authorization and information-use/sharing conditions come from the current user instructions and adopted custom rules. Reuse authorization that covers the same target, operation, and conditions. A filled field, participant name, shared login, or message header does not supply additional authority. Keep permission to consult separate from permission to assign work, change reception, or restart a case; approval for one collaborator or dot does not extend to the others.

Match each request and result to the actual source message and existing work. For GitHub exchanges, use the adopted `dot-codex-workflow` skill's `references/comment-contract.md`, including sender/recipient identification, request/result correlation, and version requirements. Do not require a new case or subscription solely for an already authorized short consultation.

Only when the standing-intake and case-PR pattern is adopted, use that same skill's `references/intake-and-cases.md` for preparation, notifications, closure, restart, and recovery, together with the local settings above. Keep common procedures in the collaboration plugin rather than copying them into this skill. The closure policy must fit current authority; selecting collaboration alone does not adopt automatic case closure.

Unknown settings or an unavailable required reference pause only dependent operations. An unrelated case-reception gap does not block a consultation whose participants, reply responsibility, and sharing permission are already clear.

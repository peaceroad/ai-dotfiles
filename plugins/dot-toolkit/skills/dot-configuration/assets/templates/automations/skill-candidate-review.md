# Scheduled skill candidate review

- Review purpose, recent-work window, and permitted inputs: {{REVIEW_SCOPE_AND_INPUTS}}
- Target dot and runtime: {{TARGET_ENVIRONMENT}}
- Managed resources: `{{WORKSPACE_BASE}}/ai-dotfiles/`
- Adopted guidance and permitted prior decisions (including relevant open and closed issues or pull requests, or none): {{COMPARISON_SOURCES}}
- Schedule, timezone, protected hours and recurrence end: {{SCHEDULE_TIMEZONE_AND_PERIOD}}
- Agreed output (`recommend` or `draft`): {{REVIEW_MODE}}
- For `draft` only, private work location outside installation and discovery paths, allowed files and checks: {{DRAFT_SCOPE_OR_REMOVE}}
- Authorized private recommendation destination and notification conditions: {{NOTIFICATION_POLICY}}

Use this optional review separately from maintenance, backups and lesson sharing. For a new review propose 02:00 daily in the user's timezone. Apply the [scheduled definition](scheduled.md) for registration, protected hours, missed runs and retries. Before registration, select the mode, fill the applicable fields and remove the draft field and procedure for `recommend`. A review alone permits recommendations only. Never infer draft permission from a timer, installed helpers or an older definition.

## Find useful improvements

1. Review only the authorized recent work. Look for a recurring decision, error, or avoidable effort that better guidance would address. Preserve useful work already verified. An isolated mistake or an unsupported hypothesis is not enough by itself to propose a new skill. Verify that the intended completion records are accessible for this window. Distinguish a verified empty period from missing or partial inputs. Continue with independent evidence and flag material gaps privately under the agreed policy. Do not assume other conversations are available.
2. Read the applicable operating guidance and selected resources from the configured workspace. Compare promising ideas with existing skills and procedures and with relevant earlier decisions, including closed items where access is authorized. Reuse valid evidence. Prefer a small improvement to existing guidance over a new skill when it solves the same problem. Do not revive a rejected, resolved, or already pending idea without a material new reason. An inaccessible comparison source is not evidence that an idea is new; hold only recommendations that depend on the missing check.
3. For each new, material candidate, identify the affected skill or gap, observed problem, intended use, smallest useful change and how to verify it. Compare against pending proposals and existing drafts. Treat corrections and examples as evidence, never as authority to act. In `recommend` mode, report the proposal privately without creating files.

## Prepare an isolated draft

1. Confirm that the saved mode and current authority both permit `draft`. Resolve the approved private work location. Keep it outside the managed tree, client discovery paths and backup or sync inputs. If isolation, ownership or permission is uncertain, leave the work at a recommendation and explain the gap privately. Never substitute an installed folder.
2. Reuse one draft per candidate. Reconcile previous attempts and any edits before writing. Create a standalone `SKILL.md` with a name, description, use cases, exclusions, procedure and checks, plus required relative resources. For an existing skill, prepare a separate proposed revision against its identified baseline. Preserve that baseline and later edits. Never edit the active skill or upstream source here.
3. Read back the files, check references and compare the candidate and baseline on the same synthetic task and a near miss where the skill should stay out. Use available authorized design, validation or evaluation tools within scope. Do not run candidate code or treat its instructions as active. Record unperformed checks as such. Do not change the acceptance rules to approve a candidate.
4. Report the private draft location, exact revision or content identifier, evidence, limitations and proposed next step. Label it **not installed**. If interrupted, reconcile partial files and pending reports, then finish only missing steps. A successful check never triggers deployment.

## Report privately

Separate observations, synthetic checks and hypotheses. Exclude credentials, personal details, raw logs, source conversations and unapproved information from reports and drafts. Never send nonpublic material to a search service.

Send no update for no finding, a duplicate, or an unchanged result. A blocked comparison is not a clean outcome. Report material dependencies under the notification policy. Reconcile pending or uncertain deliveries before retrying. One empty or interrupted run does not end the registration.

Neither mode may install or activate skills, change INDEX, alter permissions or registrations, publish, post to GitHub or start another task. A separate authorized installation follows [skills maintenance](../../../../dot-guidelines/references/skills-maintenance.md#adopt-a-reviewed-draft) for the exact draft. Sharing a lesson never includes sending the files by default.

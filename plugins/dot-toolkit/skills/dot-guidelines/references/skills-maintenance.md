# Cloud skill and plugin maintenance

Use for authorized additions, updates, selection changes, comparisons, reproduction, and interrupted maintenance. Follow [dot-guidelines](../SKILL.md) for ordinary selection and reuse of current reads. These records and paths are toolkit conventions, not platform discovery or access grants.

## Choose the operation

- **INDEX only:** read the affected entrypoints, preserve full descriptions and intentional membership, and check the resulting links. Do not fetch packages, compare every file, or require an adoption record merely to change selection.
- **Direct creation or editing:** use [directly maintained standalone skills](#directly-maintained-standalone-skills) when the installed skill is the user's working copy.
- **Proposed skill:** leave unadopted drafts outside the managed tree. For a separately authorized installation, [adopt a reviewed draft](#adopt-a-reviewed-draft).
- **Package addition or update:** use the source, local-change, and placement procedure below. A plugin is updated as a complete package; selection remains a separate decision.
- **Comparison or reproduction:** use the requested baseline and scope. A comparison does not change adopted files or records; reproduction does not authorize an upgrade.
- **Interrupted work:** reconcile actual files and the unfinished operation before continuing. Do not assume an absent response means the previous write failed.

## Package scope

Under the configured `<base>/ai-dotfiles/` root, keep standalone skills at `agents/skills/<name>/` and complete plugins at `agents/plugins/<plugin-name>/`. For Git-sourced packages, keep their adoption records at `agents/skills-state/manifests/<name>.json` and `agents/plugins-state/manifests/<plugin-name>.json`, respectively. Do not add management files inside upstream packages.

Preserve references, scripts, templates, assets, `plugin.json`, MCP configuration, client-extension files, and relative layout. Do not flatten packages or rename their source skills. Different source roots or paths claiming the same installed name require reconciliation, not an overwrite or invented alias. Keep editable source checkouts separate and exclude their `.git` metadata from adopted packages.

Copying MCP or extension files does not activate them. Do not run bundled code or acquire new dependencies merely to place a package. Activation and changes to permissions, sources, dependencies, or selected skills need their applicable authorization. Preserve unrelated work. Follow [computer checks](computer-checks.md) for supported acquisition and access; known layout transitions use [migration guide](../../../references/migration.md).

## Directly maintained standalone skills

For a standalone skill created or configured directly in the cloud, edit the authoritative copy at `agents/skills/<name>/`. Use this procedure only for new work with that intent or an established direct skill. Check existing instructions, source identity, records and pending changes for that target first. A missing manifest, an unavailable repository or a same-name folder never establishes direct management. Preserve uncertain files and hold only the conflicting operation.

- Prepare the complete skill and supporting files within the authorized location. Resolve template fields, check references, preserve edits and recheck for concurrent changes before writing. Read back the result and verify it against the intended content. On interruption, reconcile actual files and pending writes before resuming.
- Update only authorized INDEX entries and verify their links and full descriptions. Confirm access from the intended dot before applying dependent settings. No adoption manifest, second source tree, revision directories or separate inventory is needed.
- Back up only when requested or already authorized. Preserve the complete skill and applicable selection information. A backup in Git does not enroll the skill in Git updates. Recover only within the designated recovery scope. Never replace it with a newer template or switch management methods implicitly.

After the first adoption of a user-authored standalone skill, offer applicable [backup and review options](../../dot-configuration/references/automations.md#offer-related-options) once. Skip offers during ordinary edits, restoration and retries.

## Adopt a reviewed draft

Only enter this procedure for a separate installation request or an existing installation grant covering this exact candidate and destination. A request to create, review or test a skill never implies installation.

1. Match the approved revision, intended dot, source, complete files and installation name. Recheck the actual draft, its references, permissions and current target. Hold on a changed candidate, conflicting name, unreviewed side effects or unexplained edits. Retain a recoverable prior state.
2. For an approved new direct skill, use [direct maintenance](#directly-maintained-standalone-skills). For an adopted direct skill, reconcile edits against the reviewed baseline before replacement. Keep Git packages on their authorized source and revision procedure. Never overwrite them with a local draft.
3. Verify installed files and required resources before any authorized INDEX change. Installation and selection are separate decisions. An installed skill outside INDEX remains unselected. Replacing an already selected skill affects active behavior and requires permission for that change. On interruption, reconcile placement, selection and verification individually. Report the actual state and remaining work.

## Source and update policy

For Git-backed placement, updates and latest-source rebuilds, use `main` unless the user specified another branch, tag, or fixed version. Recurring updates use the same policy within their authorized targets and schedule. The recorded commit identifies the last adopted source; it is not a version pin.

Resolve the chosen ref once for each preparation attempt and obtain that revision's complete target. Use the same source resolution for packages prepared together from one repository. Do not guess another ref if it is absent, mix versions, or chase a moving branch during placement. If only unrelated repository files changed, leave an unchanged package in place.

Explicit repair or reproduction of a previous version uses that version. Scheduled recovery of a missing Git package may authorize a latest-main rebuild. Follow the task's stated policy. A missing file alone does not authorize broad updates or recreating a lost INDEX.

Client/provider-managed plugins use their supported update mechanism. These cloud-file procedures do not update a Web-installed plugin or authorize installing a second local copy as a substitute.

## Protect local changes

Before replacement, compare the installed target with its **previously adopted source revision**, not only with today's main. Use an existing reliable Git comparison or compare that revision's complete package tree with the installed tree. Include added, removed, and modified files. No persistent per-file hash inventory is required.

For a known storage gap, first follow [storage recovery checks](computer-checks.md#unavailable-or-reappearing-storage). If files or records returned at an older revision, reconcile that rollback with prior verified evidence before classifying differences; a recognizable old upstream file is not automatically an intentional local edit. Preserve uncertain differences and any later edits.

Treat differences as local changes until explained; intentional deletions and extra files matter too. Preserve their actual content or a recoverable patch with its base. Carry authorized local changes into the prepared candidate when their treatment is clear; pause only the affected target for unresolved conflicts, unexplained edits, or uncertain authority. A backup alone does not authorize discarding an edit. A note about a change does not preserve its content.

If the previous baseline is unavailable, do not infer a clean installation from a version label or fresh hashes. Preserve current content and resolve the baseline or the treatment of the differences before overwriting. An independently verified retained baseline can substitute for fetching the old source. Avoid a new baseline cache or backup system when existing source/history and retained edits suffice.

Upstream content that remains retrievable need not be copied into another full backup for each update. Keep the previous source identity and any content needed to recover local changes until the update is verified. Honor explicit backup requests; do not delete existing backups as part of an update.

## INDEX contract

`<base>/ai-dotfiles/agents/skills-state/INDEX.md` owns intentional per-skill selection for normal work, for both standalone skills and plugin skills. It includes deliberately selected operating and task skills from public or private sources; it is not a generated inventory of all manifests. Configure templates before selection and never point INDEX into another skill's assets/templates tree. Preserve its membership during description refreshes or format migration. Change membership only within the requested selection scope. Never reconstruct a missing or damaged established INDEX from all manifests. Inspect current files and known selection evidence; ask only for the selection that cannot be established. New-environment absence and a valid empty selection are different from loss or corruption.

When selection or placement changes, [review the affected fixed checks](../../dot-configuration/references/automations.md#review-fixed-checks-after-a-selection-change) if scheduled maintenance applies. For an INDEX-only request, report gaps without changing a registration. Keep a new tracked installation on the enrollment path below. A maintenance run cannot change its own registration.

The entire format is a `# Skills` title followed by zero or more entries:

```markdown
# Skills

## [example-skill](../skills/example-skill/SKILL.md)

> Full description from this skill's frontmatter.
> A second line is retained.
>
> A new paragraph is retained too.
> ## Headings inside descriptions remain quoted.
> ---

---
```

Standalone headings use the skill name and exactly `../skills/<name>/SKILL.md`, as above. Plugin headings use a qualified selection key and an exact package link:

```markdown
## [example-plugin:example-skill](../plugins/example-plugin/skills/example-skill/SKILL.md)

> Full description from the unchanged source skill.

---
```

These two forms may coexist in the same INDEX, including the same unqualified skill name in different packages. A plugin name follows Agent Plugins syntax (lowercase ASCII letters, digits, hyphens and periods, 1–64 characters, alphanumeric endpoints, no `--` or `..`); a skill name follows the standalone name rule below. Qualification does not change the source frontmatter `name`. Do not impose a combined-name length limit on this file convention. Duplicate full selection keys are invalid. Use `---` for its terminator, with blank lines between those parts. Prefix every description line with `> `, or `>` for an empty line. Remove exactly one quote prefix when reading its value. Only those top-level lines have structural meaning; this is not a general Markdown parser. A title with no entries intentionally selects nothing. Reject duplicates, unexpected content, malformed links, and out-of-scope targets without rewriting them.

Read each selected skill's frontmatter and preserve its **full parsed description value**, including meaningful line breaks and paragraphs, rather than shortening it into a purpose summary. Interpret quoted/folded/literal YAML appropriately using available reliable reading capability; when ambiguous, resolve only that entry instead of guessing and writing back. The helper validates quoted-line structure and presence, not YAML semantics or equality with frontmatter.

## Adoption records, schema 3

Keep one small UTF-8 JSON record per Git-sourced target at the existing manifest path. For all schemas, reject repeated keys in the same object at any depth, including equal values and escape-equivalent names. Preserve an ambiguous record and resolve the source before relying on it. Schema 2 is unsupported. Use schema 3 for Git sources.

```json
{
  "schemaVersion": 3,
  "name": "example-skill",
  "source": {
    "repository": "https://example.invalid/owner/repository",
    "path": "skills/example-skill",
    "ref": "main",
    "commit": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  }
}
```

`name` is the installed skill or plugin name. Plugin records also require `"kind": "plugin"`; their source path identifies the whole package. `source.commit` is the full resolved Git commit (40 or 64 lowercase hexadecimal characters), recorded only after successful adoption. It identifies the comparison baseline, not an instruction to stay on that revision. Preserve source identity when another repository uses the same name.

Use repository-relative `/` paths, or `.` for the repository root. No absolute paths, traversal, empty components, backslashes, control characters, or ill-formed Unicode. Source fields must be nonempty strings. Skill names use lowercase letters/digits and single hyphens, up to 64 characters; plugin names follow the INDEX rules above. Optional `localChanges` is a short nonempty description of adopted edits, not their backup. Do not add file/hash lists, selection flags, past verification summaries, credentials, or run history.

Existing schema-1 records remain readable. Do not rewrite or reinstall everything just to change the format. For a package adoption/update or explicitly requested record conversion, verify the source, local changes, and resulting contents before writing schema 3. An unchanged check or INDEX-only edit keeps the existing record and adopted commit; unrelated upstream changes do not require a record rewrite. Retain legacy records when they are still needed to resolve an interrupted update or explain adopted edits. Never convert unknown current contents into a trusted baseline by deleting old evidence or recalculating hashes. INDEX use does not depend on conversion.

## Check who needs the current installation

Use existing work records and coordination for the target being switched. A project in progress, an assignment, a completion or waiting indicator, or elapsed time alone cannot establish whether the installation is still in use.

- **Hold that target** while a step still relies on instructions loaded from it, needs its current files after a wait or for result verification or acceptance, or could write concurrently. Hold if the relevant use or ownership is unknown. Leave active work running and continue independent maintenance.
- **Release the hold** once those dependencies and conflicting writes have ended. A step waiting to start with the verified replacement, including after recovery, does not block placement if it needs nothing from the old installation and cannot start during the switch.
- **Check isolation** when a worker uses a separate fixed revision. Verify actual access to that revision and all required references, including for result acceptance, and rule out dependency on the live installation and conflicting writes. A label alone is insufficient. Once isolated, neither old-version use nor an outstanding independent result blocks placement.

Keep prior results with their reference revision and recoverable source. Integrate independently verified results with that attribution. They do not verify a different revision. Do not require unrelated results or interrupt a worker to force a switch.

## Apply and resume

For a Git package, follow these steps.

1. Identify the target, current source record, selected skills, and local changes. Reuse existing evidence that is still applicable. Prepare one complete candidate from the resolved Git revision, including any reconciled local changes.
2. Check the candidate's identity, required resources, references, and relevant tests. Keep existing selection; do not automatically select new bundled skills. Resolve removal or renaming of a selected skill before replacing that package.
3. Immediately before placement, recheck authority, explicit version choices, current files, selection and [use of the installation](#check-who-needs-the-current-installation). Coordinate with other users and writers so no new dependent step or conflicting write can start from the first change through the checks in step 5. If this cannot be ensured, defer that placement.
4. Place the complete candidate without mixing revisions. Compare the resulting tree with the prepared candidate, including additions and removals. Use a reliable direct comparison; [verify-skill-files](computer-checks.md) is an optional read-only helper, not a required hashing stage. A candidate that preserves local edits is the expected result, rather than the untouched upstream tree.
5. After the result and required references agree, write and read back the adopted source record. Refresh only affected INDEX descriptions or authorized membership and verify the resulting INDEX and entrypoints. Reconcile concurrent edits before each write, including unrelated changes to the shared INDEX. Release the installation for use only when its files, required references, adoption record, affected INDEX entries and entrypoints agree. A pending notification alone does not block use. Report changes and unresolved targets. Ordinary unchanged checks need no new history entry.
6. After a verified **new** branch-tracked cloud installation or when finishing its interrupted enrollment, follow [maintenance enrollment](../../dot-configuration/references/automations.md#enroll-a-new-cloud-package-in-maintenance). Installation alone authorizes no registration change. Skip offers on updates, repairs and retries. For newly installed authoring or evaluation helpers, include any undecided [review option](../../dot-configuration/references/automations.md#offer-related-options) in the same exchange.

For manual placement using directory renames, prepare the complete candidate on the destination mount. A rename cannot normally replace a nonempty directory atomically. Coordinate active use, keep the old target recoverable, and verify each switch step. A cross-mount or other move failure is not a reason to overwrite the live package file by file. Prefer an existing supported update mechanism; no new switching framework is required.

For a hold or interruption, keep only the target, old and proposed source identities, preserved changes and unfinished step needed to resume. A checked candidate is not a verified installation. On retry, reconcile the current request, files and outstanding operations before writing.

- If placement or verification of the installed files and references is unfinished, refresh the authorized tracking branch (main by default). If it advanced, prepare the entire candidate again, preserving later edits. Never complete an older attempt with files from another revision. If the change was reverted before placement and the installation still matches the adopted state, close the pending step without replacing files or rewriting the adoption record.
- Once the installed files and references pass verification, finish outstanding adoption and INDEX checks on that revision under step 5, then complete any remaining report. Do not start another update. Explicit pins and reproduction requests keep their specified revision.

An uncertain write or another active writer pauses that target; elapsed time alone does not settle ownership or completion. Keep a partial or mixed target out of use until reconciled. These instructions and read-only helpers provide no atomic update or automatic recovery engine. Preserve existing recovery materials, and distinguish a prepared candidate, applied files, and verified adoption.

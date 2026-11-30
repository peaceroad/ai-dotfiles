# Browser checks

Read when starting a preview or changing shared initialization, coupled visual assets, or explanations of blocked actions. Apply only the sections relevant to the change.

## Preview and entrypoints

Before opening a local preview, apply the network and browser-context conditions in [local previews and rendering](browser-rendering.md).

Use the existing project's preview command and the browser's supported access method. Confirm which project and version are served. When a permission depends on a private preview, check server binding and any sharing or forwarding configuration relevant to exposure; `localhost` or `127.0.0.1` in the address alone does not establish privacy. Preserve the permission's limits on uploads, data, and audience.

When shared startup code or import order changes, identify the affected entrypoints. Test initial module loading in fresh processes or equivalent isolated contexts where a shared module cache could hide an ordering defect. Then open each affected URL directly and exercise its first relevant interaction. A module-loading check does not establish browser startup, and a working preview does not establish deployment success.

For small local display changes, check the affected page and state; do not repeat unrelated entrypoints merely because the project has several.

## Coupled display assets

When a view depends on a coordinated set such as an image, mask, and overlay, preserve their relationship through loading and replacement. Check decoded dimensions, coordinate origins, scaling, and stacking where they affect alignment; equal dimensions alone do not prove that the content matches.

Try a valid set and representative missing or mismatched assets using isolated test fixtures. Confirm that failure preserves the previous coherent display or shows an explicit unavailable state, rather than silently mixing versions. Verify alignment in the rendered view, separately from metadata or decode checks. A single independent image replacement need not acquire a multi-asset protocol.

## Unmet conditions in the UI

When a UI needs to explain why an action is unavailable, distinguish the execution guard's first failure from the independent unmet conditions the user needs to see. Reuse read-only condition logic where possible without changing execution order, side effects, or success rules.

Do not evaluate a dependent condition as though its prerequisite succeeded. Mark it unavailable or not yet evaluated, and distinguish required conditions from recommendations. Exercise multiple missing conditions, then resolve one and then the remaining conditions; confirm the explanation updates and the action still cannot execute prematurely. Check reload behavior only where the state is intended to persist.

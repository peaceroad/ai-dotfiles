# Preservation cases

Keep one stable ID per required behavior and input. Reference the project's tests when they already define the cases. This record belongs to the coordinator. Give workers only the checks available for exploration.

## Case

- ID and applicable target or method
- Input or fixture reference, expected behavior and legitimate alternatives
- Why it matters, version that established it and evidence
- How to run or observe the check

## Comparison

For each round, pair baseline and candidate outcomes by ID. Record a pass, failure or unknown for each, with evidence. Report losses independently from new successes and recoveries. A missing check cannot count as a pass.

Keep checks gained by accepted versions alongside the initial ones. Preserve the old record if a requirement changes and begin a new comparison for the changed scope. A known regression case is no longer fresh confirmation.

## Optional mechanical check

For cases with pass/fail outcomes, you can store the paired results as JSON and run [check-preservation.mjs](../check-preservation.mjs) with the latest stable Node.js 26.x or 24.x. Use one record per target or method under a fixed contract. Reuse existing test data where possible. The following synthetic example shows a new success that a later proposal loses.

```json
{
  "start": "v1",
  "required": ["closed"],
  "rounds": [
    {
      "parent": "v1", "candidate": "v2", "decision": "accept",
      "evidence": "booking/first",
      "checks": [["closed", true, true], ["tentative", false, true]]
    },
    {
      "parent": "v2", "candidate": "v3", "decision": "pending",
      "evidence": "booking/shorter",
      "checks": [["closed", true, true], ["tentative", true, false], ["notice", false, true]]
    }
  ]
}
```

```sh
node examples/agent-improvement/check-preservation.mjs record.json
```

- List starting successes under `required`. Use stable version IDs, the accepted parent and a reference to the actual comparison. Each check is `[ID, parent pass, candidate pass]`. Use `null` for unknown. Include only behaviors to preserve once they work. A new goal is checked separately.
- Before choosing, add the proposal as `pending` and inspect `lost`, `missing` and `unknown`. Require a JSON report with `ok: true` and exit status 0 before accepting a preservation check. Treat empty output as an incomplete check. The example exits 1 and reports the loss of `tentative` even though the totals tie. A failed baseline on a required case needs investigation.
- Replace `pending` with the actual decision. Only `accept` advances the parent. Both `accept` and `retain` carry forward successes of the selected version. `inconclusive` and `invalid` leave state unchanged. Keep failed attempts in the record.
- Exit 0 means the recorded decisions are consistent with the supplied preservation checks. A rejected proposal can have losses. Exit 1 flags an unverified pending proposal or an inconsistent acceptance and stops at that round. Exit 2 indicates invalid input or a read error.

The checker reads one file. It cannot verify evidence references, detect edited history, measure the intended gain, approve a candidate or change files. Keep the authoritative evidence and independent decision outside the proposal.

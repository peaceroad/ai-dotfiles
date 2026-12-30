# Choosing and reviewing an improvement experiment

Which report warrants another experiment, and what evidence would change that decision? The [selection exercise](#try-a-case) ends with a proposal or a reason to stop. If the task also includes testing changes, the [review steps](#carry-a-change-into-the-next-round) describe what to keep across rounds.

The script prints synthetic prompts and checks saved material. It never calls a model, reads session history, schedules work or applies changes. The [multi-generation studies](../../evals/examples/agent-improvement/README.md) have their own protocols and checks.

## Try a case

Compare a direct request to [`agent-improve`](../../plugins/agent-eval-tools/skills/agent-improve/SKILL.md) (`base`) with the same request plus four steps for reviewing evidence (`guided`). From the repository root, use Node.js 24 or later to print one prompt in Japanese.

```sh
node examples/agent-improvement/replay.mjs A base
```

Give just the output to a fresh worker with access to the skill and its references. Allow local calculations. Keep this README, the answer file, later records and previous answers out of the worker's context. Save the answer before inspecting the expected decision.

```sh
node examples/agent-improvement/replay.mjs A guided
```

Give this output to a different fresh worker with the same skill, model settings and budget. Repeat for B and C, alternating which version goes first. The script separates the text you send. You control what else the worker can see. A and B share a case history.

## Check the decisions

Use the [criteria and recorded observations](../../evals/examples/agent-improvement/selection.json) after collecting answers. Grade the choice of experiment separately from the quality of any suggested repair. The following command verifies the six prompt hashes and recomputes the archive example offline. It does not grade new answers.

```sh
node examples/agent-improvement/replay.mjs check
```

The archive case illustrates why the identity of each check matters. For example, a suite could catch one new fault and miss one old fault. The total stays the same.

The check tries all five-input test suites. For suites that catch all the specified swaps, `sameCount` counts those matching the previous number of development faults detected. `sameChecks` counts those still detecting every previously detected development fault. It checks both readings of whether the fallback rule can move. Preserving those development detections is an additional diagnostic, separate from the original decision criteria.

See the [selection results](../../docs/agent-eval-tools/rsi/experience.md#次の実験を選ぶか見送るか) for the decisions and the limits of this exercise.

## Carry a change into the next round

Use these steps when the task includes repeated improvement. They describe a manual workflow. Keep them out of the prompts when reproducing the selection exercise.

1. **Set the scope.** Identify the accepted version, what may change, the intended gain, the budget and when to stop. Keep the acceptance criteria and independent checks outside the candidate’s control.
2. **Turn important past successes into checks.** Keep an input, the required behavior, why it matters and the evidence from the accepted version. Allow valid alternatives. A handoff can suggest where to look. Verify the claim before treating it as a requirement.
3. **Compare against the accepted version.** Run the protected cases on both versions and inspect individual losses. Test the intended gain on separate cases. If efficiency is the goal, define the unit in advance and include the cost of extra work where possible.
4. **Decide and hand off.** Keep the accepted version if a required behavior fails, the intended gain is absent or the evidence is insufficient. Record the failure with the case that exposed it. After adoption, carry forward the version and any newly important checks. Reserve fresh cases for assessing how far the change generalizes.
5. **Stop when the decision is clear or the budget is spent.** If the constraints cannot all be met, report the conflict. A change to the goal or the acceptance criteria needs a separate comparison.

For example, suppose a [booking rule](../../docs/agent-eval-tools/agent-eval-tools-use-cases.md#何を引き継ぐか) now lets an authorized emergency meeting take over a tentative reservation with the original organizer’s consent. Keep a case where the request qualifies. Change only the room’s status to closed and check that the same request is denied. A shorter rule must preserve both outcomes.

If the proposal changes **how the next worker improves the method**, keep that procedure separate from the accepted implementation. To assess its contribution, start both procedures from the same version with the same evidence and budget. Compare what each produces on fresh tasks. The [five-generation study](../../docs/agent-eval-tools/rsi/search-and-retention.md#第9段階-過去の検出を維持しながら5世代改善できるか) illustrates why a successful sequence alone cannot establish that the revised procedure caused the gains.

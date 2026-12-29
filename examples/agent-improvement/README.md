# Choosing the next improvement experiment

Can an agent find a consequential problem in a small set of reports and leave a resolved one alone? This example compares a direct request to [`agent-improve`](../../plugins/agent-eval-tools/skills/agent-improve/SKILL.md) with the same request plus four steps for reviewing evidence. Both stop at a proposal. There is no installation, scheduled job, history scan or automatic edit.

## Try a case

From the repository root, use Node.js 24 or later. The command prints one Japanese prompt containing synthetic records. It makes no model calls.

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

The check tries all five-input test suites. For suites that catch all the specified swaps, `sameCount` counts those matching the previous number of development faults detected. `sameChecks` counts those still detecting every previously detected development fault. It checks both readings of whether the fallback rule can move. Preserving those development detections is an additional diagnostic, separate from the original decision criteria.

The [research note](../../docs/agent-eval-tools/agent-rsi-research.md#13-次に何を調べるかを任せる) explains why this pilot stops at experiment selection. The [workflow evaluations](../../evals/examples/agent-improvement/README.md) cover separate experiments on discovering problems, improving a configuration over five generations and passing notes between workers.

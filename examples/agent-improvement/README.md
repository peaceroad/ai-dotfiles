# Run a self-improvement workflow

Ask an agent to follow [WORKFLOW.md](WORKFLOW.md) in a project it can inspect. The agent chooses one useful target, tests changes, checks earlier gains and can revise how it works in a later round. No installation or background service is required.

## Start with a request

From the root of this repository, try one of these requests. The first leaves the source untouched. The second authorizes local improvements.

```text
examples/agent-improvement/WORKFLOW.md に従って、このリポジトリで
改善する価値のある対象を自分で探し、比較方法を提案して。変更はしないで。
```

```text
examples/agent-improvement/WORKFLOW.md に従って、このリポジトリの
スキルを自律的に改善して。対象は任せる。最大3ラウンド。
必要なら改善方法も検証し、採用した対象の変更だけを反映して。
```

To work on another project, open it and give the agent the accessible path to this checkout's `WORKFLOW.md`. Identify the target project separately. If you copy the workflow, include `METHOD.md` and `templates/` alongside it. Include `check-preservation.mjs` if you want the optional checker. The workflow looks for [`agent-improve`](../../plugins/agent-eval-tools/skills/agent-improve/SKILL.md) explicitly. Calling the skill alone does not load these instructions.

## Carry a change into the next round

[WORKFLOW.md](WORKFLOW.md) controls scope, tests and decisions. [METHOD.md](METHOD.md) is the starting procedure for proposing changes. A method comparison tests a **copy** on downstream tasks. It can change which procedure the agent uses next without editing the workflow, the installed skill or the project's source. Keep the method fixed if there is no reason to change it.

A round is an attempt, including a rejected one. The default ceiling is three. A useful change might take just one. The agent can also stop after finding that a report is obsolete. Give a lower limit or a specific target, acceptance criterion or cost constraint when needed.

To continue across sessions, name a private record location the project permits. The following is an example with a placeholder. Use the same location on resume.

```text
今回の記録を <保存先> に残して。次のセッションで再開できるようにして。
```

```text
examples/agent-improvement/WORKFLOW.md に従って、<保存先> の記録から再開して。
適用済みの変更と残りの予算を確認し、未完了の作業だけを進めて。
```

Existing project records can serve all three purposes below. Otherwise use the templates in the designated location. With no persistent store, carry the handoff from the reply and ensure its evidence remains accessible.

- [State](templates/state.md) records the accepted versions, current attempt, effects, remaining allowance and next action.
- [Preservation cases](templates/preservation.md) keep individual successes testable. The optional [Node.js checker](check-preservation.mjs) detects missing and lost cases across recorded rounds.
- [Lessons](templates/lessons.md) link observations and rejected ideas to their evidence and conditions for reuse.

For example, suppose a [booking rule](../../docs/agent-eval-tools/agent-eval-tools-use-cases.md#何を引き継ぐか) now lets an authorized emergency meeting take over a tentative reservation with the original organizer’s consent. Keep a case where the request qualifies. Change only the room’s status to closed and check that the same request is denied. A shorter rule must preserve both outcomes.

See the [Japanese usage guide](../../docs/agent-eval-tools/agent-eval-tools-use-cases.md#自己改善を依頼する), [workflow checks](../../evals/examples/agent-improvement/workflow/README.md) and [research findings](../../docs/agent-eval-tools/agent-rsi-research.md). The [recorded comparisons](../../evals/examples/agent-improvement/README.md) use separate protocols. Running their checks replays saved evidence.

## Try a case

The earlier exercise below stops at selecting the next experiment. Keep the workflow and its records out of workers' contexts when reproducing this comparison. `replay.mjs` prints synthetic prompts and checks saved material. It never runs the workflow, calls a model or applies changes.

Compare a direct request to [`agent-improve`](../../plugins/agent-eval-tools/skills/agent-improve/SKILL.md) (`base`) with the same request plus four steps for reviewing evidence (`guided`). From the repository root, use the latest stable Node.js 26.x or 24.x to print one prompt in Japanese.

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

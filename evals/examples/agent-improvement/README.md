# 改善ワークフローの評価

[実行例](../../../examples/agent-improvement/README.md)で試せるのは、届いた記録から次の実験を選ぶところまでです。改善対象を自分で探す実験と、設定を5世代にわたって改善する実験は、それぞれ別の条件で行いました。

ここには、改善対象の選び方や、次の担当者に何を引き継ぐかを検討するための記録を置きます。改善案の採否や1回の改善実験を任せたときに `agent-improve` が効くかは、[スキルの評価](../../agent-eval-tools/agent-improve/README.md#agent-improve-の有無で結果を比べる)にまとめています。

## 次の実験を選ぶ

合成事例3件について、`agent-improve` に直接依頼する場合と、記録の確認手順を添える場合を比べました。[選択の記録](selection.json)に依頼文、判定条件、応答の要約を、[調査ノート第13節](../../../docs/agent-eval-tools/agent-rsi-research.md#13-次に何を調べるかを任せる)に選択と見送りの判断をまとめています。

## 改善対象を探す

対象を指定せずに固定版のリポジトリを渡しました。[スキルの有無を変えた追試](discovery-control.json)の `protocol.rubric` には移動前のパスを残しています。参照先は[初回の調査記録](discovery.json)の `protocol.before` です。

追試では予定と実際の割り当てが異なったため、[調査ノート第14節](../../../docs/agent-eval-tools/agent-rsi-research.md#14-改善対象を指定せずに探せるか)では、成立した組、対にならなかった実行、追加の比較を分けて扱っています。

## 5世代の改善を比べる

[比較条件](generations/protocol.json)を固定し、課題ごとに事例を順方向と逆方向で提示しました。各順序で、毎回スキルを使う場合と使わない場合を比べています。担当者が `adopt` と答えても、[共通の採用判定](generations/lineage.cjs)を通るまで設定は変わりません。

[40回の記録](generations/results.json)のキーは系列名と世代番号の組です。例えば `lake2` は `lake` の第2世代です。各世代の設定と申し送りは、初期設定とそれまでの記録から復元できます。[調査ノート第17節](../../../docs/agent-eval-tools/agent-rsi-research.md#17-同じ対象を5世代にわたって改善すると差が広がるか)に成績の推移と、採用後に成績が落ちた例を記しています。

## 申し送りの効果を比べる

[4条件の比較](handoff/protocol.json)では、申し送りを渡す条件に前の40回を再利用しました。渡さない条件でも第1世代は共通です。第2世代からは、採用済みの設定、過去の事例、採否と確認成績を残し、[依頼からメモだけを外しました](handoff/branches.cjs)。

[追加した48回の記録](handoff/results.json)には、第2〜5世代の32回と、同じ親設定から第5世代だけメモの有無を切り替えた16回が含まれます。後者は主比較の成績に含めません。[調査ノート第18節](../../../docs/agent-eval-tools/agent-rsi-research.md#18-申し送りがあると次の改善は良くなるか)で両者を区別しています。

## 保存した結果を検算する

リポジトリのルートで次を実行すると、実行例の依頼文6件と文書保管の分類規則、5世代の設定と採否、申し送りの比較を順に検算します。モデルは呼び出しません。改善対象の発見は、保存した報告と再現手順を読んで確認します。

```sh
npm run check:agent-improvement
```

個別に検算する場合は次のコマンドを使います。`--details` を付けると、各世代で試した設定の成績も表示します。

```sh
node examples/agent-improvement/replay.mjs check
node evals/examples/agent-improvement/generations/check.cjs --details
node evals/examples/agent-improvement/handoff/check.cjs --details
```

5世代の比較と申し送りの検算では、スキル側の[書店の初期設定](../../agent-eval-tools/agent-improve/full-trial/tasks.json)、[外部試験](../../agent-eval-tools/agent-improve/full-trial/external.json)、[実行器](../../agent-eval-tools/agent-improve/full-trial/engine.cjs)を参照します。[照合処理](generations/recorded-source.cjs)は `lineage.cjs` のハッシュを計算するときだけ、2つのJSONファイルへの相対パスを当時の表記に戻します。

# スキルの変更を評価する

[agent-eval-tools](../../plugins/agent-eval-tools/README.md) には、スキルやプラグインを評価する `agent-improve` と、テキスト応答を比較するランナーが入っています。

## 評価を依頼する

> $agent-improve このスキルの現行版と短縮案を比べてください。必要な確認を残しながら、不要な質問が減るかを調べてください。今回は比較だけで、ファイルは変更しないでください。

対象と期待する結果を伝えます。変更前後を同じ課題で比べ、改善した点と、これまでできていたことが維持されたかを確認します。

- [利用場面と依頼例](agent-eval-tools-use-cases.md)　既存の問題の修正、モデル更新後の再評価、改善方法そのものの比較。
- [試行数と費用の見積もり](experiment-costs.md)　実行環境の選択、モデルによる採点、呼び出し回数の試算。
- [付属ランナーの判定の読み方](../../plugins/agent-eval-tools/README.md#reading-a-result)　候補の採用、現行維持、判断保留の違い。

改善対象の発見から複数ラウンドの進行まで任せる場合は、[自己改善ワークフローの依頼例](../agent-improvement/README.md)に沿って `WORKFLOW.md` を指定します。

## 設計・検証の記録

[変更案の採用条件を決めた経緯](history/README.md) · [自己改善の第1〜9段階の結果と限界](history/rsi/README.md) · [保存結果の検算](../../evals/examples/agent-improvement/README.md#保存した結果を検算する)

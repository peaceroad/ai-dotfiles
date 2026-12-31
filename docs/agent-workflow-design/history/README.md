# 作業手順の設計と評価の記録

## 評価が中断したときの再開

[OpenAIのOutcomes](https://developers.openai.com/api/docs/guides/agents-api/sessions/outcomes)では、エージェントのターンが正常に終わると評価が始まります。[校正の試行](../../../evals/agent-design-tools/agent-workflow-design/required-check-recovery.md)では、再評価の設定だけが書かれ、次の操作が抜ける例がありました。そこで[評価の手順](../../../plugins/agent-design-tools/skills/agent-workflow-design/references/loop-patterns-and-control.md#hooks-and-evaluators-in-a-loop)に、対象版を確かめ、判定を取り直すか、新しい評価を開始するところまで書くよう加えました。

## モデルと作業条件を変えた比較

- [GPT-6.3 Astraの検証](../../prompt-design/history/gpt-6.3-design-review.md#行動を促す条件と待機の再検討)では、通知に結果が含まれる場合と、別途照会が必要な場合の手順を比較しました。
- [共用PCを使った模擬検品](shared-pc.md)には、GPT-6.2 Astraで設計した手順の比較と、記録から判定を再現する方法があります。
- [GPT-6.2対応時の評価](../../prompt-design/history/gpt-6.2-design-review.md)では、各担当に渡す指示と使うモデルの関係を調べました。
- [GPT-6 Astra向けの初回改訂](initial-review.md)と[再監査](second-review.md)には、途中で依頼の範囲が変わったときの判断、承認、保守記録をめぐる設計の経緯があります。
- [2026年9月6日の公開前確認](publication-review.md)には、何を評価記録として残したかを記載しています。

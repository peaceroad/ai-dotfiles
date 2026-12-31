# プロンプト設計の評価記録

記載したモデルやスキルの版は試行時の条件です。モデル移行の比較では、対象の版と試行条件を合わせて確認してください。

## 指示と資料をどう変えたか

2026年9月6日、数値の創作を避ける指示が設定値の提案まで妨げかねなかったため、依頼に応じて提案できる条件を明記しました。この判断は指示文の点検に基づきます。[当時の確認内容](initial-review.md#9月6日の数値設定に関する補足)と[変更した版の記録](../../../evals/agent-design-tools/prompt-design/numeric-settings-review-manifest.json)に、修正範囲と確認方法を残しています。

- [2026年11月21日　組み込みのskill-creatorとの役割分担](2026-11-21-skill-creator.md)
- [GPT-6 Astraの公開記事と設計手順の照合](astra-blog-review.md) · [モデル別資料の選び方](model-reference-review.md)
- [Gemini向けの参照資料を選んだ経緯](gemini-reference-review.md)

## OpenAI向けの指示

- [スキル名の比較と併用の試行](../../../evals/agent-design-tools/prompt-design/skill-discovery-and-routing.md#選択の再集計と併用の試行)では、命名や説明文を`skill-creator`に任せる選択も認めると、現行名と改名案の差が小さくなりました。スキルの新設、抽出プロンプトの作成、台帳の回答を待つ手順を一緒に依頼した例では、Codex組み込みの`skill-creator`と、同梱の`prompt-design`、`agent-workflow-design`を使ったとの報告がありました。改名を検討するときは、最初に選ばれた名前に加えて、[依頼に応じた役割分担](../skill-creator-prompt-design-agent-workflow-design.md#具体的な依頼での選び方)と成果物を確認します。
- [GPT-6.3 Astraの設計と評価](gpt-6.3-design-review.md)では、別の担当が指示を使って乗客への通知を書き、画面とPDFの検証や色校で取るべき行動を机上で判断しました。監視の課題では、終了条件を手順にどう書いたかを確かめました。[入力と応答の抜粋](../../../evals/agent-design-tools/prompt-design/gpt-6.3-design-trials.md)には、両スキルを併用した図書館の試行もあります。
- [GPT-6.2の評価](gpt-6.2-design-review.md)では、モデル別資料の選択と、数量が何を指すかを保てるかを調べました。[当時の依頼と対象版](../../../evals/agent-design-tools/prompt-design/gpt-6.2-target-routing.md)から比較条件を確認できます。
- [GPT-6 Astraの初回評価](initial-review.md)には、9件の依頼、生成した指示を使った2件の試行、[要約で根拠を保つための追試](source-preservation-review.md)と、その後の改訂経緯をまとめています。GPT-5.6向け参照の復元もこの時期の記録です。

## Gemini向けの指示

[2026年12月29日の再評価](gemini-instruction-review.md#12月後半の再評価)では、HeliumでPDFの紙面と埋め込みテキストを比較する方法や、管理エージェントに新しいSkillが反映される条件を確認しました。

[共通スキルの更新後の再評価](gemini-instruction-review.md#共通スキルのgpt-63対応後に確認したこと)では、製品によって指示や設定がどう変わるかを、公式資料と[確認用の依頼](../../../evals/agent-design-tools/gemini-instruction-design/runtime-and-media-checks.md)に照らして調べました。

[以前のCodexでの試行](gemini-instruction-review.md#前回の評価と判断)には、12件の依頼でのスキル選択、Appsと画像の指示を組み合わせた例、履歴や画像・動画の条件を補った後の5件があります。[Workspaceの2件](../../../evals/agent-design-tools/gemini-instruction-design/workspace-forward-checks.json)では、手動で使う文章作成用Skillと、定期実行するteam miniを扱いました。Geminiの各製品での取り込み、自動選択、共有、実行は未検証です。

過去の版を調べる場合は、[Gemini 4向けの再構築](gemini-4-rewrite.md)、[使いやすさの評価](gemini-usability-review.md)、[公式仕様との照合](gemini-4-prompt-audit.md)、[2026年11月21日のNeon対応と12月1日の訂正](gemini-4-neon-review.md)を参照してください。各記録の対象は試行時の版です。

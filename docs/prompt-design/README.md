# prompt-designの使い方と評価

「毎回、申込者に次の行動を案内する」という指示を、申込の修正が必要な人にも、すでに手続きが済んだ人にも使うとします。後者にまで確認や問い合わせを勧めてしまうときは、**どんな場合に、誰に、何を伝えるか**を見直します。

[prompt-design](../../plugins/agent-design-tools/skills/prompt-design/SKILL.md)を使うと、こうした判断をプロンプト、`AGENTS.md`、スキルの指示文、ツールの説明に書き込めます。新しく指示を作るほか、既存の指示をレビューしたり、意図したとおりに動かなかった原因を調べたりできます。

[導入方法](../../plugins/agent-design-tools/README.md#installation-and-updates) · [スキルの使い分け](skill-creator-prompt-design-agent-workflow-design.md) · [GPT-6.3 Astraへの移行と評価](gpt-6.3-design-review.md)

## 図書館の利用者向け通知を例に試す

図書館で、資料の写しを申し込んだ人に照合結果を知らせるとします。Codexに頼むのは、通知の作成に繰り返し使える指示文です。

> $prompt-design 図書館の申込記録から、本人に状況と必要な手続きを伝えるためのプロンプトを書いてください。記録には内部メモと訂正履歴があります。通知を作るモデルの出力は、文字列の申込番号 `id` と本文 `message` だけを持つJSONオブジェクト1件です。番号の先頭の0も残します。今回は、そのまま使えるプロンプトだけを返してください。

この依頼に対するプロンプトの作例です。

> 申込記録を読み、本人向けに現在の状況と必要な手続きを簡潔に伝えてください。確定した訂正を優先し、内部メモや推測を本文に含めません。必須の手続きと注意事項は残します。任意の確認は本人の役に立つ場合に限って勧め、状況を伝えれば十分ならそこで終えます。記録に期限がないだけで「未定」とは書きません。申込番号を原表記の文字列で `id` に、通知本文を `message` に入れ、その2項目だけのJSONオブジェクトを1件返してください。

### 指示を使って確かめる

作った指示は、必要な行動が異なる記録で試します。たとえば、次のような架空の記録を用意します。

- **交付済み**の記録には「写しを窓口で手渡した。受領確認済み」とあり、内部メモには来館を勧める案が残っています。交付済みと伝えれば目的を果たせるので、再来館を求める必要はありません。
- **修正が必要な申込**では、著者名の入力漏れがあり、申込画面での修正期限が6月4日から6月6日に訂正されています。どこで何をいつまでに直すかを、訂正後の情報で案内します。
- **期限の記録がない申込**では、修正が必要だとわかっていても、期限がまだ決まっていないとは言い切れません。わかっている手続きは伝え、期限の記載がないという理由だけで問い合わせを求めていないかを見ます。

著者名の修正が必要な申込の番号が`0042`なら、通知を作るモデルには次のような出力を期待します。

```json
{"id":"0042","message":"著者名が入力されていません。6月6日までに申込画面で入力してください。"}
```

どの例でも、JSONを読み取れるか、申込番号が文字列のままか、内部メモが本文に混ざっていないかを確かめます。形式を機械的に検査できる場合も、本文の判断は元の記録と照らし合わせます。

### 既存の指示を見直す

今の指示、問題が起きた入力と出力、期待した結果を一緒に渡します。「原因と影響を報告して」と頼めばレビューまで、「必要ならこのファイルを直して」と頼めば修正と確認までが対象です。指示に反した出力が1件あったときは、元の指示が実際に読み込まれたか、訂正履歴が入力に含まれていたかも調べます。

照合が終わらなかったり、再開時に同じ申込を二重に処理したりする場合は、[agent-workflow-design](../agent-workflow-design/README.md)で結果の受け取り方や再開手順も見直します。

## どのモデルに向けて書くか

CodexやOpenAI向けの依頼で利用先が決まっていない場合は、[GPT-6.3 Astra](../../plugins/agent-design-tools/skills/prompt-design/references/openai-gpt-6.3-astra-prompt-design.md)を想定します。使うモデルが決まっていれば、短い文言修正でもそのモデルに合わせます。既存の利用先には[GPT-6.2 AstraとSol](../../plugins/agent-design-tools/skills/prompt-design/references/openai-gpt-6.2-prompt-design.md)、[GPT-6 Astra](../../plugins/agent-design-tools/skills/prompt-design/references/openai-gpt-6-astra-prompt-design.md)の資料があります。

モデルを移行するときは、まず移行先で今の指示を試します。比較する条件や、共通の指示をどこまで絞るかは[6.3への移行例](gpt-6.3-design-review.md#移行で何を残すか)を参照してください。実際に使うモデルや推論レベルは実行環境で設定します。

## Geminiの製品に合わせる場合

Gemini AppsのSkillやWorkspaceで使う指示を作るときは、同梱の[gemini-instruction-design](../../plugins/agent-design-tools/skills/gemini-instruction-design/SKILL.md)に、利用先と欲しい成果物を伝えます。たとえば既存のGemを移すなら、今の指示と参照資料を添え、編集画面に貼る文面が欲しいのか、インポート用のファイルが必要なのかを指定します。

[Workspaceとminisの資料](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/workspace-agents.md)では、Skillの所有者やDriveの閲覧権限、routineとflowの違いを説明しています。承認の手順、実行中の処理を止める方法、今後の定期実行を止める方法も確認できます。

画像を作る指示なら[Nano Banana 3の資料](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/image-prompts.md)も使います。汎用モデルの対象はGemini 4 Carbon、Neon、Hydrogenです。製品や媒体ごとの範囲は[プラグインのREADME](../../plugins/agent-design-tools/README.md#how-gemini-design-works)で確認できます。

## 数値設定を提案する範囲の調整

「300字程度」を「300字以内」に変えると、目安が上限になります。同じように、既存の指示の文言を直すだけの依頼で再試行回数や予算を書き足すと、元になかった制約が生まれます。

一方、「初期設定では何回まで再試行するかも提案して」という依頼なら、ツールや実行環境の上限を守り、理由を添えて調整可能な値を提案できます。提案値、実測値、すでに決まっている上限を区別し、実際に設定を変更する範囲も確認します。

2026年9月6日、数値の創作を避ける指示が設定値の提案まで妨げかねなかったため、依頼に応じて提案できる条件を明記しました。この判断は指示文の点検に基づきます。[当時の確認内容](history/initial-review.md#9月6日の数値設定に関する補足)と[変更した版の記録](../../evals/agent-design-tools/prompt-design/numeric-settings-review-manifest.json)に、修正範囲と確認方法を残しています。

## 評価記録を読む

### OpenAI向けの指示

- [GPT-6.3 Astraの設計と評価](gpt-6.3-design-review.md)では、別の担当が指示を使って乗客への通知を書き、画面とPDFの検証や色校で取るべき行動を机上で判断しました。監視の課題では、終了条件を手順にどう書いたかを確かめました。[入力と応答の抜粋](../../evals/agent-design-tools/prompt-design/gpt-6.3-design-trials.md)には、両スキルを併用した図書館の試行もあります。
- [GPT-6.2の評価](gpt-6.2-design-review.md)では、モデル別資料の選択と、数量が何を指すかを保てるかを調べました。[当時の依頼と対象版](../../evals/agent-design-tools/prompt-design/gpt-6.2-target-routing.md)から比較条件を確認できます。
- [GPT-6 Astraの初回評価](history/initial-review.md)には、9件の依頼、生成した指示を使った2件の試行、[要約で根拠を保つための追試](history/source-preservation-review.md)と、その後の改訂経緯をまとめています。GPT-5.6向け参照の復元もこの時期の記録です。

### Gemini向けの指示

[全体評価](gemini-instruction-review.md)では、12件の依頼でのスキル選択、Appsと画像を組み合わせた試行、履歴や画像・動画の条件を補正した後の5件を扱います。[Workspaceの2件](../../evals/agent-design-tools/gemini-instruction-design/workspace-forward-checks.json)では、手動で使う文章作成用Skillに定期処理を加えず、team miniの設計でデータの利用条件と停止操作を区別できました。これらはCodexでの確認です。Geminiの各製品での取り込み、自動選択、共有、実行は未検証です。

過去の版を調べる場合は、[Gemini 4向けの再構築](history/gemini-4-rewrite.md)、[使いやすさの評価](history/gemini-usability-review.md)、[公式仕様との照合](history/gemini-4-prompt-audit.md)、[Neon対応時の評価](gemini-4-neon-review.md)を参照してください。各記録の対象は試行時の版です。

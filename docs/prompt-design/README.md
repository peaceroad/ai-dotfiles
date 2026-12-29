# prompt-designの使い方と評価

「毎回、申込者に次の行動を案内する」という指示を、申込の修正が必要な人にも、すでに手続きが済んだ人にも使うとします。後者にまで確認や問い合わせを勧めてしまうときは、**どんな場合に、誰に、何を伝えるか**を見直します。

[prompt-design](../../plugins/agent-design-tools/skills/prompt-design/SKILL.md)を使うと、こうした判断をプロンプト、`AGENTS.md`、スキルの指示文、ツールの説明に書き込めます。新しく指示を作るほか、既存の指示をレビューしたり、意図したとおりに動かなかった原因を調べたりできます。

[導入方法](../../plugins/agent-design-tools/README.md#installation-and-updates) · [スキルの使い分け](skill-creator-prompt-design-agent-workflow-design.md) · [GPT-6.3 Astraへの移行と評価](gpt-6.3-design-review.md) · [Gemini向けの依頼例](#geminiの製品に合わせる場合)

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

CodexやOpenAI向けの依頼で利用先が決まっていない場合は、[GPT-6.3 Astra](../../plugins/agent-design-tools/skills/prompt-design/references/openai-gpt-6.3-astra-prompt-design.md)を想定します。すでに[GPT-6.2 Sol](../../plugins/agent-design-tools/skills/prompt-design/references/openai-gpt-6.2-sol-prompt-design.md)で使っている指示の文言を直す場合は、Solに合わせます。ほかの利用先が決まっていれば、そのモデルに合う資料を使います。

モデルを移行するときは、まず移行先で今の指示を試します。比較する条件や、共通の指示をどこまで絞るかは[6.3への移行例](gpt-6.3-design-review.md#移行で何を残すか)を参照してください。実際に使うモデルや推論レベルは実行環境で設定します。

## Geminiの製品に合わせる場合

Gemini向けの指示をCodexで作るときは、[gemini-instruction-design](../../plugins/agent-design-tools/skills/gemini-instruction-design/SKILL.md)に、**どこで、誰が、何を受け取るか**を伝えます。汎用モデルの対象はGemini Carbon、Neon、Hydrogen、Heliumです。図書館の通知案をGemini Appsで繰り返し作るなら、次のように頼めます。

> $gemini-instruction-design 図書館の職員がGemini Appsで使うSkillを作ってください。毎回、申込記録を1件渡します。確定した訂正を優先し、内部メモを伏せて、本人に必要な手続きを案内します。交付と受領確認が済んだ人には再来館を求めません。館内システムに取り込むため、出力は申込番号 `id` と通知案 `message` だけのJSONにします。番号は先頭の0も含めて文字列のまま残します。送信はしません。編集画面に貼る名前、説明、指示文をください。

申込記録は使うたびに渡し、共有するSkillには判断の基準と出力形式を残します。作った指示を[先ほどの3例](#指示を使って確かめる)で試すと、番号の先頭の0や訂正後の期限が残るかを確認できます。既存のGemを移すときは元の指示と利用資料を添えてください。[Appsの資料](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/apps-skills.md)では、インポート用のファイルが欲しい場合や、同僚と共有する場合の条件も扱います。

Gmailで職員が下書きを確認するなら、館内システム用のJSONは不要です。作成した指示を添えて次のように頼めます。

> $gemini-instruction-design この通知用の指示を、職員がGmailで使うWorkspace StudioのSkillに直してください。判断の基準は残し、職員が確認するメール本文案だけを返します。表記は各館の用語集に合わせます。用語集のDriveリンクはあとで入れるので、挿入箇所を示してください。送信はしません。

[Workspace StudioのSkill](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/workspace-agents.md)には、用語集へのリンクを入れ、各館の職員が開けることを確かめます。定期実行も設計するなら、どのアカウントや専用エージェント（mini）が実行するか、誰が結果を承認するか、実行中の処理と次回以降の予定をどう止めるかも伝えます。

### CLIやAPIで使う場合

[Gemini CLI](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/cli-instructions.md)（`gemini`）にプロジェクトの規約を読ませるなら、`GEMINI.md` などの指示ファイルを指定します。コマンドから直接Gemini APIを呼ぶ場合は `gemini-api` と伝えます。

手元の[Antigravityアプリ](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/antigravity-instructions.md)で使っている規約を[APIで呼び出すエージェント](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/api-instructions.md#managed-antigravity-agents)にも適用するなら、規約を実行先に配置します。テンプレートで通知用のSkillを更新しても、既存の作業環境にある `SKILL.md` は置き換わりません。変更が反映されないときは、[実行先で読み込まれたファイルの版](gemini-instruction-review.md#管理エージェントの更新で残るもの)を確認してください。

APIで会話を続ける場合は、どの指示が次の質問にも必要か、履歴をどこに保存するかを伝えます。[回答に毎回ページ番号を添える例](gemini-instruction-review.md#apiで報告書のページ番号を毎回示す)では、会話の履歴と毎回渡す設定を分けています。

### 画像や動画を扱う場合

「動画を見て警告の表示時刻を調べる指示」には[映像から根拠を読み取るための資料](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/multimodal-inputs.md)を使います。「動画を4秒延長する指示」なら[動画生成の資料](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/video-prompts.md)を使います。画像編集用のプロンプトを作るApps Skillなら、Appsと[Nano Banana 3](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/image-prompts.md)の両方を参照します。

[プラグインのREADME](../../plugins/agent-design-tools/README.md#how-gemini-design-works)から、製品と媒体ごとの資料を開けます。

## 数値設定を提案する範囲の調整

「300字程度」を「300字以内」に変えると、目安が上限になります。同じように、既存の指示の文言を直すだけの依頼で再試行回数や予算を書き足すと、元になかった制約が生まれます。

一方、「初期設定では何回まで再試行するかも提案して」という依頼なら、ツールや実行環境の上限を守り、理由を添えて調整可能な値を提案できます。提案値、実測値、すでに決まっている上限を区別し、実際に設定を変更する範囲も確認します。

2026年9月6日、数値の創作を避ける指示が設定値の提案まで妨げかねなかったため、依頼に応じて提案できる条件を明記しました。この判断は指示文の点検に基づきます。[当時の確認内容](history/initial-review.md#9月6日の数値設定に関する補足)と[変更した版の記録](../../evals/agent-design-tools/prompt-design/numeric-settings-review-manifest.json)に、修正範囲と確認方法を残しています。

## 評価記録を読む

### OpenAI向けの指示

- [スキル名の比較と併用の試行](../../evals/agent-design-tools/prompt-design/skill-discovery-and-routing.md#選択の再集計と併用の試行)では、命名や説明文を`skill-creator`に任せる選択も認めると、現行名と改名案の差が小さくなりました。スキルの新設、抽出プロンプトの作成、台帳の回答を待つ手順を一緒に依頼した例では、Codex組み込みの`skill-creator`と、同梱の`prompt-design`、`agent-workflow-design`を使ったとの報告がありました。改名を検討するときは、最初に選ばれた名前に加えて、[依頼に応じた役割分担](skill-creator-prompt-design-agent-workflow-design.md#具体的な依頼での選び方)と成果物を確認します。
- [GPT-6.3 Astraの設計と評価](gpt-6.3-design-review.md)では、別の担当が指示を使って乗客への通知を書き、画面とPDFの検証や色校で取るべき行動を机上で判断しました。監視の課題では、終了条件を手順にどう書いたかを確かめました。[入力と応答の抜粋](../../evals/agent-design-tools/prompt-design/gpt-6.3-design-trials.md)には、両スキルを併用した図書館の試行もあります。
- [GPT-6.2の評価](gpt-6.2-design-review.md)では、モデル別資料の選択と、数量が何を指すかを保てるかを調べました。[当時の依頼と対象版](../../evals/agent-design-tools/prompt-design/gpt-6.2-target-routing.md)から比較条件を確認できます。
- [GPT-6 Astraの初回評価](history/initial-review.md)には、9件の依頼、生成した指示を使った2件の試行、[要約で根拠を保つための追試](history/source-preservation-review.md)と、その後の改訂経緯をまとめています。GPT-5.6向け参照の復元もこの時期の記録です。

### Gemini向けの指示

[12月後半の再評価](gemini-instruction-review.md#12月後半の再評価)では、HeliumでPDFの紙面と埋め込みテキストを比較する方法や、管理エージェントに新しいSkillが反映される条件を確認しました。

[共通スキルの更新後の再評価](gemini-instruction-review.md#共通スキルのgpt-63対応後に確認したこと)では、製品によって指示や設定がどう変わるかを、公式資料と[確認用の依頼](../../evals/agent-design-tools/gemini-instruction-design/runtime-and-media-checks.md)に照らして調べました。

[以前のCodexでの試行](gemini-instruction-review.md#前回の評価と判断)には、12件の依頼でのスキル選択、Appsと画像の指示を組み合わせた例、履歴や画像・動画の条件を補った後の5件があります。[Workspaceの2件](../../evals/agent-design-tools/gemini-instruction-design/workspace-forward-checks.json)では、手動で使う文章作成用Skillと、定期実行するteam miniを扱いました。Geminiの各製品での取り込み、自動選択、共有、実行は未検証です。

過去の版を調べる場合は、[Gemini 4向けの再構築](history/gemini-4-rewrite.md)、[使いやすさの評価](history/gemini-usability-review.md)、[公式仕様との照合](history/gemini-4-prompt-audit.md)、[Neon対応時の評価](gemini-4-neon-review.md)を参照してください。各記録の対象は試行時の版です。

# skill-creator、prompt-design、agent-workflow-designの使い分け

図書館で「申込者に結果を知らせる」仕事を例に考えます。**通知を書くための指示**が欲しいとき、**各館の照合結果を待つ手順**が欲しいとき、**両方を繰り返し使えるCodexスキル**にしたいときで、最初に使うスキルが変わります。

[Codexでの依頼例](#図書館の仕事をどこまで頼むか) · [Gemini向けの指示](#geminiの製品で使う指示を作る) · [対象モデルの選び方](#対象モデルと参照の分担) · [成果物の確認](#作ったものをどう確かめるか) · [保守に使う資料](#スキルを保守するときの資料と記録)

## 具体的な依頼での選び方

- **モデルに渡す指示を作る、直す、レビューする**ときは、[prompt-design](../../plugins/agent-design-tools/skills/prompt-design/SKILL.md)を使います。プロンプト、`AGENTS.md`、スキル本文、ツールの説明などが対象です。
- **複数の処理をどう進め、どこで待ち、どう再開するかを決める**ときは、[agent-workflow-design](../../plugins/agent-design-tools/skills/agent-workflow-design/SKILL.md)を使います。定期実行や、途中で依頼が変わる仕事にも使えます。
- **Geminiに渡す指示やGemini Appsで使うSkillを作る**ときは、[gemini-instruction-design](../../plugins/agent-design-tools/skills/gemini-instruction-design/SKILL.md)で、利用する製品と成果物に合わせます。
- **Codexスキルを新しく作る、構造を変える**ときは、Codex組み込みの[skill-creator](https://github.com/openai/codex/blob/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/skills/src/assets/samples/skill-creator/SKILL.md)から始めます。指示や手順も設計する場合は、該当するスキルを組み合わせます。

[agent-design-tools](../../plugins/agent-design-tools/README.md#installation-and-updates)には、最初の3つのスキルが含まれます。

通知を1通書いたり、資料を要約したり、コードを修正したりしてほしい場合は、その仕事を直接頼めます。

## 図書館の仕事をどこまで頼むか

Codexでは、`$`に続けてスキル名を指定できます。欲しい成果物に合わせて、次の例を使ってください。

### 通知を書くための指示が欲しい

> `$prompt-design` 図書館の申込記録から、利用者向けの短い通知を作るプロンプトを書いてください。訂正後の情報を使い、内部メモは載せません。必要な手続きがあれば案内し、写しの交付が済んだ人に再来館を求めないでください。返してほしいのはプロンプトだけです。

ここで決めるのは、通知を作るモデルが何を根拠に、誰に、どこまで伝えるかです。既存の指示があるなら、期待と違った出力も添えると原因を調べやすくなります。[入力を変えて試す例](README.md#指示を使って確かめる)では、交付済み、修正が必要、期限の記載がない場合を比べています。

### 照合結果を受け取る手順が欲しい

> `$agent-workflow-design` A館にはこちらから受付番号で照会します。B館はこちらからの照会を受け付けず、結果を通知します。申込が途中で訂正されたり、接続が切れたりしても、古い結果を採用せず、二重に依頼しない手順を作ってください。実際の照合や送信はしません。

この場合は、どの結果を使えるか、何を待つか、すでに依頼が届いているかをどう確認するかが中心です。ツールが返す項目の説明だけなら`prompt-design`で足りることがあります。[照合の進め方と再開の例](../agent-workflow-design/README.md#図書館の照合手順を設計する)では、結果が届いた後の分岐や再送の条件まで決めています。

### 毎回使えるCodexスキルにしたい

> `$skill-creator` 図書館の照合結果を確認して通知案を作るCodexスキルを新設してください。添付の照合手順は `$agent-workflow-design` で、通知用の指示は `$prompt-design` で見直してください。通知案の作成までが対象です。利用者への送信は含めません。

この例では、3つとも使ってほしいので、依頼文にそれぞれの名前と役割を書いています。`skill-creator`で、どんな依頼で使うか、普段の判断を`SKILL.md`のどこに置くか、館ごとの手順をどう参照するかを決めます。ほかの2つを使って照会や再開の手順と通知用の指示を確かめ、成果物は一つのスキルにまとめます。

たとえば、照合済みの記録を渡すたびに通知案を返すスキルなら、毎回その場で処理を終えられます。定期起動や再開用のファイルは、実際に必要になった時点で設計します。

## Geminiの製品で使う指示を作る

図書館の職員がGemini Appsで通知案を作るなら、Codexで設計するときも `gemini-instruction-design` から始めます。編集画面に貼る文面か、インポート用のファイルかを指定できます。[AppsとGmailの依頼例](README.md#geminiの製品に合わせる場合)では、同じ申込記録から、システムに渡すJSONと職員が読むメール本文案を作り分けます。

すでに週次の処理があり、そこで使う指示だけを直すなら、文面と参照資料を見直します。**定期実行の仕組みから設計する**なら、`agent-workflow-design` も使います。たとえば、前の処理が終わる前に次の開始時刻を迎えた場合の扱いを決めます。

個別に導入する場合は、Gemini用スキルと共通の `prompt-design` をそろえ、委任、待機、復旧などを設計するときに `agent-workflow-design` を加えます。完成したSkillを使う職員が、設計用のスキルを導入する必要はありません。CLI、Antigravity、API、画像や動画のプロンプトについては[製品・媒体別の案内](../../plugins/agent-design-tools/README.md#how-gemini-design-works)を参照してください。

## 対象モデルと参照の分担

指示を作成するときは、**その指示を受け取るモデル**に合わせます。`prompt-design`が見るのは、依頼で指定された移行先、会話で決まった前提、既存の導入先です。

- Codexで単に「プロンプトを書いて」「スキルの指示を書いて」と頼み、利用先が決まっていない場合は、[GPT-6.3 Astra](../../plugins/agent-design-tools/skills/prompt-design/references/openai-gpt-6.3-astra-prompt-design.md)を想定します。
- 「GPT-6.2 Solで動く担当の指示を直して」ならSol向けです。「その担当を6.3に移すので指示を書き直して」なら6.3向けです。
- 複数のモデルで同じ指示を使う場合は、[利用先ごとに資料を選び](../../plugins/agent-design-tools/skills/prompt-design/SKILL.md#reference-loading)、すべての利用先で必要な条件を保ちます。

`agent-workflow-design`で待機や復旧だけを設計する場合、モデルを選ぶ必要はありません。担当に渡す指示も作るなら、その部分に上の考え方を使います。

作業を別のエージェントに任せるときは、そのエージェントに指定されたモデルと推論レベル、または委任元から引き継ぐ設定に従います。どのモデルに任せるかも依頼の範囲に含まれ、実行環境で選べる場合は、必要な能力、難しさ、待ち時間、費用を[担当ごとに検討します](../../plugins/agent-design-tools/skills/agent-workflow-design/references/loop-patterns-and-control.md#parallel-work-and-resource-control)。

たとえば、指示の設計を`xhigh`、通知の作成を`medium`で行うなら、出来上がった指示を`medium`で試して通知まで確かめます。[6.3での比較](gpt-6.3-design-review.md#行動を促す条件と待機の再検討)に、この組み合わせの例があります。

## 複数のスキルが関わるときの判断

### 選ばれる条件を直すか、構造を変えるか

スキルが意図どおりに選ばれないときは、まず自動選択が有効か、モデルが最初に見る一覧に何が載っているかを確認します。[Codex CLI 0.176.0以降](https://learn.chatgpt.com/docs/build-skills#skill-descriptions-in-codex-cli)の既定では、名前と場所だけが載ります。「通知文を書く」と「通知文を作るプロンプトを設計する」を区別できるかは、まず名前だけで試せます。

`SKILL.md`の`description`は引き続き必要です。[Claude Code](https://code.claude.com/docs/en/skills)や[説明を初期一覧に含める設定のCodex CLI](../skill-development/codex-skills-and-plugins.md#codex-cliが最初にモデルに見せる情報)では、どんな依頼で使い、どんな依頼は対象外かを判断する手がかりになります。改名する前に、同じ依頼で候補を比べ、`$スキル名`で呼び出している箇所への影響も確認します。

スキルの命名や説明文の修正は、`skill-creator`だけで目的を満たせる場合もあります。文言のレビューを`prompt-design`に任せたい場合は、名前を指定できます。

> `$prompt-design` 請求書PDFから明細を抽出するスキルです。請求書について質問しただけでも選ばれます。名前と説明文を見て、どこを直せばよいか提案してください。ファイルは変更しません。

実際に改名して配置や`agents/openai.yaml`の表示情報まで変えるときや、資料の分け方を変えるときは、`skill-creator`で構造から確認します。どのスキルから始めても、利用先の指示の優先順位や権限は変わりません。

### モデルに伝えることと、実装で保証すること

通知の例なら、訂正後の期限を選ぶのはモデルの判断です。申込番号の型はスキーマで検査でき、同じ依頼を再送しても重複しないかはツールの仕様と実装で決まります。指示に「重複させない」と書いただけでは、切断後の再送が安全かはわかりません。処理の開始時刻や再試行の回数を実行環境で記録できるかも確認します。

OpenAI APIの組み合わせは[API向け資料](../../plugins/agent-design-tools/skills/prompt-design/references/openai-tools-and-runtime.md)と公式仕様で確認します。Codexなどの製品では、その製品が提供する操作と制約を使います。[ワークフロー側の資料](../../plugins/agent-design-tools/skills/agent-workflow-design/SKILL.md#reference-routing)は、進行、再開、権限や評価の設計に応じて選べます。

### どこまで進めてよいか

レビューや計画を頼まれたら、調査して所見や案を返します。例に含まれる送信、公開、更新を実行する権限は、その例からは得られません。修正まで依頼されていれば、すでに得ている許可の範囲で直し、結果を確かめます。

追加の承認が必要なら、その操作を保留し、許可された作業を先に進めます。通知案を作ってから送信の承認を受ける手順なら、承認者は実際の文面を見て判断できます。無回答や時間の経過を承認とは扱いません。

手段の故障と操作自体の禁止でも、続けられる範囲は変わります。[画面とPDFを確認する例](../agent-workflow-design/README.md#作業を続ける条件と止める条件)では、代わりの手段を使える場合と、成果物を変えるために相談が必要な場合を説明しています。数値の上限や目安を扱うときは、[設定値の提案まで依頼されたか](README.md#数値設定を提案する範囲の調整)も確認します。

## 作ったものをどう確かめるか

同じ成果物を複数の観点から見た場合、共通する検査結果は再利用できます。確認する範囲は、何が変わったかと、失敗したときの影響で決めます。

スキルの選ばれ方を調べるときは、同じ仕事を任せられる候補と、組み合わせると別の役割を担う候補を分けます。たとえば、通知文を作るプロンプトと照合結果を待つ手順を一緒に頼んだら、最初にどちらを選んだかに加えて、両方が成果物に含まれるかを確認します。単独の依頼も試すと、必要のない手順まで追加していないかがわかります。

1. **スキルの構造を確認する。** 名前、先頭のメタデータ、参照先、必要なスクリプトがそろい、配布先から読めることを確かめます。
2. **指示と手順を読む。** 使ってよい根拠、例外、担当、承認、待機と完了の条件が伝わるかを見ます。既存の指示を短くしたときは、必須条件が目安に変わっていないかも比べます。
3. **使った結果を確かめる。** 以前失敗した入力、うまく扱えていた入力、新しい入力を選びます。図書館の例なら、生成された通知と、切断後に発行した照会や再送の記録を確認します。机上で選んだ操作と、実際に外部で完了した操作は分けて報告します。

複雑な作業では、委任が許されていれば別の担当に試してもらう方法もあります。モデルの採点で改訂の採否を決める場合は、独立に確認した例や担当者の判断と照らし、提示順や文章量で判定が偏らないかも確かめます。候補を合格させるために[評価基準](../../plugins/agent-design-tools/skills/agent-workflow-design/references/state-evidence-and-recovery.md#evidence-and-evaluation)を緩めたり、保存した証拠を書き換えたり、必要な承認を省いたりしないようにします。

### 現行版と候補のどちらを残すか

指示の整理や文言修正なら、変更箇所に応じて上の確認を行います。「同じ条件で試して、改善したほうを残す」といった比較には、別のプラグインに含まれる[agent-improve](../../plugins/agent-eval-tools/README.md)を使えます。比較する入力、予算、採否の基準を先に決めます。比較だけを依頼された場合は結果を報告します。

同じ版と条件であれば、[作成時の検証を比較にも使えます](../../plugins/agent-eval-tools/skills/agent-improve/references/improvement.md#authoring-within-an-experiment)。候補だけを試しても、旧版より改善したかはわかりません。所要時間を比べるなら、生成だけで済むのか、レビューや統合まで含めるのかもそろえます。

## スキルを保守するときの資料と記録

実行のたびに同じ問題が起きるなら、使用した版、実際に読まれた資料、入力、成果物、操作の記録を照らし合わせます。たとえば取得済みの承認を再び求めた場合、承認の情報が次の担当に届いていないのか、以前の承認を無視するよう指示されているのかで、直す場所が変わります。

[実行記録を使った改善](../../plugins/agent-design-tools/skills/agent-workflow-design/references/agent-improvement-and-rsi.md)では、1件の成果物の修正、再利用する手順やツールの改善、AI研究の支援を区別しています。[改善方法そのものを評価する場合](../../plugins/agent-eval-tools/skills/agent-improve/references/improvement.md#self-application)は、何を測り、いつ実験を終えるかを別に決めます。再帰的自己改善（RSI）を論じるには、その変更が次の改善を行う能力にどう影響したかまで確認する必要があります。

### 実行中に読む資料と、保守のために残す資料

[Agent Skills仕様](https://agentskills.io/specification)では`SKILL.md`が必須で、ほかのファイルやディレクトリも置けます。`scripts/`、`references/`、`assets/`は一般的な整理方法です。置いたファイルがいつ読まれ、何が実行されるかは、スキルの指示と利用先の仕組みで決まります。

[このリポジトリの配置方針](../../AGENTS.md#skill-and-plugin-reference-placement)では、普段の判断と資料を読む条件は`SKILL.md`に、専門的な手順や実行に必要な仕様・出典は同梱資料に置きます。利用方法や[設計の参考にした資料](../../plugins/agent-design-tools/README.md#design-sources)はプラグインのREADMEに、詳しい採用理由や評価の限界は`docs/`にまとめます。単独スキルの背景説明には、まず既存の公開ノートを使います。資料を移すときは、条件や出典を保ち、導入先からも必要な資料を読めるかを確認します。

### 改善記録とruntime stateを必要な場合だけ持つ

採用した規則は、実際に使うスキルやコード、設定に反映します。後で検討する候補や判断の理由と、実行中に変わる進捗、ロック、再試行回数などの状態（runtime state）は、用途も保存先も異なります。

- 再開や同時実行の制御に必要な状態は、実行環境の機能か、許可されたプロジェクトの保存先で管理します。実行ごとのログやキャッシュを配布用のスキルに含めません。
- 再検討する価値のある候補は、保存が許可されていれば、管理者が決めた場所に残します。適切な保存先がなければ、任意の[ローカル規約](../skill-development/agents-notes-local-convention.md)を使えます。`~/.agents/notes/<owner-id>/`の下で、`candidates/<candidate-set-id>/`と`decisions/`を分ける方法です。
- [保守記録の手順](../../plugins/agent-design-tools/skills/agent-workflow-design/references/maintenance-records.md)に沿って、記録の管理者が重複や競合を整理します。採用と設置が許可されていれば[READMEのテンプレート](../../plugins/agent-design-tools/skills/agent-workflow-design/assets/maintenance-notes/README.md)を使えます。監査のために残す証拠は、候補を整理するときも別に保ちます。

保存先は既存のものを優先します。許可された範囲でディレクトリを作るだけなら、改めて承認を求める必要はありません。目的や保存範囲を広げる権限が足りなければ、何をどこに残すかを具体化して確認します。

利用者設定には別に[`~/.agents/config/`の規約案](../skill-development/agents-config-local-convention.md)があります。どこから設定を読み込むか、どこまで適用するか、何を優先するかは採用する側が決めます。ここで紹介した設計スキルや`plugin-creator-agent-plugins`が共通の読み込み機能を提供するわけではありません。

### 評価の入力と結果を分けて残す

[Agent Skillsの評価ガイド](https://agentskills.io/skill-creation/evaluating-skills)には、スキル内の`evals/evals.json`に再利用する課題を置き、隣の作業ディレクトリに実行結果を置く例があります。このリポジトリでは、公開できる評価定義と実行時の証拠を[evals/](../../evals/README.md)、解釈や採否の理由を`docs/`で管理しています。

評価の入力や判定条件は版を管理し、出力、スコア、所要時間、実行履歴は必要な範囲で保存します。生成結果を次のテストの固定入力にする場合も、元の記録とは分けます。過去の評価対象を示すハッシュは、その後の変更に合わせて書き換えません。

## 組み込みスキルの版と過去の評価

2026年11月21日に、Codexの[確認コミット `66618f0`](https://github.com/openai/codex/commit/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c)と8月13日版を比較しました。両版の`SKILL.md`は同じGit blobで、参照資料、UIメタデータ、アセット、ライセンスにも差はありませんでした。変わったのは`scripts/`です。[8月13日版の配布内容](https://github.com/openai/codex/tree/5e32f728f1f86a967c6be057351f12505778df8f/codex-rs/skills/src/assets/samples/skill-creator)・[確認時点の配布内容](https://github.com/openai/codex/tree/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/skills/src/assets/samples/skill-creator)

- **9月1日** — リポジトリ全体のPython整形で、`generate_openai_yaml.py`、`init_skill.py`、`quick_validate.py`の3本が更新されました。上記2版の各ファイルをPythonの抽象構文木で比較すると3本とも一致します。スキルの選択条件や作成手順を改める変更は確認されていません。[整形コミット #42109](https://github.com/openai/codex/commit/84aa75204ad604bcf498df180d128181c89b2f0b)
- **8月13日** — 作成指針と検証の改訂で、短く識別しやすい説明、用途別の参照、依頼に合った作成手順が明確になりました。複雑さやリスクに見合う場合に独立した実行検証を使い、初期化時の雛形を簡素にし、検証器で未完成のプレースホルダーを検出する方針もこの版に含まれます。[作成指針の改訂 #38384](https://github.com/openai/codex/commit/5e32f728f1f86a967c6be057351f12505778df8f)

組み込みスキルの配布時期は製品によって異なります。手元の作成指針は`skill-creator/SKILL.md`で確認できます。上の2版は本文が同じなので、どちらの配布内容と一致するかを調べるには、`scripts/`の3ファイルもそれぞれの版と比較してください。

このページの使い分けは各スキルの指示から整理しました。[スキル名を指定しない複合依頼](../../evals/agent-design-tools/prompt-design/skill-discovery-and-routing.md#スキル名を指定しない複合依頼)では、複数のスキルを参照した例があります。自動選択の精度や、どの時点で各スキルを選んだかは測定していません。

設計の経緯は[旧Astraガイドとの照合](history/astra-blog-review.md)、[GPT-6.2の評価](gpt-6.2-design-review.md)、[ワークフローの初回改訂](../agent-workflow-design/initial-review.md)と[再監査](../agent-workflow-design/second-review.md)に残しています。

# Gemini指示設計の全体評価

**2026年12月29日の再評価までの記録です。** 12月12日の改訂版に対する調査、共通スキルの更新後の比較、以前の試行を順に収録しています。

[gemini-instruction-design](../../../plugins/agent-design-tools/skills/gemini-instruction-design/SKILL.md)は、依頼に応じて共通の設計手法と製品別の資料を選ぶ構成を維持します。**どの製品で何を作るか**がわかれば、短い文章の依頼には不要な設定を省き、複数の製品をまたぐ依頼には必要な条件を組み合わせられるためです。

使い方は[図書館の通知案を作る例](../README.md#geminiの製品に合わせる場合)と[プラグインのREADME](../../../plugins/agent-design-tools/README.md#how-gemini-design-works)を参照してください。以下では、評価した時点ごとに判断と根拠を示します。

## 12月後半の再評価

2026年12月29日に、12月12日の改訂版をGoogleの[Gemini API更新履歴](https://aistudio.google.com/docs/changelog)と各製品のガイドに照らして見直しました。スキル名と8本の資料構成を保ち、**同じ指示でも、利用先によって入力や作業状態が変わる箇所**を更新しました。

### Heliumへの移行で資料の読み方が変わる

12月18日に発表された[Gemini Helium](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-helium/)を、既存のCarbon、Neon、Hydrogenに加えました。移行時は[モデルIDや思考レベル](https://aistudio.google.com/docs/whats-new-gemini-helium#migrate-from-gemini-4-hydrogen)とともに、根拠にする資料がどう渡るかを確認します。

- **PDFのページ番号を照合する。** Heliumは既定でページ画像を読みます。紙面の番号と埋め込みテキストを比較するなら、[両方の層](https://aistudio.google.com/docs/document-processing#page-options)を指定し、片方が読めないときは区別して報告させます。
- **長い動画から一瞬の字幕を探す。** Interactionsで処理方法を省くと、対応SDKでは動画の長さに応じて処理が変わり、直接のREST呼び出しや旧SDKでは静的処理になります。どちらでも未検出だけで字幕の不在を断定できません。[動画ごとの処理設定](https://aistudio.google.com/docs/video-understanding#set-processing-mode)と実際に調べた区間を確認します。

### 管理エージェントの更新で残るもの

Googleは[12月22日](https://aistudio.google.com/docs/changelog#12-22-2026)に、`v1beta` の `base_environment` を2027年1月15日に削除する予定と告知しました。`environment` に移すと同じエージェントが作業環境を再利用します。顧客ごとにファイルを分けるなら、会話IDだけを変えても不十分です。[共通テンプレートから顧客ごとにエージェントを作ります](https://aistudio.google.com/docs/custom-agents#migrating-from-base-environment)。

また、`@latest` でシステム指示が更新されても、既存環境の `SKILL.md` は作成時のままです。[テンプレート更新の仕様](https://aistudio.google.com/docs/custom-agents#update-template)に従って、実際に読み込まれたファイルを確認し、環境を作り直す場合は必要な成果物とトリガーを引き継ぎます。

### 利用先に応じて確認する条件

- **Antigravity。** 旧版を使った回答には、Enterpriseのモデルの組み合わせは固定という古い説明が残りました。[現行の対応表](https://antigravity.google/docs/business/models/)では、ローカルでの役割選択とHeliumの利用には別々の条件があります。また、[Neonのモデル別説明](https://antigravity.google/docs/models/)は既定をHighとしていますが、同じページの一覧にはMediumの表示もあります。実際の選択値を確認するようにしました。
- **Skillの選択。** Antigravityでは、[カスタマイズ用の共通枠](https://antigravity.google/docs/skills/#size-limits-and-token-budgets)を超えると大きな項目から説明が省かれ、名前だけが残ることがあります。選択されないときは、説明を長くする前にモデルに見える項目を調べます。Gemini CLIやAppsにも同じ制限があるとは仮定しません。
- **会話と作業の終了。** [個人向けAppsの12月14日の発表](https://gemini.google/release-notes/)によると、Liveを終えても作業が続くことがあります。[Activity](https://support.google.com/gemini/answer/19051148)で対象の処理を確認します。[Workspaceのmini](https://support.google.com/workspace-studio/answer/18991145?hl=en)は、誰のSkillとどの権限で動くかを別に確認します。
- **専用の操作。** [LiveとDuplex](https://aistudio.google.com/docs/live-api/live-interactions#interaction-update)の途中変更、[Transcribe](https://aistudio.google.com/docs/transcribe#limitations)の逐語記録と整文、[Decision 2](https://aistudio.google.com/docs/decisions-api#calibration-migration)の閾値の再調整、[Nano Banana 3](https://aistudio.google.com/docs/image-generation#instance-segmentation)の領域分割と切り抜きを、依頼に合わせて区別できるようにしました。

### 確認した範囲

[同じ16件の依頼を改訂前と初案で比較](../../../evals/agent-design-tools/gemini-instruction-design/december-surface-checks.md)しました。初案では、PDFや動画の処理条件、管理エージェントのファイルの扱いを回答に反映できました。一文の書き換えでは両版が同じ文を返しました。Gemini CLIの規約とSkillの使い分け、Omniの延長条件にも今回の試行で不足は見つからず、この2本の資料は維持しました。

さらに3件を初案と最終案で比べました。初案は失効の可能性を指摘できても、月1回しか使わない管理エージェントに前月の成果物を残せるかは判断できませんでした。最終案では[オンデマンド環境が7日間の未使用で失効する条件](https://aistudio.google.com/docs/custom-agents#save-agent)を踏まえて、環境外への保存と再作成を提案できました。残りの2件でも、EnterpriseでHeliumを選べる条件と、Live 1で途中から関数を追加するための開始時の条件が具体的になりました。

試行ではCodexに対象スキルを指定し、同梱資料だけで指示やレビューを作らせました。スキル名を伏せた選択試験や、Gemini製品での実行、生成物の品質比較は行っていません。

## 共通スキルのGPT-6.3対応後に確認したこと

Codexで作成しても、Geminiだけに渡す指示にはGemini向けの資料を使います。[Carbon開発ガイド](https://aistudio.google.com/learn/gemini-4-carbon-developer-guide)が勧める目標と検証方法の明確化は、共通の `prompt-design` で扱えます。今回の改訂では、同じ目的でも利用先や実行状態で判断が変わる条件をGemini側の資料に補いました。

### 同じ通知案をAppsとGmailで作る

図書館の通知案を作る2件の依頼では、確定した訂正を優先し、内部メモを伏せる点は共通です。館内システムに取り込む例では申込番号と本文を含むJSONを、職員がGmailで確認する例ではメール本文案を指定しました。どちらも受け手に合わせて選んだ出力形式です。

利用先の違いが表れるのは、資料の渡し方です。[Gemini Apps](https://support.google.com/gemini/answer/17094296?hl=en)でSkillをダウンロードしても、接続したDriveファイルやノートブックはZIPに含まれません。[Workspace Studio](https://support.google.com/workspace-studio/answer/17307546?hl=en)では、指示文に用語集のDriveリンクを入れ、職員がファイルを開けることを確認します。Skillを別の館にコピーしてもらう場合は、コピーに含まれるメールアドレスや参照先のフローも確認します。

下書きを手動で作るための指示や、既存の予定で使う文面だけを直す依頼には、定期実行の設計を加えません。処理の開始条件や、中断後に再開する方法まで決めるなら、`agent-workflow-design` も使います。

### APIで報告書のページ番号を毎回示す

アーカイブを検索し、回答の根拠となる報告書のページ番号を必ず示す指示を例に、[API向けの資料](../../../plugins/agent-design-tools/skills/gemini-instruction-design/references/api-instructions.md#context-continuation-and-state)を点検しました。

- **次の質問に答える。** [Interactions API](https://aistudio.google.com/docs/interactions-overview)のモデル呼び出しで `previous_interaction_id` が引き継ぐのは、保存済みの会話履歴です。ページ番号を求めるシステム指示、検索ツール、維持したい生成設定は、次のリクエストにも含めます。
- **長い回答の続きを受け取る。** `requires_continuation` は同じ回答の途中です。モデルや指示などの設定を保ちます。`store=false` なら[クライアント側で継続](https://aistudio.google.com/docs/long-decode)し、手動で続ける場合は元の入力と継続トークンを渡します。
- **途中で言語を変える。** Interactions APIの `v1beta` で対応するモデルを呼ぶ場合は、[`system_input`](https://aistudio.google.com/docs/mid-conversation-instructions) で指示を追加できます。関数呼び出しの処理を終え、次の利用者入力の直前に変更を渡します。[Gemini 4 Live](https://aistudio.google.com/docs/live-api/session-management#context-updates)では、更新時に渡した内容でシステム指示が置き換わります。言語を変えた後もページ番号が必要なら、その条件を更新後の指示にも含めます。

### 再評価の方法と限界

[11件の合成依頼](../../../evals/agent-design-tools/gemini-instruction-design/runtime-and-media-checks.md)を使い、各依頼で必要な条件をスキル本文と参照資料から判断できるか、公式仕様と矛盾しないかを確認しました。通知案とAPIのほか、CLI間での規約の移し方、Workspaceでの共有、画像の編集と拡大、動画の分析と延長も対象です。

一例が、動画に一瞬だけ現れる警告を探す依頼です。この依頼で指定したGemini 4 Neonは[既定の設定](https://aistudio.google.com/docs/video-understanding)で毎秒1フレームを取り出すため、フレームとフレームの間に出て消えた警告は見落とすことがあります。入力用の資料では、見つからなかった場合に「警告なし」と断定せず、必要な区間をさらに細かく調べる方法を示しています。

[以前の12件の依頼](../../../evals/agent-design-tools/gemini-instruction-design/comprehensive-review.json)も、今の3スキルの説明文と照らし合わせました。たとえば、画像編集用のプロンプトを書くSkillの設計はGemini用スキルの対象で、写真の空を夕焼けに変える作業自体は対象外です。今回扱った依頼の範囲では、前回の改訂に加えて指示を増やす必要は見つかりませんでした。

今回の確認は机上で行いました。以前の試行からGemini用スキルの説明文、共通2スキルの本文、待機や繰り返し処理の資料などが変わっています。現在の説明文で別の担当に選択させる試験や、Gemini製品での実行は行っていません。

## 前回の評価と判断

共通スキルをGPT-6.3向けに更新する前にも、公式資料と照合し、Codexで指示を作って試しました。その時点で、短い入口と製品別の資料を維持し、Argonを保守対象から外して、操作に関わる4点を補いました。[当時の評価記録](../../../evals/agent-design-tools/gemini-instruction-design/comprehensive-review.json)には、依頼、生成した指示、応答の抜粋、判定、試した版を残しています。

### 採用した構成

`SKILL.md` には、どんな依頼で使うか、どの資料を読むか、作成した指示と実行結果をどう区別して報告するかを残しました。モデルの選択や移行については、利用先ごとの資料にまとめました。

資料はApps、Workspaceとminis、Gemini CLI、Antigravity、API、画像や動画などの入力、画像生成、動画生成の8本に分けました。たとえば、画像を読み取って答える指示と、画像を編集するための指示では、確認すべき条件が異なります。両方を含む仕事なら必要な資料を組み合わせます。

共通の指示設計には `prompt-design`、委任や待機、復旧の設計には `agent-workflow-design` を使い、Gemini固有の条件はGemini用スキルに残しました。完成したApps Skillは、設計に使ったCodexスキルがなくても利用できるようにします。

### 保守対象と操作条件の見直し

- **Argonの保守。** 今後の利用予定に合わせ、Argon固有の説明、移行の助言、出典リンクをスキル本体と同梱資料から外しました。[Googleの告知](https://aistudio.google.com/docs/whats-new-gemini-4-argon)では、2026年12月15日からAI StudioでArgonを選べなくなり、Argon宛てのAPIリクエストはCarbonへ自動転送されます。
- **stateless Interactionsの履歴。** 最終回答だけに縮めず、必要な入出力履歴、thoughtブロック、組み込みツールの署名を改変せず引き継ぐ条件を追加しました。保存方式を変更する指示にはしていません。[状態と署名](https://aistudio.google.com/docs/thinking#stateless-mode)
- **画像の直接アップスケール。** Interactionsの専用操作にはユーザーテキストと`aspect_ratio`を付けない条件を追加しました。通常の画像編集プロンプトと、受け付ける入力が異なります。[直接アップスケール](https://aistudio.google.com/docs/image-generation#direct-upsampling-rules)
- **動画の編集入力。** Omniの編集入力は生成済み動画も15秒以下です。延長結果を30秒まで作れることと、その長さを編集入力にできることを分けました。[Omniの制限](https://aistudio.google.com/docs/omni#limitations)
- **声の編集。** 新しい台詞の生成と、既存の声の編集を区別しました。後者の非対応を明記し、単一のOmniプロンプトで実現できると案内しないようにしました。[Omniの制限](https://aistudio.google.com/docs/omni#limitations)

操作に関わる4点は、公式仕様と照合して見つけた不足です。修正前のスキルが実際にAPIエラーを起こしたという記録はありません。当時の確認範囲では、CLI、Antigravity、媒体入力、Apps、Workspaceの資料には追加修正を要する不整合が見つかりませんでした。

### 確認した結果と限界

共通スキルの版を固定し、修正履歴や正解を知らない別の担当に次の試行を依頼しました。

- **スキルの選択。** 3スキルの名前と `description` を提示したところ、12件の依頼を、Gemini向けの指示設計、共通のプロンプト設計、実行手順の設計、通常の調査・画像編集・要約に振り分けられました。実際のクライアントでの自動選択率は測っていません。
- **Appsと画像編集を組み合わせた依頼。** AppsとNano Banana 3の資料を使い、商品画像の編集プロンプトを作るSkillを1件生成しました。別のCodexがそのSkillを使った試行では、未添付の画像を見たとは扱わず、ロゴを壊すマスクの矛盾を指摘しました。下書きには、指定の製品名、コピー、構図、アルファ透過の条件が残っていました。実際の画像品質は評価していません。
- **修正後の5件。** Argon、直接アップスケール、Omniの編集制限、履歴をサーバーに保存しない場合の4件で、必要な条件が反映されました。短い動画の生成プロンプトだけを求めた残り1件には、無関係な運用手順を加えずに応答しました。

評価記録の応答とハッシュは、Argonの移行説明を含む試験時の版を保持しています。当時の採用版との差はAPI参照からのArgon固有記述の削除です。この削除は全文検索と差分で確認し、動作試行は繰り返していません。Argonの1件を現行版の対応能力の根拠には使いません。

先に実施した[Workspaceの2件](../../../evals/agent-design-tools/gemini-instruction-design/workspace-forward-checks.json)は、当時の評価の基準版とハッシュを照合して参照しました。その時点では対象のWorkspace資料と共通の設計手法に変更がなかったため、同じ試験は繰り返していません。読み込んだファイルの記録は担当の自己申告です。

当時はスキルの構造、プラグインと単体での配置、文書リンク、改行コードも確認しました。指示の作成と、その指示を使った試行はCodexで行いました。Gemini AppsやWorkspaceへの保存・自動選択・実行、CLIやAntigravityでの読み込み、API呼び出し、画像・動画生成は未検証です。新旧の性能差や費用削減も測っていません。

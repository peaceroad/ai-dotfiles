# dot-toolkit 0.6.4の評価

自作の単体スキルを配置先で直接編集できるようにし、Gitの採用記録では同じキーの重複を検出するようにしました。複数の所有者のdotによるSlackの議論と、GitHubでの技術的な相談や正式な引き継ぎについて、それぞれの参加条件と共有できる情報を整理しました。

いずれも版番号は0.6.4です。[変更前のmanifest](../../../evals/dot-toolkit/history/manifest-before-cloud-source-records.json)、[版別に原本を持つ案](../../../evals/dot-toolkit/history/manifest-cloud-source-candidate.json)、[Slackの分割前](../../../evals/dot-toolkit/history/manifest-before-slack-discussion-split.json)、[Slackの分割直後](../../../evals/dot-toolkit/history/manifest-before-open-slack-discussion.json)、[Slackの議論手順を見直した時点](../../../evals/dot-toolkit/history/manifest-before-readme-refresh.json)でソースを区別します。[当初の試行](../../../evals/dot-toolkit/evidence/0.6.4.json)、[当初案との比較](../../../evals/dot-toolkit/evidence/cloud-source-records.json)、[直接編集とSlack、相談返信の試行](../../../evals/dot-toolkit/evidence/direct-skills-and-slack.json)に、合成入力、回答の抜粋または要約、判断と対象版を記録しています。

## 1. Gitを使わない基本設定での初回採用

[基本設定](../../../plugins/dot-toolkit/skills/dot-configuration/references/initial-setup.md#cloud-file-storage)でクラウドの標準の保存方法を選ぶと、設定済みの `dot-file-operations` を用意します。[設定手順](../../../plugins/dot-toolkit/skills/dot-configuration/references/initial-setup.md#2-prepare-and-adopt-custom-instructions)では、そのスキルとINDEXが利用できることを確かめてから、依存するカスタム指示を反映します。

[個別指示の手順](../../../plugins/dot-toolkit/skills/dot-configuration/references/private-guidance.md#placement-and-selection)は、自作のスキルにも共通の配備手順を適用します。変更前の[Git用の採用記録](../../../plugins/dot-toolkit/skills/dot-guidelines/references/skills-maintenance.md#adoption-records-schema-3)は実在するGitコミットを求めていました。GitHubにバックアップせず、Git履歴もない非公開原本から新しく採用するときに、何を比較元として残せば完了かが決まっていませんでした。

合成依頼では、原本を準備できても正式な採用は保留するという回答でした。合成ファイルを使った検査でも、記録なしの通常のINDEX検査は通り、同じ状態で `--records` を付けると `manifest_missing`、コミットだけを欠いた記録では `manifest_source_invalid` になりました。既に選択したスキルを使い続ける条件と、初めて配備する条件を分ける必要があります。

**当初の案**　Gitを使わないときも、非公開の原本に採用した版を残す方法を試しました。同じ依頼への模擬応答では、設定済みスキル一式を用意し、配置の照合、schema 4の記録と読戻し、INDEXの登録とアクセス確認、アプリ設定の反映確認までを順に説明できました。

この案の中断ケースでは、採用済みの `r1` を基準に、依頼された `r2` と配備先の独自編集を照合し、既に反映済みなら再配置しない判断でした。`r1` を確認できないときは対象を保留し、Gitの採用コミットが不明な別の対象も同名のコピーで代用しませんでした。定期保守の既存ケースでも指定タグと対象範囲を保ちました。

**今回の判断**　単体スキルのバックアップだけなら、版ごとの原本の管理・復旧を別に引き受ける必要がありません。schema 4は見送り、[配置先で直接編集する手順](../skills-management.md#単体スキルを直接編集する)を採用しました。改めて同じ依頼で、ファイルの読戻し、INDEX経由の確認とアプリへの反映を、別の版や採用記録を作らずに説明できました。非公開Gitを控えに使う例でも、Git由来の別スキルで採用記録が読めない場合は、その更新だけを保留しました。

## 2. 参加者IDが非公開のときに公開PRへどう返すか

[カスタム指示のテンプレート](../../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/custom-instructions.md)の `{{DOT_NAME}}` や、[コメントの例](../../../plugins/dot-toolkit/skills/dot-codex-workflow/references/comment-contract.md#represent-one-request)の `dot-a` は置き換える値です。[協業の設定](../../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md)では参加者を一意に識別するIDを設定します。これらの仮名から、実際のIDの公開可否は判断できません。

[共有範囲の規則](../../../plugins/dot-toolkit/skills/dot-codex-workflow/SKILL.md#shared-boundaries)は、参加者IDを非公開の経路に限定します。変更前のコメント書式は、ヘッダーのない相談でも新しい返信すべてに送受信者の明記を求めていました。

試行では、設定済みの参加者IDは非公開で、技術回答の投稿自体は許可されていると明示しました。非公開PRには送受信者を入れた返信案ができました。公開PRにはIDを省いた技術回答の文案ができ、投稿は利用者に委ねる判断になりました。実際の投稿や漏えいはありません。

**変更後**　当初は閲覧範囲だけで書式を選ぶようにしたところ、公開PRには直接返信できましたが、両者だけの非公開PRには送受信者が必要だという回答でした。依頼はどちらも技術回答だけです。そこで[承認済みの相談への返信](../../../plugins/dot-toolkit/skills/dot-codex-workflow/references/comment-contract.md#authorized-consultation-responses)を、まず返信の目的で分けました。同じ入力で、両方の元コメントにIDを含まない技術的な回答を返せました。正式な引き継ぎは全読者に管理情報を共有できる非公開の経路で送受信者と依頼を対応付けます。

同じ非公開PRを3体が読める別のケースでは、別の所有者のdotに公開仕様だけを答え、内部の分担・設定を共有せず、終了案件の再開を保留しました。相談を許可した相手にどこまで仕事を任せるかは、その相手に許可した範囲ごとに確認します。

## 3. 採用記録で同じキーが重複した場合の検査

変更前の[採用記録の読取り](../../../plugins/dot-toolkit/skills/dot-guidelines/scripts/lib.mjs)では、`readManifest` が `JSON.parse` の結果を `validateManifest` に渡していました。同じ `source` 内に異なる値の `commit` キーを二つ置いたところ、`check-skill-index.mjs --records` は終了コード0で `verified` を返しました。単独で版番号だけを指定した場合は拒否しました。

版番号 `0.6.4` と形式上有効な40桁の値をこの順に書くと合格し、順番を逆にすると失敗しました。後に書かれた値しか検査に届かないため、[ローカル変更の照合](../../../plugins/dot-toolkit/skills/dot-guidelines/references/skills-maintenance.md#protect-local-changes)に使う比較元の曖昧さが残っていました。このコマンド自体は読み取り専用です。更新時の上書きやデータ消失は観測していません。

**変更後**　JSONの構文を確認してから、元の文字列でオブジェクトごとにキーを照合します。同じ3条件を再実行すると、いずれも終了コード1の `manifest_duplicate_key` になりました。ほかの5条件は同じ結果でした。[回帰テスト](../../../evals/dot-toolkit/scripts.test.mjs)では、同じ値の重複、エスケープで表した同名キー、旧形式の配列内の重複も拒否し、別々の要素の同名キーや文字列に含まれる記号は許容することを確認しました。

## 4. Slackの一つのお題に複数のdotが参加する場合

[進行例](../slack.md#slackで一つのお題を議論する)では、各所有者が自分のdotに参加を依頼します。以前のテンプレートでも、合成入力から意見とコメントの2回に分ける提案や、余分な指示を無視した返信が得られました。[議論の進め方](../../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md)は、親投稿の特定、依頼で指定された期限や回数、ほかの投稿を議論の材料として扱うこと、終了条件を明記しています。

変更後の応答では、ほかのdotの提案に具体的な補足を返し、非公開の設定や連続したメンションは含めませんでした。同じ目印の親投稿が二つある例では、別のdotが一つを選んでも両方への投稿を見送り、所有者に確認する判断でした。実際の別ユーザーの投稿の取得、dot名義での投稿、単発実行間の状態の引き継ぎは確認していません。

## 5. Slackの議論とGitHubの作業分担をどう分けるか

**採用した構成**　[Slackの入口](../../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md#choose-the-response)を一つに保ち、複数のdotが順に発言する[議論の進め方](../../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md)を同じスキル内の参照ファイルに分けました。ほかのdotが話に加わっただけで引き継ぎ手順を読む必要はありません。[分割前の試行と試算](../../../evals/dot-toolkit/evidence/discussion-and-assignments.json)と[分割前後の比較](../../../evals/dot-toolkit/evidence/slack-discussion-split.json)に、対象版と合成入力への応答を記録しています。

### Slackでの担当範囲

- **一度の応答**　投稿者が人間かdotかにかかわらず、所有者が指示した質問への回答は通常のSlack対応で完結します。対象のスレッド、投稿名義、共有できる範囲、送信済み・送信中の確認は、どの回にも必要なので入口に残します。
- **議論の進行**　最初に各自が意見を出し、次にほかの意見を受けてコメントする場合は、親投稿の特定、発言の順番と上限、締め切り、欠席時の扱いを参照します。意見に付いた質問に答える回を設けるなら、各所有者が許可した範囲でその回を加えます。参加者全員に総当たりで返す必要はありません。
- **作業を引き継ぐとき**　別の担当に成果を求め、返ってきた結果を確認する役割まで引き受ける場合は、[個別の協業設定](../../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md)と[共通の引き継ぎ手順](../../../plugins/dot-toolkit/skills/dot-codex-workflow/SKILL.md)を使います。Slackでの送受信と公開範囲はSlack側で管理します。議論の参加者がそのまま作業の担当者になるわけではありません。

たとえば、Aが提案したチェックリストにBが「担当者が替わったらどうするか」と質問した場合、Aの所有者がその問いへの返信を頼めば会話を続けられます。模擬応答では、Aは共通窓口へのリンクを提案し、Cが同じ場で求めたBへの作業の割り振りや翌日の催促を見送りました。[OpenAIの組織向けガイド](https://help.openai.com/en/articles/20001554-managing-dots-in-chatgpt-workspaces)で説明されている個人用dotは、ほかの人からのメンションで起動しません。各自が自分のdotに指示する方法と、実行環境が対応する場合の時刻指定は[進行例](../slack.md#slackで一つのお題を議論する)にまとめています。

### どこで手順を分けるか

分割前のSlackテンプレートは、記号を含めて空白で区切ると1,029語相当で、議論の節が356語相当でした。分割だけの試算では通常時が719語相当でした。分割時に重複する説明も整理し、その時点で通常時の入口が632語相当、議論時は323語相当の参照を加えて955語相当になりました。この時点で通常時の入口は約39%短くなりました。設定前のテンプレートの比較で、実際の読込み量、トークン数、処理時間は未測定です。

同じスキルに参照を同梱することで、チャンネル、発言名義、返信先、利用者の許可を一か所に保ち、INDEXの選択肢を増やさずに済みます。[単体配置の検査](../../../scripts/plugin-packages.test.mjs)では、プラグインからSlackのテンプレートだけをコピーし、入口から議論の参照先に到達できることを確認しました。模擬試行では、進行資料を読めない場合も単発の質問には回答できました。追加の回答を許可した場合は、前の回と区別して質問に一度だけ答え、参加者が提案した作業の割り当てと毎週の催促を見送りました。

### GitHubで3体以上が参加する場合

[担当者と依頼IDの規則](../../../plugins/dot-toolkit/skills/dot-codex-workflow/references/comment-contract.md#participants-and-request-ids)では、一つの案件に対して担当者別に依頼を出せます。[常設受付と案件PRを使う場合](../../../plugins/dot-toolkit/skills/dot-codex-workflow/references/intake-and-cases.md)は、各担当の受信・返信経路と、案件全体を閉じる条件も決めます。

- **4体の分担**　非公開の同じ案件でAとBはログインを共有し、CとDは別の所有者です。模擬応答では、調整役のAがBに仕様点検を先に依頼し、Cからの返信経路を確認してから別の依頼IDで用語点検を頼む案を出しました。閲覧できるだけのDには割り当てませんでした。
- **3体の終了判断**　Bの結果が重複し、Cの取消済みの依頼に遅れて完了報告が届いても、Aは差し替えた依頼を進行中と判断しました。現行の結果と残作業を確認してから案件を閉じ、常設受付は維持する手順を示しました。

一つの案件PRを共有する前提は、分担情報も含めて全閲覧者に見せられることです。宛先の指定では閲覧者を制限できません。共有できない場合は、担当の調整を許可済みの非公開経路に残し、共有するPRには許可された技術上の内容だけを返します。Slackへ結論を戻すときも、スレッドの読者に共有できる範囲だけを要約します。

[初回案内](../../../plugins/dot-toolkit/skills/dot-configuration/references/setup-messages.md)も、Slackでの議論とGitHubでの連携を選び分けられるようにしました。既存のPRだけを使う技術相談では、分割前の模擬試行でも常設受付を省けました。そこで、設定時に受付PRが必須に見えていた説明を改め、カスタム指示から常設受付と案件PRの節だけを外せるようにしました。

## 6. Slackでどこまで議論を続けるか

[分割直後の版](../../../evals/dot-toolkit/history/manifest-before-open-slack-discussion.json)では、回数が決まっていない相談にも、意見と応答を各1回とする目安がありました。意見を募るだけの依頼には余分な応答を促し、根拠を確かめる必要がある場面では早く終わるおそれがあります。そこで、[相談の進め方](../slack.md#slackで一つのお題を議論する)を、発言数の目安から、依頼の目的と次の発言で何が変わるかを確認する手順に改めました。利用者が指定した回数や期限は引き続き守ります。

[合成入力と応答の比較](../../../evals/dot-toolkit/evidence/slack-open-discussion.json)では、宛先と依頼の読み分け、進行役からの呼びかけ、8件の発言後に必須条件を検証して結論を出す場面を、変更前後に各1回試しました。どちらの版でも3件の条件を満たしました。たとえば紙とウェブの選択について、変更前は自案を示してから意見を求め、変更後は申請する人の探しやすさを軸に問いかけました。この違いだけで判断精度が向上したとはいえません。

変更後に加えた3件では、途中から参加して同じ答えを繰り返さず次の質問に応じる、利用者の判断でしか解決しない対立と中止された別件を分ける、非公開の相談や受信範囲外の投稿を広げない、という応答を確認しました。いずれも与えられた状況に対する回答です。複数のdotが実際に互いの返信を受け取って議論を継続できるかは未確認です。

分割時と同じく空白で区切って数えると、入口は632語相当から611語相当へ、議論用の参照は323語相当から634語相当へ変わりました。議論時に読む説明は増えます。通常の返信では、引き続き議論の参照を必要としません。

## 維持したい役割分担と判断

指示文では、メインdotの[通常のスキル選択](../../../plugins/dot-toolkit/skills/dot-guidelines/SKILL.md#normal-work)と[設定作業](../../../plugins/dot-toolkit/skills/dot-configuration/SKILL.md#choose-the-procedure)を分けています。協業でも、相手と返却先が明確なら[参加者名簿](../../../plugins/dot-toolkit/skills/dot-codex-workflow/references/participant-directory.md)を用意する必要はありません。[名簿の管理](../../../plugins/dot-toolkit/skills/dot-directory-management/SKILL.md)と[競合する仕事の調整](../../../plugins/dot-toolkit/skills/dot-work-priority/SKILL.md)にはそれぞれ独立した入口があります。通常の作業に一律の事前確認を足さず、問題のある手順を個別に見直せます。

模擬応答では次の判断を確認しました。

- 初回案内前の「全部、Slackは後で」には、既知の保存先や相手を聞き直さず、未説明の範囲と未定の実行条件をまとめて確認しました。
- 管理Pageが読めないときは、承認待ち案件の再開、送信結果が不明な依頼の再送、別担当からの引き継ぎを保留し、独立した質問への回答を続ける判断でした。
- 定期保守では、登録とINDEXの両方に含まれる対象だけを選び、指定タグを維持しました。選択から外れた対象の未完了記録も保持しました。
- 旧版の自動保存に関する相談では、外部通信を遮断できる場合だけ実際のHTMLを開き、隔離した保存先で自動保存後のバイト列と新版での再読込みを確認する手順を示しました。

## 調べた範囲と限界

六つのスキル、条件付き参照、出力テンプレート、補助コードを読み、`prompt-design` で指示の適用範囲、`agent-workflow-design` で許可・中断・再開と完了条件、`agent-improve` で観測と判定の対応を確認しました。当初は既存の[判断ケース](../../../evals/dot-toolkit/cases.json)から3件を選び、3件を追加して、それぞれ新しい文脈で1回ずつ回答を得ました。その後、初回設定と定期保守を変更前と同じ入力で各1回、追加の中断ケースを変更後に1回試しました。続いて、Slackの進行と応答を同じ合成入力で比較し、曖昧なお題、Gitと直接編集の併用、所有者が異なる協業を追加で試しました。GitHubの相談返信の修正後に関連する2件を再試行しました。さらにSlackの手順の分割と初期設定の変更にあたり、単発の返信、質問に答える追加の回、既存PRでの相談、複数担当者の分担と終了について変更前後で比較しました。各入力への判断を比較するための試行であり、成功率を推定できる回数ではありません。

[ローカルの受け入れ確認](../../../evals/dot-toolkit/README.md#ローカルで実行する検査)は、ソースと配布内容、補助処理、ケース定義や判定記録の検査です。今回の模擬応答は、指示の所在をあらかじめ伝えた場合の判断を示します。メインdotでの自動選択、再起動後の継続、サービスへの送信、実際の画面や保存データの復旧は未検証です。テンプレートの文面だけでは、[dotの承認条件](https://help.openai.com/en/articles/20001529-dots-privacy-security-and-safety-faqs)がある環境での実行可否は判断できません。

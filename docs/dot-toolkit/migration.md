# dot-toolkitの更新と既存設定の引き継ぎ

0.6、0.7.0、0.7.1、0.7.2の設定を引き継いで0.7.3に更新する場合、ファイルの移動や採用記録の一括変換は不要です。[本体を更新](setup.md#webにインストールしたdot-toolkitを更新する)したら、まずメインのdotに、今の設定で見直す点があるかを確認してもらいましょう。

> dot-toolkitを0.7.3に更新したよ。今の設定でそのまま使えるものと、見直す必要があるものを教えて。まだ何も変更しないで。

点検結果を見て、必要な変更だけを頼めます。たとえば、Slackの受信条件を保ちながら、ほかのdotと議論する手順を追加する場合の依頼例です。

> Slackで議論するための手順だけを追加して。今のチャンネル、依頼者、起動条件と返信先は変えないで。追加した手順が読めるか確認して、ほかの変更は見送って。

すでに使っている機能や、今回追加したい機能に応じて確認先を選べます。

- [ほかの人やdotから初めて届く依頼に応じたい](#073)
- [GitHubやSlackで追加の質問に答えたい](#072)
- [Slackでほかのdotと議論したい](#slackの返信と議論)
- [GitHubの常設受付を更新したい](#073)
- [GitHubで相談相手や作業の担当を増やしたい](#githubの相談と作業依頼)
- [直接編集するスキルとGitから取り込むスキルを使い分けたい](#直接編集するスキルとgitの採用記録)
- [定期保守が次に何を更新するか確認したい](#登録済みの定期保守)
- [前回どこまで反映したか分からない、または途中から再開したい](#以前の版からの移行と未完了の作業)
- [旧配置](migration-0.6.md#旧ファイルと管理記録)や[旧dot-handoff](migration-0.6.md#旧dot-handoffの導入を統合する)を引き継ぎたい

旧dot-handoffだけを使っていた場合は、まず[dot-toolkitをインストール](setup.md#webで追加インストールする)します。これまでの連携先や許可を保ち、利用するdotが必要な同梱スキルと参照先を読めるまでは、今の経路を残してください。

以下は[同梱の移行ガイド](../../plugins/dot-toolkit/references/migration.md)の全文日本語訳です。dotが更新時に何を確認し、どの条件で設定を変更するかを説明します。

## dot-toolkitを更新する

dotは、本体の更新を知らされたとき、移行を依頼されたとき、または途中で止まった移行を再開するときに、このガイドを使います。利用者がChatGPTに導入した版を示したら、その版の同梱テンプレートと移行ガイドを基準にします。実際に使っている設定は別に確認します。本体を更新しただけでは、非公開ファイル、許可、登録を変更する権限は得られません。点検の依頼なら、関係する違いと影響、判断が必要な点だけを報告します。確認済みの希望は引き継ぎ、未定の条件はまとめて尋ねます。

飛ばした版や未完了の移行も含め、保存済みの設定に関係する変更だけを確認します。必要な変換があれば、版を切り替える前に行います。互換性が分からない場合は、動いている設定を維持し、影響を受ける変更だけを保留します。

### バージョン別の変更と既存環境での対応

#### 0.7.3

- **新規依頼**　採用済みの[カスタム指示](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/custom-instructions.md)と運用スキルを以下の変更点と照らし合わせます。個別の制限、返却先、共有条件を保ちます。許可済みの種類の仕事なら、新しい対象でも案件ごとの承認は不要です。
- **Slack**　チャンネルで受け付ける依頼と、共同作業の成果物を一つにまとめて返す手順について、[Slackスキル](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md)と[議論の手順](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md)をそろえます。ほかのメンバーからのメンションも含め、許可され、すでに使える経路を再利用します。既存の絞り込み条件を保ち、この手順の採用のために購読や巡回を追加しません。
- **GitHub**　[引き継ぎスキル](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md)を、許可済みの相談と委任作業に合わせます。相手を限定した条件を保ちます。[公開情報の質問で投稿者個人の特定を省く設定](../../plugins/dot-toolkit/skills/dot-configuration/references/private-guidance.md#prepare-source-and-templates)は、明示的に依頼された場合だけ採用します。
- **登録済みのGitHub常設受付**　編集原本、登録済みタスク、受付PRの概要を比較し、許可された対象だけに共通手順の変更を反映します。PRの編集許可がなければ、残る差分を非公開で報告します。独自の編集、購読条件、宛先、有効・停止状態、権限、進行中の案件、処理済みの記録を引き継ぎます。意図的な版固定や版の指定がない状態は保ち、固定の意図が不明なら変更前に確認します。
  - タスクの実行時に必要な資料を読めるか確認し、読めなければ依存する変更だけを保留します。[既存の登録をそのまま更新](../../plugins/dot-toolkit/skills/dot-configuration/references/automations.md#reconcile-before-changing-registration)し、引き継ぎの通信形式は変えません。
  - 対象ごとに読み戻し、PRには確認済みで共有できる設定だけを書きます。一部だけ更新できた場合はその旨を報告し、再開時に状態を照合して未完了の作業だけを進めます。設定の保存、実行時の資料参照、実際のイベント処理を区別します。

#### 0.7.2

- **GitHubとSlackでの追加質問**　明示された回数制限、期限、許可範囲を守ります。回数の指定がなければ上限を設けず、許可された範囲で追加の質問に応じます。元の依頼と送信済み・送信中の回答を照合し、重複投稿を防ぎます。
- **GitHub**　同梱の[相談への返信の条件](collaboration/ja/dot-codex-workflow/references/comment-contract.md#承認済みの相談応答)を使います。引き継ぎのヘッダーや受信設定を変更する必要はありません。
- **Slack**　本体を更新しても設定済みのスキルは変わりません。新しい手順を取り入れる場合は、設定済みのスキルと[Slackのテンプレート](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md)を比較します。議論を使う場合は[議論の手順](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md)も比較します。個別の設定を保ち、許可された変更だけを反映します。

#### 0.7.1

- **クラウドへの新規導入**　条件を満たすGitパッケージについて、[既存の定期保守への追加を提案](skills-management.md#新しく入れたものを定期保守に加える)します。設定の変換や導入済みパッケージの一括追加は不要です。更新だけを許可している場合など、既存の制限を維持します。
- **GitHubの常設受付を登録済みの場合**　保存済みの指示文にdot-toolkitの版指定があるか確認します。意図的な固定や指定なしの場合はそのままにします。古い指定が残っていれば、受付の実行環境で採用している版との互換性を確認します。固定の意図が不明なら変更せずに確認します。許可がある場合だけ、[既存の登録の版指定を更新](../../plugins/dot-toolkit/skills/dot-configuration/references/automations.md#reconcile-before-changing-registration)して読み戻します。購読条件、宛先、有効状態、権限、未完了の作業を維持し、引き継ぎの通信形式は変えません。

#### 0.7.0

0.6のファイル配置、スキル一覧（INDEX）、保存ルール、選択中のスキル、許可は引き継げます。初期設定のやり直し、一括変換、中間の版のインストールは不要です。使っていない機能や確認済みの変更は省きます。該当する変更がなければ、書き込みや記録の追加、定期的な再確認をせずに終了します。

##### Slackの返信と議論

一度だけ返信する場合は、これまでの手順を使えます。相手が別のdotでも、議論用の手順は不要です。既存のワークスペース、チャンネル、依頼者、起動条件、投稿に関する制限は引き継ぎます。

議論を取り入れる場合は、設定済みの[Slackスキル](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/SKILL.md)に必要な変更を加え、[references/topic-discussion.md](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-slack-operations/references/topic-discussion.md)を同じ相対パスに置きます。スキル一覧（INDEX）にはSlack用の項目を一つだけ置き、設定したスキルの説明全文を載せます。切り替える前に、利用するdotから両方のファイルを読めることを確認します。既存のバックアップや復旧の対象にこのスキルが含まれる場合は、議論の手順も含めます。

[Slackでの議論の設定](../../plugins/dot-toolkit/skills/dot-configuration/references/private-guidance.md#shared-slack-discussions)に従い、各所有者が自分のdotの参加を許可します。どの依頼で起動するか、スレッドを読めるか、返信を受けて議論を続けられるか、どの名義で投稿するかをそれぞれ確認します。所有者からの依頼が必要なら、各自がスレッドのリンクを渡せます。議論の依頼だけで、メンションに限った受信条件を広げたり、監視や作業の委任を始めたりしません。

##### GitHubの相談と作業依頼

これまでの相手に対する許可はそのまま保ちます。相手や作業を増やす場合は、[カスタム指示](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/custom-instructions.md)と[設定済みの引き継ぎスキル](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/skills/dot-handoff-operations/SKILL.md)の内容をそろえます。参加者ごとにID、所有者、アカウント、連絡経路、共有範囲を確認します。相談、作業依頼、受信条件の変更、案件の再開は、それぞれ許可の範囲を区別します。ログインを共有していても権限は増えません。

常設受付には[現行の移行手順](#073)と[版指定の確認](#071)を適用します。

許可済みの相談には、常設受付を設けずに既存のIssueやプルリクエスト（PR）を使えます。[複数のdotで作業を分担する](../../plugins/dot-toolkit/skills/dot-codex-workflow/references/comment-contract.md#participants-and-request-ids)ときは、同じPRでも依頼ごとに宛先を1体に絞り、異なる`request_id`を付けます。進行中の依頼のIDは維持し、必要な結果を個別に追います。非公開PRでも、閲覧者全員に共有できる内容だけを載せます。必要な情報を共有できなければ、別の許可済みの経路を使います。

[サービスをまたぐ相談](collaboration/ja/dot-codex-workflow/README.md#サービスをまたいで相談する)でSlackと引き継ぎの両方を使う場合だけ、設定済みの両スキルの内容をそろえます。元資料の利用制限を保ちます。質問する許可と回答を返す許可を分け、行きと帰りで実際にどう届けるかも確認します。追加のテンプレートや自動転送は不要です。

##### 直接編集するスキルとGitの採用記録

[直接編集する単体スキル](../../plugins/dot-toolkit/skills/dot-guidelines/references/skills-maintenance.md#directly-maintained-standalone-skills)は今の場所で管理します。Gitに控えを取っても、Gitからの更新対象には加えません。欠落時は、復旧を許可された範囲で、スキル一式がそろっていると確認できた指定のバックアップだけを使います。

Gitからの採用記録はschema 3を維持し、既存のschema 1も引き続き読めます。記録の欠落だけで直接編集と判断しません。[採用記録の検査](../../plugins/dot-toolkit/skills/dot-guidelines/references/computer-checks.md#read-only-helper-commands)で`--records`を使う場合は、選択中の単体スキルで直接編集と確認できたものに限り、1件ずつ`--direct <名前>`を指定します。記録に矛盾やJSONキーの重複があれば元の記録を残して調べ、比較元が分かるまで該当する変更を保留します。キーの順番で値を選んだり、検査を通すために記録を削除したりしません。

##### 登録済みの定期保守

[クラウドの定期保守](../../plugins/dot-toolkit/skills/dot-configuration/assets/templates/automations/cloud-maintenance.md)を利用している場合は、保存済みタスクを照合した記録が今も有効なら再利用します。記録がない、古い、または「更新完了」としか書かれていない場合は、編集原本と実際の登録内容を一度照合します。復旧・更新するパッケージは、**登録本文に明記され、現在もINDEXで選択されている**許可済みのGitパッケージだけです。固定した版や、初期設定の候補以外に許可した対象も引き継ぎます。対象が不明なパッケージの変更は保留します。直接編集しているスキルはこの一覧に加えず、そのバックアップを使う場合は許可された復旧対応表だけに記載します。

実際の登録が許可された範囲より広ければ、次の実行で何が変わるおそれがあるかを説明します。原本の編集やプラグインの更新だけでは、登録済みの予定は変わりません。登録を読めなければ、最後に把握した内容を示し、現在の状態は未確認と伝えます。変更や一時停止には許可が必要です。変更が許可されたら、無関係な設定を保って[既存の登録を更新](../../plugins/dot-toolkit/skills/dot-configuration/references/automations.md)し、保存された対象名、取得元の版、予定、有効・停止状態を読み戻します。

#### 以前の版からの移行と未完了の作業

0.6で見送った変更があるとき、前回どこまで反映したか分からないとき、または移行を再開するときは、[0.6の確認項目](migration-0.6.md#バージョン別の変更と既存環境での対応)から必要なものを選びます。[旧配置](migration-0.6.md#旧ファイルと管理記録)や[旧dot-handoff](migration-0.6.md#旧dot-handoffの導入を統合する)の手順は、該当する場合だけ使います。確認済みの作業は引き継ぎ、古いバックアップが残っているだけで移行を始めません。

### 設定を反映して確認する

1. 影響を受けるファイルと、その参照元を照合します。独自の編集、許可、除外、進行中の分担、切り戻しに必要な資料を保ちます。以前の設定が見つからない、または読めない場合も、新規設定として扱いません。
2. 許可の範囲内で[個別指示](../../plugins/dot-toolkit/skills/dot-configuration/references/private-guidance.md)と[選択したスキル](../../plugins/dot-toolkit/skills/dot-guidelines/references/skills-maintenance.md)を準備します。依存する設定を切り替える前に、実際に読めるか、相対参照やINDEXのリンクと説明が正しいかを確認します。新しい参照先を使えるまでは、従来の経路を保ちます。設定済みの内容を未記入のテンプレートで上書きしません。
3. 変更した設定と復旧対応表を読み戻します。準備、反映、登録、実際に確認できた動作を分けて報告します。検証のためだけに試験送信や受信登録、タスクの開始は行いません。

再開時は、中断後の編集と実行中の操作を照合し、許可済みで未完了の作業だけを続けます。送信結果が分からないものは再送しません。影響を受ける変更だけを保留し、独立した作業は続けます。切り戻しが許可された場合も、その後の編集を保ち、以前の版が利用でき、参照先がそろっていることを先に確認します。

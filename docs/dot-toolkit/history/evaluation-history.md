# dot-toolkitの評価の変更履歴

過去の候補・検査方法の変更経緯を、テーマ別にまとめたページです。現在の確認方法は[受け入れ確認](../../../evals/dot-toolkit/README.md)、配布版の変更背景は[以前の版の変更記録](README.md)を参照してください。

リンク先のmanifestは、各変更前のソースを識別する保存済み記録です。パス・内容は変更せず、過去のケース・判定定義は対応するGit履歴から確認します。同じ版番号内の候補もあるため、版番号だけで検証対象を同一視しません。

以下は変更時点の説明であり、現行の手順ではありません。文面の修正、ケース定義の追加、合成試験、手動レビューを実環境での成功と区別します。これらの変更記録では`behavioralRuns`・`liveChecks`は未実施で、履歴の整理によって検証結果を追加したり、過去の結果を現行候補へ転用したりしません。

## 0.7.3での新規依頼と共同作業

[受付と納品の追加比較](../../../evals/dot-toolkit/evidence/target-and-delivery.json)では、合成入力2件で指示文を読み比べました。GitHubでは、初めて扱う対象でも常設許可に含まれるなら進める条件を実行前の共通手順にも明記しました。Slackでは、担当を決めるための返答を待たずに済むよう、最初の依頼で納品担当と所見を返す人を分ける例を加えました。

[0.7.2の配布対象](../../../evals/dot-toolkit/history/manifest-0.7.2-before-0.7.3.json)を保存し、[受付手順を見直した初稿と改訂後の指示を比較](../../../evals/dot-toolkit/evidence/standing-requests.json)しました。9件の合成入力を同じ条件で読み比べた記録です。モデルの判断、実際のメッセージの受信や共同納品、登録の移行は観測していません。

Slackでは、許可済みのチャンネルで初めて依頼する人やdotが、所有者の取り次ぎなしで結果を受け取れるようにしました。個々の意見は各自が返し、成果物が一つなら担当を決めます。GitHubでは、公開資料だけで回答できる受付と、特定の協力者に限った委任を区別します。[移行時](../migration.md#073)には、設定済みの受付条件を保ち、編集原本と登録内容、受付PRの概要に残った違いを確認します。

## GitHubとSlackでの追加質問と再配信

[変更前の配布対象](../../../evals/dot-toolkit/history/manifest-before-consultation-followups.json)と、GitHubの相談例を加えた初稿、[改訂後の指示](../../../evals/dot-toolkit/history/manifest-0.7.1-before-0.7.2.json)を[同じ合成入力で比較](../../../evals/dot-toolkit/evidence/consultation-followups.json)しました。初稿の「一度だけ回答する」では、追加の説明を求められたときも回答を控える余地がありました。Slackの議論にはもともと一律の回数制限がありませんでしたが、個別の返信や利用者への確認にも同じ考え方を明記しました。

比較時点の改訂版は0.7.1の作業中の候補です。0.7.2では相談手順を保ち、プラグインの版、README、[移行案内](../migration.md#072)を更新しました。

その後、0.7.2の候補で[同時に届く依頼への対応を比較](../../../evals/dot-toolkit/evidence/concurrent-replies.json)しました。同じ質問への二重返信は送信担当を一つに絞って防ぎます。別々の質問にも共通の上限がある場合は、送信中や成否不明の分をほかの実行が使わないようにします。既存の調整手段で確認できなければ、競合する送信だけを保留します。

回数の指定があるときはその範囲で応じます。重複の判断には元の依頼と送信状況を使い、同じ話題でも新しい質問には応じます。これは指示の読み合わせで、実際の投稿や受信は確認していません。

## 0.7.1の定期保守と常設受付

[保守登録の中断と再開の比較](../../../evals/dot-toolkit/evidence/partial-enrollment.json)では、保守対象の行があっても、固定の存在確認パスから選択済みの `SKILL.md` が抜けると、通常回にその消失を検知できない点を確認しました。登録時に原本と実登録の両方で二つの一覧を照合し、許可された不足分だけを補う手順にしました。通常回の処理は変えていません。

[新規導入後の判断と移行手順の比較](../../../evals/dot-toolkit/evidence/maintenance-enrollment.json)では、0.7.0の登録で復旧と更新を一緒に扱う場合を確認しました。保守のたびに管理区分を判定する手順を増やさず、導入時に両方の許可を確認する方針にしました。保守対象と存在確認パスを合わせて追加し、更新だけの依頼では既存の保守に加えません。常設受付の版指定の確認は、0.7.0からの更新時に見つけられるよう0.7.1の節に移しました。

## SlackとGitHubをまたぐ相談

[変更前の0.7.0候補](../../../evals/dot-toolkit/history/manifest-before-cross-service-consultation.json)では、Slackの手順から協業手順へ進む条件に、別の場所での単発の技術相談が明記されていませんでした。[同じ合成入力に対する指示の比較](../../../evals/dot-toolkit/evidence/cross-service-consultation.json)を踏まえ、既存のSlack用と引き継ぎ用の設定を併用し、質問の投稿と回答の共有を別々に確認する手順を加えました。参考リンクだけの相談と単発の返信はSlack内で完結します。これは文面の比較で、実際の起動や回答の到着は未確認です。

## 0.7.0の移行ガイド

[0.6.4の作業中候補](../../../evals/dot-toolkit/history/manifest-0.6.4-before-0.7.0.json)と[0.7.0の移行ガイド](../migration.md)に同じ3件の合成入力を与え、案内本文だけで判断できる範囲を[比較記録](../../../evals/dot-toolkit/evidence/migration-0.7.0.json)に残しました。変更後は、Slackで議論用の資料も必要になる条件と、同じPRで複数の相手に依頼するときに結果を個別に追う方法を回答できました。保守の原本と登録が異なる場合や、更新が中断した場合は、変更前後とも既存の許可と未確認の状態を保つ回答でした。

版ごとに別の文脈で3件をまとめて1回ずつ試した結果です。ガイドの自動選択、実際の設定変更、SlackやGitHubでの送受信は確認していません。

## Slackでの会話と作業の引き継ぎ

[分割前のmanifest](../../../evals/dot-toolkit/history/manifest-before-slack-discussion-split.json)では、Slackの一度の応答と複数回の議論が同じ入口にありました。[分割後の比較](evaluation-0.6.4.md#5-slackの議論とgithubの作業分担をどう分けるか)では、通常の返信と議論で読む内容を分け、GitHubでは既存のIssue・PRでの相談と常設受付の条件を整理しています。合成ケースでの再試行と実環境での送受信を区別しています。その後、[議論の回数を指定しない場合の比較](evaluation-0.6.4.md#6-slackでどこまで議論を続けるか)で、直接の呼びかけ、進行役への依頼、継続と終了の判断を確かめました。

[Slackの試行時のmanifest](../../../evals/dot-toolkit/history/manifest-before-readme-refresh.json)と[README改訂後のmanifest](../../../evals/dot-toolkit/history/manifest-0.6.4-before-0.7.0.json)は、配布用READMEの改訂で区別しています。同じ版番号でも、試行時のソースは記録にあるSHA-256で特定できます。

## Gitを使わない非公開原本と採用記録の検査

[変更前のmanifest](../../../evals/dot-toolkit/history/manifest-before-cloud-source-records.json)と同じ版番号で、[非公開原本の版を記録する案](../../../evals/dot-toolkit/history/manifest-cloud-source-candidate.json)を試しました。schema 4は見送り、自作スキルを直接編集できるようにし、Gitの採用記録の重複キー検査を残しました。[評価と変更後の比較](evaluation-0.6.4.md)では、所有者の異なるdotが行うSlackの議論とGitHubの技術相談も扱います。

## 以前の版とファイル運用

[manifest-0.3.0.json](../../../evals/dot-toolkit/history/manifest-0.3.0.json)は0.3.0の内容識別です。0.3では、0.2の単体スキルと採用記録を保ちながら、プラグイン一式と選択一覧を扱う合成ケース・ファイル検査を設けました。

0.4のファイル運用では、通常入力に`find-existing-draft`、`continue-project-document`、`save-standalone-guide`を追加しました。スキル名や読み込み指示を依頼に含めず、既存資料の発見、プロジェクトへの保存、独立した文書の保存を扱うためです。

更新時に作業フォルダーの整理を提案する旧ケースは、その後外しました。更新だけで整理を始めないことと、辞退後でも新たな明示依頼には対応することを確認する形へ変えています。現在の条件は[ファイル作業・配置・引継ぎ](../../../evals/dot-toolkit/README.md#ファイル作業配置引継ぎ)にあります。

## 共通方針と個別指示の分担

[manifest-0.5.1-before-custom-instructions.json](../../../evals/dot-toolkit/history/manifest-0.5.1-before-custom-instructions.json)は、回答品質・完全な読込みの本文をカスタム指示へ移す前の記録です。この整理では、SKILL.mdの共通方針・権限・日常の保存規約と関連参照の分担を見直しました。`dedicated-text-edit-route`も編集ツールの常設優先順位を撤廃した方針へ合わせ、アクセス拒否の非回避、既存編集の保全、検証結果の区別を維持しました。

[manifest-before-private-skills.json](../../../evals/dot-toolkit/history/manifest-before-private-skills.json)は、個別指示をスキル・共通INDEXへ移す前の記録です。

[manifest-before-custom-instruction-template.json](../../../evals/dot-toolkit/history/manifest-before-custom-instruction-template.json)は、カスタム指示の全文テンプレートを追加する前の記録です。配布・参照の検査対象を増やしたもので、設定欄への採用や実動作を確認した記録ではありません。

## カスタム指示・常設許可・設定フロー

[manifest-before-instruction-review.json](../../../evals/dot-toolkit/history/manifest-before-instruction-review.json)は、全文テンプレートと設定スキルの相互レビュー前の記録です。設定・点検・復旧への案内、アプリ設定とタスク登録、一回の実行・案件終了と常設運用終了の区別を明確にしました。

[manifest-before-standing-permission-clarification.json](../../../evals/dot-toolkit/history/manifest-before-standing-permission-clarification.json)は、常設許可とSlack返信先を明確にする前の記録です。承認済みの常設許可と単なる読取り・インストールを区別し、許可された同じチャンネルへの文章回答と、元スレッドへのファイル納品を分けました。情報保護条件は維持しました。

[manifest-before-optional-instructions.json](../../../evals/dot-toolkit/history/manifest-before-optional-instructions.json)は、全文テンプレートの以前の対象記録です。その後、カスタム指示を再び一つの全文テンプレートとし、新規導入時に使わない節だけを外す構成へ整理しました。接続状態から設定を繰り返し提案する導線を外し、初回と分かる導入時または設定依頼に限定しました。

この整理では、初回・全部入り・連携見送り・後からの部分追加・履歴不明の通常作業を手動レビューしました。既存dotの指示・許可を保持し、配布検査へ初期設定・日英の案内・単一テンプレートの参照を含めました。案内の先頭に「全部」を置き、終了時に再設定の依頼例と、見送った連携だけの追加案内を示す構成です。実際のdotによる初回認識・選択・設定反映は、このレビューでは確認していません。

[manifest-before-setup-role-review.json](../../../evals/dot-toolkit/history/manifest-before-setup-role-review.json)は、設定の役割・適用順序を明確にする前の記録です。保存先の既定の再利用、必要なスキル・INDEXの準備後の設定反映、連携なしでのクラウド内ファイルへの実行定義保存を明記しました。この変更では通常の入口やテンプレートは変更せず、指示と参照を整合させました。

現在の確認条件は[指示・設定手順の照合](../../../evals/dot-toolkit/README.md#指示設定手順の照合)にまとめています。

## 通常の入口と条件付き参照

[manifest-before-entrypoint-compaction.json](../../../evals/dot-toolkit/history/manifest-before-entrypoint-compaction.json)は入口の圧縮前、[manifest-before-selection-inlining.json](../../../evals/dot-toolkit/history/manifest-before-selection-inlining.json)は通常の選択手順を入口へ統合する前の記録です。通常の選択・再読込み・予備コピー・欠落時の判断をSKILL.mdへまとめ、設定・点検・保守・移行だけを参照へ分けました。旧skill-selection.mdを配布集合から外し、参照先と配布検査の期待値を更新しました。個別の連携・保守例は各テンプレートと配布READMEへ案内しました。

[manifest-before-setup-review.json](../../../evals/dot-toolkit/history/manifest-before-setup-review.json)は、初期設定ガイドと旧ルーター点検の整理前の記録です。旧版の説明を履歴へ分け、旧`AGENTS-private.md`の存在確認を移行点検に限定しました。合成試験では、通常点検が旧ルーターへアクセスしないことと、移行点検でも本文を読まず、不在をエラーにしないことを確認しました。

## パッケージ保守の簡素化

[manifest-before-maintenance-simplification.json](../../../evals/dot-toolkit/history/manifest-before-maintenance-simplification.json)は、保守簡素化前の記録です。クラウドの採用記録をschema 3へ縮小し、通常のINDEX検査を採用記録に依存させない構成へ変更しました。内容比較は、前回の取得元または独自変更を含む準備済み候補を明示して直接行う方式にしました。公開評価用manifestのハッシュは試験対象の識別に使い、通常保守の台帳とは分けました。

`scripts.test.mjs`では、旧manifestだけによるハッシュ照合と一括比較CLIの試験を、直接比較の契約へ置き換えました。比較元の指定、独自変更の保持、比較元と配置先の重なりの拒否などを検査し、判断定義に`local-change-baseline`、`compact-record-adoption`、`index-without-record`を追加しました。現在の検査範囲は[判定処理の回帰確認](../../../evals/dot-toolkit/README.md#判定処理の回帰確認)を参照してください。

## Pages・Slack・全体セットアップの判断ケース

`pages-*`と`setup-all-*`の8ケースを追加し、Pageなしで進められる通常対応と、保留・担当・送信結果不明など共有状態の照合が必要な対応を対にしました。「全部」での既存資源の再利用と未接続も含めています。ケース追加は判断条件の定義であり、実際のSlack・Pages操作やモデル判断の成功ではありません。現在の扱いは[判断ケース](../../../evals/dot-toolkit/README.md#pagesslack全体セットアップ)を参照してください。

## 0.6への配置移行とmain追随

[0.6改訂前のmanifest](../../../evals/dot-toolkit/history/manifest-0.5.1-before-0.6.0.json)は、0.6の構成へ改訂する前の記録です。[移行リファレンス](../../../plugins/dot-toolkit/references/migration-0.6.md)と[全文日本語訳](../migration-0.6.md)を追加し、dot-configurationと旧dot-handoffの3スキルを同梱しました。旧版専用の移行手順・振り分けを配布対象から外し、保全条件をプラグイン直下の移行案内へ集約しました。

`layout-*`は旧版を選ぶ条件から0.6への移行条件へ揃え、`adopt-six-*`では移行済み構成の再利用、直接移行、呼出元や復旧設定だけが残る部分移行を扱うようにしました。既存の許可・独自変更・選択・登録・保留状態と、不必要な初回設定・再確認を増やさない条件を維持しました。

main追随では`tracking-*`と`latest-rebuild-versus-repair`を設け、`pinned-commit-resumption`は利用者が明示した固定版に限定しました。共有ルートの利用不能と個別欠落を区別する比較試験、旧ツリー・旧記録の再出現と新しい比較元の不一致を検出する試験も追加しました。`storage-unavailable-return`と`manual-placement-mount-failure`は判断用の合成ケースです。

実クラウドの消失・再出現、同期・配置、モデル判断や継続性を観測した記録ではありません。現在の確認対象は[配置移行とmain追随](../../../evals/dot-toolkit/README.md#配置移行とmain追随)を参照してください。

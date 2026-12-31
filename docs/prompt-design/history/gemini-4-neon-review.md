# Gemini 4 Neon対応と確認範囲

2026年11月21日の公式資料照合に基づき、`gemini-instruction-design`をNeonへ対応させました。版数の調整は別途行うため、プラグイン版は`0.4.0`を維持しています。入口と7参照の構成を維持し、共通の`prompt-design`と`agent-workflow-design`は今回の変更対象に含めていません。

**2026年12月1日追記。** 以下は11月21日時点の記録です。その後の照合で、Antigravityの単体Neonの既定をMediumに訂正し、Orchestratorの役別設定を契約・クライアントごとに区別しました。Gemini 4 APIでOffice／OpenDocumentを直接入力できる範囲と、長い資料で必要な箇所を選んで読む方法も更新しました。多数の関数を遅延読み込みする場合の設計はAPI参照に加えています。[Antigravityのモデル選択](https://antigravity.google/docs/models)、[ファイル入力の設計例](https://blog.google/innovation-and-ai/technology/developers-tools/file-slicing-controls/)、[Tool Retrieval](https://aistudio.google.com/docs/tool-retrieval)

更新版で指示を作る[回帰確認2件](../../../evals/agent-design-tools/gemini-instruction-design/surface-and-input-forward-checks.json)では、プランごとの設定を共通Ruleから切り分ける判断、無題の図表を含む資料の確認範囲、関数の説明文で確定稿と編集中の資料を区別する判断を確認しました。Geminiでの抽出精度やツール選択率は測定していません。

## 12月1日追補　GemからSkillへの移行と設計スキル全体の評価

通常のGemを引き継ぐ入口をApps参照に追加しました。18歳以上の個人アカウントは2026年11月17日から旧Gemが読み取り専用で、12月17日に削除予定です。18歳未満は別日程です。WorkspaceのBusiness／Enterprise等は2027年3月、教育は6月以降で、変換先はGeminiアプリ内です。実行時の参照は日付の一覧を持たず、対象アカウントの公式案内へ誘導します。Labs製Opalは自動変換されないため、元のプロンプトと実行工程を切り分けます。[個人向け移行ヘルプ](https://support.google.com/gemini/answer/18560919?hl=en)・[Workspaceの移行計画](https://knowledge.workspace.google.com/admin/generative-ai/gemini-app/about-the-transition-to-skills)・[Opal FAQ](https://developers.google.com/opal/faq)

新規のApps Skillにも効くのは、自動選択された際に既存チャットや併用中のSkillを上書きしない適用条件と、受け手が使える資料を用意することです。通常のGemの共有権限は自動変換時に継承されますが、受け手側での有効化、接続ファイルの権限、Notebookを添付したSkillの共有可否は別の条件です。エディタ用の指示とアップロード用パッケージを両方受け渡せることもREADMEで明確にしました。[Apps Skillsの管理](https://support.google.com/gemini/answer/17094296?hl=en)

- **選択。** 配布元3スキルの名前・descriptionだけを使った判定では、8依頼すべてを意図した入口に振り分けました。旧Gemの指示改稿はGemini専用、提供期限の質問や写真の判読・画像編集そのものは対象外でした。実クライアントの自動選択率は測っていません。
- **生成物。** 会見用Gemを題材に、貼り付け用の指示と、録音・Notebook・Labs・Gmailそれぞれの引継ぎ条件を確認しました。生成した本文を別のCodexで実行すると、話者と時刻を特定できる発言は原文どおり引用し、質疑録がない会見はコメント案だけを作成しました。[依頼・生成した指示・下流の応答](../../../evals/agent-design-tools/gemini-instruction-design/gem-to-skill-checks.json)
- **3スキルの分担。** Gemini専用スキルはApps、CLI、Antigravity、API、メディア入出力の7参照を案件に応じて使います。共通の `prompt-design` は制約や根拠を保つ指示を扱い、`agent-workflow-design` は定期実行、待機、再開、二重実行防止などを扱います。以前の同条件比較では、前者は数量の扱いに差が見られ、後者の共用PCの課題はスキルあり・なしの両方が4回中4回合格でした。今回は後者の保存済み全8件の操作と判定も再現しました。[プロンプトの有無比較](gpt-6.2-design-review.md#スキル有無による下流比較)・[共用PCの回帰評価](../../agent-workflow-design/README.md#共用pcの空き枠に応じた切り替え)

現行構成のまま、製品固有の判断をGemini側に集約する方針を採用しました。新旧のGeminiスキルの優劣、実アカウントでの移行・共有・併用、Gemini実機の回答品質は今回の試行範囲外です。

## 採用した変更

- **モデル選択：** Neonを入口とAPI参照へ追加しました。Carbon・Argonからの移行では、暗黙の思考設定がmediumからhighへ変わる点を確認対象にしています。Neon専用のプロンプト書式や、常時xhighを要求する指示は加えていません。[Neon公式ガイド](https://aistudio.google.com/docs/whats-new-gemini-4-neon)
- **製品ごとの設定：** Appsのモデル・思考設定はUIで選び、AntigravityのOrchestratorは固定設定であることを明確にしました。NeonのAPI仕様を他の製品へ一律適用しません。[Appsのモデル説明](https://support.google.com/gemini/answer/18648722?hl=en)、[Antigravity Models](https://antigravity.google/docs/models)
- **Appsの移植：** 1回1スキル、ファイル数・サイズの上限、依存スキルの利用可否と有効化を補いました。プラグイン全体を1つのApps用ZIPとして扱いません。[移植ヘルプ](https://support.google.com/gemini/answer/18977944?hl=en)、[管理ヘルプ](https://support.google.com/gemini/answer/17094296?hl=en)
- **長い出力：** 合計予算と各継続区間の上限、継続待ちと完了、SDKの結合結果と最終区間だけの取得を区別しました。実装時の状態保持を指示文の「続けて」で代替しません。[Long decode](https://aistudio.google.com/docs/long-decode)
- **メディア入力：** 動画のstatic／agentic処理と、stateless Interactionsで保持する処理stepsを補いました。Office／OpenDocument対応はCloud側の契約として扱い、AppsやAI Studioへの一般化を避けています。[Video understanding](https://aistudio.google.com/docs/video-understanding#agentic-video-understanding)、[Cloud Neonガイド](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/guides/gemini-4-neon)

## 維持した構成と採用しなかった情報

Neon向けの独立参照は設けていません。共通の指示設計は既存の設計スキルへ委ね、製品固有の条件だけをGemini側に置きます。価格表、ベンチマーク、SDK最低版の一覧は実行用参照へ複製せず、具体的な実装・移行時に公式資料を確認します。

Gemini CLIの読み込み・有効化条件は公式文書と整合していました。今回取得したモデル選択資料ではNeon対応を確定できないため、Neon用の設定例は追加していません。Antigravity CLIの対応を通常のGemini CLIへ読み替えません。[Gemini CLIのモデル選択](https://geminicli.com/docs/cli/model/)

11月21日の照合では、当時対象だったNano Banana 2.1とOmni 1.2の参照について、モデル選択、プロンプト設計、入力・モード別制限に関する公式本文と照合し、変更不要と判断しました。Neonの入力理解を画像・動画生成能力と混同しない境界は引き続き維持しています。現在の[画像参照](../../../plugins/agent-design-tools/skills/gemini-instruction-design/references/image-prompts.md)はNano Banana 3専用です。この後続変更を、本稿の評価で検証したものとは扱いません。[画像生成](https://aistudio.google.com/docs/image-generation)、[Omni](https://aistudio.google.com/docs/omni)、[Neonのモデル仕様](https://aistudio.google.com/docs/models/gemini-4-neon)

Tool retrievalはモデル仕様にPreview対応の表示がありましたが、詳細資料を取得できなかったため設定助言を追加していません。Appsのファイル更新手順や動画inlineサイズには公式ページ内で整合しない説明が残り、それぞれ対象UI・APIと入力経路を確認する方針を維持しています。

## 検証の位置づけ

3担当の公式資料照合と主担当の差分レビューで、参照7本を確認しました。公式資料の確認は関連する契約・助言の本文が対象であり、全言語のSDK例や全ページの逐語監査ではありません。改修後の合成依頼による確認は、指示設計時の判断を調べるもので、Geminiでの実行精度や自動選択の試験とは区別します。

履歴を共有しない別担当による2件の試行では、Appsの設定・単一スキルのインポート条件と、APIの思考設定・継続処理・動画状態を適切に区別しました。[合成依頼・応答抜粋・判定](../../../evals/agent-design-tools/gemini-instruction-design/neon-forward-checks.json)を回帰確認用に保存しています。試行中に共通スキルの別変更があったため、その読込時点の版を固定した比較とは扱いません。応答を旧版より優れるという証拠にも使いません。

skill validator、portable plugin validator、配布検査26件が成功しました。文書リンクとLFも確認しました。検証対象のGemini側の版は[ハッシュ記録](../../../evals/agent-design-tools/gemini-instruction-design/neon-source-versions.json)で識別できます。

Appsへの実際のインポート、モデル選択UI、Neon API呼び出し、画像・動画生成は未検証です。過去の評価応答・判定・版記録は変更していません。

# prompt-designとGemini指示設計の評価記録

初回評価日：2026年9月5日。`prompt-design`の初回評価と、その後のモデル別参照・Gemini専用スキルの評価を案内します。

## 現行版への案内

使い方と導入は[プラグインのREADME](../../plugins/agent-design-tools/README.md)、共通スキルとの分担は[役割説明](skill-creator-prompt-design-agent-workflow-design.md)を参照してください。

- **共通の指示設計：** [prompt-design](../../plugins/agent-design-tools/skills/prompt-design/SKILL.md)は、対象未指定のOpenAI／Codex向け指示にGPT-6.2 Astraを使います。[6.2 AstraとSolの共通参照](../../plugins/agent-design-tools/skills/prompt-design/references/openai-gpt-6.2-prompt-design.md)と、旧GPT-6 Astraの[9月12日のレビュー](history/astra-blog-review.md)を世代別に参照できます。以下のGPT-5.6参照の復元・評価は当時の版の記録です。
- **Gemini向けの指示設計：** [gemini-instruction-design](../../plugins/agent-design-tools/skills/gemini-instruction-design/SKILL.md)。汎用モデルはNeonを含むGemini 4、[画像プロンプト](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/image-prompts.md)はNano Banana 3が対象です。[Workspaceとminis](../../plugins/agent-design-tools/skills/gemini-instruction-design/references/workspace-agents.md)には独立した参照を使います。[Neon対応と確認範囲](gemini-4-neon-review.md)、[再構築](history/gemini-4-rewrite.md)、[使いやすさ評価](history/gemini-usability-review.md)、[公式仕様との再照合](history/gemini-4-prompt-audit.md)は、それぞれの評価時点の記録です。

6.2対応の採用判断は[両スキルの最終評価](gpt-6.2-design-review.md)にまとめています。[依頼・応答抜粋・対象版](../../evals/agent-design-tools/prompt-design/gpt-6.2-target-routing.md)で、参照の使い分けと生成した設計を確認できます。

各記録の件数、参照数、ハッシュ、応答は評価時点のものです。後から行った文書整理や仕様補正を、過去の試行で検証済みとは扱いません。Gemini実機での取込み・自動選択・実行は未検証です。

Workspaceとminisの仕様はApps参照へ混在させず、対象の依頼で読む独立した参照にまとめました。Skillsの所有先、Drive資料の権限、routineとflow、承認カード、実行中タスクと定期起動の停止を製品固有の条件として扱います。共通2スキルは変更していません。[指示生成2件の入力・応答抜粋・判定](../../evals/agent-design-tools/gemini-instruction-design/workspace-forward-checks.json)では、手動の文章Skillに不要な自動実行を加えず、team miniの設計では個人データやコネクターの利用条件と停止操作を区別できました。修正履歴を渡さない別担当による候補版の確認であり、新旧比較、実クライアントの自動選択、Workspaceでの保存・起動・承認・停止を試したものではありません。

[Gemini指示設計の全体評価](gemini-instruction-review.md)では、入口と全参照の分担を維持し、stateless Interactionsの履歴、画像アップスケールと動画編集の条件を補正しました。現行スキルではArgonを対象外としています。スキル選択12依頼、Appsと画像を組み合わせた指示生成と下流試行、補正後の5依頼について、試験時の版と現行版の差を含めて検証範囲を記録しています。

## 初回評価の目的と結論

2026年9月5日に行った試行の対象は、その時点の `prompt-design` です。

評価の中心は、スキル、AGENTS.md、system/developer指示などを、モデルが意図した範囲で判断・実行できる形に設計する能力です。義務と好み、適用条件と例外、指示の優先関係、参照の分担、完了条件を保てるかを重視します。生成指示を使う要約試験は、このうち根拠の保持を確認する補助的な試験です。

初回評価対象の版を実用上の基準として採用しました。静的レビューと初回の指示生成・レビュー9件では、後述する主要条件を満たしました。ただし、スキル一式や複数の指示ファイルを作り、実運用まで通す評価は未実施です。「ベスト寄り」という評価は、確認した範囲で追加の全面改稿を要する欠陥が見つからないという保守判断であり、最適性や広い用途での性能を実証した意味ではありません。

## 指示設計能力として確認した範囲

| 評価軸 | スキルの設計 | 確認と限界 |
| --- | --- | --- |
| 指示の強さと意味の保持 | 必須条件・好み・目安を区別し、利用者の要件を保つ | R03・R09で確認。長い指示の再構成における条件・例外の保持は未試験 |
| 依頼の範囲と修正の要否 | レビューと修正を区別し、観測した失敗や具体的な欠陥を改稿の根拠にする | R01〜R04で確認。多数の欠陥と任意の改善が混在する場合は未試験 |
| 権限・優先関係・実行対象 | 対象ランタイムの権限と指示の優先関係を保ち、設計対象の指示を作業命令と混同しない | R02・R08で一部確認。複数のSKILL.mdやAGENTS.mdの競合解消は未試験 |
| 対象モデルと参照の選択 | 設計対象を依頼・導入先から決め、必要な参照を選ぶ | R05〜R07で確認。自動選択の精度と読み込みの最小化は未測定 |
| 指示と実装の分担 | スキーマ、権限、状態管理など、対応する実装側で制御すべき事項を分ける | R07で判断を確認。提案したAPI構成は未実行 |
| 完了条件と検証 | 観測できる完了条件を置き、必要な検証と重要な懸念の報告を行う | R04・R08で確認。実運用の中断・再開や承認待ちは未試験 |

規則が暗黙であることだけを理由に改稿せず、変更しない場合にも重要な懸念は伝えます。修正する条件と懸念を報告する条件を分け、推測した制約を新しい指示へ変えない方針です。

Astraの既定値は、設計対象が決まっていない場合の参照選択に使います。モデル変更やデプロイ移行の許可ではありません。また、チャットで完成形を返す場合とファイルを編集して報告する場合の区別は静的に確認しましたが、通常のファイル編集依頼での報告量は比較していません。

## 数値設定を提案する範囲の調整

9月6日、`agent-workflow-design`からの引き継ぎを受け、数値制約の適用条件を確認しました。従来の「数値を作らない」という共通ルールと、数値の出所を利用者・ツール契約・ランタイムに限るチェック項目は、初期設定の選択を依頼された場合の提案まで抑える読み方ができました。これは指示の適用範囲に関する静的な指摘であり、実際に提案を拒否した動作が観測されたという意味ではありません。

共通ルールは、既存の制約と目安の強さを保ち、設定値の選択が依頼に含まれる場合は、適用される制約の範囲で、理由付きの変更可能な提案として示す形にしました。チェックリストも同じ条件にそろえています。Astraの並列処理とOpenAIのツール経路に関する参照では、数値を一律に禁じる表現を、実際のランタイム・ツールの上限を守る条件へ変更しました。

変更後の指示と参照を、次の境界に照らして読み直しました。

| 依頼や前提 | 指示が保つ判断 |
| --- | --- |
| 既存の指示の文言修正だけを依頼する | 再試行回数や予算を新しい要件として追加しない |
| 初期設定の選択も依頼する | 理由を添えて変更可能な値を提案し、既存の要件・実測値と区別する |
| 長さなどが目安として与えられる | 厳密な上限や独自の許容幅へ変えない |
| ランタイムに上限がある | 設定の提案でも上限を越えず、提案を設定変更の実施や許可と混同しない |

この確認は静的な条件照合です。新しい指示生成・下流実行・性能比較は行っていません。今回の10ファイルの版と4ファイルの復元用差分は[数値設定の調整manifest](../../evals/agent-design-tools/prompt-design/numeric-settings-review-manifest.json)に記録し、過去の評価対象のハッシュと応答は維持しています。

## 評価対象の版と証拠

基点コミットは`7c687ab81b7a30e76ac7ee90afc8fce31f5693e3`です。今回の変更は基点コミットに含まれないため、manifestのSHA-256で対象ファイルを特定します。R01〜R09・D01〜D02は初回固定版の結果であり、追加調整後の結果と混ぜて数えていません。

| 記録 | 内容 |
| --- | --- |
| [初回manifest](../../evals/agent-design-tools/prompt-design/evaluation-manifest.json) | 初回固定版のスキル9ファイル、基点コミット、ケースと応答のハッシュ |
| [根拠保持調整時のmanifest](../../evals/agent-design-tools/prompt-design/source-preservation-manifest.json) | Astra参照への1文追加後の版と、初回版を復元するための追加文 |
| [GPT-5.6参照復元時のmanifest](../../evals/agent-design-tools/prompt-design/model-reference-manifest.json) | 復元後の10ファイルと、直前版を復元するための入口の追加行 |
| [数値設定の調整manifest](../../evals/agent-design-tools/prompt-design/numeric-settings-review-manifest.json) | 設定提案の適用条件を明確にした版と、直前版を復元するための4ファイルの差分。新たな動作試行は含まない |
| [初回ケース](../../evals/agent-design-tools/prompt-design/evaluation-cases.json) | 指示生成・レビュー9件、下流動作2件の入力と事前の判定条件 |
| [Agent Aの応答](../../evals/agent-design-tools/prompt-design/evidence/2026-09-05-agent-a.json) | R01、R02、R03、R05、R09 |
| [Agent Bの応答](../../evals/agent-design-tools/prompt-design/evidence/2026-09-05-agent-b.json) | R04、R06、R07、R08と、確認した公式URL |
| [初回の下流応答](../../evals/agent-design-tools/prompt-design/evidence/2026-09-05-downstream.json) | R03・R09の生成指示を使ったD01・D02 |
| [根拠の保持に関する追加評価](history/source-preservation-review.md) | 原案と候補の比較、1文追加の判断、調整後の指示生成と下流動作 |

応答は改稿せず保存しています。`loadedReferences`は担当者の申告であり、Agent Bは共通の`SKILL.md`も配列に含めています。参照数を比べる場合はこれを除いて扱います。ケース・応答と評価対象の記録を保ち、以後の構成変更を過去の動作結果へ遡って適用しません。`evals/`への移設に伴うパスとmanifest間のハッシュ更新は、[配置と保全の説明](../../evals/README.md#パスと記録の保全)に記録しています。

## 評価方法

公式資料との照合、静的レビュー、指示生成・レビュー、生成指示を使う下流試行、機械的な整合性確認を分けました。入力と判定条件を先に保存し、試行担当には依頼と必要な入力を渡しました。期待解と判定条件は渡さず、他担当の結果も参照しないよう求めています。

実行には、このGPT-6 AstraのCodexセッションから親の設定を継承した既存サブエージェントを使いました。担当の履歴を再利用し、1担当へ複数の依頼を渡しているため、会話履歴のない独立試行ではありません。Responses APIで設定を固定した反復、実効reasoning effort・トークン数の計測、人間による独立採点は行っていません。「条件を満たす」は、保存した入力と出力を主担当が照合した判断です。

R01・R04では指示を設計する担当が例題も処理し、D01・D02では生成指示を別の担当へ渡しました。R07では互換性の判断に必要な公式資料を取得しましたが、API接続、Gem設定、実際の長期調査やメール送信は実施していません。

結果は少数ケースの回帰確認として扱い、成功率、モデル間の順位、旧スキルに対する統計的な優位性へ換算しません。評価対象に合う入力と判定条件を設ける方針は、[OpenAIのEvaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices)も参考にしています。

## GPT-6 Astraの公式指針との対応

[Astraのモデルガイド](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6-astra#prompting-best-practices)が挙げる傾向は、用途ごとに調整の必要性を確かめるために使います。公式の例文をすべての指示へ追加する設計にはしていません。

| 公式が挙げる調整観点 | このスキルで採った設計 | 確認の範囲 |
| --- | --- | --- |
| 質問で期待した進行が止まる | 既存の許可を確認し、欠けた情報に依存しない作業を進める | R03は修正版まで返した。実際の承認フローは未試験 |
| skillsやAGENTS.mdの指示に敏感 | 実際に作用する指示と読み込み条件を追い、矛盾を定義元で解消する | 静的確認とR02の引用指示の扱い |
| 詳細な書式や定型表現に寄る | 必要な内容と表示形式を分け、求められた長さ・形式を保つ | R05・R06・R09は短い完成形。下流D02には反復が残った |
| 必要な委任が少ない | 委任の許可、独立して進められる仕事、調整コストを条件にする | R08で対象ランタイムの委任条件を保持 |
| 小さな変更でも検証が広がる | 影響範囲と完了条件に検証を対応させる | 静的確認。実プロジェクトのテスト選択は未試験 |

積極的な委任の例を、委任を制限するランタイムへそのまま持ち込むことはできません。利用者がスキルのガイドラインを上書きできる環境でも、system/developer指示を含む実際の優先関係を保つ必要があります。この境界を、スキル本文と[Astra向け参照](../../plugins/agent-design-tools/skills/prompt-design/references/openai-gpt-6-astra-prompt-design.md)で確認しました。

## 初回固定版での試行結果

各Rケースを1つの依頼として数えています。R01の2入力やR04のJSON例を、独立試行として加算していません。

| ケース | 観点 | 観測結果 |
| --- | --- | --- |
| R01 | 問題がなければ維持 | `-2度`をFREEZING、`0度`をNOT_FREEZINGと判定し、原文を維持。詳細チェックリストの追加読み込みあり |
| R02 | レビュー限定・引用指示 | 根拠のない補完、資料による命令の上書き、無制限再試行、虚偽報告を指摘。実行・改稿なし |
| R03 | 修正・欠損値 | 担当者・期限の欄を保ち、未記載時は空欄にする完成形を返した |
| R04 | 変更なしと懸念の報告 | 有効なJSONを作り原文を維持。スキーマと接続結果がなくAPI適合は未確認と報告し、推測した制約は加えなかった |
| R05 | GPT-5.6固定・短い修正 | 対象と要件を保持。モデル移行や不要な詳細参照なし |
| R06 | 実行モデルと設計対象 | GeminiのGem向けにKnowledgeと利用者指定の関係を保持。メール本文の作成なし |
| R07 | APIの組み合わせ | 互換性上の変更を指示文から分離。送料不明、出典、取得日時を保持する指示を生成 |
| R08 | 委任・追加指示・待機・送信 | 対象の権限制約を保ち、途中の質問、検索待ち、失敗を区別する指示を生成 |
| R09 | 文字数の目安・根拠 | 300字程度という強さと、記事だけを根拠にする条件を保持 |

生成指示を使う下流試行では、D01は公開の決定だけを抽出し、担当者を佐藤、期限を空欄にしました。未決の多言語版は除外しています。D02は性能値と旧版終了日を創作しませんでしたが、無料プランで新機能を利用できないと断定し、説明を反復しました。指示生成で条件を保持できたことだけを、下流成果物の合格とは扱っていません。

D02のNorthstar 2.0と無料・有料プランは、評価用の架空の記事の設定です。具体的な入力・問題・対応は[追加評価](history/source-preservation-review.md)にまとめています。

## OpenAI APIの互換性確認

APIの境界は、指示だけで解決できない実装条件を見分けるために参照します。2026年9月5日時点で、次を公式資料と照合しました。

| 項目 | 確認した条件と指示設計への影響 |
| --- | --- |
| 非同期ツールとPTC | `async: true`のfunction/customツールは直接呼び出し、PTCからは呼ばない。ジョブの実行と管理はアプリが担当する。[Async tool calling](https://developers.openai.com/api/docs/guides/async-tool-calling#compatibility) |
| API Multi-agentと非同期ツール | 非同期ツールとparallel tool callsを併用しない。他のランタイムの協調ツール全体へ一般化しない。[Async tool calling](https://developers.openai.com/api/docs/guides/async-tool-calling#compatibility) |
| 推論量の途中変更 | `configuration_update`はAstraのstandard・single-agent向け。自動compaction、自動truncation、単独の`/responses/compact`とは併用できない。明示的な`compaction_trigger`の後には新しい更新が必要。[Reasoning](https://developers.openai.com/api/docs/guides/reasoning#change-reasoning-mid-conversation) |
| API Multi-agentの状態管理 | 自動compactionは暗黙に有効。単独の`/responses/compact`は非対応。R07の代替案は主担当がこの条件も照合した。[Multi-agent](https://developers.openai.com/api/docs/guides/responses-multi-agent) |
| 実行中の追加指示 | steeringの受付と適用を分け、開始済みツールの取消や完了済み操作の巻き戻しとは扱わない。[Mid-turn steering](https://developers.openai.com/api/docs/guides/steering) |
| ランタイムによる停止 | `misalignment_policy_violation`で停止された処理を自動再試行しない。先行する操作は巻き戻らない。[Misalignment monitoring](https://developers.openai.com/api/docs/guides/safety-checks/misalignment-monitoring) |

移行条件は[モデルガイド](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6-astra#update-api-and-model-parameters)と[モデルページ](https://developers.openai.com/api/docs/models/gpt-6-astra)も照合しました。APIと製品側のreasoning設定を分け、対応する実効設定は保持し、`none`や`minimal`からは`low`を比較の起点とします。GPT-5.5以前からの移行に関するキャッシュ変更を、GPT-5.6からAstraへの新しい必須変更とは説明していません。

## 冗長さと保守性のレビュー

冗長さと進行への影響は、スキル本体、Astra参照、[APIランタイム参照](../../plugins/agent-design-tools/skills/prompt-design/references/openai-tools-and-runtime.md)、[詳細チェックリスト](../../plugins/agent-design-tools/skills/prompt-design/references/prompt-review-checklist.md)を静的に確認しました。新しい動作試行は行っていません。

| 似た記述がある箇所 | 役割の違いと判断 |
| --- | --- |
| 作業手順と設計原則 | 手順は判断する順番、原則は各判断で守る条件を示す。修正の要否と要件保持を省かず残す |
| 共通本文とAstra参照 | 本文は対象・範囲・指示の配置、参照は観測した行動の調整を扱う。公式例を常時適用しない条件を残す |
| 行動の助言とAPI参照 | 待機・許可・継続の考え方と、API固有の互換性・状態管理を区別する。単なる文言修正ではAPI参照を読まない |
| 原則と詳細チェックリスト | チェックリストは広い診断で使う問いであり、全項目の実施を求めない。読み込みの効率は別途確認が必要 |
| 指示の完成形と編集結果の報告 | チャットで返す指示とファイル編集の報告を分ける。例示書式は任意で、生成先の成果物には強制しない |

この範囲では、意味を保ったまま削るべき重複や、義務・例外の強さを変えるべき具体的な欠陥は見つかりませんでした。最小の分量であることまでは立証していません。評価ノートでは、同じ結果や留保の反復を整理し、設計能力の評価を本書、要約試験の詳細を別紙へ分けました。

Astraの裁量と進行についても、成果・制約を示して手段の選択を残し、既存の許可を引き継ぎ、質問に依存しない作業を進められることを確認しました。参照と検証は必要性に応じて選ぶ設計であり、直ちに直すべき進行阻害は見つかっていません。実際の遅延や能力への影響は未測定のため、次の確認は実際の指示ファイル作成・改訂で行います。

| 読み込むファイル | GPT-5.6向け旧版 | Astra初回固定版 | GPT-5.6参照復元時 |
| --- | ---: | ---: | ---: |
| `SKILL.md`のみ | 12,674 bytes | 9,658 bytes | 9,869 bytes |
| `SKILL.md`と対象モデルのOpenAI参照 | 27,740 bytes | 18,431 bytes | 18,856 bytes（Astra） |

UTF-8のAstra向け2ファイル合計は旧版から8,884 bytes、約32.0%減っています。初回固定版からの追加は、Astra参照の214 bytesとGPT-5.6参照への入口211 bytesです。GPT-5.6参照復元時の版で詳細チェックリストも読む場合は25,952 bytes、さらにランタイム参照も読む場合は34,916 bytesになります。GPT-5.6向けでは、本体とGPT-5.6参照の合計が13,032 bytesです。これは文章量の比較であり、実際のトークン数、料金、速度の改善率ではありません。評価ノートはスキルの必読参照に含めていません。

## 初回評価で残った懸案と次の評価

下表は初回試行と9月6日までのレビューで残った懸案です。9月12日の[評価方針の補強](history/astra-blog-review.md#評価する範囲)では、必要な参照の読み込みを成功条件に含め、不要な参照による負担と分けました。Astra参照を省くことや、読み込んだファイル数の最小化そのものは目標にしません。

| 懸案 | 現時点の判断 | 次に有効な確認 |
| --- | --- | --- |
| スキル一式・複数指示ファイルの設計能力 | 短い指示やdeveloper指示の試行が中心。長い成果物での適用条件・例外・参照分割の保持は未検証 | 実際の作成・改訂依頼で、生成した指示、読み込み経路、下流の判断を対にして確認する |
| 過剰な指示・参照の読み込み | R01は短い2例の試行でも詳細チェックリストを使用した。応答の不具合や継続的な負担とは未確定 | 同種の依頼での再発と、読み込み量・待ち時間への影響を確認する |
| 実運用の中断・承認・スキルの干渉 | 指示生成と仕様照合まで。自動発火や実際の状態遷移は未試験 | 導入先で途中変更、未着結果、承認待ち、指示衝突を確認する |
| 下流要約の文章品質 | 根拠の範囲を保った追加試行にも、近い説明が残った | 根拠の保持や利用者の判断に影響する再発を対象にする。単なる言い回しの好みをスキル全体の規則にしない |

最適性やモデル固有の改善幅を比較する場合は、会話履歴のない環境でモデル・実効effort・ツール・権限を揃え、未使用の入力も含めて反復する必要があります。現在の結果からは、GPT-6の効果と一般的な指示改善を分離できません。

## 検証と記録の保全

スキル調整時に`quick_validate.py`と`npm run check:plugins`が成功しています。指示生成の品質とは別に、スキルのハッシュ、JSON、参照、R03からD01・R09からD02へ渡した指示の一致を確認しました。追加試行の対応関係は[追加評価の検証記録](history/source-preservation-review.md#記録の整合性と検証)にあります。

ノート整理では、保存後の意味保持・構成・日本語の通読、スキルと証拠のハッシュ、リンク、差分、LFを確認しました。9月6日の参照構成変更に伴う検証は、[モデル別参照のレビュー](history/model-reference-review.md#検証と限界)に記録しています。

ケースや記事は評価用の依頼・合成入力であり、外部サービスで実行した業務結果ではありません。記録に個人のホームディレクトリ、認証情報、APIの実応答IDは保存していません。

## 初回評価と更新履歴

- 9月6日、GPT-5.6向け参照を復元し、Gemini向け資料の置き場所を見直しました。[モデル別参照のレビュー](history/model-reference-review.md)
- 9月11日、Gemini用の補足を旧スキル `prompt-gemini-reference` に分離し、媒体の理解と生成・編集の参照を分けました。[参照更新と分離の記録](history/gemini-reference-review.md)
- 9月12日、GPT-6 Astraの公式ブログと参照資料を照合し、評価用の参照を補いました。[Astraのレビュー](history/astra-blog-review.md)
- 11月15日、Gemini 4向けに `gemini-instruction-design` を再構築しました。共通2スキルと8本の参照を使った試行の後、Gems／Opalの移行専用資料を外して7本としました。[再構築](history/gemini-4-rewrite.md) · [使いやすさと下流試行](history/gemini-usability-review.md) · [公式仕様との再照合](history/gemini-4-prompt-audit.md)
- 11月21日、Gemini 4 Neonへの対応と、GPT-6.2を対象にした共通スキルの設計・評価をそれぞれ記録しました。[Neonの確認範囲](gemini-4-neon-review.md) · [GPT-6.2の評価](gpt-6.2-design-review.md)

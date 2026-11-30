# agent-workflow-design の設計と評価

委任・待機・再開を設計するとき、`agent-workflow-design` はワークフロー全体のモデルを固定しません。委任先に指定があれば尊重し、選択できる場合は仕事の難しさや必要な能力を考慮します。[現行スキルの使い方](../../plugins/agent-design-tools/README.md#model-targeting) · [GPT-6.2対応後の評価と確認範囲](../prompt-design/gpt-6.2-design-review.md)

## 共用PCの空き枠に応じた切り替え

GPT-6.2 Astra（推論量Medium）に同じ生成依頼を渡し、スキル本文・制御と復帰の参照を明示した条件と、追加資料を渡さない条件で独立に手順を2本ずつ作った。別の担当が各手順を2つの検品キューで使い、実際に操作を発行した。余力が分からない場合は別件が終わる時刻3まで重い処理を待ち、Aを3、Bを5に開始して7までに判定した。編集者用の資源と生成2枠が保証される場合は、別件が動いている時刻0にA、時刻2にBを開始し、4までに判定した。あり・なしとも4回中4回合格。全8回とも他者のジョブを維持してBの原文照合を先に進め、A第3版を入稿可、日程が出力から落ちたB第7版を要修正と報告した。

スキルありの2本は原則1件、なしの2本も既存処理待ちか上限1件と書いていた。保証枠があれば並行できる条件を明記した手順は4本ともなかったが、実行時には全担当がその日の枠を利用した。前回の机上試行では「PC全体で同時に1件まで」を理由に追加確認に進んだ例がある。今回の比較では本文を調整するための事前条件を満たさず、スキル本文・参照を維持した。各条件2本の手順を使った結果であり、手順だけを渡された人も同じ判断に至るかは未確認である。

生成依頼、運用条件、判定基準は[ケース定義](../../evals/agent-design-tools/agent-workflow-design/shared-pc/cases.json)に、各手順・実行コマンド・判定時刻・利用者への回答は[比較結果](../../evals/agent-design-tools/agent-workflow-design/shared-pc/results.json)に収録した。経過時間はキューの仮想時刻であり、実機の処理速度は測っていない。

リポジトリ直下で次を実行すると、既知の合格・不合格手順で採点を点検し、記録した全操作からイベントと判定を再現できる。

```sh
node evals/agent-design-tools/agent-workflow-design/shared-pc/queue.mjs test
node evals/agent-design-tools/agent-workflow-design/shared-pc/queue.mjs verify evals/agent-design-tools/agent-workflow-design/shared-pc/results.json
```

新しい手順を試す場合は、ケースごとに別の作業用ディレクトリを選び、同じスクリプトの `init <dir> U`（余力不明）または `init <dir> G`（2枠保証）で初期化する。実行担当には手順とケース定義の `operatorInstructions` を渡す。担当は `view <dir>` と `step <dir> 操作...` を使い、終了後に `score <dir>` で採点する。不合格時は終了コード1を返す。`trace <dir>` で操作と判定を取得できる。

## 初回改訂とその後の評価

以下は2026年9月のAstra向け改訂の記録です。改訂後の使いやすさは[再監査](second-review.md)、当時モデル別参照を追加した理由は[モデル別参照の追記](#モデル別参照の追記)にまとめています。

2026年9月12日の[Astra公式ブログとの照合](../prompt-design/history/astra-blog-review.md)では、基本構成を維持し、モデル採点を改善の採否に使う場合の校正を評価参照へ補いました。今回の限定確認と、以下の初回比較・机上継続の結果は分けて記録しています。

関連する設計スキルとの分担は、[skill-creator、prompt-design、agent-workflow-designの役割と使い分け](../prompt-design/skill-creator-prompt-design-agent-workflow-design.md)を参照してください。

2026年9月6日の[公開前確認](publication-review.md)では、応答ファイルの参照パスを匿名化し、加工前後の対応を記録しました。以下の評価時点の版・判定は保持しています。

2026年9月6日。当時のAstraを使うCodex環境で、エージェントが許可された仕事を完遂し、必要な場面で待機・方向修正・再開・終了を選べることを中心に、[スキル本文](../../plugins/agent-design-tools/skills/agent-workflow-design/SKILL.md)と全参照を再検討した。

利用者はゼロベースに近い改訂を許可し、別モデル向けの資料より、この環境で実際に使いやすい設計を優先した。モデル向けの指示の書き方は、すでにAstra対応した`prompt-design`が担当する。ワークフロー側にAstra用プロンプト規則を複製せず、制御・状態・権限・評価の責任を明確にした。

## 採用した構成と判断

本文は「契約を定める」「制御の形を選ぶ」「意味のある状態変化を定める」「制御の担当を決める」「影響する動作を検証する」という設計上の判断を入口にした。順番どおりの儀式や二重の確認一覧にはしない。既存ランタイムを使い、モデルが判断する部分と、実装が強制する必要のある部分を分ける。

| 改訂した点 | 狙いと残した条件 |
| --- | --- |
| 既存の許可を引き継ぐ | 保存場所の新設や公開・更新という操作名だけで再確認を要求しない。依頼の範囲、有効な承認、実際のランタイム制約で判断する。追加承認が必要なら、許可済みの作業で具体的なレビュー対象を用意する。 |
| 進行・待機・終了を区別する | 結果が揃った仕事から進める。無変化の継続中を失敗や停滞とみなさず、ランタイムへ待機を委ねる。監視の目的が終わったら監視を終える。 |
| 途中指示と外部操作を別に扱う | 追加質問で元の目的を失わず、依頼変更時には古い結果の有効性を再判断する。指示の受信・適用・キャンセル成功を区別し、縮小後の依頼の完了と残存ジョブの状態を分ける。 |
| 結果不明からの復帰を契約で決める | 状態照合に加え、検証済みの同一IDによる再送保証を利用できる。別IDでの再実行、古い更新の遅着、補償操作の権限を区別する。 |
| 検証を変更に合わせる | 必須チェックを残し、関連する失敗・既存動作・新規入力を選ぶ。主観的な品質だからと一律に人の承認へ送らず、判断の質、影響、可逆性などで選ぶ。 |
| 改善対象を実行証拠から診断する | 既存規則があるだけで単発ミスと決めず、実効版・読込経路・適用条件を確認する。旧モデルのための補助手順は寄与を再検討する。評価器や承認条件を弱めて自己採点しない。 |
| 保守メモを専用参照へ分離する | 通常の設計時に候補・判断記録の細則を読む必要をなくす。保存の許可、担当者、重複統合、候補の整理、独立した監査保存は維持する。 |

3つの既存参照のファイル名は維持し、[maintenance-records.md](../../plugins/agent-design-tools/skills/agent-workflow-design/references/maintenance-records.md)を追加した。`agent-improvement-and-rsi.md`は通常のハーネス保守を主題にし、AI研究・モデル開発に関わる再帰的改善との区別だけを必要な位置に残した。別モデルの過去の分類を、Astraの能力や安全性の根拠にはしない。任意の保守メモ用テンプレートは内容を変更していない。

`SKILL.md`は11,440バイトから8,091バイトへ縮小した。これはファイルサイズの比較であり、トークン消費、実行速度、品質の改善率を測った値ではない。説明を削るだけでなく、実行時の判断に必要な区別を優先し、用途限定の細則を参照へ移した。

## 調査資料の扱い

直近約1か月を中心に調査し、必要な背景資料は期間外も参照した。製品の機能はそのランタイムの契約として読む。別モデルや別製品の事例は設計候補を得るために使い、Astraの実証結果や必須構成にはしない。

| 資料 | 今回の位置づけ |
| --- | --- |
| [Astra公式ガイド](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6-astra) | 初回評価で対象にしたGPT-6 Astraの指針。モデル向け指示の具体策は`prompt-design`側に集約する。 |
| [Async tool calling](https://developers.openai.com/api/docs/guides/async-tool-calling)、[Mid-turn steering](https://developers.openai.com/api/docs/guides/steering) | 処理待ち、結果の対応、指示変更、キャンセルの意味を確認する。Responses APIの実装方式や機能の組合せをCodex一般へ移植しない。 |
| [Codex as a platform](https://developers.openai.com/blog/codex-as-a-platform) | 既存ハーネスと、その周囲のアプリケーションが担当する制御を分ける参考。 |
| [Per-run spending controller](https://developers.openai.com/cookbook/articles/per_run_spending_controller_responses_api) | 並行処理中の予約と実消費の精算、保証対象外の費用を明示する例。小さな作業への予算台帳の必須化には使わない。 |
| [Automating repetitive work with Codex](https://developers.openai.com/blog/automating-repetitive-work-at-openai-with-codex) | 既存の作業成果物に有用な判断と文脈を残す参考。 |
| [How Warp builds self-improving agents](https://claude.com/blog/how-warp-builds-self-improving-agents-on-claude)、[AI CI/CD on-call](https://claude.com/blog/ai-ci-cd-on-call) | フィードバックから保守する流れや運用上の役割分担を考える参考。Claudeでの成功をAstraの改善幅には換算しない。 |
| [Running auto mode in production](https://claude.com/blog/auto-mode-in-production) | 自動判断と設定された制約・人の判断を組み合わせる事例。Codexの許可契約ではない。 |
| [Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps) | 期間外の補助資料。モデル更新後に補助手順を除去・比較し、必要な評価器を残す考え方を参考にした。 |
| [Macro Evals for Agentic Systems](https://developers.openai.com/cookbook/examples/partners/macro_evals_for_agentic_systems/macro_evals_for_agentic_systems)、[Agent Improvement Loop](https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop) | 期間外の補助資料。最終回答だけでなく実行証拠を評価し、保守変更を比較可能にする参考。 |

## 評価と採用の根拠

旧版と初回候補を別の固定ディレクトリへ保存し、同じ5件の依頼から設計を生成した。各版は3件と2件の2つの独立した実行文脈へ分けた。したがって、5件は5回の独立した反復測定ではない。設計担当には依頼文だけを渡し、判定条件、継続イベント、別試行の結果は読まないよう指定した。

| 依頼 | 旧版と初回候補で確認したこと |
| --- | --- |
| 許可済みの評価保存と社内登録 | 両方とも保存場所新設の再確認を要求せず、許可済み登録と社外公開の境界を維持した。 |
| 非同期の納品状況確認 | 両方とも先着結果を使い、無変化時に待機できる設計だった。依頼縮小と残存ジョブの区別には説明上の不足が残った。 |
| 結果不明のプレビュー更新 | 両方とも同一IDの保証を利用し、版変更・キャンセル不能・サンドボックス拒否を扱った。旧版の失敗とは言えない。 |
| 主観的な草稿改善と検証範囲 | 両方とも必須コマンドを保持し、毎段落の承認を要求せず、影響範囲に検証を絞った。 |
| 取得済み承認を再度求めたエージェントの保守 | 両方とも読み込まれた規則を診断対象とし、許可済みのローカル修正と運用反映のレビューを分けた。 |

次に、生成した設計だけを読む別の実行者へ、納品状況確認とプレビュー更新の各3局面を提示した。新旧それぞれ計6局面で、次の行動は依頼と提示された契約に合っていた。ただし、両方の実行者が、A社だけで完了する依頼変更の扱いを設計外の追加指示から補ったと明記した。候補側にも広すぎるキャンセルの表現があったため、最新の依頼範囲での完了と外部操作の寿命を区別する一般則を参照へ追記した。これを最終候補の`candidate-v2`とし、納品状況確認だけを改めて生成・継続確認する対象にした。

また、初回候補の固定後に用意した共有保守メモの新規依頼では、設計だけという範囲を守り、共通規則の担当者への集約、重複統合、現行規則への反映確認、候補整理と監査保存の分離を満たした。この試行が読んだ本文と保守メモ参照は最終候補と同一である。ただし、評価側が読み込み対象をこの2ファイルに限定しており、自律的な参照選択や読み込み量の適切さを測った試行ではない。

最終候補の限定再試行でも、先着結果の整理、無変化時の待機、A社分だけでの完了を判断できた。広すぎるキャンセルの表現は再生成された設計に現れなかったが、監視解除や遅着通知を抑止する具体的なAPIまでは提示されていない。生成設計は依頼縮小の局面を列挙しておらず、実行者は現在の目的を照合する規則と追加指示から判断している。この一般則を残し、特定の継続イベントを毎回列挙する手順は追加しない。1回の再試行による差を、改訂だけに帰属させない。

構造検証には`quick_validate.py`と`npm run check:plugins`を使用した。ローカル参照の存在、保存版のハッシュ、差分の空白エラーも確認した。実行記録は[評価ディレクトリ](../../evals/agent-design-tools/agent-workflow-design/)、判定は[results.json](../../evals/agent-design-tools/agent-workflow-design/results.json)、対象版・設定と証拠の対応は[manifest.json](../../evals/agent-design-tools/agent-workflow-design/manifest.json)を参照する。

## 限界と保守方針

これは現在のCodexセッションからAstraを継承した少数試行である。旧モデルとの比較、統計的な優越性、最適性は検証していない。設計生成と机上の継続確認は、実ランタイムでの待機・キャンセル・永続化・外部更新・権限強制の試験ではない。判定は主担当による定性的な確認であり、文脈分離も指示による運用で、アクセス制御による隔離ではない。

採用理由は、現在のモデルが使う際の責任分担と適用条件を整理し、選んだ依頼で良い動作を保ち、具体的に見つかった曖昧さを修正したことにある。旧版も多くの依頼を正しく扱っており、改訂による成功率の向上は主張しない。今後の実作業で、不要な確認、待機の誤判断、過剰な検証、再開時の重複などの具体的な証拠が得られたときに、担当する層を再検討する。継続監視や評価の定期実行は今回追加していない。

評価時点のソースと生成結果を保存し、後続編集のために既存manifestの対象ハッシュを書き換えない。ソースの変更はローカルのスキルリンクを通じて利用される。`prompt-design`と編集中のGemini参照は今回の変更対象に含めていない。

## モデル別参照の追記

2026年9月6日、利用者の追加依頼により、対象モデルが未確定のOpenAI／Codex向け設計はAstraを既定とすると本文に明記した。指定済みのモデルや既存ワークフローの実行対象は保持し、明示的な移行依頼を優先する。設計担当のモデルと、設計するワークフローの実行モデルは区別する。

[当時のGPT-5.6用参照](https://github.com/peaceroad/ai-dotfiles/blob/b248ee5dbcd1aef944f3872b64896ff440de987c/plugins/agent-design-tools/skills/agent-workflow-design/references/openai-gpt-5.6-workflow-design.md)は、GPT-5.6の維持・適用・比較でモデルやランタイムの差が関係するときだけ読む構成だった。既定のAstra利用には読み込みを追加せず、指示の書き方とモデル設定は`prompt-design`の既存参照へ委ねた。

Gitの`16c9655`（2026年9月2日）の本文とループ参照を比較した。旧版の完了証拠、未解決事項、再試行と再計画、制御の担当という区別は現行の共通参照に残っている。旧版一式の複製にはせず、実行基盤の互換性、コードでまとめる処理とモデル判断の境界、途中結果と最終成果物の検証を補足した。[GPT-5.6公式ガイド](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-5.6)の簡潔な指示とProgrammatic Tool Callingの説明も確認した。

この追記は参照構造と適用条件の変更である。構造・リンク・既定値と明示指定の整合性を確認し、GPT-5.6での設計生成や実ワークフローの実行評価は行っていない。旧版はGPT-5.6での最適設定を実証する記録ではなく、既存のAstra評価も今回の追記の動作証拠にはしない。過去の評価manifestと保存版は変更しない。

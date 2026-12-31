# 評価記録

このリポジトリで保守するスキル・指示・ワークフローについて、公開可能で保守に役立つ評価入力、判定条件、応答記録、評価対象のmanifestを保存します。評価の説明、採用判断、限界は`docs/`に置きます。保存対象の判断は[リポジトリの規約](../AGENTS.md#privacy-of-repository-content)に従います。

- プラグインのスキルは `evals/<plugin>/<skill>/` にまとめます。
- `examples/<name>/` の実行例や、そこから発展したワークフローの評価記録は `evals/examples/<name>/` にまとめます。
- グローバル指示は `evals/codex-agents/` にまとめます。

配置は、評価を実行したツール名ではなく、何の保守に使うかで選びます。たとえば、`prompt-design` の回帰記録はそのスキルの評価場所へ、`prompt-design` を題材に `agent-improve` の現行維持の判断を確かめた記録は後者の評価場所へ置きます。両方に役立つ場合は参照で結び付け、同じ記録を複製しません。

## dot-toolkit

[受け入れ確認用のケースと判定手順](dot-toolkit/README.md)を用意しています。`npm run check:dot-toolkit`はケース定義と合成証拠の判定処理を検査するもので、メインのdot会話での読み込み・自動選択・継続を実行するテストではありません。[構築ガイド](../docs/dot-toolkit/setup.md#読み込みと自動選択の受け入れ確認)で、実際の動作確認と証拠の区別を説明しています。

## グローバルAGENTS.md

[GPT-6.3 Astraでの確認記録](codex-agents/runs/gpt-6.3-waiting/README.md)には、待機中に選んだ操作と、出力上限で読み取りが欠ける条件を収録しています。[9月の13ケースと試行準備スクリプト](codex-agents/README.md)を使った固定版どうしの行動比較は未実行です。[評価方針と限界](../docs/codex/settings/codex-agents-md-evaluation.md)を参照してください。

## agent-design-tools / prompt-design

[スキルの選択とモデル別資料](agent-design-tools/prompt-design/skill-discovery-and-routing.md)に、名前だけを比べた合成依頼、スキル名を指定せずに得た回答の要約、説明文の診断と利用先に応じた資料選択の比較を収録しています。

記録は`agent-design-tools/prompt-design/`にあります。Codexで実施した試行の保存データであり、このディレクトリ自体が自動評価を実行するものではありません。

[GPT-6.3 Astraへの移行](agent-design-tools/prompt-design/gpt-6.3-design-trials.md)では、乗客への通知を題材に、生成した指示と別の担当が書いた通知を比較できます。[移行後の追加比較](agent-design-tools/prompt-design/gpt-6.3-design-trials.md#移行後の追加比較)には、受け手にどんな行動を勧めるかを調べた市民講座と宅配ボックスの例もあります。[採用判断と検証範囲](../docs/prompt-design/history/gpt-6.3-design-review.md)も参照してください。

| 記録 | 入力と評価対象 |
| --- | --- |
| 初回の指示生成・レビューと下流試行 | [ケース](agent-design-tools/prompt-design/evaluation-cases.json)、[manifest](agent-design-tools/prompt-design/evaluation-manifest.json) |
| 根拠の保持に関する追加評価 | [原案・候補の比較ケース](agent-design-tools/prompt-design/source-preservation-cases.json)、[指示生成・下流ケース](agent-design-tools/prompt-design/source-preservation-skill-cases.json)、[manifest](agent-design-tools/prompt-design/source-preservation-manifest.json) |
| モデル別参照の構成レビュー | [GPT-5.6参照復元時のmanifest](agent-design-tools/prompt-design/model-reference-manifest.json)。静的レビューであり、新たな動作試行は含まない |
| Gemini参照の更新レビュー | [manifest](agent-design-tools/prompt-design/gemini-reference-manifest.json)、[変更内容と限界](../docs/prompt-design/history/gemini-reference-review.md)。公式資料との照合であり、新たな動作試行は含まない |
| Gemini全指示の再監査 | [manifestと復元用差分](agent-design-tools/prompt-design/gemini-instruction-audit-manifest.json)、[再監査の説明](../docs/prompt-design/history/gemini-reference-review.md#全指示の再監査)。指示の適用条件を静的に確認したもので、新たな動作試行は含まない |
| 根拠不足・数値の対象・モデル別参照 | [合成ケースと下流応答](agent-design-tools/prompt-design/uncertainty-scope-and-routing.json)、[変更理由と確認範囲](../docs/prompt-design/history/gpt-6.2-design-review.md#根拠の不足と数値の対象を保つための追試) |
| 数量の単位と出典欄の意味 | [比較ケース・判定条件・下流応答](agent-design-tools/prompt-design/quantity-and-source-semantics.json)。枚数の解釈と出典欄の定義を変えた場合を確認 |
| スキルあり・なしの比較 | [対にした依頼・生成指示・下流出力](agent-design-tools/prompt-design/skill-on-off-paired.json)、[判定と限界](../docs/prompt-design/history/gpt-6.2-design-review.md#スキル有無による下流比較) |
| 数値設定の提案範囲の調整 | [manifestと復元用差分](agent-design-tools/prompt-design/numeric-settings-review-manifest.json)、[変更理由と確認範囲](../docs/prompt-design/README.md#数値設定を提案する範囲の調整)。静的な条件照合であり、新たな動作試行は含まない |

応答原文は同ディレクトリの`evidence/`に保存しています。確認した内容と限界は、[初回評価](../docs/prompt-design/history/initial-review.md)、[根拠保持の追加評価](../docs/prompt-design/history/source-preservation-review.md)、[モデル別参照のレビュー](../docs/prompt-design/history/model-reference-review.md)を参照してください。

2026年9月12日のAstra公式ブログに基づく2スキルの再確認は、[ケースと判定条件](agent-design-tools/prompt-design/astra-blog-review-cases.json)、[応答と読込申告](agent-design-tools/prompt-design/evidence/2026-09-12-astra-blog-review.json)、[manifest](agent-design-tools/prompt-design/astra-blog-review-manifest.json)に保存しています。評価対象はmanifestのコミットとファイルハッシュで特定できます。別文脈の候補版2件を確認したもので、新旧比較、通常環境での自動選択率、採点器の実測ではありません。応答の読込報告は構造化し、ローカル絶対パスを残さない形で記録しました。[変更理由と限界](../docs/prompt-design/history/astra-blog-review.md)も参照してください。

## agent-design-tools / gemini-instruction-design

[12月の製品別の比較](agent-design-tools/gemini-instruction-design/december-surface-checks.md)には、Helium、管理エージェント、Live、Antigravity、AppsとWorkspaceなどを対象に、同じ依頼に対してCodexが改訂前後に返した回答の要点と判定条件を収録しています。[更新の判断と出典](../docs/prompt-design/history/gemini-instruction-review.md#12月後半の再評価)も参照してください。

[共通スキル更新後の確認用ケース](agent-design-tools/gemini-instruction-design/runtime-and-media-checks.md)には、AppsとWorkspaceでの通知案、APIの会話履歴、CLIとAntigravity、画像編集、動画の分析と延長などの合成依頼と判定条件があります。これを使った[再評価](../docs/prompt-design/history/gemini-instruction-review.md)では、指示と公式仕様を照合しました。

以前の版でCodexを使って生成した指示や、その指示を別の担当が使った結果は、次の記録から確認できます。

- [全体評価](agent-design-tools/gemini-instruction-design/comprehensive-review.json)には、スキル選択の12件、画像編集プロンプトを作るApps Skill、修正後の確認5件と、当時の対象版を収録しています。
- [Workspaceの試行](agent-design-tools/gemini-instruction-design/workspace-forward-checks.json)では、手動の文章作成とteam miniの定期実行で必要な指示を比べられます。
- [GemからSkillへの移行](agent-design-tools/gemini-instruction-design/gem-to-skill-checks.json)、[Neon対応](agent-design-tools/gemini-instruction-design/neon-forward-checks.json)、[利用先と入力資料の確認](agent-design-tools/gemini-instruction-design/surface-and-input-forward-checks.json)については、[Neon対応時の評価](../docs/prompt-design/history/gemini-4-neon-review.md)に採用理由と検証範囲をまとめています。

Gemini製品での保存、自動選択、実行結果は、これらの記録では確認できません。

## agent-design-tools / agent-workflow-design

[中断した必須評価の再開](agent-design-tools/agent-workflow-design/required-check-recovery.md)では、校正の手順に再評価を開始する操作が含まれるかを比較しました。

[GPT-6.3 Astraでの共通試行](agent-design-tools/prompt-design/gpt-6.3-design-trials.md)では、画面の検査方法を変更できてもPDFの再生成は禁じられている場合と、監視の終了時刻が決まっている場合を扱いました。[色校の処理](agent-design-tools/prompt-design/gpt-6.3-design-trials.md#色校の処理)では、通知に含まれる情報に応じて結果の取得方法を選べるかを調べています。

共用PCで同時にいくつの処理を進めるかを、[余力が不明な場合と空き枠が保証された場合](agent-design-tools/agent-workflow-design/shared-pc/cases.json)で比べました。[手順と実行結果](agent-design-tools/agent-workflow-design/shared-pc/results.json)に記録した操作は、[模擬キューで再現できます](../docs/agent-workflow-design/README.md#共用pcの空き枠に応じた切り替え)。

初回改訂の記録は`agent-design-tools/agent-workflow-design/`にあります。[5件の比較入力と継続イベント](agent-design-tools/agent-workflow-design/cases.json)、[判定条件](agent-design-tools/agent-workflow-design/criteria.json)、[追加の保守メモ入力](agent-design-tools/agent-workflow-design/fresh-cases.json)、[定性的な判定](agent-design-tools/agent-workflow-design/results.json)、[manifest](agent-design-tools/agent-workflow-design/manifest.json)を保存しています。

旧版と候補で作った手順、別の担当がその手順で次の操作を判断したときの応答は同ディレクトリの`evidence/`にあります。[保存ソース](agent-design-tools/agent-workflow-design/candidate-snapshots.json)から初回候補と最終候補を復元でき、旧版はmanifestの基点コミットで確認できます。実ランタイムの動作試験や統計的な性能比較ではありません。[初回改訂の判断と評価の限界](../docs/agent-workflow-design/history/initial-review.md)も参照してください。

使いやすさと冗長さの再監査では、[追加の比較入力](agent-design-tools/agent-workflow-design/second-review-cases.json)と[再監査manifest](agent-design-tools/agent-workflow-design/second-review-manifest.json)に、基準版・途中候補・修正候補の設計生成を記録しています。[再監査の判断と限界](../docs/agent-workflow-design/history/second-review.md)も参照してください。

2026年9月6日の[公開前確認](../docs/agent-workflow-design/history/publication-review.md)で、応答ファイルに残っていたローカル絶対パスを匿名化しました。過去のmanifestは維持し、[publication-manifest](agent-design-tools/agent-workflow-design/publication-manifest.json)に加工前後のハッシュと変更箇所を記録しています。

## CLI操作とプラグイン作成

[ai-dotfiles-cliとcodex-historyの操作選択](ai-dotfiles-cli/ai-dotfiles-cli/operation-routing.md)と、[プラグイン作成・導入・配布の判断](agent-plugin-tools/plugin-creator-agent-plugins/operation-routing.md)は、変更前後の別々の担当に合成依頼を渡した試行です。実際のインストール検証とは区別しています。[変更理由と検証範囲](../docs/agent-plugin-tools/history/astra-review.md)も参照してください。

[Agent Plugins 1.0.0と1.1.0の互換性](agent-plugin-tools/plugin-creator-agent-plugins/package-compatibility.md)には、旧版と新版の検証結果、配布用コピーの保全、隔離したCodex CLIでの導入とスキル検出の結果をまとめています。

## agent-eval-tools / agent-improve

[検証用素材](agent-eval-tools/agent-improve/README.md)には、小さな比較、候補生成を伴う改善、変更不要の対象、不整合な採点器、自己適用の入力を準備するスクリプトがあります。ランナーの合成応答による自動テストと、実モデルによる行動評価は区別します。生の実験記録は原則としてリポジトリ外へ保存します。ここには評価定義や検証方法に加え、内容を確認した公開可能な課題・応答・判定を、保守上必要な範囲で残せます。[現行維持の例](agent-eval-tools/agent-improve/evidence/prompt-design-retain.json)は、そのように選んだ証拠の抜粋です。

[初回の自己適用と後続課題の記録](agent-eval-tools/agent-improve/evidence/self-application-retain.json)には、対象の改善、不要な変更の回避、方法自身の現行維持、選んだ方法の引き継ぎを残しています。その後の[自身の候補を比較した記録](agent-eval-tools/agent-improve/evidence/self-candidate-comparison.json)では、追加の効果が示されず現行方法を維持し、その版を別の改善課題へ渡しました。[公開前確認の説明](../docs/agent-eval-tools/history/prepublication-review.md)で、確認範囲と計画上の残りを区別しています。

## examples / agent-improvement

[改善ワークフローの評価](examples/agent-improvement/README.md)では、[自己改善の実行手順](../examples/agent-improvement/WORKFLOW.md)の動作確認、[次の実験を選ぶ例](../examples/agent-improvement/README.md#try-a-case)、改善対象の発見、経験の引き継ぎ、改善方法の改訂と世代間の維持を扱います。[第1段階のスキル構成の比較](agent-eval-tools/agent-improve/README.md#短い指示スキルの資料付属ランナーの効果を分ける)はプラグイン側にあります。両方の結果と限界は[自己改善の研究ノート](../docs/agent-eval-tools/history/rsi/README.md)からたどれます。

## パスと記録の保全

JSONの`path`はリポジトリルートからの相対パスです。manifestは評価時点の対象ファイルのSHA-256を記録し、直前のmanifestを参照するものにはそのサイズとハッシュも記録しています。後続の編集で作業ツリーと一致しなくなった場合も、評価対象のハッシュを最新値へ置き換えません。基点コミットやmanifest内の復元情報から、その評価時点の版を照合します。

機微情報の除去などで公開用の記録を加工するときは、変更内容と加工前後の対応を明示します。加工用のmanifestがあるファイルは、過去のハッシュを元記録として保ち、公開ファイルを加工後のハッシュで照合します。個人情報や秘密値そのものを、加工履歴やバックアップとして公開ディレクトリへ複製しません。

2026年9月6日に、評価データを`docs/prompt-design/`から`evals/agent-design-tools/prompt-design/`へ移設しました。ケースと応答の内容・ハッシュ、評価対象指示のハッシュは維持し、3つのmanifestの記録パスと参照先manifestのサイズ・ハッシュを更新しています。応答原文に含まれる旧ディレクトリ名は試行当時の記録として残しています。

# ai-dotfiles の利用ガイドと設計記録

初めて使う場合は、[リポジトリの README](../README.md) で必要なプラグインや設定例を選べます。ここでは、導入したいもの、調べたい症状、確認したい設計判断から詳しい文書を探せます。

## スキルを選ぶ・作る・評価する

- **どのスキルに頼むか迷ったら**、[依頼例から選べます](prompt-design/skill-creator-prompt-design-agent-workflow-design.md#具体的な依頼での選び方)。Codex組み込みの`skill-creator`と、[agent-design-tools](../plugins/agent-design-tools/README.md)に含まれる3つのスキルの役割を紹介します。
- **手元の仕事に当てはめるには**、図書館を例にした[通知用プロンプトの作成](prompt-design/README.md)、[照合結果を待つ手順の設計](agent-workflow-design/README.md)、[Gemini AppsとGmailで使うSkillの依頼例](prompt-design/README.md#geminiの製品に合わせる場合)を参照してください。
- **スキル名を指定すると使えるのに、自動では選ばれないとき**は、[モデルが最初に見る一覧と呼び出し条件](prompt-design/skill-creator-prompt-design-agent-workflow-design.md#選ばれる条件を直すか構造を変えるか)を確認します。
- **モデルを指定するには**、[指示を受け取るモデルの選び方](prompt-design/skill-creator-prompt-design-agent-workflow-design.md#対象モデルと参照の分担)と[Codexの実行設定](codex/settings/codex-config-toml.md)を確認します。Codex向けの指示を書く際、利用先のモデルが決まっていない場合はGPT-6.3 Astraを想定します。
- **スキルをプラグインにまとめる。** [スキルとプラグインの使い分け](skill-development/codex-skills-and-plugins.md)を確認し、[作成・検証・移行の手順](../plugins/agent-plugin-tools/README.md)へ進みます。
- **変更前後を比べる。** [評価が役立つ場面](agent-eval-tools/agent-eval-tools-use-cases.md)と [agent-improve の使い方](../plugins/agent-eval-tools/README.md)を参照してください。[評価ケースと応答](../evals/README.md)から、実際の判定根拠もたどれます。
- **改善対象を自分で探してもらう。** [自己改善の依頼例と再開方法](agent-eval-tools/agent-eval-tools-use-cases.md#自己改善を依頼する)を参照し、[WORKFLOW.md](../examples/agent-improvement/WORKFLOW.md) を指定します。[保存した結果の検算](../evals/examples/agent-improvement/README.md#保存した結果を検算する)もできます。

## 開発環境を整える・配布する

- [管理用CLIをインストールする](agent-development.md#配置とインストール)。導入後は `agent info` で実行中のCLIを確認できます。
- [開発中のスキルを直接リンクする](skill-links.md)。スキルの編集元と利用先をつなぎます。利用者設定や作業記録の置き場所は [`~/.agents/` とプロジェクト内の保存先](agents-directory.md)で確認できます。
- [Marketplaceで共有する](marketplace/agent-marketplace-distribution.md)。パッケージのコピーを配布する方法と、[GitHub上のプラグインを参照するカタログを管理する方法](agent-development.md#github参照型の一覧を管理する)を選べます。
- [ホームの設定を公開用に書き出す](export.md)。公開対象を選び、コピー予定と機密情報の候補を確認してから、リポジトリの `home/` へ書き出します。

## Codexの設定とトラブル対応

- **Windowsで `codexapp` を使う。** [短縮コマンドを登録する](agent-codex.md#codexappを登録する) · [起動できないときの確認手順](agent-codex.md#codexappで起動できないとき)
- **指示や設定がどう適用されるか調べる。** [共通AGENTS.mdの設計理由](codex/settings/codex-agents-md-instruction-rationale.md) · [ユーザー設定とプロジェクト設定](codex/settings/codex-config-toml.md) · [サブエージェントの委任と待機](codex/settings/codex-subagent-runtime.md)
- **モデルや承認設定が反映されない。** [新規チャットのモデル選択](codex/troubleshooting/codex-new-chat-model-selection.md) · [承認設定の診断](codex/troubleshooting/codex-desktop-permission-diagnostics.md)
- **ブラウザーやGitの権限を確認する。** [ブラウザー設定](codex/settings/codex-browser-config-and-security.md) · [Git操作の設定](codex/settings/git-operations.md) · [WindowsでGitの書き込みが拒否された場合](codex/troubleshooting/codex-windows-git-write-acl-recovery.md)
- **会話を整理する・後から探す。** [今の会話や別のセッションを検索する](agent-codex.md#ローカルの会話を検索する) · [書き出した履歴を検索・検査する](agent-codex.md#manage-codex-historymjs) · [セッションの選択と保護条件](codex/codex-session-management.md) · [エージェントに操作を頼む](../plugins/ai-dotfiles-cli/README.md#codex-sessions-and-saved-history)。診断や修復には[Codex保守ガイド](agent-codex.md)を参照してください。

## メインのdotを使う

初めてなら[dot-toolkit 0.8のインストールと初期設定](dot-toolkit/setup.md)、0.7系を利用中なら[本体更新前に行う移行準備](dot-toolkit/migration.md#080)、導入後は[目的別の日本語ガイド](dot-toolkit/README.md#目的にあわせて読む)を参照してください。[Slackでの意見交換](dot-toolkit/slack.md#slackで一つのお題を議論する)と[GitHubでの相談・作業分担](dot-toolkit/github.md)には依頼例があります。定期的に点検や更新を行う場合は[クラウド保守のタスク例](dot-cloud-maintenance.md)をご覧ください。

## 設計判断・検証結果を調べる

- **設計スキル** — [GPT-6.3 Astraへの移行と検証](prompt-design/gpt-6.3-design-review.md) · [Gemini向けの指示の再評価](prompt-design/gemini-instruction-review.md) · [モデル別の評価記録](prompt-design/README.md#評価記録を読む) · [共用PCで並行作業の判断を試した結果](agent-workflow-design/README.md#共用pcの空き枠に応じた切り替え)
- **プラグイン作成・評価ツール** — [パッケージ作成スキルの改訂記録](agent-plugin-tools/astra-review.md) · [評価方法の見直し](agent-eval-tools/measurement-review.md) · [評価ランナーの公開前確認](agent-eval-tools/prepublication-review.md) · [自己改善の検証結果と運用判断](agent-eval-tools/agent-rsi-research.md)
- **実装計画と検証の経緯** — [セッション保存・削除](plans/ai-dotfiles-session-preservation-plan.md) · [圧縮履歴](plans/ai-dotfiles-compressed-session-plan.md) · [評価ツール](plans/agent-eval-tools.md) · [Gemini 4対応時の計画](plans/gemini-4-skills-update-plan.md)

評価記録のモデル名・版・件数は、その試行の条件です。利用手順は対応するガイドで、検証済みの範囲は各記録の結果と未確認事項で確認できます。

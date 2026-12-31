# docs/ の構成

`docs/` 直下のフォルダとファイルの一覧です。フォルダ名を選ぶと、各分野の `README.md` が開きます。

## フォルダ

- [`agent-eval-tools/`](agent-eval-tools/README.md)　`agent-improve` によるスキルの評価・改善、試行数と費用の見積もり。
- [`agent-improvement/`](agent-improvement/README.md)　[`examples/agent-improvement/`](../examples/agent-improvement/README.md) の自己改善ワークフローを使う手順。複数の試行の進め方と記録の引き継ぎ。
- [`agent-plugin-tools/`](agent-plugin-tools/README.md)　プラグイン作成ツールの使い方とパッケージ形式の互換性。
- [`agent-workflow-design/`](agent-workflow-design/README.md)　作業の分担、待機、引き継ぎ、再開の設計例と評価記録。
- [`cli/`](cli/README.md)　管理用CLI `agent` の導入とコマンド体系。
- [`codex/`](codex/README.md)　Codexの設定とセッション管理。`settings/` は設定項目別の資料、`troubleshooting/` は症状別の対処手順。
- [`dot-frontend-development/`](dot-frontend-development/README.md)　dotによる画面の実装とブラウザーでの検証。
- [`dot-toolkit/`](dot-toolkit/README.md)　dotの初期設定、クラウドでの運用、移行手順。[`collaboration/`](dot-toolkit/collaboration/README.md) には複数のdotでの分担と引き継ぎ。
- [`maintenance/`](maintenance/README.md)　このリポジトリの開発・検証と設定の公開手順。
- [`marketplace/`](marketplace/README.md)　配布用カタログの構成と、配布者・利用者それぞれの手順。
- [`plans/`](plans/README.md)　開発時の実装計画と受け入れ条件。未実装・未検証の項目を含む。
- [`prompt-design/`](prompt-design/README.md)　プロンプト設計の例、Gemini向けの指示、設計スキルの使い分け。
- [`skill-development/`](skill-development/README.md)　スキルの開発環境、読み込み先、利用者設定と作業記録の規約。

## docs/ 直下のファイル

- [`agent-codex.md`](agent-codex.md)　`agent codex` と単体スクリプトによる診断、会話の検索・書き出し・整理。
- [`agent-development.md`](agent-development.md)　CLIの配置と更新、`agent dev` による開発・配布、`agent marketplace` による単体スキルの管理。
- [`agents-directory.md`](agents-directory.md)　`~/.agents/` とプロジェクト内の保存先の使い分け。
- [`dot-cloud-maintenance.md`](dot-cloud-maintenance.md)　dotのクラウド上の指示やスキルを定期点検・復旧するタスクの例。
- [`export.md`](export.md)　ホームの設定をリポジトリの `home/` へ書き出す範囲、事前検査、同期時の動作。
- [`skill-links.md`](skill-links.md)　`~/.agents/skills/` から開発中のスキルを直接参照するためのリンク管理。

## 各分野の文書と記録

- 各分野のガイドでは、`main` の実装に対応する手順、利用条件、更新時の注意点を扱います。開発計画や受け入れ条件は `plans/` に置きます。
- `history/` には、調査時点や対象の版を明記した設計判断と評価記録を置きます。複数の記録をまとめた例に[プロンプト設計の経緯](prompt-design/history/README.md)や[自己改善の比較実験](agent-eval-tools/history/rsi/README.md)があります。

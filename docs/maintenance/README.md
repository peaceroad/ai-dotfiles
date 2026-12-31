# リポジトリの開発と検証

プラグインは [plugins/](../../plugins/)、CLIは [tools/agent/](../../tools/agent/) で変更します。導入済みのキャッシュや配布用のコピーを直接編集すると、更新時に変更が失われます。開発中のスキルは[ソースを直接参照するリンク](../skill-links.md)で、プラグイン一式は[ローカルのカタログ](../../plugins/agent-plugin-tools/README.md#local-development)を使って試せます。編集先や公開範囲は[開発用のAGENTS.md](../../AGENTS.md)を参照してください。

## 変更内容に応じてテストする

Node.js 24系・26系の各最新安定版を検証対象としています。リポジトリのルートで実行してください。[対応範囲と導入手順](../agent-development.md#配置とインストール)も参照してください。WindowsでインストーラーをテストするにはPowerShell 7（`pwsh`）も必要です。

- READMEや利用ガイドを変更したら、`node --test scripts/project-docs.test.mjs` で文書一覧、リンク先、見出しを検査します。プラグイン内のREADMEには `npm run check:plugins`、dot関連のガイドには `npm run check:dot-sources` も使います。コマンド例や説明の正しさは実装と照合します。
- `npm run check` は、合成データを使った設定のエクスポート、ガイドのリンク、CLI、スキルリンク、プラグイン用ツールと配布パッケージをまとめて検証します。
- プラグインの作成・管理ツールを変更した場合は `npm run check:plugin-tools` を使います。配布パッケージの構成、同梱ファイル、文書のリンクや見出しは `npm run check:plugins` で確認できます。
- `npm run check:maintenance` は合成データを使ったエクスポート、インストーラー、リンク経由でのコマンド起動、履歴ファイルの読み取り、ガイドのリンクを検査します。[保守用の自動チェック](../../.github/workflows/maintenance.yml)と同じ範囲を手元でも試せます。
- スキルの指示を変更した場合は、[評価ケースと実行記録](../../evals/README.md)から目的にあう課題を選び、変更前後の結果を比べます。ツールの呼び出しや待機中の動作を評価するには、その動作を観測できる環境を使います。
- 評価ツール自体やそのテストを変更した場合は `npm run check:eval-tools` を実行します。
- 自己改善ワークフローやその評価記録を変更した場合は `npm run check:agent-improvement` で[過去の成功例を照合するツールと保存済みの比較結果](../../evals/examples/agent-improvement/README.md#保存した結果を検算する)を検査します。エージェントに新しい改善を試させる場合は[ワークフローの依頼例](../agent-improvement/README.md)を使います。
- dotの指示や初期設定、評価ケースを変更した場合は `npm run check:dot-toolkit` を実行します。関連パッケージをまたぐリンクや構成の検査には [`npm run check:dot-sources`](../dot-toolkit/source-checks.md) を使います。
- [dot-toolkit専用の自動チェック](../../.github/workflows/dot-toolkit.yml)は、関連するPRで公開ソース、Debian 13での一般ユーザー権限、Windowsでの配布ZIPを検査します。[検査範囲と再現手順](../dot-toolkit/source-checks.md#github-actionsでの検査)も参照してください。

セッションの書き出しテストには、Gitリポジトリの外にある書き込み可能な一時ディレクトリを使います。場所を変えるには、Windowsでは `TEMP` と `TMP`、macOS／Linuxでは `TMPDIR` を指定します。OSやNode.jsのバージョンなどによってスキップされたテストは未検証です。[テストの実行条件と検証範囲](../agent-development.md#検証範囲と実環境での確認)

## 設定の公開用エクスポート

書き出す方向は **利用中のホーム → リポジトリの `home/`** です。ディレクトリを同期すると、コピー元からなくなったファイルはコピー先からも削除されます。

[公開用の書き出し手順](../export.md)に従い、`npm run check:export` で対象と削除予定を確認します。公開区間に私的な記述がないことを確かめてから `npm run build` を実行し、未追跡ファイルを含めて差分を確認します。最後に `npm run check:export` を再実行し、追加の変更予定がないことを確かめます。

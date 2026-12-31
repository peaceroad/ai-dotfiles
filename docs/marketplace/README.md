# Marketplaceから受け取る・配布する

## 配布されたものを使う

配布されたものがプラグインか単体スキルかで、使うコマンドが変わります。このリポジトリには登録用のカタログがないため、配布元が案内する場所を指定します。

- **プラグイン**は [CodexにMarketplaceを登録](agent-marketplace-distribution.md#利用者がmarketplaceを登録する)し、`codex plugin add` で導入します。[更新版の取り込み方](agent-marketplace-distribution.md#利用者が更新版を取り込む)は、Gitとファイル共有で異なります。
- **単体スキル**は、[`agent` コマンドを導入](../cli/README.md)して共有先に接続し、`agent marketplace skill` で[一覧表示・導入・更新](../agent-development.md#別マシンで単体skillを利用する)を行います。

## 自分で配布する

- **ファイルをコピーして配る**場合は、[開発元、配布物、導入先の違い](agent-marketplace-distribution.md#開発元marketplaceインストール先を分ける)を確認します。複数の開発元を管理するときは [`agent dev marketplace`](agent-marketplace-distribution.md#開発と共有を分ける)、組み立てスクリプトだけを使うときは [`init` での作成手順](agent-marketplace-distribution.md#最初のmarketplaceを作成する)に進んでください。
- **GitHub上のプラグインを参照する**場合は [`agent dev marketplace catalog`](../agent-development.md#github参照型の一覧を管理する) で一覧を編集します。

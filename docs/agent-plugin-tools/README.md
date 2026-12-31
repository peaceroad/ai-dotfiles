# プラグインを作って検証する

[agent-plugin-tools](../../plugins/agent-plugin-tools/README.md) の `plugin-creator-agent-plugins` に、作成、移行、検証を依頼できます。付属のスクリプトを直接使うこともできます。

Codex向けに新規作成する場合は Agent Plugins 1.0.0 が既定です。既存のパッケージでは指定済みの形式を維持します。

## 作成から配布まで

既存のスキルを渡し、Codex向けのパッケージを作成する依頼例です。

> $plugin-creator-agent-plugins このスキルを参照資料ごと新しいフォルダにまとめて、Codex向けのプラグインを作ってください。パッケージを検証し、実際の導入先で確認が必要な点を教えてください。元のスキルは変更せず、インストールと公開はしないでください。

1. [対象クライアントに合わせて形式を選ぶ](../../plugins/agent-plugin-tools/README.md#choose-the-package-format)。1.1.0で作る場合は、利用先での導入とスキルの検出も確認してください。
2. [パッケージを検証する](../../plugins/agent-plugin-tools/README.md#check-a-package)。同梱するスキルや参照資料、設定ファイルを確認します。
3. 導入する場合は[手元のCodexで開発版を試し](../../plugins/agent-plugin-tools/README.md#try-a-developer-source-in-codex)、新しいタスクでスキルが使えるかを確かめます。配布する場合は [Marketplaceを準備](../marketplace/README.md)します。

## 設計・検証の記録

- [0.9.0で既定形式を選んだ理由](history/astra-review.md#090の既定形式と互換性)
- [WindowsのCodex CLI 0.180.0で比較した導入結果](../../evals/agent-plugin-tools/plugin-creator-agent-plugins/package-compatibility.md)

この試験で分かるのは対象の版での動作です。別の版の対応状況は、その版で確認します。

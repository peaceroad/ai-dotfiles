# Codex CLIの版ごとの対応記録

以下は各版の公開実装と、履歴の読み取り処理を変更したときの記録です。操作の前には[現行の対応範囲と保護条件](../../agent-codex.md#圧縮履歴の対応範囲)を確認してください。

## 履歴の検査対象

0.162.1では、ターンの因果関係、追加のplan種別、Guardian metadata、ターン終了時のerror、サブエージェントのmodel・reasoning effort、任意のsummaryに対応しました。0.177.3では動的ツールの出力schemaと更新、ターンのクライアントID、権限プロファイル、使用量と履歴順序の情報、圧縮後の再開情報などに対応しました。0.180.0ではメッセージの送信元環境、本文要素の出所、注釈と対数確率の配列、Guardianの応答完了記録、ツール出力の種類と到着時の実行状態も検査します。未対応診断には、本文の値を含めず、フィールド位置・期待した型・実際の型を記録します。

## CLI 0.177.3の圧縮とログ整理

**ディスク上の履歴を小さくする処理**はCodexが管理します。0.177.3の[実験的な`rollout/compress`](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/app-server/README.md#local-rollout-compression)は、アプリサーバーに対象ファイルの圧縮を依頼する機能です。特定のスレッドを指定できず、受け付けた時点では圧縮の完了も保証されません。`agent codex session`はどちらの圧縮も開始しません。旧形式の履歴をページ単位の形式に移す`codex migrate-rollouts`、APIリクエストの圧縮、入力履歴の上限`history.max_bytes`もそれぞれ別の機能です。

[Codex CLI 0.177.3のログ整理処理](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/state/src/runtime/logs_maintenance.rs#L11-L95)は、まず10日より古い行を消し、使用中のページが64MiBを超えていれば保持期間を順に短くします。最新の1秒分は残すため、64MiBは厳密な上限ではありません。ファイルの見かけの大きさ、WALを含む容量、ディスクへの累積書き込み量はそれぞれ別の指標です。

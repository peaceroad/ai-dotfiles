# Codex CLI 0.177.3の設定を調べた記録

対象は各リンク先の実装です。別の版やデスクトップアプリの既定値、機能の配信状況は、この記録からは判断できません。

## 承認の審査担当とポリシー

CLI 0.177.3では、`approvals_reviewer` を省略すると原則として `user` が選ばれます。モデルに自動レビューが必須の場合や、管理者が審査担当を制限している場合は、適用される値が変わります。[設定の読み込み](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/mod.rs#L4703-L4716)と[審査担当の決定](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/guardian_policy.rs#L56-L73)を参照してください。

CLI 0.177.3では、ユーザー設定の `auto_review.extra_policy` は使えません。管理者が主ポリシーに指示を追加する場合は `guardian_extra_policy` を使います。管理者が `guardian_policy_config` で主ポリシーを指定している場合は、ユーザーの `policy` よりも優先されます。[公式ガイド](https://learn.chatgpt.com/docs/sandboxing/auto-review#configuration)と[ポリシーの選択処理](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/guardian_policy.rs#L45-L54)を参照してください。

## Windowsのサンドボックス

**MXCを無効にしている場合**は、先にその理由を確認します。CLI 0.177.3では、通常の `config.toml` の `[windows]` に `allow_mxc = false` があれば、`prefer_mxc = true` でも自動選択されません。明示的な `sandbox = "mxc"` との併用はエラーです。管理側の `requirements.toml` の制約も確認します。[自動選択の判定](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/windows_sandbox_config.rs#L120-L141) · [明示指定の判定](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/mod.rs#L3805-L3811)

### ルート読み取りの検査

根拠は[PR #44327](https://github.com/openai/codex/pull/44327)です。公開ソースへのマージ日は2026年9月9日ですが、Codexアプリへの収録日や各端末への配信日は、この日付からは判断できません。[Issue #40937](https://github.com/openai/codex/issues/40937)は権限制限による`AGENTS.md`読み込み失敗の関連報告であり、このWindows固有の検査の直接の根拠はPR側です。

#### なぜ`AGENTS.md`だけの許可では回避できないか

PR #44327は、当時のWindows elevated sandboxではルートの読み取りを拒否するポリシーを安全に適用できないと説明しています。変更には、起動前の権限検査と、ルートそのものへ読み取り拒否のACLを付けることを防ぐ処理が含まれます。Windows一般の必須条件ではなく、Codexのサンドボックス実装上の制約として扱います。公開PRには、安全に適用できない理由の詳細までは説明されていません。

検査対象は作業ディレクトリが属するファイルシステムのルートです。`"~/.codex/AGENTS.md" = "read"`だけを追加しても、ルートの読み取り権限は付かないため、このエラーを回避できません。`AGENTS.md`がエラーに現れるのは、その読み込みに使うサンドボックスの準備で停止するためです。今回の変更は、ルートを読めない設定を起動前に明示的に拒否するものです。以前その設定で起動できたことだけでは、指定した読み取り制限が正しく強制されていたとは判断できません。

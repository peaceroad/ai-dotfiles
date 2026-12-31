# 実装計画と受け入れ条件

機能を変更するときに、守るべき動作や検証が済んだ範囲を確認するための資料です。計画に含まれていても、実装や検証が終わっているとは限りません。

## Codexのセッション

- [セッションの保全と削除](ai-dotfiles-session-preservation-plan.md)で、保存・照合・削除・再試行の条件を確認します。
- [圧縮履歴への対応](ai-dotfiles-compressed-session-plan.md)で、履歴形式ごとの検証範囲を確認します。

実際に会話を整理する場合は、[対象の選択と保護条件](../codex/codex-session-management.md)を参照してください。

## スキルとプラグイン

- [agent-eval-toolsの開発計画](agent-eval-tools.md)には、評価・改善を繰り返す仕組みの設計目標がまとまっています。
- [Gemini 4対応の調査計画](gemini-4-skills-update-plan.md)は当時の検討範囲です。[Gemini向けの依頼例](../prompt-design/README.md#geminiの製品に合わせる場合)から使い方を確認できます。
- [dot-toolkit 0.8.0への移行設計](dot-toolkit-0.8.0-workspace-migration.md)で、配置変更の理由と受け入れ条件を確認できます。0.7系を更新する場合は[移行手順](../dot-toolkit/migration.md#080)を使います。

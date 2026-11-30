# dot-toolkitの協業スキル：全文日本語訳

`dot-toolkit`の協業・名簿・優先管理の実行用文書は、[プラグイン内の英語版](../../../plugins/dot-toolkit)を正本とします。ここには、3つのスキル本文と15本の参照文書の全文日本語訳を置きます。見出し・段落・箇条書きの対応を保ち、適用条件や権限、例外を省略していません。

日本語訳は人が確認するためのドキュメントです。スキルとして配布・登録したり、英語版と併せて毎回読み込ませたりするものではありません。各文書の冒頭から、対応する英語版を開けます。今後の変更では英語版と対応する日本語訳を一緒に更新してください。

## 協業スキル

[dot-codex-workflowの全文日本語訳](ja/dot-codex-workflow/README.md)には、descriptionとスキル本文を含みます。

- [引き継ぎの基本契約](ja/dot-codex-workflow/references/handoff-and-state.md)
- [エージェント間コメントの形式](ja/dot-codex-workflow/references/comment-contract.md)
- [役割と経路を選ぶ](ja/dot-codex-workflow/references/coordination-patterns.md)
- [Work／Codexへ依頼する前の条件確認](ja/dot-codex-workflow/references/launch-preflight.md)
- [Issue単位の進行管理](ja/dot-codex-workflow/references/issue-progress.md)
- [レビューと検証](ja/dot-codex-workflow/references/review-and-verification.md)
- [待機・再開とイベント](ja/dot-codex-workflow/references/continuation-and-events.md)
- [常設受付と案件PR](ja/dot-codex-workflow/references/intake-and-cases.md)：この方式を採用している場合だけ使います。
- [操作の復旧と中止](ja/dot-codex-workflow/references/operation-recovery.md)
- [Pages・直接経路と障害復旧](ja/dot-codex-workflow/references/direct-handoff-and-recovery.md)
- [マージと完了確認](ja/dot-codex-workflow/references/merge-and-completion.md)
- [任意の協業名簿を参照する](ja/dot-codex-workflow/references/participant-directory.md)

## 名簿管理スキル

- [dot-directory-managementの全文日本語訳](ja/dot-directory-management/README.md)：descriptionとスキル本文。
- [協業名簿のJSON契約](ja/dot-directory-management/references/directory-contract.md)：配置先、型、互換性、保存と復旧、読取専用検査。

## 優先順位・保留管理スキル

- [dot-work-priorityの全文日本語訳](ja/dot-work-priority/README.md)
- [ローカル記録の契約とCLI](ja/dot-work-priority/references/local-coordinator.md)
- [保管と復旧](ja/dot-work-priority/references/recovery.md)

## 0.6への移行

旧dot-handoffの共通スキルはdot-toolkitへ統合しました。配布・更新を一つにし、必要なスキルだけを使います。個別指示・許可・連携先・実行状態は利用者の非公開管理先に残します。[0.6移行手順の全文日本語訳](../migration-0.6.md)で、旧識別子・INDEX・更新元の切替と、既存状態の保護を扱います。

通常の相談に名簿・台帳・追加タスクを要求せず、Pages運用をローカル台帳へ戻しません。カスタム指示や連携の許可は、このパッケージ統合で拡大しません。

## 翻訳と確認の範囲

英語化では、YAML・JSONのデータ契約、スクリプトと権限・共有・待機・復旧の意味を維持しています。0.6での呼出し名と配布元の変更は上記の移行案内に分けています。日本語の見出しにリンクしていた参照は、英語版の見出しへ更新しました。元の日本語本文を基に全文訳を保持し、英語版と対応付けています。全文照合で、不要と禁止、独立作業が残る場合の状態、起動結果が不明な場合の条件を原意に合わせ、ファイルのリンク先と再試行条件の曖昧さは日英双方で明確化しました。

これはソース文書の変更です。日本語から英語への変更による自動スキル選択や実行動作の改善は実証していません。過去の評価は、それぞれの固定版に対する記録です。クラウドへの配布や導入済みコピーの更新も、この翻訳作業には含みません。

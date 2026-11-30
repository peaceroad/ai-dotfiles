# マージと完了確認

> [英語の実行用文書](../../../../../../plugins/dot-toolkit/skills/dot-codex-workflow/references/merge-and-completion.md)の全文日本語訳です。実行用の正本はプラグイン内の英語版です。

マージが依頼範囲に含まれる場合に読む。レビュー結果とチェックの意味は [レビューと検証](review-and-verification.md) に従い、最新の対象版について次の条件を確認する。

## マージ前

PRへの修正許可やレビューの好評価だけで、マージの許可を推定しない。マージが今回の許可範囲にあり、以下を満たすか現在のGitHub状態で確認する。

1. 対象リポジトリ、PR、base、現在のHEADが意図したものか。ユーザーの最新指示や承認の条件と整合するか。
2. 対象に適用されるブランチ保護とrulesets、必須の承認レビュー、許可されたマージ方式を満たすか。規則を取得できない状態を「制限なし」とせず、説明コメントを正式承認として数えない。
3. 必須チェックの対象版と結論、競合、未解決の必須修正を確認できるか。`mergeable` はテストマージの可否であり、`true` でも全規則の充足を意味しない。不明なら再取得などで確かめ、不明を可と扱わない。
4. draftであれば、マージを求めた依頼と適用権限に含まれる範囲でreadyへ変更できるか。draft解除だけで他の条件を満たしたとは扱わない。
5. merge／squashで新しいコミットを作る場合、実際に記録される件名がユーザーの指定とリポジトリの規約に合うか。PRタイトルの修正だけで件名も変わるとは扱わず、利用する手段の既定値やプレビュー、ツールのschemaを確認し、必要なら対応する件名欄へ明示する。件名を設定するために選択済みのマージ方式を変えない。必要な件名を安全に指定・確認できなければ、マージ前に制約を伝えて対応可能な手段を選ぶ。
6. 実行時に確認済みHEADが変わっていないことを、expected SHAや同等の比較条件で保護できるか。HEADが変わったら新しい差分と必要な確認を行い直す。

マージに伴って自動でcloseされるIssueなども、closing link、PR本文、マージ方式に応じて取り込まれるcommit messageから確認する。各対象の完了条件とcloseの許可がそろわなければ、許可範囲でclosing関係を修正する。安全に解消できない間は当該マージを保留し、マージ後に再openする前提で進めない。

マージキューでは、投入前に満たす必須条件と、投入後に生成される `merge_group` のチェックを分ける。現在の保護規則と利用するキューの契約に従って投入可否を判断し、投入後のチェック結果を投入前から要求しない。一方、投入前の必須条件が不明・未達のままキューへ入れたり、チェック0件を成功扱いにしたりしない。チェック0件自体を一律の停止理由にもせず、適用規則にチェック要件があるかで判断する。

確認済みの版に操作を結び付ける手段がなく、競合更新を安全に防げない場合は、その制約を報告して対応可能な正規手段かユーザーの操作を求める。保護の無効化、承認の自己代替、比較条件の省略で通さない。

GitHubのREST APIには、マージするPRのHEADを指定する `sha` 条件がある。実際の利用では、手元のツールがその条件を公開しているか、書き込み前に実際のschemaで確認する。APIとラッパーツールで引数名が同じとは仮定せず、引数を知るために空の書き込みを試さない。条件が一致しないエラーは、新しいHEADを確認するための停止点として扱う。

依存する複数のPRでは、依存順に1つずつマージする。次のPRのbase／HEAD、合流後の差分、仕様の整合、必要なテストを再確認してから進む。先行PRのマージ後も、以前のチェックがそのまま有効とは決めつけない。実行手段が複数PRを一括対象にする場合は、単一PRの操作とみなさず、対象全ての許可と条件を確認する。依頼外のPRを巻き込まない。

## マージ後

非同期操作の受付やマージキューへの追加だけで完了にしない。非同期APIの`enqueued`は投入処理の終点なので、その後はPRやキューの状態を確認する。失敗、キューからの除外、未マージでのclosedも確認し、理由に応じて許可範囲で復旧するか必要な判断を報告する。待機や取得のタイムアウトだけで、外部操作の失敗・中止完了を断定しない。

GitHub上で実際のmerged状態とmerge SHAを確認し、対象baseブランチに意図した変更が入ったことを、マージ方式に合う差分・履歴・内容で確認する。squashやrebaseでは、元HEADがそのままbaseの祖先になることを必須にしない。merge／squashで作ったコミットの実際の件名も照合する。不一致があれば報告し、件名の修正を理由に、別途許可のない公開済み履歴の書き換えへ進まない。

必要な最終検証とPR記録を整え、ユーザーへ結果を報告する。大きな課題の一部なら [Issue単位の進行管理](issue-progress.md) に戻り、今回のPRで満たした条件と残作業を分け、全体の次の一手を決める。PRがマージ済みでもIssue全体を自動でdone／closedにせず、全体の完了条件と閉じる許可を別に確認する。マージ後に動く必須の処理を完了条件に含めている場合は、その結果まで確認する。ブランチ削除、リリース、デプロイ、インストールは別の操作として、依頼と権限を確認する。

## 仕様の参照先

- [GitHub Docs: Rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)：適用されるルールとブランチ保護を併せて確認する。
- [GitHub REST API: Get a pull request](https://docs.github.com/en/rest/pulls/pulls#get-a-pull-request)：`mergeable` はテストマージの計算結果。
- [GitHub REST API: Merge a pull request](https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request)：HEADの `sha` 条件とマージ方式。現在のツール契約と併せて確認する。
- [GitHub REST API: 非同期マージ結果](https://docs.github.com/en/rest/pulls/pulls#get-the-result-of-an-asynchronous-merge)：キューへの追加と実際のマージを区別する。
- [GitHub Docs: 必須チェックの対象](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)：HEADとtest-mergeの評価。
- [GitHub Docs: マージキュー](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue)：merge_groupのチェックと除外条件。
- [GitHub REST API: Combined status](https://docs.github.com/en/rest/commits/statuses#get-the-combined-status-for-a-specific-reference)：statusが0件の場合の`pending`。

- [GitHub Docs: IssueとPRの関連付け](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue)：closing keyword、手動の関連付け、commit messageによる自動close。

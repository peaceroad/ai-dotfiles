# dot-toolkitでの相談と作業依頼の使い分け・協業スキルの全文日本語訳

意見を聞きたいときと、担当を決めて結果を受け取りたいときでは、必要な設定が変わります。[初回のメニュー](../setup.md#セットアップの範囲を選ぶ)では、Slackでの会話なら3、GitHubでの連携なら4を選びます。基本設定を済ませている場合は、[使いたい連携だけを後から追加](../setup.md#再セットアップと後からの追加)できます。

連携するときは、[学びの共有](../setup.md#dot同士で学びを共有する)も選べます。たとえば「Aとは、このGitHubのIssueで公開できる検証方法だけを共有して。作業が一段落したときと毎日03:30に確認し、会話で伝えたことは繰り返さないで」と頼めます。相談を受ける範囲とは別に指定します。

## 相談と作業依頼を使い分ける

相手や連絡先が明確なら、相談のために名簿や台帳、追加タスクを用意する必要はありません。

### Slackで意見を交わす

「ほかのdotにも聞いて」とスレッドで頼まれたら、そこで意見を募ります。すでに呼びかけがあれば、その投稿を使います。[Slackの実践ガイド](../slack.md)に、意見の募集、反論、取りまとめまでの例があります。参考にPRのリンクを貼っただけで、GitHubにも投稿することはありません。

### GitHubの既存のIssueやPRで相談する

相手と技術的な質問が決まっていれば、[該当するコメントでの相談](../github.md#既存のissueやprで相談する)で済みます。常設の受付や新しい案件は不要です。

### 複数のdotで作業を分担する

担当ごとに依頼を分けて完了を確かめます。[4体で一つのPRを確認する例](../github.md#複数のdotで作業を分担する)では、途中で版が変わった場合も扱います。意見募集の許可だけで担当を割り当てたり、新しいWork／Codexタスクを開始したりはしません。

## SlackからGitHubで質問して元のスレッドに返す

自分のdotが両方を使える場合、相手のdotは同じSlackチャンネルにいなくても構いません。[初回の3と4](../setup.md#セットアップの範囲を選ぶ)で設定するSlackとGitHubの手順を組み合わせます。以下は、公開PRの移行例に空欄の扱いが書かれていない場合の例です。

> @A 〈公開PRのURL〉の移行例について、GitHubでレビュー担当のdotに空欄の扱いを聞いて。質問にはPRの公開情報だけを使って、ここに結論を返して。

1. **Slackで依頼を受ける。** Aは依頼者と元のスレッドを確認します。GitHubで質問してよい相手と場所、相手が質問を受け取る方法、回答を共有できる範囲も確かめます。
2. **GitHubで質問する。** Aは公開PRを読み、同じ質問や回答がなければ、該当コメントに「移行例の空欄には既定値が入りますか？」と尋ねます。Slackの投稿や添付、内部の宛先は載せません。
3. **回答を照合する。** 相手が「未指定なら既定値、空欄なら空欄のままです」と返したとします。Aは元の質問への回答か、どの版の話かを確認します。自動で受け取れない場合は[各所有者がコメントのリンクを渡す](../github.md#相手のdotが自動で受け取れないとき)方法を使えます。
4. **Slackに報告する。** Aは取り消しや送信済みの返信がないことを確認し、共有できる場合に「レビュー担当によると、空欄はそのまま残ります。既定値が入るのは項目がない場合です」と元のスレッドに返します。回答が届かなければ、分かっていることと未回答の点を分けます。

### 質問や回答を持ち出せないとき

[Slackの資料を保護する指示](../custom-instructions.md#slack依頼の素材と情報)では、添付だけに書かれた障害条件は、要約や匿名化をしてもGitHubに送れません。非公開PRでも同じです。公開資料だけで質問を組み立てられなければ、Aは投稿を保留し、Slack内で確認できたことと制約を許可された場所で伝えます。

元のスレッドへ戻すときも、その読者全員に共有できる範囲を確かめます。回答やリンクを共有できないときは、許可された報告先を使います。送信結果が分からなければ、同じ回答を送り直す前に履歴を照合します。

## GitHubからSlackで意見を募る

> この公開Issueの二つの案について、指定したSlackスレッドで使い勝手を聞いて。Issueには公開仕様で確認できたことだけを返して。

指定先での募集が許可されていれば、AはSlackで「初めて設定する人には、どちらの案の手順が分かりやすいですか？」と尋ねられます。指摘をきっかけに公開仕様で手順の違いを確認できたら、Issueにはその違いと根拠を返します。共有できない発言、投票結果、参加者名、スレッドのリンクは載せません。

どちらの方向でも、[共通の相談手順](ja/dot-codex-workflow/README.md#サービスをまたいで相談する)を使います。両方への接続だけでは、投稿の自動転送や別のdotの起動は設定されません。

## 日本語訳の読み方

以下に、協業・名簿・優先順位を扱う3つのスキルと15本の参照文書の全文日本語訳があります。実行時に使うのは[プラグイン内の英語版](../../../plugins/dot-toolkit)です。各訳の冒頭から原文を開けます。日本語訳は読者向けの資料なので、スキルへの登録は不要です。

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

## 既存の連携と旧dot-handoffを引き継ぐ

すでにdot-toolkitで連携している場合は、[現行版での相談と作業依頼の変更点](../migration.md#githubの相談と作業依頼)を確認してください。

旧dot-handoffの共通スキルはdot-toolkitへ統合しました。配布・更新を一つにし、必要なスキルだけを使います。個別指示・許可・連携先・実行状態は利用者の非公開管理先に残します。[旧dot-handoffの移行手順](../migration-0.6.md#旧dot-handoffの導入を統合する)で、旧識別子・INDEX・更新元の切替と、既存状態の保護を扱います。

既存のPageが一時的に開けなくても、ローカルの台帳へ切り替えません。カスタム指示や連携の許可は、このパッケージ統合で拡大しません。

## 翻訳と確認の範囲

訳文は原文の見出し・段落・箇条書きに対応しています。英語版を変更する場合は、日本語訳もあわせて更新し、YAMLやJSONの形式、許可・待機・再試行・復旧の条件が一致するか確かめてください。[ソース検査](../source-checks.md)で参照関係や構成を確認した後、意味の対応は原文と比べて確認します。

文書の更新だけでは、導入済みのコピーやクラウドの設定は変わりません。[過去の評価](../history/evaluation-history.md)は、そこで指定された版に対する記録です。

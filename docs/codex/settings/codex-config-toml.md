# Codexの`config.toml`をユーザー設定とプロジェクト設定に分ける

全プロジェクトで使う既定値は `~/.codex/config.toml` に置きます。特定のプロジェクトだけの差分は、そのプロジェクトの `.codex/config.toml` に書きます。このページでは、モデル、承認、Git操作、Windowsサンドボックスを順に確認します。

## モデルと推論レベルを選ぶ

GPT-6.3 Astraを利用できる場合に、普段の作業を `medium` で始める例です。以下の3行は、最初のテーブル宣言より前に置きます。同じキーがあれば上書きしてください。

```toml
model = "gpt-6.3-astra"
model_reasoning_effort = "medium"
service_tier = "default"
```

文書の下書きや日常作業ではこの設定を使い、複雑な実装や複数の前提を照合する調査では、その会話に限って `high` 以上を選べます。CLIで一度だけ変更する例は `codex -c 'model_reasoning_effort="high"'` です。選べる推論レベルはモデルとクライアントに依存します。サブエージェントの指定については[委任と継承](codex-subagent-runtime.md)を参照してください。

処理速度と推論レベルは別々に選べます。この例では通常の速度を使います。対応するモデルとアカウントでFastを既定にするには、`service_tier = "priority"` を指定します。Fastでは利用量が増えます。`features.fast_mode` を有効にするだけではFastに切り替わりません。[設定リファレンス](https://learn.chatgpt.com/docs/config-file/config-reference)

[公開用コピー](../../../home/.codex/config.toml)は書き出した時点の設定です。特にモデル名、実行権限、通信先は利用先で確認してください。`prompt-design` が作る指示の[設計対象](../../../plugins/agent-design-tools/README.md#model-targeting)は、Codexで実際に動くモデルを変更しません。

## 設定ファイルの役割

`~/.codex/config.toml`はユーザー全体の既定値です。通常は、承認方針、既定のPermission profile、モデル、機能フラグなど、複数のプロジェクトで共有する設定を置きます。

リポジトリ内の`.codex/config.toml`は、そのプロジェクトの上書きや追加設定です。プロジェクトルートから現在の作業ディレクトリまでに複数ある場合は、作業ディレクトリに近い設定が優先されます。プロジェクト設定は、Codexで信頼済みと判断されたプロジェクトだけで読み込まれます。

主な優先順位は次のとおりです。

1. CLIフラグと`--config`による指定
2. プロジェクトの`.codex/config.toml`
3. 選択したプロファイルファイル
4. `~/.codex/config.toml`
5. システム設定、組み込みの既定値

Permission profileも同じ設定レイヤーに従います。上位の設定は、同じプロファイル名の項目をすべて書き直さず、必要なエントリーだけ追加または置換できます。

管理者の必須条件は、これらの設定で選べる値を制限します。また、管理側の `[models.new_thread]` には新しいローカルスレッドに適用する既定値を設定できます。モデルや推論レベルが戻ってしまうときは[新規チャットの確認手順](../troubleshooting/codex-new-chat-model-selection.md)、承認設定が反映されないときは[アプリと実行記録の照合](../troubleshooting/codex-desktop-permission-diagnostics.md)を参照してください。

## 承認方針と操作権限を分けて考える

`approval_policy`は、Codexがコマンド実行前に承認を求める条件を制御します。`approval_policy = "never"`は承認プロンプトを表示しない設定であり、ファイルやネットワークへのアクセスを追加する設定ではありません。

実際に操作できる範囲は、Permission profileのファイルシステム規則やネットワーク規則で決まります。したがって、`never`を維持したままGit操作を許可する場合は、承認方針を変更せず、使用中のPermission profileへ対象リポジトリの`.git`に対する`write`を追加します。許可された範囲の操作は承認なしで実行されるため、対象パスと依頼する操作の両方を限定します。

Permission profileはベータ機能です。`default_permissions`と`[permissions]`を使う方式は、旧方式の`sandbox_mode`や`[sandbox_workspace_write]`と併用しません。通常は、読み込まれる設定に`sandbox_mode`があるか、CLIで`--sandbox`を指定すると旧方式が優先されます。ただし、Codex 0.138.0以降で管理側の`allowed_permission_profiles`が適用される場合は、名前付きプロファイルが使われます。設定を追記する前に、[管理設定](https://learn.chatgpt.com/docs/enterprise/managed-configuration)と実効値も確認してください。

### コマンドの通信先を確認する

[公開設定](../../../home/.codex/config.toml)の `workspace-with-agents` は、サンドボックス内のコマンドにネットワーク通信を許可します。**この設定だけでは、通信先は列挙したドメインに限定されません。** `enabled = true` だけではプロキシが起動せず、公開設定では `features.network_proxy` を有効にしていないためです。

プロキシが有効な場合、`domains` で通信先を、`mode` でHTTPメソッドを制限します。`limited` はGET、HEAD、OPTIONSなどに制限しますが、URLに含めた情報は送信できます。`full` でも通信先の制限は残ります。[通信制限の適用範囲](https://learn.chatgpt.com/docs/permissions#what-the-network-proxy-does-not-control)と[HTTPメソッドの判定](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/network-proxy/src/policy.rs#L252-L264)を参照してください。

Web検索、Apps、MCPにはそれぞれ別の設定が適用されます。Web検索で最新情報を必要としない場合は、トップレベルの `web_search = "live"` を `"cached"` に変更できます。

## Auto-reviewに承認判断を任せる

承認が必要な操作を自動で審査するには、ユーザー設定のトップレベルに次の2行を置きます。Permission profileは、用途にあわせて選択したものを維持します。

```toml
approval_policy = "on-request"
approvals_reviewer = "auto_review"
```

`approval_policy`は承認を求める条件、`approvals_reviewer`はその審査担当です。`approvals_reviewer = "user"`ではユーザーが判断し、`"auto_review"`では別のレビュー用エージェントが判断します。`approval_policy = "never"`では承認要求が発生しないため、自動レビューは行われません。

CLI 0.177.3では、`approvals_reviewer` を省略すると原則として `user` が選ばれます。モデルに自動レビューが必須の場合や、管理者が審査担当を制限している場合は、適用される値が変わります。[設定の読み込み](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/mod.rs#L4703-L4716)と[審査担当の決定](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/guardian_policy.rs#L56-L73)を参照してください。

自動レビューで承認されれば作業は続行します。拒否された場合は、より安全な代替手段で進めるか、ユーザーに確認します。すでに許可された範囲内の操作は審査対象外であり、この設定だけで書き込み先や通信先の許可範囲が広がるわけではありません。Computer Useのアプリへのアクセス承認など、直接ユーザーに確認するものも残ります。詳細は[Auto-review](https://learn.chatgpt.com/docs/sandboxing/auto-review)を参照してください。

追加権限を求めるコマンド実行ツールでは、エージェントが実行時の引数に`sandbox_permissions = "require_escalated"`を指定する場合があります。Auto-reviewはその承認要求を審査します。この指定はツールの引数であり、`config.toml`へ追加するキーではありません。

Auto-reviewを有効にしても、通常の実行に必要な読み取り権限が不要になるわけではありません。たとえば、`:root`や`:minimal`はファイルシステムのアクセス範囲を定める項目で、承認要求の審査とは役割が異なります。サンドボックスの準備段階で停止し、承認要求まで進めない場合は、Auto-reviewによる解決を期待できません。

### ポリシーの追加と置き換え

通常は `[auto_review]` を省略し、標準ポリシーを使います。ユーザー設定の `[auto_review]` に `policy` を書くと、**主ポリシーの本文全体が置き換わります**。短い指示だけを書くと、元の規則は引き継がれません。

置き換える場合は、適用中のポリシー全文を複製してから編集します。標準ポリシーが更新されたら、必要な変更を自分で取り込みます。`[auto_review]` はトップレベルの設定を書き終えた後に置き、`approvals_reviewer` や `default_permissions` がテーブル内に入らないようにします。

CLI 0.177.3では、ユーザー設定の `auto_review.extra_policy` は使えません。管理者が主ポリシーに指示を追加する場合は `guardian_extra_policy` を使います。管理者が `guardian_policy_config` で主ポリシーを指定している場合は、ユーザーの `policy` よりも優先されます。[公式ガイド](https://learn.chatgpt.com/docs/sandboxing/auto-review#configuration)と[ポリシーの選択処理](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/guardian_policy.rs#L45-L54)を参照してください。

### 利用量の説明を確認する

[ChatGPTサインイン時の扱いに関する発表](https://x.com/thsottiaux/status/2107368734981517634)では、Auto-review自体がプランの利用枠を消費しないと案内されました。[公式の承認ガイド](https://learn.chatgpt.com/docs/agent-approvals-security#automatic-approval-reviews)には、追加のモデル呼び出しにより利用量が増える場合があるとの記載もあります。利用枠を見積もるときは、ログイン方法や契約に対応する最新の案内を確認してください。

## 特定のプロジェクトでGit変更を許可する

ステージやコミットが必要な場合は、まず対象のGit管理ディレクトリと、実際に選ばれたPermission profileを確認します。個別の承認で足りる場合は恒久的な権限追加を避けられます。プロジェクト設定へ書き込み許可を加える例、worktreeでの注意点、反映の確認方法は[Git操作の設定](git-operations.md)にまとめました。

## 設定を反映して確認する

設定を保存したら、Codexを再起動するか新しいタスクを開始し、対象リポジトリを作業ルートとして開きます。別のプロジェクトを作業ルートにしたタスクから対象パスを操作しても、そのリポジトリの`.codex/config.toml`がプロジェクト設定として読み込まれるとは限りません。

確認は次の順で行います。

1. 有効なPermission profileが、プロジェクト設定で追記した名前と一致していることを確認する。
2. `.git`への書き込みが実効権限に含まれることを確認する。
3. 必要なブランチ作成やコミットを依頼し、終了コードと実際のGit状態を確認する。

`git status`や`git diff`は読み取り操作なので、それだけでは書き込み権限を確認できません。確認用のGit変更を行う場合も、作業ファイルと履歴を元の状態へ戻せる内容に限定します。

## WindowsでMXCを優先する

Microsoft Execution Containers（MXC）は、Windowsのプロセス隔離機能を使うサンドボックスの実行方式です。[公式Windows sandboxガイド](https://learn.chatgpt.com/docs/windows/windows-sandbox)では対応端末での利用を推奨しています。管理者承認を伴う従来のセットアップや専用Windowsアカウントは不要です。

[公開設定](../../../home/.codex/config.toml)では、dotからWindows PCで直接コマンドを実行するため、`[windows]` に `allow_mxc = false` を指定しています。管理されたネットワークで `allow_local_binding = false` が必要な場合、MXCはコマンドの起動前に実行を拒否します。通信制限を維持するため、この例では従来の `elevated` を使います。この設定を読み込むローカルCodexタスクでもMXCは無効です。

以下はMXCを優先する場合の設定例です。公開設定から切り替える場合は、先に[互換性の条件](https://learn.chatgpt.com/docs/windows/windows-sandbox#mxc-compatibility)を確認し、`allow_mxc = false` を外します。

```toml
[features]
# 端末と管理ポリシーが対応していればMXCを優先する。
prefer_mxc = true

[windows]
# MXCを利用できない場合に使う従来方式。
sandbox = "elevated"
```

既存の`[features]`と`[windows]`があれば、それぞれの中へキーを追加・更新します。同じテーブルを重複して定義しないでください。`prefer_mxc`は`[features]`に属するキーなので、次のテーブル宣言より前に置きます。

デスクトップアプリにはMXCを自動的に優先する構成があります。単体CLIの既定では優先しません。`windows.sandbox = "elevated"` が保存されていても、実行方式は機能フラグ、端末とポリシーの条件によって変わります。MXCで実行したコマンドの失敗を契機に従来方式で再試行することはありません。[設定リファレンス](https://learn.chatgpt.com/docs/config-file/config-reference)

**MXCを無効にしている場合**は、先にその理由を確認します。CLI 0.177.3では、通常の `config.toml` の `[windows]` に `allow_mxc = false` があれば、`prefer_mxc = true` でも自動選択されません。明示的な `sandbox = "mxc"` との併用はエラーです。管理側の `requirements.toml` の制約も確認します。[自動選択の判定](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/windows_sandbox_config.rs#L120-L141) · [明示指定の判定](https://github.com/openai/codex/blob/rust-v0.177.3/codex-rs/core/src/config/mod.rs#L3805-L3811)

MXCを使うためだけにループバック通信の許可範囲を広げないでください。dotを使う場合は、PCでの直接実行と、新しく作成したローカルCodexタスクを個別に確認します。片方の成功からもう一方の動作や、実際に選択されたサンドボックスは判断できません。

### 対応状況を確認する

MXCが許可された環境で、Codex CLI 0.162.0以降を使う場合は、対象プロジェクトで次のコマンドを実行すると、保存値を変えずに起動を確認できます。

```powershell
codex -c windows.sandbox=mxc sandbox --include-managed-config --permission-profile :workspace -- cmd.exe /d /c echo MXC_OK
$LASTEXITCODE
```

`MXC_OK`が表示され、終了コードが`0`なら、その実行は成功です。保存済みの設定は変更しません。この確認は組み込みの`:workspace`プロファイルと管理設定での起動を対象とし、独自プロファイルやバックグラウンドサーバーまで検証するものではありません。

常にMXCを必須にする場合は、既存の`[windows]`で`sandbox = "mxc"`を指定します。端末が非対応、または管理ポリシーで禁止されていればエラーになります。管理側の`requirements.toml`で`[windows]`に`allow_mxc = false`が指定されている場合は、自動選択と明示指定の両方が禁止されます。

### アクセス範囲と運用上の条件

MXCは実行方式であり、読み書きできる範囲はPermission profileなどで別に定めます。Auto-reviewも別の設定です。実行方式を変えたことだけを理由に、読み取り規則を削除したり、書き込み先を広げたりしません。

MXCでは、実行したコマンドが終了すると残っている子プロセスも停止します。コマンドから開発サーバーを起動して残す運用では、この条件を確認します。ネットワークをプロキシで管理する場合は、実効的な`allow_local_binding = true`が必要です。詳しい通信条件は[公式ガイドの互換性の説明](https://learn.chatgpt.com/docs/windows/windows-sandbox#mxc-compatibility)を参照してください。

## Windowsで`:root`の読み取り権限不足によりタスクを開始できない場合

以下は従来の`elevated`方式に関する診断です。MXCにも同じ制約があるという説明ではありません。

タスクの作成・再開時に`AGENTS.md`の読み込みが失敗し、``elevated Windows sandbox requires effective `:root` read access``と表示された場合は、使用中の権限プロファイルにルートの読み取り権限があるか確認します。

Windowsのelevated sandboxには、ルートの実効的な読み取り権限を起動前に検査する処理があります。使用中のプロファイルが`workspace-with-agents`なら、ユーザー設定の既存テーブルに次の行を追加します。プロファイル名が異なる場合は、その名前に合わせます。

```toml
[permissions.workspace-with-agents.filesystem]
":root" = "read"
```

同じテーブルを重複して追加しないでください。保存後、実行中のタスクが終わってからアプリを通常終了・再起動し、対象タスクを再開します。同じエラーが続く場合は、選択中のプロファイル、上位の設定、ルートへの読み取りを拒否する規則を確認します。検査対象は設定行の有無ではなく、実効的な権限です。

この指定は`AGENTS.md`だけの許可ではなく、ファイルシステム全体の読み取り許可に関わります。書き込み範囲や承認方針は変更しません。このエラーへの対処として、`approval_policy`や`.codex-global-state.json`を変更する必要はありません。

根拠は[PR #44327](https://github.com/openai/codex/pull/44327)です。公開ソースへのマージ日は2026年9月9日ですが、Codexアプリへの収録日や各端末への配信日は、この日付からは判断できません。[Issue #40937](https://github.com/openai/codex/issues/40937)は権限制限による`AGENTS.md`読み込み失敗の関連報告であり、このWindows固有の検査の直接の根拠はPR側です。

### なぜ`AGENTS.md`だけの許可では回避できないか

PR #44327は、現在のWindows elevated sandboxではルートの読み取りを拒否するポリシーを安全に適用できないと説明しています。変更には、起動前の権限検査と、ルートそのものへ読み取り拒否のACLを付けることを防ぐ処理が含まれます。Windows一般の必須条件ではなく、Codexのサンドボックス実装上の制約として扱います。公開PRには、安全に適用できない理由の詳細までは説明されていません。

検査対象は作業ディレクトリが属するファイルシステムのルートです。`"~/.codex/AGENTS.md" = "read"`だけを追加しても、ルートの読み取り権限は付かないため、このエラーを回避できません。`AGENTS.md`がエラーに現れるのは、その読み込みに使うサンドボックスの準備で停止するためです。今回の変更は、ルートを読めない設定を起動前に明示的に拒否するものです。以前その設定で起動できたことだけでは、指定した読み取り制限が正しく強制されていたとは判断できません。

### 読み取り範囲への影響

`:root = "read"`は広い読み取り許可を明示する設定です。機密情報など、読ませたくないファイルがある場合は、必要に応じて個別の保護を検討します。これは設定の意味についての補足であり、PR #44327が特定の保護対象や設定を推奨しているわけではありません。

## Windowsで設定後もGit書き込みが拒否される場合

Windowsでは、設定を有効にしても、以前に付与された拒否ACLが`.git`へ残る場合があります。これは`config.toml`の読み込みとは別の状態です。まず設定が有効であることを確認し、それでも`.git/HEAD.lock: Permission denied`などが発生する場合にACLを調べます。

対象条件と診断・修復手順は、[Windows版CodexでGitの書き込みが拒否される場合の対処](https://github.com/peaceroad/ai-dotfiles/blob/main/docs/codex/troubleshooting/codex-windows-git-write-acl-recovery.md)を参照してください。ACL修復は、プロジェクト設定を作るたびに実行する操作ではありません。

## 確認範囲

設定ファイルの構文、クライアントで選択した値、実際のファイル操作は別々に確認します。ある端末での設定例を別の環境へ移すときは、対象の権限、アプリの版、作業ルート、管理ポリシーが一致するとは限りません。

## 実験的コンテキスト管理と関連Issueの調査メモ

[設定リファレンス](https://learn.chatgpt.com/docs/config-file/config-reference)では、`features.context_management.experimental_mode` の対象機能は利用不可とされています。会話の `/compact` や[保存済みの履歴ファイルの圧縮](../../agent-codex.md#圧縮履歴の対応範囲)は、それぞれ独立した機能です。

このノートでは、有効化のための設定例は示しません。利用不可の機能を明示的に無効化するためだけに`experimental_mode = false`を残す必要はないと判断し、関連する調査情報を設定コメントではなく、この節にまとめます。設定の省略は、次の不具合が修正されたことを根拠とするものではありません。

以下は2026年10月25日時点の調査記録です。当時はいずれもOpenで、確認した範囲にCodex本体の解決済みの修正はありませんでした。現在の状態を調べる場合は、各Issueと利用中の版を照合してください。

- [#42918](https://github.com/openai/codex/issues/42918)：リマインダー閾値だけの上書きで、モデル由来の引き継ぎ指示やフォールバック設定が失われる報告。設定解決処理の追加分析があります。
- [#42693](https://github.com/openai/codex/issues/42693)：圧縮後に未完了の作業を継続せず停止する報告。重複候補と利用者による改善提案があります。
- [#42449](https://github.com/openai/codex/issues/42449)：必要とされるnotes/historyツールがなく、作業を反復する報告。第三者によるMCPの回避策はありますが、Desktopでの適合性は未検証とされています。
- [#43062](https://github.com/openai/codex/issues/43062)：Windows版Astraで圧縮が長時間停止し、停止操作後にも再発する報告。10月11日にも異なるモデル・ホストから類似報告がありますが、原因の一致は未確認です。
- [#43103](https://github.com/openai/codex/issues/43103)：Astraが途中で終了したり、圧縮・修正・検証を反復したりして作業が完了しない報告。実験機能が原因かどうかは確定していません。

#43062に関連付けられた[T3 CodeのPR #17265](https://github.com/pingdotgg/t3code/pull/17265)は10月20日にマージされています。これはターン終了時に未完了の圧縮項目を処理するT3 Code側の修正であり、Codex本体の圧縮停止を解決した証拠ではありません。

Openであることだけから、最新バージョンのすべての環境で再現するとは判断できません。機能の提供再開が案内された場合、または圧縮後の停止・作業反復が再発した場合に、公式の提供条件、Issueの解決理由、関連PRのマージと利用する製品への収録を改めて確認します。

## 参考資料

- [Config basics](https://learn.chatgpt.com/docs/config-file/config-basic)：設定ファイルの配置、優先順位、信頼済みプロジェクト。
- [Permissions](https://learn.chatgpt.com/docs/permissions)：Permission profile、設定レイヤー、旧方式との関係、ファイルシステム規則。
- [Config reference](https://learn.chatgpt.com/docs/config-file/config-reference)：各設定項目のリファレンス。

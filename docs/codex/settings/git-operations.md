# CodexにGit変更操作を任せる場合の設定

差分や履歴の確認だけなら、Gitの管理ディレクトリを読み取り専用にしたまま作業できます。ステージやコミットが必要になったら、今のタスクで承認を求める方法と、信頼済みのプロジェクトで継続して書き込みを許可する方法から選びます。

## 承認方針と書き込み権限

`approval_policy`は、Codexがコマンド実行前に承認を求める条件を制御します。`approval_policy = "never"`は承認プロンプトを表示しない設定であり、Gitへの書き込み権限を追加する設定ではありません。

既定の `workspace-write` では、作業ファイルに書き込めても `.git` は保護されます。`on-request` なら、承認が必要な操作は適用中の審査手順で扱えます。継続的な許可が必要な場合は、選択されているPermission profileの範囲を確認してください。[保護対象のパス](https://learn.chatgpt.com/docs/agent-approvals-security#protected-paths-in-writable-roots)

## プロジェクト単位で`.git`を許可する

次の例は、通常のcheckoutで、ユーザー設定の `default_permissions` に自分で定義した `workspace-with-agents` を指定している場合のものです。先に作業場所とGitの管理先を確認します。

```sh
git rev-parse --show-toplevel
git rev-parse --absolute-git-dir
git rev-parse --path-format=absolute --git-common-dir
```

リンクされたworktreeでは `.git` が別のディレクトリを指すファイルで、共有の管理領域を使うことがあります。作業ツリー内の `.git` に許可を足すだけでは目的の操作が通らない場合があります。共有領域の書き込みはほかのworktreeにも影響し得るため、必要な操作と対象を確認します。[Gitの管理パスの調べ方](https://git-scm.com/docs/git-rev-parse)

対象リポジトリの`.codex/config.toml`へ次を追加します。

```toml
[permissions.workspace-with-agents.filesystem]
"C:/work/my-project/.git" = "write"
```

パスは対象リポジトリの絶対パスに置き換えます。既存の`approval_policy`と`default_permissions`は変更しません。同じテーブルが既にある場合は、パスの行だけを追加します。

プロジェクト設定は、信頼済みのプロジェクトで、そのリポジトリを作業ルートにした場合に読み込まれます。設定の優先順位では、プロジェクトの`.codex/config.toml`が`~/.codex/config.toml`より上位です。同じPermission profile名の設定は、必要なエントリーだけを上位レイヤーから追加または置換できます。

Permission profileは、旧方式の`sandbox_mode`や`[sandbox_workspace_write]`と併用しません。通常は、読み込まれる設定に`sandbox_mode`があるか、CLIで`--sandbox`を指定すると旧方式が優先され、Permission profileへの追記だけでは反映されません。ただし、Codex 0.138.0以降で管理側の`allowed_permission_profiles`が適用される場合は、名前付きプロファイルが使われます。設定を追記する前に、[管理設定](https://learn.chatgpt.com/docs/enterprise/managed-configuration)と実効値も確認してください。

絶対パスを含む設定は端末固有なので、`.gitignore`へ次を追加します。

```gitignore
/.codex/
```

既に追跡しているファイルは、この指定だけでは追跡解除されません。

## 反映を確認する

設定後はCodexを再起動するか新しいタスクを開始し、対象リポジトリを作業ルートとして開きます。読み取り専用の`git status`だけで判断せず、必要なGit書き込み操作の終了コードと、ブランチや履歴の実際の状態を確認します。

`.git`の`write`は、特定のGitコマンドだけを許可する設定ではありません。ブランチ作成、ステージ、コミットなど、Codexへ任せる範囲を依頼で指定します。外部リポジトリを変更する`push`は、ローカルの書き込みとは別に扱います。

## Windowsで拒否ACLが残る場合

Windowsでは、設定を有効にしても、以前に付与された拒否ACLが`.git`へ残る場合があります。`.git/HEAD.lock: Permission denied`などが続く場合は、[Windows版CodexでGitの書き込みが拒否される場合の対処](../troubleshooting/codex-windows-git-write-acl-recovery.md)に沿って状態を確認します。ACL修復は、書き込みエラーが発生し、対象条件を満たす場合だけ実行します。

## 参考資料

- [Config basics](https://learn.chatgpt.com/docs/config-file/config-basic)
- [Permissions](https://learn.chatgpt.com/docs/permissions)

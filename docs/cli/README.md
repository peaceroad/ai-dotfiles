# agentコマンドを導入して使う

プラグインの開発管理とCodexの保守をターミナルから実行できます。コマンドだけを使う場合は、プラグインの導入は不要です。エージェントに操作を依頼するためのスキルは [ai-dotfiles-cli](../../plugins/ai-dotfiles-cli/README.md) にあります。

## インストールと更新

Node.js 26系の最新安定版を推奨します。24系の最新安定版も使えますが、[圧縮された履歴](../agent-codex.md#圧縮履歴の対応範囲)には26.10.0以上の安定版が必要です。

リポジトリのルートで、自分のOSに合うコマンドを使います。まず配置先と[既存ファイルの扱い](../agent-development.md#更新前の確認とローカル変更の保全)を確認し、問題がなければ導入します。スキルや利用者の設定はそのまま残ります。

| 環境 | 変更予定を確認する | 導入・更新する |
| --- | --- | --- |
| [WindowsのPowerShell](../agent-development.md#windowsへの導入) | `.\scripts\install-agent.ps1 -WhatIf` | `.\scripts\install-agent.ps1` |
| [macOS・Linux](../agent-development.md#linuxmacosへの導入)（実験的） | `node scripts/install-agent.mjs --dry-run` | `node scripts/install-agent.mjs` |

Windowsの対話端末では、必要に応じてユーザーのPATHに追加するかを選べます。`-AgentsRoot` で配置先を指定する場合はプレビューと導入で同じ値を使います。macOSとLinuxでは `~/.local/bin` がPATHに含まれることを確認します。

PATHを変更したら新しいターミナルを開きます。`agent --help` で起動を、`agent info` で配置先を確認します。更新後は次の2つの[ランタイムID](../agent-development.md#実行中のcliを確認する)が一致するかをリポジトリのルートで確かめます。

```sh
node tools/agent/agent.mjs --version
agent --version
```

## 何を管理するか

- [開発中のスキルをリンクする](../skill-links.md#コマンドから登録変更解除する)には `agent dev skill link` を使います。Marketplaceの設定は不要です。
- 開発中のプラグインや共有先は[開発対象の設定](../agent-development.md#初回設定と更新)で登録し、`agent dev status` で確認します。
- [配布された単体スキルを使う](../agent-development.md#別マシンで単体skillを利用する)には、共有先に接続して `agent marketplace skill list` で一覧を確認します。プラグインの導入は[Codexへのカタログ登録](../marketplace/agent-marketplace-distribution.md#利用者がmarketplaceを登録する)から始めます。
- [Windowsでcodexappを使う](../agent-codex.md#codexappを登録する) · [起動できない場合](../agent-codex.md#codexappで起動できないとき)
- [手元の会話を探す](../agent-codex.md#ローカルの会話を検索する) · [書き出し済みの履歴を検査する](../agent-codex.md#manage-codex-historymjs)

**書き出した履歴から元のセッションは復元できません。** 対象を整理する前に[保護条件と選択方法](../codex/codex-session-management.md)を確認してください。

[Codex CLIの版ごとの履歴形式と検査項目](history/codex-compatibility.md)

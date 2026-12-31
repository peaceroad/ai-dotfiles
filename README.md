# ai-dotfiles

AIエージェント向けのスキルとプラグイン、ターミナルで使う管理コマンド `agent`、Codexの設定例をまとめた個人用のdotfilesです。必要なものだけを選んで使えます。

初めての方は、[Codexでスキルを1つ試す](#codexで使うには)ところから始められます。図書館の申込記録を例に、通知文を作るプロンプトをエージェントに依頼し、結果を確かめます。

[プラグインを選ぶ](#用途からプラグインを選ぶ) · [実例を探す](examples/README.md) · [自己改善を試す](#自己改善ワークフローを使う) · [agentコマンドを使う](#agentコマンド) · [Codexの設定例](#codexの設定例) · [文書一覧](docs/README.md)

## 用途からプラグインを選ぶ

スキルは、エージェントが特定の仕事に使う指示と資料のセットです。関連するスキルやツールをAgent Plugins v1形式のプラグインにまとめています。

### プロンプトや作業手順を作る

[agent-design-tools](plugins/agent-design-tools/README.md) には3つのスキルがあります。例えば図書館の申込受付なら、作りたいものに応じて選べます。

- [`prompt-design`](docs/prompt-design/README.md) で、申込記録から修正依頼の通知文を作るプロンプトを書きます。既存のプロンプトや `AGENTS.md` の見直しも頼めます。
- [`agent-workflow-design`](docs/agent-workflow-design/README.md) で、担当者から照合結果が届くまでに進める作業と、途中で止まったときの再開手順を決めます。
- [`gemini-instruction-design`](docs/prompt-design/README.md#geminiの製品に合わせる場合) で、Gemini AppsやGmailで通知の下書きを作るための指示を書きます。単体で導入するときは共通手順の `prompt-design` も必要です。

[設計スキルを組み合わせる例](docs/prompt-design/skill-creator-prompt-design-agent-workflow-design.md#具体的な依頼での選び方) · [スキルの導入方法](plugins/agent-design-tools/README.md#installation-and-updates)

### スキルの変更が役立ったか確かめる

[agent-eval-tools](plugins/agent-eval-tools/README.md) の [`agent-improve`](docs/agent-eval-tools/README.md) に、変更前後のスキルを同じ課題で比較させます。「指示を短くしても、職員用メモを通知に含めずに済むか」といった確認に使えます。テキストの応答を比較するNode.jsツールも付属します。

### 自分のスキルをプラグインにして配る

[agent-plugin-tools](plugins/agent-plugin-tools/README.md) の [`plugin-creator-agent-plugins`](docs/agent-plugin-tools/README.md) で、スキルやMCPサーバーをまとめ、パッケージを検証し、配布用カタログを作れます。付属ツールは `agent` コマンドを導入せずに使えます。新規作成時の既定はCodex向けのAgent Plugins 1.0.0です。

### Codexの会話を探す・開発環境を管理する

[ai-dotfiles-cli](plugins/ai-dotfiles-cli/README.md) の2つのスキルで、[`agent` コマンド](#agentコマンド)の操作をエージェントに頼めます。コマンド本体は別途導入します。

- [`codex-history`](plugins/ai-dotfiles-cli/skills/codex-history/SKILL.md) には「前の会話でこの方式に決めた理由を探して」と頼めます。書き出した履歴の検索・検査にも使えます。
- [`ai-dotfiles-cli`](plugins/ai-dotfiles-cli/skills/ai-dotfiles-cli/SKILL.md) には、開発中のプラグインの確認、Codexの診断、会話の書き出しを頼めます。

### dotに継続的な作業を任せる

[dot-toolkit](plugins/dot-toolkit/README.md) はChatGPTのdot向けの非公式・実験的なプラグインです。[初期設定](docs/dot-toolkit/setup.md)から始めます。0.7系の利用者は更新前に[移行手順](docs/dot-toolkit/migration.md#080)を確認してください。

- `dot-guidelines` は仕事に合うスキルの選択・更新、`dot-configuration` は設定や定期実行の管理を担当します。
- `dot-codex-workflow` は作業の引き継ぎと再開、`dot-directory-management` は参加者名簿の管理、`dot-work-priority` は担当や優先順位の調整に使います。
- `dot-frontend-development` には画面の実装とブラウザーでの動作確認を頼めます。

[dotの利用ガイド](docs/dot-toolkit/README.md) · [複数のdotで作業を分ける](docs/dot-toolkit/collaboration/README.md)

## Codexで使うには

### prompt-designを試す

ここでは `prompt-design` を単体で使います。`agent` コマンドやこのリポジトリの設定例は不要です。すでに同名のスキルが使える場合は、コピーを増やさずに手順3から始めます。

1. このリポジトリを手元に用意し、[`plugins/agent-design-tools/skills/prompt-design/`](plugins/agent-design-tools/skills/prompt-design/) をフォルダごと `~/.agents/skills/` にコピーします。`~` は利用者のホームディレクトリです。
2. コピー先の `~/.agents/skills/prompt-design/` に `SKILL.md` と `references/` があることを確認し、Codexで新しいタスクを開きます。
3. Codex CLIでは `$` を入力して `prompt-design` を選び、次のように依頼します。

> $prompt-design 図書館の申込記録から、記入漏れの修正を依頼する通知文を作るプロンプトを書いてください。期限が変わったときは変更後の日付を使い、職員用メモは通知に含めないでください。繰り返し使えるプロンプトだけを返してください。

返ってきたプロンプトと一緒に、次の架空の記録をモデルに渡します。

> 著者名が未入力。修正期限を6月4日から6月6日に変更。職員用メモ「担当者に回覧」

「6月6日までに著者名を入力してください」のように、修正内容と新しい期限が伝わり、古い期限と職員用メモが入らなければ、この例の要件を満たします。[通知をJSONで返し、異なる申込記録で確かめる例](docs/prompt-design/README.md#図書館の利用者向け通知を例に試す)もあります。

### ほかのスキルやプラグインを導入する

- **単体で使う場合**は、Codex向けプラグインの `skills/` から必要なスキルのフォルダを選び、参照資料やスクリプトも一緒にコピーします。設計スキルを使う場合は、[一緒に導入するスキル](plugins/agent-design-tools/README.md#installation-and-updates)も確認してください。
- **配布元からカタログを受け取った場合**は、[配布用カタログ（Marketplace）を登録](docs/marketplace/README.md)してプラグインを導入します。このリポジトリ自体には登録用のカタログはありません。
- **自分で編集しながら使う場合**は、[開発元を直接参照する方法](docs/skill-links.md#コマンドから登録変更解除する)を選べます。同名のスキルが複数の場所から読み込まれないようにしてください。

## 自己改善ワークフローを使う

改善するスキルをエージェントに探してもらい、変更案を比較し、次の試行に結果を引き継げます。比較に使う `agent-improve` を導入しても、この手順は自動で始まりません。リポジトリのルートで [WORKFLOW.md](examples/agent-improvement/WORKFLOW.md) を指定します。

> examples/agent-improvement/WORKFLOW.md に従って、このリポジトリで改善する価値のある対象を自分で探し、比較方法を提案して。変更はしないで。

[変更の反映まで任せる場合や、別のセッションで再開する場合の依頼例](docs/agent-improvement/README.md)もあります。

## agentコマンド

`agent` はスキルを導入せずにターミナルから使えます。

- [`agent dev`](docs/agent-development.md#使い方) で開発中のスキルやプラグインを管理します。
- [`agent marketplace`](docs/agent-development.md#別マシンで単体skillを利用する) で配布された単体スキルを探し、導入・更新します。
- [`agent codex`](docs/agent-codex.md) でCodexを診断し、[手元の会話](docs/agent-codex.md#ローカルの会話を検索する)や[書き出した履歴](docs/agent-codex.md#manage-codex-historymjs)を検索します。

**書き出した会話は閲覧用です。元のセッションは復元できません。** アーカイブや削除の前に[対象と履歴の保護条件](docs/codex/codex-session-management.md)を確認してください。

### 導入と更新

Node.js 26系の最新安定版を推奨します。24系の最新安定版にも対応していますが、[圧縮された履歴](docs/agent-codex.md#圧縮履歴の対応範囲)には26.10.0以上の安定版が必要です。

導入前でも、リポジトリのルートで利用できるコマンドを一覧できます。

```sh
node tools/agent/agent.mjs --help
```

[OS別の導入・更新手順](docs/cli/README.md#インストールと更新)に沿って配置先を確認し、インストール後に `agent info` で実行中のCLIを確認します。

## Codexの設定例

[home/](home/) は公開用のコピーです。[モデルや権限の設定例](docs/codex/README.md)を参考に、ファイルやネットワークへのアクセス範囲を確認して、必要な設定を選んでください。[ホーム用のAGENTS.md](home/.codex/AGENTS.md)には複数のプロジェクトで使う指示をまとめています。

この[設定ファイル](home/.codex/config.toml)では、プロキシが無効なので通信先は記載したドメインに限定されません。Windowsではdotとの互換性のためMXCを無効にしています。[MXCを使う場合の条件](docs/codex/settings/codex-config-toml.md#windowsでmxcを優先する)も確認してください。

## リポジトリの開発・検証

自分のスキルを手元で試すときは[開発中のスキルの使い方](docs/skill-development/README.md)を参照してください。このリポジトリを変更する場合は、[編集先とテストの選び方](docs/maintenance/README.md)や[自分の設定を公開用に書き出す手順](docs/export.md)を確認できます。

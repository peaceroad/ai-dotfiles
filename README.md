# ai-dotfiles

AIエージェント向けのスキル、Codexの設定例、管理用の `agent` コマンドを公開している個人用のdotfilesリポジトリです。必要なものだけ使えます。

[プラグインを選ぶ](#用途からプラグインを選ぶ) · [Codexでスキルを試す](#codexで使うには) · [設定例を読む](#codexの設定例) · [agentコマンドを使う](#agentコマンド) · [開発と検証](#リポジトリの開発検証)

設定で困ったときや、過去の設計判断を調べたいときは、[目的別の文書ガイド](docs/README.md)から探せます。

## 用途からプラグインを選ぶ

スキルには、特定の仕事を頼まれたときにエージェントが読む指示や資料が入っています。このリポジトリでは、関連するスキルやツールをAgent Plugins v1形式のプラグインにまとめています。

- **プロンプトや作業手順を設計する** — [agent-design-tools](plugins/agent-design-tools/README.md) で、モデルに渡す指示や、複数の担当者が仕事を引き継ぐ手順を作れます。Gemini向けの指示にも対応しています。
- **スキルの変更を評価する** — [agent-eval-tools](plugins/agent-eval-tools/README.md) の [agent-improve](plugins/agent-eval-tools/skills/agent-improve/SKILL.md) を使って、同じ課題で変更前後の結果を比べます。テキストの応答を比較するツールも入っています。
- **改善を繰り返す** — [自己改善ワークフロー](examples/agent-improvement/WORKFLOW.md)で、改善候補を探し、検証結果を次の試行に引き継ぎます。`agent-improve` の指定だけでは始まらないため、[依頼例](docs/agent-eval-tools/agent-eval-tools-use-cases.md#自己改善を依頼する)のようにワークフローのファイルも指定します。
- **スキルやMCPサーバーをプラグインにまとめる** — [agent-plugin-tools](plugins/agent-plugin-tools/README.md)の新規作成はCodex向けのAgent Plugins 1.0.0が既定です。1.1.0対応のクライアント向けにも作成・検証できます。単独で使え、移行、ローカルへの導入、配布用コピーやGitHub参照型カタログの作成にも対応しています。
- **CLIの操作をエージェントに頼む** — [ai-dotfiles-cli](plugins/ai-dotfiles-cli/README.md)と[agentコマンド](#agentコマンド)を別々に導入します。開発対象の管理やCodexの診断・書き出しには[ai-dotfiles-cliスキル](plugins/ai-dotfiles-cli/skills/ai-dotfiles-cli/SKILL.md)、今の会話や過去の判断の検索、書き出した履歴の検査には[codex-history](plugins/ai-dotfiles-cli/skills/codex-history/SKILL.md)を使います。
- **dotで作業を続ける** — [dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) は、会話の合間も作業を進められるChatGPTのアシスタントです。[dot-toolkit](plugins/dot-toolkit/README.md) は、dotの初期設定、クラウドでのスキル管理、[複数のdotでの分担](docs/dot-toolkit/collaboration/README.md)、WorkやCodexへの引き継ぎ、フロントエンド開発に使える非公式・実験的なプラグインです。[0.8の初期設定](docs/dot-toolkit/setup.md) · [0.7系からの移行](docs/dot-toolkit/migration.md#080) · [6つのスキルと使い方](docs/dot-toolkit/README.md)

### Codexで使うには

プロンプトを作るスキル `prompt-design` を試してみます。Codexの設定例を取り込んだり、`agent` コマンドを導入したりする必要はありません。

このリポジトリだけで試すなら、スキルを単体で導入します。同名のスキルをすでに使っている場合は、重複して読み込まれないよう、今の導入方法に沿って更新してください。

- **単体で試す** — このリポジトリを手元に用意し、[prompt-designディレクトリ](plugins/agent-design-tools/skills/prompt-design/)を参照資料ごと `~/.agents/skills/` にコピーします。コピー後の指示ファイルは `~/.agents/skills/prompt-design/SKILL.md` です。[Codexがスキルを探す場所](https://learn.chatgpt.com/docs/build-skills)
- **関連するスキルをまとめて使う** — 配布元から `agent-design-tools` を掲載したMarketplace（配布用カタログ）の案内があれば、[カタログをCodexに登録](docs/marketplace/agent-marketplace-distribution.md#利用者がmarketplaceを登録する)してプラグインをインストールします。このリポジトリに登録用のカタログは含まれていません。

導入後は新しいタスクを開きます。Codex CLIでは `$` を入力して `prompt-design` を選び、たとえば次のように依頼します。

> $prompt-design 図書館で資料の写しを申し込んだ人に、申込内容の修正を依頼します。申込記録から通知文を作るプロンプトを書いてください。修正期限が変わった場合は変更後の日付を使い、職員用のメモは通知に含めないでください。繰り返し使えるプロンプトだけを返してください。

返ってきたプロンプトと次の架空の申込記録をモデルに渡し、通知文を作らせます。

> 著者名が未入力。修正期限を6月4日から6月6日に変更。職員用メモ「担当者に回覧」

この例で期待する通知文は「6月6日までに著者名を入力してください」です。変更前の期限や職員用のメモが通知に紛れていないことも確認します。[ほかの申込記録と通知文の例](docs/prompt-design/README.md#指示を使って確かめる)

### 同じ仕事で設計スキルを使い分ける

`agent-design-tools` には3つのスキルがあります。図書館の例で、何を作りたいかに応じて選んでみます。

- **通知を作るプロンプト** — [prompt-design](plugins/agent-design-tools/skills/prompt-design/SKILL.md) で、通知に含める内容や出力形式を決めます。`AGENTS.md` やスキルの指示も作成・レビューできます。
- **申込内容を照合する手順** — [agent-workflow-design](plugins/agent-design-tools/skills/agent-workflow-design/SKILL.md) で、[照合結果を待つ間に進められる作業](docs/agent-workflow-design/README.md)や、接続が切れたときに同じ依頼を二重に出さずに再開する方法を決めます。
- **Geminiで使う指示** — [gemini-instruction-design](plugins/agent-design-tools/skills/gemini-instruction-design/SKILL.md) を使えば、[Gemini AppsやGmailで通知の下書きを作る指示](docs/prompt-design/README.md#geminiの製品に合わせる場合)を書けます。Gemini CLIやAPIで使う指示、画像・動画用のプロンプトにも対応しています。[製品別の案内](plugins/agent-design-tools/README.md#how-gemini-design-works)

`gemini-instruction-design` は、共通の設計手順を `prompt-design` から読み込みます。Gemini向けの指示を作るなら、プラグインを導入するか、この2つのスキルを個別にそろえてください。作業の分担や再開まで設計するなら `agent-workflow-design` も必要です。[導入の組み合わせ](plugins/agent-design-tools/README.md#installation-and-updates) · [組み込みのskill-creatorとの使い分け](docs/prompt-design/skill-creator-prompt-design-agent-workflow-design.md#具体的な依頼での選び方)

指示は、受け取るモデルに合わせて書きます。CodexでGemini用の指示を作るならGemini向け、GPT-6.2 Solで使っている指示の文言を直すならSol向けです。CodexやOpenAI向けで利用先のモデルが決まっていない場合は、`prompt-design` は **GPT-6.3 Astra** を想定します。実際に動くモデルや推論レベルは利用先の設定で決まります。[対象モデルの選び方](plugins/agent-design-tools/README.md#model-targeting)

## Codexの設定例

[home/](home/) は、ホームディレクトリから書き出した公開用のコピーです。自分の環境に取り入れるときは、ファイルへのアクセス、ネットワーク、環境変数などの設定を確認し、必要な項目を選んでください。

- **モデルや動作を設定する** — [GPT-6.3 Astraの設定例と推論レベルの選び方](docs/codex/settings/codex-config-toml.md#モデルと推論レベルを選ぶ)から始めます。想定外のモデルが選ばれるときは、[新規チャットのモデル選択](docs/codex/troubleshooting/codex-new-chat-model-selection.md)を参照してください。
- **実行権限を確認する** — [公開用の設定ファイル](home/.codex/config.toml)では、プロキシを有効にしていないため、[コマンドの通信先](docs/codex/settings/codex-config-toml.md#コマンドの通信先を確認する)は記載したドメインに限定されません。Windowsではdotとの互換性のためMXCを無効にしています。[MXCを使う場合の条件](docs/codex/settings/codex-config-toml.md#windowsでmxcを優先する)も確認してください。
- **複数のプロジェクトで指示を共有する** — [ホーム用のAGENTS.md](home/.codex/AGENTS.md)には、回答の詳しさ、待機中の作業、指示ファイルの読み方を記載しています。[日本語訳と設計理由](docs/codex/settings/codex-agents-md-instruction-rationale.md)も読めます。[ルートのAGENTS.md](AGENTS.md)は、このリポジトリの開発用です。
- **ブラウザーとGitの権限を確認する** — [ブラウザーの設定例](home/.codex/browser/config.toml)、[ブラウザーの権限](docs/codex/settings/codex-browser-config-and-security.md)、[Git操作を任せるときの設定](docs/codex/settings/git-operations.md)を参照してください。WindowsでGitへの書き込みが拒否された場合は、[アクセス権の確認と復旧](docs/codex/troubleshooting/codex-windows-git-write-acl-recovery.md)の手順が参考になります。

## agentコマンド

`agent` は、開発中のプラグインの管理、配布されたスキルの導入、Codexの会話の整理・検索に使うCLIです。ターミナルから単独で使えます。

**Node.js 26系の最新安定版を推奨します。** 24系の最新安定版にも対応しています。Codexの[圧縮履歴](docs/agent-codex.md#圧縮履歴の対応範囲)を扱う場合は26.10.0以上の安定版が必要です。インストール前でも、リポジトリのルートで `node tools/agent/agent.mjs --help` を実行するとコマンドの一覧を確認できます。

### 導入と更新

初回も更新も、リポジトリのルートで `node scripts/install-agent.mjs --dry-run` を実行して配置先を確認し、次のコマンドに進みます。インストーラーはCLI本体と必要なツールを配置し、[導入したファイルの記録と必要なバックアップ](docs/agent-development.md#更新前の確認とローカル変更の保全)を残します。スキルや利用者の設定ファイルは変更しません。

- WindowsのPowerShellでは `.\scripts\install-agent.ps1` を実行します。対話形式のインストーラーは、配置先がPATHに未登録なら、ユーザーのPATHへ追加するかどうかを尋ねます。追加する場合は `y` を入力し、インストール後に新しいターミナルを開きます。
- macOS／Linuxでは `node scripts/install-agent.mjs` を実行し、`~/.local/bin` がPATHに含まれていることを確認します。これらのOSでの導入は実験的です。[OS別の導入手順](docs/agent-development.md#配置とインストール)

`agent --help` で一覧が表示されれば起動できています。`agent info` で実行中のCLIの配置先とNode.jsのバージョンを確認できます。

### 目的別のコマンド

- 開発中のスキルやプラグインは、[初回設定](docs/agent-development.md#初回設定と更新)で開発対象に登録し、`agent dev status` で登録内容を確認します。[開発ガイド](docs/agent-development.md)では共有Marketplaceへの同期や、GitHub上のプラグインを参照するカタログの編集も説明しています。
- 配布された単体スキルを使うには、[Marketplaceへの接続を設定](docs/agent-development.md#初回設定と更新)し、`agent marketplace skill list` で一覧を確認します。接続先が複数ある場合は末尾に対象名を付けます。[単体スキルの導入と更新](docs/agent-development.md#別マシンで単体skillを利用する)
- WindowsでCodexのスクロールバーをつかみやすくするには、Codexを終了して外部のPowerShellから `agent codex app launch` を実行します。[起動用の短縮コマンド `codexapp` の登録方法](docs/agent-codex.md#codexappを登録する)も参照してください。
- Codexの保守機能は `agent codex --help` で確認できます。実験的な `session` は[ローカルの会話の検索・参照](docs/agent-codex.md#ローカルの会話を検索する)と整理・書き出し、`history` は[書き出した履歴の検索・検査](docs/agent-codex.md#manage-codex-historymjs)に使います。

**書き出した会話は閲覧用です。** 元のセッションを復元する機能はありません。別のドライブにコピーした場合は、コピー元とコピー先のファイル一覧と内容を照合し、[保存した履歴を検査](docs/agent-codex.md#manage-codex-historymjs)してください。アーカイブや削除の前に、[対象と履歴の保護条件](docs/codex/codex-session-management.md)を確認してください。

## リポジトリの開発・検証

プラグインは [plugins/](plugins/)、CLIは [tools/agent/](tools/agent/) で変更します。導入済みのキャッシュや配布用のコピーを直接編集すると、更新時に変更が失われます。開発中のスキルは[ソースを直接参照するリンク](docs/skill-links.md)で、プラグイン一式は[ローカルのカタログ](plugins/agent-plugin-tools/README.md#local-development)を使って試せます。編集先や公開範囲は[開発用のAGENTS.md](AGENTS.md)を参照してください。

### 変更内容に応じてテストする

Node.js 24系・26系の各最新安定版を検証対象としています。リポジトリのルートで実行してください。[対応範囲と導入手順](docs/agent-development.md#配置とインストール)も参照してください。WindowsでインストーラーをテストするにはPowerShell 7（`pwsh`）も必要です。

- `npm run check` は、合成データを使った設定のエクスポート、ガイドのリンク、CLI、スキルリンク、プラグイン用ツールと配布パッケージをまとめて検証します。
- プラグインの作成・管理ツールを変更した場合は `npm run check:plugin-tools` を使います。配布パッケージの構成、同梱ファイル、文書のリンクや見出しは `npm run check:plugins` で確認できます。
- `npm run check:maintenance` は合成データを使ったエクスポート、インストーラー、リンク経由でのコマンド起動、履歴ファイルの読み取り、ガイドのリンクを検査します。[保守用の自動チェック](.github/workflows/maintenance.yml)と同じ範囲を手元でも試せます。
- スキルの指示を変更した場合は、[評価ケースと実行記録](evals/README.md)から目的にあう課題を選び、変更前後の結果を比べます。ツールの呼び出しや待機中の動作を評価するには、その動作を観測できる環境を使います。
- 評価ツール自体やそのテストを変更した場合は `npm run check:eval-tools` を実行します。
- 自己改善ワークフローやその評価記録を変更した場合は `npm run check:agent-improvement` で[手順の動作と保存済みの結果](evals/examples/agent-improvement/README.md#保存した結果を検算する)を確認します。
- dotの指示や初期設定、評価ケースを変更した場合は `npm run check:dot-toolkit` を実行します。関連パッケージをまたぐリンクや構成の検査には [`npm run check:dot-sources`](docs/dot-toolkit/source-checks.md) を使います。
- [dot-toolkit専用の自動チェック](.github/workflows/dot-toolkit.yml)は、関連するPRで公開ソース、Debian 13での一般ユーザー権限、Windowsでの配布ZIPを検査します。[検査範囲と再現手順](docs/dot-toolkit/source-checks.md#github-actionsでの検査)も参照してください。

セッションの書き出しテストには、Gitリポジトリの外にある書き込み可能な一時ディレクトリを使います。場所を変えるには、Windowsでは `TEMP` と `TMP`、macOS／Linuxでは `TMPDIR` を指定します。OSやNode.jsのバージョンなどによってスキップされたテストは未検証です。[テストの実行条件と検証範囲](docs/agent-development.md#検証範囲と実環境での確認)

### 設定の公開用エクスポート

自分の設定を公開するときの手順です。コピーの方向は **利用中のホーム → リポジトリの `home/`** です。設定を変更する場合は、次の書き出しで上書きされないよう、ホーム側の元ファイルを編集します。

1. [export.yaml](export.yaml)で公開対象を選びます。開発対象を記録する `development.json` は非公開です。`skill-links.json` からは、このリポジトリ内を参照する宣言だけを書き出します。
2. `npm run check:export` で、実際のホームから公開用に選んだ内容を現在のコピーと比較します。追加・更新・削除の予定と検出事項を確認し、公開区間に私的なコメントが残っていないかも調べます。この段階ではファイルは変わりません。**ディレクトリを同期すると、コピー元からなくなったファイルはコピー先からも削除されます。**
3. 検出事項を解消したら、`npm run build` で公開用コピーを更新します。
4. 公開前に `git status --short` と `git diff` で変更を確認します。未追跡のファイルは個別に開いて確認してください。[公開範囲の絞り方と検査の限界](docs/export.md)

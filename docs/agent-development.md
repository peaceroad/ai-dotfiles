# `agent dev`でローカル開発を管理する

`agent dev` で開発中のスキルを試し、プラグインを検証し、共有する版をMarketplaceへ配布できます。初めて使う場合は[CLIの導入と更新](cli/README.md)から始めてください。

- **単体のスキルを手元で試す**場合は[スキルリンク](skill-links.md#コマンドから登録変更解除する)を使います。Marketplaceの設定は不要です。
- **プラグインを検査・導入する**場合は[開発対象を登録](#初回設定と更新)し、[手元のCodexで確認](#開発中のプラグインを検証する)します。
- **共有先を更新する**場合は[配布用コピーを同期する方法](#共有する範囲を指定する)と[GitHub参照型の一覧を管理する方法](#github参照型の一覧を管理する)から選びます。
- **配布された単体スキルを使う**場合は [`agent marketplace skill`](#別マシンで単体skillを利用する) を使います。

Codexの診断と会話の管理には、同じインストーラーに含まれる [`agent codex`](agent-codex.md) を使います。

## 実行中のCLIを確認する

`agent info`は、実行中のCLIの配置先、Node.jsのバージョン、開発設定と履歴保存先設定の参照先を表示します。設定ファイルの内容や会話データは読みません。`agent info --json`では同じ情報をJSONで取得できます。ホーム配下のパスは`~`で短縮し、それ以外の配置先は`[custom]/<末尾名>`で表示します。

`agent --version`は、配布対象のコードとスキーマの実際の内容から計算した`sha256:`形式のランタイムIDを表示します。リリース番号やインストール日時ではなく、ソース側とインストール先の内容を比較するための識別値です。`node tools/agent/agent.mjs --version`と`agent --version`が一致すれば、対象ファイルの内容は一致しています。OS別の起動スクリプト、設定、外部CLI、環境変数による管理スクリプトの差し替えは、このIDの対象外です。読み取れない対象ファイルがあればIDを確定せず、終了コード`1`と対象名を返します。IDの一致だけで配布元の真正性や実行環境の互換性を保証するものではありません。

`codex/codex.mjs`の欠落、構文エラー、空ファイルや不正なexportでツール一覧を読み込めない場合も、`agent info --json`は診断結果を返します。この場合は`runtimeId: null`、`inventoryComplete: false`、終了コード`1`になり、読み込めないregistryや基礎ファイルを`unavailableFiles`で示します。registryに依存する全ツールの一覧を確認済みとは扱いません。診断の入口である`agent.mjs`と`agent-info.mjs`自体が動作しない場合は、意図したcheckoutから再導入してください。

## 管理境界

同じ `sync` でも、選んだコマンドによって変更先が異なります。実行前に、開発元と変更先の両方を確認してください。

| コマンド | 正本 | 同期または検査する対象 |
| --- | --- | --- |
| `agent dev skill ...` | 各開発リポジトリのスキル | `~/.agents/skills/`のリンク |
| `agent dev plugin ...` | プラグインの開発リポジトリ | リポジトリ内Marketplaceを経由したCodexのインストール状態 |
| `agent dev marketplace ...` | プラグイン／Skillの開発リポジトリ、または明示した導入済みSkill | NASやGit checkoutなどの共有Marketplace |
| `agent dev marketplace catalog ...` | 明示したルートのmarketplace.json | GitHub参照一覧そのもの。コピー・インストールはしない |

プラグイン本体を`~/.agents/`へ複製しません。`~/.agents/ai-dotfiles/development.json`は、`agent dev`が扱う開発対象と共有Marketplaceの望ましい構成について、人が管理するローカルな正本です。ただし、プラグイン本体、Skill本体、配布用コピー、Codexのインストール済みコピーの正本ではありません。共有Marketplaceへの同期も、ローカルのプラグイン統合確認とは別の明示的な操作です。

## 配置とインストール

Windows／Linux／macOSとも **Node.js 26系の最新安定版** を推奨します。24系の最新安定版もサポートします。CLIの起動判定には [`import.meta.main`](https://nodejs.org/api/esm.html#importmetamain) を使うため、24系では24.2.0以上が必要です。24.0・24.1では導入前に停止します。[圧縮履歴](agent-codex.md#圧縮履歴の対応範囲)を扱う場合は26.10.0以上の安定版が必要です。

起動用スクリプトとランタイムの改行は、リポジトリの`.gitattributes`でLFに固定しています。

導入前に`node tools/agent/agent.mjs ...`でcheckoutから直接実行する場合、プラグインとMarketplaceのhelperは同じcheckout内の`plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins/`から解決します。導入済みランタイムは同梱の`plugin-tools/`を使い、インストール済みSkillやプラグインキャッシュには依存しません。

公開する正本は、このリポジトリの`tools/agent/`と、各管理処理を所有するディレクトリに置きます。利用時はインストーラーが、CLIとその実行に必要なmanager、validator、schemaを同じ版のランタイムとして`~/.agents/`へコピーします。

```text
ai-dotfiles/
├── tools/agent/
│   ├── agent.cmd
│   ├── agent.mjs
│   ├── agent.test.mjs
│   ├── codex/                  ← Codex診断の入口と単体スクリプト
│   └── development.schema.json
└── scripts/
    ├── install-agent.mjs
    ├── install-agent.test.mjs
    └── install-agent.ps1

~/.agents/
├── ai-dotfiles/
│   ├── development.json
│   ├── development.schema.json
│   ├── skill-links.json
│   ├── codex-session-export.json ← 現在・過去の履歴保存先（ローカル専用）
│   ├── state/
│   │   ├── agent-install.json   ← 前回の導入内容
│   │   ├── agent-install-backup-*/  ← 退避が必要な更新時のみ
│   │   ├── marketplaces/
│   │   │   └── <marketplace-name>--<root-id>.json
│   │   └── skill-installations.json
│   └── runtime/
│       ├── agent.mjs
│       ├── manage-skill-links.mjs
│       ├── codex/
│       └── plugin-tools/
└── scripts/
    └── agent.cmd  ← Windowsの起動入口
```

CLIの操作をエージェントに頼む場合は、必要なスキルを[ai-dotfiles-cliプラグイン](../plugins/ai-dotfiles-cli/README.md)またはスキル単位で導入できます。CLI本体とスキルは別々に更新します。

- [ai-dotfiles-cli](../plugins/ai-dotfiles-cli/skills/ai-dotfiles-cli/SKILL.md)は、開発用リンクの管理、対象を絞った配布、Codexの診断や書き出しを担当します。
- [codex-history](../plugins/ai-dotfiles-cli/skills/codex-history/SKILL.md)は、[ローカルに記録された会話](agent-codex.md#ローカルの会話を検索する)と[書き出した履歴](agent-codex.md#manage-codex-historymjs)を区別し、過去の判断を発言の前後と出典から確かめます。
- プラグインのソースを作る場合は[agent-plugin-tools](../plugins/agent-plugin-tools/README.md)を使います。既存の管理対象に反映する段階で、その管理コマンドに戻ります。

旧インストーラーが配置した`~/.agents/skills/codex-history/`は自動更新・削除しません。プラグイン版へ切り替える場合は、既存コピーやリンクの管理元と変更内容を確認し、復旧できるよう保全したうえで、同名スキルの発見経路を一つにします。CLIの再インストールだけでは旧スキルは更新されません。

### 更新前の確認とローカル変更の保全

まず `node scripts/install-agent.mjs --dry-run` を実行します。WindowsでPATHの登録予定も見る場合は `.\scripts\install-agent.ps1 -AddToPath -WhatIf` を使います。どちらのプレビューもファイルやバックアップを作成しません。

- **変更なし**なら `Current` と表示し、既存ファイルをそのまま使います。更新記録がなければ、本番の実行で記録だけを追加します。
- **前回導入した版と一致する旧ファイル**は通常の更新で置き換えます。前回の記録は `~/.agents/ai-dotfiles/state/agent-install.json` にあり、相対パスとSHA-256を照合します。
- **手編集や管理外のファイル**が見つかると、更新を始める前に停止します。差分を確認し、必要な編集をソースなどに保全してください。表示された対象をすべて置き換えてよい場合だけ、Node.js版に `--force`、PowerShell版に `-Force` を付けます。強制指定で壊れた更新記録や転送先への書き込みを許可することはできません。
- **記録のない管理済み旧版**と**強制指定で置き換える独自編集**は、更新前に `state/agent-install-backup-*` へ退避します。バックアップ内のパスはインストール先の `.agents/` が基準です。内容は非公開です。記録やバックアップを自動削除する機能はありません。

インストーラーはファイルごとに置換し、配置後の一式を照合してから更新記録を置き換えます。途中で失敗した場合は、ほかの更新を止め、同じソースで再度プレビューしてください。完了したファイルはそのまま使えます。更新記録の破損時は既存ファイルと記録を保全し、内容を確認してから復旧します。更新記録だけで配布元の真正性を確かめることはできません。

### Windowsへの導入

PowerShellから次を実行すると、`agent.cmd`、`agent.mjs`、schema、固定されたランタイム一式を`~/.agents/`へ導入します。スキル、履歴保存先の設定、エクスポートは作成しません。`~/.agents/scripts`がユーザーまたはマシンの永続的な`Path`にない場合だけ、インストール後にユーザー`Path`へ追加するかを`[y/N]`で確認します。PowerShellプロファイルは変更しません。

```powershell
.\scripts\install-agent.ps1
```

PowerShellプロファイルの影響を除外したい場合や、PowerShell以外のホスト、CIから呼び出す場合は、`pwsh -NoProfile -File .\scripts\install-agent.ps1`という完全な形も使えます。インストーラー自身は実行ポリシーを変更または迂回しません。

リポジトリへのジャンクションを経由して起動した場合も、`-WhatIf` でファイルごとの処理予定を確認できます。`Current` は更新不要を意味します。PowerShell版はNode.jsから処理結果が返らなければ停止します。実際に導入するときは、PATHの登録に進む前に `agent.cmd`、`agent.mjs`、導入記録がそろっていることも確認します。

実行アカウントのホームと環境変数 `USERPROFILE` が異なる場合、Node.js版のプレビューとPowerShell版の既定の配置先がずれることがあります。PowerShell版はこの場合、配置先を指定するまで停止します。更新時は `Get-Command agent.cmd` で使用中のコマンドを確認し、`scripts` の親にあたる `.agents` を `-AgentsRoot` に指定してください。`-WhatIf` で確認するときも同じ配置先を使います。PATHの登録が不要なら `-SkipPathRegistration` を付けます。

ユーザー`Path`へ追加した場合は、新しいターミナルを開いて`agent --help`で確認します。無人実行でユーザー`Path`へ追加する場合は`-AddToPath`、変更しない場合は`-SkipPathRegistration`を指定します。別の`agent`コマンドとの名前衝突は、登録前に解消してください。

### Linux／macOSへの導入

ファイルの配置・更新・保護はNode.js製の`install-agent.mjs`が共通で担当します。Windowsの`install-agent.ps1`は共通処理を呼び出し、ユーザーPATH登録と`-WhatIf`／確認を扱います。`-Confirm`はランタイム一式に対して確認します。

Linux／macOSではNode.jsを用意し、リポジトリのルートから実行します。テストと同梱ツールも動かす環境にはNode.js 24系または26系の最新安定版を使ってください。導入と`agent dev`にはPowerShellやPythonは不要です。`agent codex`の各診断ツールには、別途OSや実行環境の要件があります。

```sh
node scripts/install-agent.mjs --dry-run
node scripts/install-agent.mjs
```

共通ランタイムを`~/.agents/ai-dotfiles/runtime/`へコピーし、実行権限を付けた`agent.mjs`への相対シンボリックリンクを`~/.local/bin/agent`に作ります。リンク先はインストール済みコピーなので、実行に元のcheckoutは不要です。Linux／macOSには`agent.cmd`をコピーしません。`--agents-root PATH`と`--bin-dir PATH`で配置先を変更できます。

`~/.local/bin`がPATHにない場合は、使用するシェルの設定へ追加します。bash／zshでは次を現在の端末で実行できます。永続化する場合は自身のシェルの起動設定へ記載してください。インストーラーは起動設定を編集しません。

```sh
export PATH="$HOME/.local/bin:$PATH"
```

PATHを確認したら、`agent --help`で起動を確認します。

別の`agent`ファイル・リンク、PATH上の別コマンド、配置ルート自体やその内部を転送するリンクは強制指定でも拒否します。上位ディレクトリのリンク（macOSの`/tmp`など）は実体へ解決します。aliasやfunctionとの衝突は検出できないため、起動先が違う場合は`type agent`で確認してください。

`development.json`は各環境で管理します。Windowsのドライブ文字やUNCパスをLinuxへそのまま引き継がず、Linux側で参照できるcheckoutやマウント先を指定してください。外部CLIを呼ぶ機能には、その環境内のCLIも必要です。

### macOSのターミナルから使う

macOSも共通のNode.jsインストーラーで導入します。`sh install-agent.mjs`ではなく、上記の`node scripts/install-agent.mjs`を実行してください。インストール後の`agent`は、先頭の`#!/usr/bin/env node`によってNode.jsで起動します。zsh／bash用の別実装はありません。

zshでPATHを永続化する場合は、`~/.zshrc`（`ZDOTDIR`を設定している場合はそのディレクトリの`.zshrc`）に、未設定の場合だけ次の行を追加します。

```sh
export PATH="$HOME/.local/bin:$PATH"
```

新しいターミナルを開き、起動先とヘルプを確認します。

```sh
command -v node
command -v agent
agent --help
```

Node.jsの配置先は固定していません。Apple Silicon／Intelとも、[対応するNode.js](#配置とインストール)をPATHから使用します。ただし、両アーキテクチャでの実測は未実施です。更新時も同じインストーラーを再実行します。

### OSをまたぐMarketplaceの利用

新しい配布物は`sha256-tree-v2:`形式で、相対パス・ファイル種別・内容・相対リンク先を検証します。名前の順序はUTF-8バイト順に固定し、OSやマウント方法で変わる権限値・所有者・時刻は含めません。内容の一致は実行権限の保証ではありません。必要な権限は利用環境で管理し、スクリプトは必要に応じて`node script.mjs`など指定されたインタープリターから起動します。権限だけの変更は同期の対象になりません。

旧`sha256:`形式も従来の権限込みの計算で検証します。既存Marketplaceは元の環境で全体`sync`を実行してからOS間で移動してください。手編集された配布物は移行時も上書きしません。利用側の`agent`も新形式を読める版へ更新します。導入済みSkillの旧管理状態は、`update`時に既存内容の一致を確認して新形式へ移行します。Gitの改行変換などで内容自体が変わった場合は、引き続き不一致になります。

### 検証範囲と実環境での確認

インストーラー、コマンドの起動判定、公開用エクスポート、履歴の読み取り処理を見直すときは、リポジトリのルートで `npm run check:maintenance` を実行します。[GitHub Actionsの保守テスト](../.github/workflows/maintenance.yml)も同じコマンドを使います。対象ファイルに関係するプルリクエストと手動実行で、LinuxではNode.js 24系、WindowsとmacOSでは26系の最新安定版を使います。実際のホーム設定の公開、認証を伴う操作、公式Codex CLIの互換性試験は実行しません。

[起動テスト](../scripts/cli-entrypoints.test.mjs)では通常のパスとリンク経由のパスで出力と終了コードを照合し、モジュールを読み込むだけではコマンドが起動しないことを確認します。[履歴の互換性テスト](../scripts/inspect-codex-session-compatibility.test.mjs)では非圧縮と圧縮の履歴が混在する場合を扱います。24系では非圧縮分を読み取って圧縮分を未対応と報告すること、26系の最新安定版では圧縮分を読み取れることと破損を検出できることを確認します。

CLI全体の検証には次を使います。集約チェックの入口と公開前のエクスポート検査は、[リポジトリの開発と検証](maintenance/README.md)を参照してください。

```sh
npm run check:agent-dev
```

Windowsでは共通テストとPowerShellインストーラーテストを実行します。Linux／macOSでは実行権限、リンク経由の起動、リンク先の保護、上位ディレクトリの別名を経由した再インストールも確認します。macOSではさらに`/bin/zsh`からPATH経由の起動を検証します。対象外のOSでは各テストをスキップします。共通テストだけの入口は`npm run check:agent-dev:common`です。

この対応はWindows環境で実装しました。Ubuntu（WSL2）およびmacOSでの実測は未実施です。実環境では、まず上記テストを実行し、導入、`agent --help`、再インストールを確認してください。Skillのcheck/syncやMarketplace操作は試験用のソースと配布先で確認し、Codexへのplugin syncは実際のインストール操作として別途確認します。特定ディストリビューションのパッケージ管理には依存しませんが、他のLinuxで実測済みとは扱いません。

`check:agent-dev:common`にはセッションのテストも含まれますが、すべての対応条件を1回の実行で確認できるわけではありません。変更に関係する試験を次の条件で実行し、pass・fail・skipを分けて確認してください。スキップや未実施の試験は合格に含めません。

- **非圧縮回帰**：Node.js 24系で通常のチェックを実行します。この版での成功を圧縮経路の検証へ読み替えません。
- **圧縮回帰**：[圧縮の対応条件](agent-codex.md#圧縮履歴の対応範囲)を満たすNode.js 26.10.0以上の安定版でも`npm run check:agent-dev:common`を実行します。圧縮対応Nodeでなければreader・exportなどの圧縮試験はスキップされます。OS別の追加受入は[圧縮計画の実施方法](plans/ai-dotfiles-compressed-session-plan.md#残る受入試験の実施方法)を参照してください。
- **公式CLI互換**：Windowsで対応する公式CLIを用意し、`AGENT_TEST_CODEX_COMPAT=1`を明示して実行します。通常はスキップされ、一部は圧縮対応Nodeも必要です。[対応版の追加・互換試験](plans/ai-dotfiles-session-preservation-plan.md#cli対応版の追加)に従い、使い捨てhomeで確認します。
- **大容量境界**：`AGENT_TEST_LARGE_ROLLOUT=1`を明示した任意試験です。[必要な一時領域と実行手順](plans/ai-dotfiles-compressed-session-plan.md#残る受入試験の実施方法)を確認してください。容量不足によるスキップも未検証です。

Git書込ACLツールを変更した場合は、WindowsのPowerShell 7で次も実行します。これは`npm run check`と`npm run check:agent-dev`には含まれません。メモリ上のACLと使い捨てfixtureを検査し、実ファイルのACLは変更しません。

```powershell
pwsh -NoProfile -File scripts/test-manage-git-write-acl.ps1
```

CLIが実行する共通managerは、`~/.agents/skills/`の発見リンクから読み込みません。直接リンクを一時的に外してプラグイン統合を確認する場合もCLI自身の依存が失われず、インストール済みCLIとmanagerの版もそろいます。スキルに同梱したスクリプトは、単独利用とプラグイン側の正本として引き続き保持します。

インストーラーはファイルごとの所有マーカーを検査します。`@ai-dotfiles`マーカーはCLIとスキルリンク管理など、このリポジトリ固有のファイルだけに使います。汎用のプラグイン管理、検証、配布用コピーの作成、参照型カタログの編集に使うスクリプトとスキーマは`@plugin-creator-agent-plugins`のマーカーを保持し、他のプラグインリポジトリへ生成したrunnerへ`ai-dotfiles`固有の所有情報を持ち込みません。以前インストールしたランタイムに限り、更新時の移行判定で旧`@ai-dotfiles`マーカーも受け付けます。

マシン固有のリポジトリやUNCパスを含む設定は、`~/.agents/ai-dotfiles/development.json`に置きます。開発設定と`state/`はGitと公開用エクスポートから除外します。`skill-links.json`はこのリポジトリ内を参照する宣言だけを書き出し、公開するschemaの正本は`tools/agent/development.schema.json`に置きます。

### ローカル設定と状態

`ai-dotfiles/`直下に人が管理する設定とschema、`state/`にCLIが更新する状態、`runtime/`に実装と内部ツールを置きます。`skill-links.json`もこのリポジトリが所有する設定として同じ場所にまとめます。スキル本体の配置先`~/.agents/skills/`は変更しません。Windowsの起動入口は`~/.agents/scripts/agent.cmd`、Linux／macOSは`~/.local/bin/agent`に残し、どちらも`runtime/agent.mjs`を実行します。

インストーラーはランタイムとスキーマのほかに[更新記録と必要なバックアップ](#更新前の確認とローカル変更の保全)を作成します。利用者の設定や他のコマンドの管理状態は移動しません。旧配置を使っている環境のデータ移動は、ほかの`agent`操作を止めて個別に行います。受け入れ済みリビジョンを捨てて初回扱いにすると共有側の変更を見逃す可能性があるため、設定だけでなく記録も保持してください。

`AGENT_DEV_CONFIG`で設定先を指定する場合、受け入れ記録はその設定に隣接する`state/marketplaces/`を使います。Skillの導入状態は設定ファイル別ではなく、ユーザーの`~/.agents/ai-dotfiles/state/`で共有します。

### 初回設定と更新

初回設定と更新には、対話式の`configure`を使えます。`setup`は同じ操作の別名です。どちらもローカル設定を保存するだけで、Marketplaceの同期やプラグインのインストールは始めません。

```powershell
agent dev marketplace configure
```

`marketplace`は長いため、すべての`agent marketplace ...`と`agent dev marketplace ...`で`mp`を短縮形として使えます。正式なコマンド名とドキュメント上の基本表記は`marketplace`のままです。例えば、`agent dev mp sync`と`agent mp skill list`は、それぞれ`agent dev marketplace sync`と`agent marketplace skill list`と同じです。

`dev`は省略しません。`dev`配下は開発ソースからローカル統合先や共有配布物を更新する操作、`agent marketplace ...`配下は配布済みSkillを利用する操作です。この境界をコマンド上に残すことで、将来のSkill・プラグイン利用コマンドとの衝突や、同期先の取り違えを避けます。

Marketplaceが一つなら自動選択し、複数なら最初に今回の作業対象を選びます。選択は対話セッション内だけで保持し、メニューから切り替えられます。主メニューは9項目にまとめられ、数字と表示された短縮文字を使えます。プラグインと単体Skillの割り当て、ローカルソース対象の管理、削除は種類を選ぶサブメニューへまとめています。プラグインの管理方式、version方針、Skillの取得元は、内部値を直接入力させず、実際の効果を説明する番号付きの選択肢から選びます。

「Connect existing Marketplace」では、NASのUNCパスまたは手元に用意済みのMarketplace checkoutを指定します。`agent dev`で生成したMarketplaceなら、共有側の名前、表示名、プラグインとSkillの一覧を検証し、ローカルには接続情報だけを保存します。他の開発者が管理するソースをローカル開発対象として登録したり、配布用コピーをソースとして取り込んだりしません。従来の単体組み立て設定の場合は、記録された外部ソースをローカル対象として取り込みます。ただし、プラグインのCodexへの誤インストールを避けるため、取り込んだ`direct`対象の`plugin sync`は明示的に有効化するまで停止します。

この接続はファイルの複製ではないため、`clone`とは呼びません。NASは共有パスを直接参照し、Git版は通常のGit手順でcloneした後、そのcheckoutパスへ接続します。プラグイン開発対象の追加時には、リポジトリ所有の開発設定を使う`repository-managed`か、ポータブルなプラグインルートを直接使う`direct`を選びます。削除前には確認し、Marketplaceへ割り当てられているプラグイン開発対象の削除は拒否します。

プラグインの登録・編集では、最初に**ローカルのリポジトリルート**を入力します。たとえば`C:/projects/example-repo`または`~/projects/example-repo`です。`direct`を選んだ後のプラグインディレクトリは、そのルートからの**相対パス**で、たとえば`plugins/example-plugin`と入力します。リポジトリ直下がプラグインルートなら`.`を使います。この欄では絶対パスやリポジトリ外へ出るパスを受け付けず、同じ欄で再入力を求めます。リポジトリ管理方式の設定ファイルとrunnerも、リポジトリからの相対パスで指定します。

単体Skillのリポジトリソースも、ローカルのリポジトリルートと相対パスを分けて入力します。たとえば前者を`~/projects/example-repo`、後者を`skills/example-skill`とし、リポジトリ直下に`SKILL.md`がある場合は`.`を使います。Marketplaceの保存先はNASの共有フォルダーやローカルcheckoutのファイルシステム上のパスです。Git URLは入力せず、Gitでcloneした後のローカルパスを指定します。これらの欄ではパス形式の誤りを同じ欄で再入力できます。

Marketplaceへ割り当てるプラグインのカテゴリは、`Developer tools`や`Productivity`などの自由な表示ラベルです。パッケージ名や固定された選択肢ではありません。既存値を編集する欄では、Enterで維持される現在値も表示し、ホーム以下の絶対パスは`~`、ホーム外は`[external]/...`で省略します。

サブメニューでは`b`で主メニューへ戻れます。名前やパスなどの入力途中では`:back`を入力すると、その操作で入力済みの変更だけを破棄して直前のメニューへ戻ります。各操作は完了するまでセッション内設定へ反映されません。入力値や接続先の検証に失敗した場合も、その操作だけを破棄してメニューへ戻ります。最後に`s`を選ぶまでファイルは更新されず、`q`ならセッション全体の変更を破棄します。既存Marketplaceを直接扱う場合は、ローカル対象名も指定できます。

保存時には開始時の設定内容をバイト単位で再比較します。初回は、開始時にファイルがなかったことを比較条件にします。対話中に別の操作が設定を更新・作成・削除した場合は上書きせず、入力済みの下書きをメニュー内に残します。編集欄で下書きを確認し、必要な変更を控えてから`q`で終了し、最新設定で開き直してください。`configure`と`check --interactive`の保存は、設定ファイルに隣接する`development.json.lock`ディレクトリで直列化します。設定先を変更した場合は、そのファイル名に`.lock`を付けた場所です。対話中ずっとロックする方式ではなく、ロックに従わないエディターとの同時保存を完全に防ぐものでもありません。残ったロックは、ほかの保存処理がないことを確認してから処理します。

追加・編集・削除の完了表示にも、未保存の設定であることと`s`で保存することを示します。`agent dev skill link`の専用メニューでは、確認した変更をその場で保存するため、終了時の`q`で取り消されません。

```powershell
agent dev marketplace configure team
```

```json
{
  "$schema": "./development.schema.json",
  "schemaVersion": 2,
  "skills": {
    "my-skill": {
      "repository": "~/git/example/my-skill-project",
      "skillRoot": "skills/my-skill",
      "sourceUrl": "https://github.com/example/my-skill-project"
    },
    "skill-cleaner-cache": {
      "installedSkill": "skill-cleaner",
      "sourceUrl": "https://github.com/steipete/agent-scripts"
    }
  },
  "plugins": {
    "my-plugin": {
      "repository": "~/git/example/my-plugin-project",
      "developmentConfig": ".agents/plugin-development/my-plugin.json"
    },
    "direct-plugin": {
      "repository": "~/git/example/portable-plugin-project",
      "pluginRoot": "plugins/direct-plugin",
      "versionPolicy": "keep"
    }
  },
  "marketplaces": {
    "team": {
      "root": "\\\\server\\share\\agents\\marketplace",
      "name": "team-plugins",
      "displayName": "Team Plugins",
      "mode": "authoritative",
      "plugins": [
        {
          "target": "my-plugin",
          "category": "Developer tools"
        },
        {
          "target": "direct-plugin",
          "category": "Productivity"
        }
      ],
      "skills": [
        { "target": "my-skill" },
        { "target": "skill-cleaner-cache" }
      ]
    }
  }
}
```

`skills.<name>`は、通常は`repository`とリポジトリ相対の`skillRoot`で開発元を指定します。この経路では`~/.agents/skills`を参照しません。他者から導入したSkillを自分の別マシンでも再利用するため保存する場合だけ、`installedSkill`で`~/.agents/skills/<name>`を明示的に選びます。これは編集用の正本ではなく、Marketplaceへ保存するスナップショットです。CLIは`~/.agents/skills`全体を走査・公開しません。

`sourceUrl`は任意の来歴情報です。公開リポジトリがある場合はHTTPまたはHTTPS URLを記録でき、URLのない社内Skillでは省略できます。`configure`から後で追加、変更、削除できます。導入済みSkillのfrontmatterに`metadata.github-repo`があれば、対話ではそのURLを初期候補として示します。URLは取得や更新を自動化する権限ではなく、配布物の由来を確認するためのメモです。共有カタログへ出るため、認証情報、クエリ文字列、フラグメントを含むURLは拒否します。

`plugins.<name>.repository`はプラグインを所有するリポジトリです。各対象には、`developmentConfig`または`pluginRoot`のどちらか一方を指定します。対話上は前者を`repository-managed`、後者を`direct`と呼びます。

- `repository-managed`では、`developmentConfig`からプラグインルート、version方針、Node.js要件、リポジトリ固有チェック、必要ならローカルMarketplaceを解決します。既定では`<repository>/scripts/local-plugin.mjs`を呼び、別の配置を採用したリポジトリだけ相対パスの`runner`を指定します。自己完結したrunnerと設定を保持するため、CIや`agent`を導入していない環境でも同じ契約を実行できます。
- `direct`では、`pluginRoot`を共通の`manage-local-agent-plugin.mjs`へ渡します。`plugin check`はポータブルパッケージだけを読み取り専用で検証し、リポジトリ固有テストを推論しません。`plugin sync`を許可するには、このローカル設定へ`versionPolicy`の`bump`または`keep`を明示する必要があります。インストール時には、ソースのプラグインルートを指すローカルMarketplaceも共通managerから発見できなければなりません。共有Marketplaceの配布用コピーは開発ソースとして使いません。

`direct`の`versionPolicy`はversion挙動だけでなく、このPCからCodexへのインストールを許可したという明示にもなります。省略した対象でも、`plugin check`とMarketplaceの`check/sync`は使えますが、`plugin sync`は停止します。従来形式のMarketplaceから取り込んだ対象には自動設定されません。

`marketplaces.<name>.root`は共有Marketplaceのルートです。ローカルディレクトリ、Git checkout、アクセス可能なUNCパスを指定できます。`name`と`displayName`は生成するMarketplaceカタログの識別名と表示名です。`mode`が`authoritative`なら`plugins`と`skills`はMarketplace全体の正本、`contributor`ならそのPCから更新する割り当てだけ、`consumer`なら閲覧とSkillの導入だけです。既存の管理済みMarketplaceへ接続すると、安全側の`consumer`になります。

試行版の共有先で`.agents/plugin-marketplace-development/`を使っている場合、新しいCLIは旧ディレクトリを黙って無視せず停止します。同期が実行中でないことを確認し、ディレクトリ全体を`.agents/marketplace-development/`へ一度だけ改名してください。新旧の両方を残してはいけません。

運用形態は、`configure`の「Change Marketplace management mode」から後で切り替えられます。対話では、1台のPCが全体を管理する`authoritative`、複数の担当者が選択したプラグインまたはSkillだけを更新する`contributor`、共有先を書き換えない`consumer`を選びます。

`configure`で`authoritative`から`contributor`または`consumer`へ切り替える前には、全体`check`と同じ検査を実行します。他の担当者の更新で差分が生じている場合は、`agent dev marketplace check --interactive`から共有側の内容を確認して切り替えます。この経路では、差分を消すための全体同期を要求しません。`contributor`では対象指定なしの`check/sync`がローカルに割り当てた項目を順に部分処理し、割り当てていない共有項目を保持します。`consumer`では開発用の`check/sync`自体が無効です。

`contributor`または`consumer`から`authoritative`へ切り替える場合、CLIは共有Marketplaceに存在するすべてのプラグイン名とSkill名が、ローカルの割り当てから解決できるか検査します。一つでもソースが手元になければ切り替えを拒否します。全件がそろった場合だけ、ローカルの割り当てを完全な正本にすることを確認して切り替えます。`consumer`から`contributor`への変更も、共有先へ部分更新できる権限拡大として明示的に確認します。

`plugins[].target`と`skills[].target`は、上位に登録したローカル対象を参照します。同じソースパスをMarketplaceごとに重複させず、一つの対象を複数Marketplaceへ割り当てられます。

standalone形式のMarketplaceを接続するときは、親ディレクトリの別名や相対パスを正規化し、同じ実体のソースを照合します。Skillの既存対象を再利用するのは`sourceUrl`の有無と値も一致する場合だけです。来歴が異なる場合は別の対象名を追加し、他のMarketplaceが参照する既存対象を変更しません。無関係な未接続リポジトリの本文は検証せず、取り込む定義全体を再現できた場合だけ対象を追加します。同じソースに複数の再利用候補がある場合は、接続前に対象名の整理を求めます。

`development.json`はschema v2だけを受け付けます。試行段階のschema v1を自動変換する互換コードは持ちません。旧ファイルが残っている場合は別名で退避し、`configure`でv2を作り直してください。既存Marketplaceの構成を引き継ぐ場合は、退避したローカル設定を参照しながら「Connect existing Marketplace」を使います。

`agent.cmd`は、自身の配置先を基準に`../ai-dotfiles/runtime/agent.mjs`をNode.jsで実行するだけで、開発処理を重複実装しません。端末固有の設定とインストール済みコピーをリポジトリの正本に戻さないことで、公開可能なコードとローカル環境の境界を保ちます。

## 使い方

ローカル開発元へのスキルリンクは、`agent dev skill link`の専用メニューで登録・変更・解除できます。初回登録で`skill-links.json`を作成し、リンク作成は`sync`で行います。これはMarketplaceからのSkill導入や、Marketplaceへ配布するSkill対象の登録とは別の操作です。手順と安全条件は[スキルリンクのガイド](./skill-links.md#コマンドから登録変更解除する)を参照してください。

`agent`、`agent dev`、`agent dev skill`、`agent dev plugin`、`agent dev marketplace`は、それぞれの階層のヘルプを表示します。`help`、`--help`、`-h`でも表示でき、設定ファイルは不要です。誤入力時にはその階層の候補を案内しますが、自動補正して実行することはありません。`agent codex`と`agent dev skill link`は端末では対話メニューを開き、ヘルプを明示した場合はメニューへ入りません。

設定済みの対象名は次のコマンドで確認します。この操作は状態を変更しません。

```powershell
agent dev status
```

スキルリンクの検査には `agent dev skill check`、不足するリンクの作成には `agent dev skill sync` を使います。

### 開発中のプラグインを検証する

プラグインの正本を検証します。`repository-managed`ではリポジトリ固有の契約も実行し、`direct`ではポータブルパッケージだけを検証します。`check`はインストールやversionを変更しません。対象が複数ある場合は名前を指定します。

```powershell
agent dev plugin check my-plugin
```

ローカルMarketplaceからCodexへプラグインをインストールまたは更新します。

```powershell
agent dev plugin sync my-plugin
```

`plugin sync`は、`repository-managed`と`direct`のどちらでも、同じプラグインに含まれるスキル名が`~/.agents/skills/`に存在すると停止します。同名スキルの直接リンクとインストール済みプラグインを同時に有効化せず、日常のスキル開発とプラグイン統合確認を切り替えてください。CLIはリンクを自動削除しません。Marketplaceの`check/sync`はインストール操作ではないため、この競合検査の対象外です。

### 共有する範囲を指定する

共有先の **`check` は検査、`sync` は書き込み**です。まず `agent dev status` でローカルの対象名を確認します。次の例では `team` が共有先です。同じ行の左のコマンドで差分を調べ、意図した変更だけを反映するときに右のコマンドを使います。

| 対象 | 差分を調べる | 共有先に反映する |
| --- | --- | --- |
| 管理モードに応じた範囲 | `agent dev marketplace check team` | `agent dev marketplace sync team` |
| プラグイン1件 | `agent dev marketplace check team --plugin my-plugin` | `agent dev marketplace sync team --plugin my-plugin` |
| 単体スキル1件 | `agent dev marketplace check team --skill my-skill` | `agent dev marketplace sync team --skill my-skill` |

反映後は同じ範囲で `check` を再実行します。利用者向けの `consumer` モードでは、開発用の検査・同期を実行できません。

Marketplaceが一つだけなら名前を省略できます。複数ある場合はMarketplace名を指定します。`authoritative`の対象指定なしの`check/sync`はMarketplace全体を処理します。`contributor`ではローカルに割り当てたプラグインとSkillを順に部分処理するため、毎回`--plugin`や`--skill`を指定する必要はありません。割り当てていない項目は保持されます。途中で失敗すると残りを停止し、完了済みの処理は巻き戻しません。

状態表示は次の読み取り専用コマンドで行います。

```powershell
agent dev skill status
agent dev plugin status my-plugin
agent dev marketplace status team
```

### 共有先とローカルの登録が異なるとき

全体同期では、共有設定、配布state、カタログの内容を前回受け入れた版と比較し、変更があれば停止します。初回だけは、共有側とローカルの登録内容が一致すれば別途承認せずに同期し、成功後にリビジョンを記録します。登録内容が異なる場合は、次の対話操作で確認します。ソース本文やGitの版が最新であることを保証する判定ではありません。

受け入れ記録は、`development.json`に隣接する`state/marketplaces/`へ保存します。ファイル名はMarketplace名とルートパスのSHA-256識別子を組み合わせ、中に`marketplace`、`rootId`、`revision`、`acceptedAt`を保持します。日付別の履歴ではなく最新の基準を1件保持し、Marketplace名を変更しても接続先の識別子で照合します。`acceptedAt`はこのPCが受け入れた日時であり、共有側の更新日時や更新者ではありません。`status`と通常の`check`は記録を更新しません。

```powershell
agent dev marketplace check team --interactive
```

共有項目を表示した後、共有の割り当てをローカル設定へ取り込むか、担当するローカル項目を選んで`contributor`へ切り替えるかを選びます。取り込みには全項目のソースをローカル対象として登録しておく必要があります。ソース本文やGit checkoutは更新されないため、取り込み後の全体同期前にはソースの更新状況を確認してください。確認中に共有側またはローカル設定が変わった場合は保存せず停止します。

通常の`check`は入力待ちや設定変更を行わず、対象・確認範囲・共有リビジョン・内部ツールの診断・結果・次の操作を標準出力の一つのレポートにまとめます。個人のホームディレクトリと共有ルートは表示用の記号に置き換えます。レポートには対象名・相対パス・エラーコードなどが残るため、共有前に内容を確認してください。

結果は`IN SYNC`（表示された範囲が一致）、`NOT VERIFIED`（差分または検証エラーあり）、`UNABLE TO CHECK`（読み取りや検査を実行できない）、`NOTHING TO CHECK`（担当項目なし）です。差分や確認不能では非ゼロで終了します。アクセス拒否を「ファイルがない」「一致している」と扱いません。`contributor`または項目指定時は未確認の共有項目があることを明示します。

末尾の案内も結果に合わせます。一致していれば確認した範囲の同期は不要と表示し、差分があれば変更の意図と検証結果を確認した後に使う、同じ対象範囲の`sync`コマンドを示します。検査できなかった場合は、設定やアクセスなどの問題を解消して`check`を再実行するよう案内します。

`--interactive`を付けると、診断レポートの後に設定調整へ進みます。共有設定を読めない場合は対話へ進みません。設定調整はMarketplace単位なので、`--plugin`や`--skill`との併用はできません。旧`reconcile`は`check --interactive`の互換用別名として利用できます。

モードはPCごとのローカル設定で、自動的には切り替わりません。担当者を共有する仕組みもないため、複数人が同じ項目をローカルに割り当てた場合は双方が更新できます。`contributor`への切替では、自分が担当する項目だけを選びます。CLIが所有する対話・エラー文は英語です。外部コマンドやOSの診断は元の言語とエラーコードを残し、既知の個人パスや共有ルートは表示用の記号へ置き換えます。

### 一部の項目だけを更新するとき

[対象の指定](#共有する範囲を指定する)には `development.json` のローカル対象名を使います。Marketplaceが1つなら、たとえば `agent dev marketplace sync --plugin my-plugin` のように共有先の名前を省略できます。

`--plugin` または `--skill` を付けると、ほかの項目を保持したまま、選んだ対象だけを検査・同期します。複数の開発者が同じ共有先を使う場合、各自の設定には担当する項目だけを登録できます。全体の確認には、すべてのソースを管理する担当者が `authoritative` モードで項目を指定せずに `check` を実行します。

単体スキルの共有先には`skills/<name>/`と`.agents/skills/catalog.json`が生成されます。Skillカタログには内容digestと、設定されている場合だけ`sourceUrl`が入ります。開発マシンのリポジトリパスや`~/.agents/skills`の実パスは保存しません。

### 中断した同期を再開するとき

`agent dev marketplace sync` は、共有先の `.agents/marketplace-development/agent-dev-sync.lock` で同時書き込みを防ぎます。`owner.json` にはホスト名、プロセスID、開始時刻、識別子が記録され、共有先を読める人にも見えます。組み立てスクリプトを直接実行する処理には、このロックが効きません。

1. ほかのPC、旧版のCLI、子プロセス、組み立てスクリプトも含め、書き込みがすべて止まったことを確認します。経過時間や1つのプロセスの終了だけでは判断できません。
2. [中断時に反映された内容](marketplace/agent-marketplace-distribution.md#手編集と削除に注意する)を確認し、同じ範囲の同期をやり直してよい場合に限り、対話端末で元の `sync` を実行します。ロックの解除と再試行の確認は既定で「いいえ」です。非対話実行では残ったロックを解除しません。
3. 同じホストで記録されたプロセスが実行中か、状態を確認できない場合は解除できません。確認中にロックが変わった場合も停止します。`agent-dev-sync.lock.guard` が残り続ける場合や、所有情報が壊れている場合は、状態を保ったまま原因を調べます。

### 共有先への書き込みと管理情報

明示したMarketplaceルートは実体へ解決して使うため、最上位ルートの別名は利用できます。その下の`plugins/`、`skills/`、`.agents/`やstate・lock・参照ファイルを転送するリンクは拒否します。lock取得前と取得後、書き込み・後始末の直前に境界を検査します。既存redirectの防止であり、悪意ある同時差し替えやNASの電源断に対する保証ではありません。

共有側のソースを含まない管理参照は、配布用コピーとカタログの同期に成功した後で更新します。組み立て処理が失敗した場合、管理参照を先行させず、失敗前の状態を維持します。

`marketplace sync`は、`development.json`の参照から実行時だけ組み立て定義を生成します。共有先の`.agents/marketplace-development/config.json`には、プラグイン名とカテゴリー、Skill名と任意の来歴URLを含む参照情報を生成しますが、開発マシンの絶対パスは書きません。このファイルには管理markerとdigestがあり、手編集を検出した場合は上書きせず停止します。構成変更は`configure`または`development.json`へ行います。

通常の`check`は読み取り専用です。`marketplace check --interactive`では、検査後の確認を経てローカル設定と受け入れ記録を変更できますが、同期は行いません。`sync`は、リンク作成、プラグインのインストールまたは更新、共有Marketplaceの生成物更新を行います。`agent`や`agent dev`、`marketplace configure`だけでは同期を開始しません。初回の`marketplace sync`は不足している管理ディレクトリや生成物を作成しますが、対象を自動探索せず、信頼するリポジトリと配布先は設定ファイルへ明示します。

既存の組み立てスクリプト用`config.json`が、`development.json`から解決したMarketplace名、表示名、プラグイン／Skillソース、カテゴリー、来歴URLと完全に一致する場合、最初の`sync`でソースパスを含まない管理形式へ移行できます。一致しない管理外設定や、手編集された管理形式は自動的に引き継いだり置換したりしません。

## 別マシンで単体Skillを利用する

[CLIの導入](cli/README.md)後、`agent dev marketplace configure` の「Connect existing Marketplace」で共有先のパスを登録し、設定を保存します。`agent dev` で配布したカタログを利用するだけなら、`consumer` モードのままで使えます。

まず一覧を確認します。接続先が複数ある場合は `agent marketplace skill list team` のように、ローカルの対象名を末尾に付けます。

```sh
agent marketplace skill list
```

一覧にある `my-skill` を初めて導入する場合は、次のコマンドを使います。接続先が複数ある場合は `agent marketplace skill install my-skill team` のように対象名も指定します。

```sh
agent marketplace skill install my-skill
```

- **更新する**には `agent marketplace skill update my-skill` を使います。通常は導入時に記録した接続先を使います。
- **手元のコピーを削除する**場合だけ `agent marketplace skill remove my-skill` を使います。接続先の指定は不要です。

### 導入済みコピーの保護と復旧

`agent marketplace list`は`agent marketplace skill list`の短縮形です。一覧表示はカタログだけを読み、配布用コピーの内容検証は行いません。`install`と`update`は選択したSkillについてカタログのdigestと共有先のコピーを照合してから導入し、管理外の同名Skillや導入後にローカル変更されたSkillを上書きしません。Skill内のシンボリックリンクは相対リンクに限り、Skillルート内へ解決できないリンク、壊れたリンク、絶対リンクを拒否します。`remove`も、このCLIが導入し、内容が導入時のdigestと一致するSkillだけを削除します。管理状態は`~/.agents/ai-dotfiles/state/skill-installations.json`へ置き、導入済みSkillディレクトリには書き込みません。状態を変更する操作は`~/.agents/ai-dotfiles/state/skill-installations.lock`で直列化し、一覧表示はロックせず読み取りだけを行います。異常終了後にロックが残った場合は、ほかの導入・更新・削除が動いていないことを確認してから、そのディレクトリだけを削除します。

Skillの変更操作では、選択されたhomeの実体を境界にして、`.agents/skills`と管理state・lockの祖先および操作対象の転送リンクを拒否します。個別の開発用リンクはコピー導入先として置換しません。home自体の別名は解決できますが、配下の管理領域を別の場所へリンクして暗黙に導入先を変えることはできません。

通常のstate保存失敗ではSkillの変更を戻します。stateの最終renameが成功した後のバックアップ・一時ファイル・lockの後始末失敗は警告に分け、確定したSkillとstateを保持します。警告に示す残存物は、実行中の処理と現在の内容・stateを確認してから処理してください。複数ファイルをまとめたクラッシュ耐性のあるトランザクションではなく、強制終了やロールバック自体の失敗は別途復旧が必要です。

プラグインについて同じキャッシュ機能は重複実装しません。Codexへ登録したMarketplace、利用可能なプラグイン、インストール済みコピーはCodexアプリとCLIが管理するためです。`agent`は共有用プラグインを組み立てますが、利用者側のプラグイン導入にはCodexのMarketplace機能を使います。

## GitHub参照型の一覧を管理する

`agent dev marketplace catalog`は、GitHubの別リポジトリにあるプラグインを一覧に登録する機能です。個人・組織のどちらの所有者名も扱えます。公開・非公開はGitHub側の権限で決まり、このコマンドはネットワークアクセスや認証を行いません。非公開リポジトリを参照しても、一覧を公開すればその名前やURLは公開されるため、配布先には注意してください。

一覧ファイルが唯一の原本です。既存の`development.json`への登録や、プラグイン本体のcloneは不要です。操作するルートは先に用意します。`--format codex`では`.agents/plugins/marketplace.json`、`--format claude`では`.claude-plugin/marketplace.json`を扱い、片方の操作で他方は変えません。以下の`example-org`は架空の例です。

```sh
mkdir agent-plugin-marketplace
agent dev marketplace catalog --help
agent dev marketplace catalog init ./agent-plugin-marketplace --format codex --name team-plugins
agent dev marketplace catalog add ./agent-plugin-marketplace example-plugin --format codex --repo example-org/example-plugin --ref main --dry-run
```

プレビューで参照先を確認し、登録する場合は次のように保存して検査します。

```sh
agent dev marketplace catalog add ./agent-plugin-marketplace example-plugin --format codex --repo example-org/example-plugin --ref main
agent dev marketplace catalog list ./agent-plugin-marketplace --format codex
agent dev marketplace catalog check ./agent-plugin-marketplace --format codex
```

変更系は確認してから保存します。非対話の処理では、許可された変更に限り`--yes`を指定します。`--dry-run`は変更案を表示するだけです。`dev mp`は既存の`dev marketplace`の短縮形として使えます。

### 登録と更新と削除の違い

- `add`は一覧への登録です。同名・同一設定なら変更せず、同名で異なる設定がある場合は`update`で変更を指定します。
- `update`は、参照するリポジトリ、パス、ブランチや固定SHAなどの指定項目だけを変更します。本体のコード、版番号、導入済みプラグインは変更しません。
- `remove`は名前が一意に決まる一覧項目の削除です。更新に対応していない参照形式も、不要な項目として削除できます。安全に表示できない参照内容はプレビューに出しません。本体のリポジトリや、サービス側に取り込まれたコピーは削除しません。
- `check`は構造と対応する参照構文の検査です。参照先の実在、アクセス権限、プラグインの動作や安全性の保証ではありません。

```sh
agent dev marketplace catalog update ./agent-plugin-marketplace example-plugin --format codex --ref stable --dry-run
agent dev marketplace catalog remove ./agent-plugin-marketplace example-plugin --format codex --dry-run
```

新しい参照は`--ref`によるブランチ・タグ追従か、`--sha`による40桁のコミット固定を選びます。固定SHAは本体が更新されても自動で新しいSHAに書き換わりません。その他のオプションと形式固有の必須項目は、各操作の`--help`で確認してください。

Codex形式の新規項目には、`AVAILABLE`／`ON_INSTALL`の方針と、既定の`Productivity`カテゴリを記録します。`--category "Developer tools"`などで分類を指定できます。カテゴリは参照元の分類を上書きする場合があるため、用途に合う値を選んでください。既存項目の方針は自動変更せず、ChatGPTワークスペースの権限設定も別に管理します。

一覧名とプラグイン名の規則は形式ごとに異なります。既知の予約名では新しい一覧を作成しません。既存の予約名は、配布元による例外を確認できないという警告付きで扱います。途中で使い方を確認する場合は、引数の後ろにも`--help`を付けられます。値が`--`で始まる場合は`--name=--example`のような形式を使い、`-`で始まる位置引数は、すべてのオプションを指定した後の`--`に続けます。

### GitHubへの反映とホスト側の同期

コマンドが変更するのはローカルの一覧だけです。差分を確認し、通常のGit操作でコミット・push・PR・レビューを行います。直接pushするかPRを使うかはリポジトリの運用に従い、履歴を書き換えるforce pushを要求しません。

ChatGPTのワークスペースでは、公開された一覧を管理画面から取り込み、ホスト側の日次同期や`Sync now`で更新を要求します。一覧を変更せず本体だけ更新した場合の検知は、実際のホストで別に確認してください。ローカルの`check`成功だけでは、自動反映を確認したことにはなりません。

Claude用とCodex用はそれぞれネイティブ形式として検証しますが、相互変換・完全互換や全機能の動作は保証しません。Claudeの組織配布とClaude Codeへの直接登録には公開範囲などの条件差があります。[OpenAIの取り込みと同期](https://learn.chatgpt.com/docs/enterprise/plugin-management)、[Claudeのカタログ仕様](https://code.claude.com/docs/en/plugins/marketplace-reference)、[Claudeの組織配布](https://support.claude.com/en/articles/13837433-manage-plugins-for-your-organization)を利用先に合わせて確認します。

### 既存一覧と失敗時の扱い

コピー配布ツールが管理する一覧には書き込めません。自動移行や生成ファイルの強制上書きは行いません。通常の既存一覧では、変更していない項目やメタデータを保持し、意味を保持できない参照変更は拒否します。変更時にはJSONの整形が変わることがありますが、変更なしの場合は書き直しません。

確認後に他の操作で原本が変わった場合は、再確認してからやり直します。ロックが残っていても時間だけを根拠に削除せず、他の操作が終わっているか確認してください。置換処理のエラーでは保存結果が不明なことがあり、保存後に後始末だけが失敗する場合もあります。未保存と決めつけず、実際の一覧を読んでから再試行します。作成した一時ファイルの所有を確認できなかった場合も、勝手に削除せず残存物として報告します。この排他は協調するローカル操作向けで、任意のNASや停電時の耐久性まで保証しません。

## 下位コマンドとの対応

`agent dev`は、次の既存入口を呼び分けます。

| 短いコマンド | 呼び出す入口 |
| --- | --- |
| `skill check` / `skill sync` | `manage-skill-links.mjs check` / `sync` |
| `plugin check` | `repository-managed`ではリポジトリの`local-plugin.mjs validate --config ...`、`direct`では共通managerの`validate <plugin-root>` |
| `plugin sync` | `repository-managed`ではリポジトリの`local-plugin.mjs install --config ...`、`direct`では明示されたversion方針を付けた共通managerの`install <plugin-root>` |
| `marketplace configure` / `marketplace setup` | `~/.agents/ai-dotfiles/development.json`の対話的な作成・更新 |
| `marketplace check` / `marketplace sync` | `development.json`から一時的な組み立て定義を作り、`assemble-agent-marketplace.mjs check` / `sync --config ...`を実行 |
| `agent marketplace skill ...` | 共有先の`.agents/skills/catalog.json`を検証し、`~/.agents/skills`の管理済みコピーを導入・更新・削除 |

各管理スクリプトが持つ検証、安全な更新、version方針、ドリフト検出はそのまま利用します。CLIがそれらの処理を再実装することはありません。

## 関連資料

- [開発中のスキルをユーザースコープへリンクする](skill-links.md)
- [CodexのAgent SkillsとAgent Pluginsの構成と使い分け](skill-development/codex-skills-and-plugins.md)
- [Agent MarketplaceでプラグインとSkillをNASやGitへ配布する](marketplace/agent-marketplace-distribution.md)

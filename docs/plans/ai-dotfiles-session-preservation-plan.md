# Codexセッションの保全・削除に関する改善計画

この文書は、ai-dotfilesのセッションexport・削除を保守する開発者向けに、圧縮対応の調査で見つかった共通課題と作業順をまとめます。現在使えるコマンドは[利用説明](../agent-codex.md)、圧縮固有の設計と受入条件は[圧縮対応計画](ai-dotfiles-compressed-session-plan.md)を参照してください。計画の記述だけで、未実装の検証や削除保護が有効になるわけではありません。

## 後続版への互換性更新計画

2026年10月14日に追加した計画です。履歴schema、権限診断の共通reader、動的ツール定義の保全、候補CLIを本番の版ガードから隔離して試す経路を実装しました。受入状況と残る条件は、この節の末尾に記載します。以下の既存節にある「実装済み」「検証済み」は、各節で明示した版と条件に限ります。

### 目的と判断方針

Codex側の保存容量削減が進んでも、`agent`で履歴を読み、必要な情報を保存し、保存範囲を確認できたセッションだけを削除できる状態を目指します。公表された削減率だけでは変更対象を特定できないため、圧縮、履歴schema、DBの所有関係、公式CLIの起動・削除動作を分けて調べます。デスクトップアプリが書く形式と、削除に使うCLIの版は同一とは仮定しません。

CLI 0.162.1を受入候補として、以下の順で調査・実装・検証しました。候補版を指定した時点では本番の対応版へ追加せず、隔離試験の通過後に追加しています。公開コードの[圧縮処理](https://github.com/openai/codex/blob/rust-v0.162.1/codex-rs/rollout/src/compression.rs)を起点に、対象tagの履歴・DB・起動・削除処理を確認します。後続commitを根拠にするときは、その変更が候補版または対象アプリ版に含まれることを別途確認します。

現在のstrict reader、元のファイルを保存する契約、未知schemaでの削除停止を維持します。エラーを消すために未知のフィールドを一括で許可したり、起動時更新の抑止を省いて対応版だけを増やしたりはしません。Windowsでの保守を先に受け入れ、他OSの削除対応や停電耐性は別の未検証条件として残します。

### 1. 保存・削除範囲を監査する

- 対象版の公式ソースから、rolloutの配置、履歴DB、state DB、メッセージボード、添付membership、削除時の明示的なcleanupと外部キーの連動削除を列挙します。既知テーブル名だけを比較して完了とはしません。
- 新たな永続データが見つかったら、会話の保全に必要な情報か、再生成可能な運用情報かを根拠付きで分類します。必要な情報は所有者・保存形式・照合・削除後確認・再試行まで契約を追加します。未分類の情報が消える対象は削除を止めます。BLOBや参照先パスを、推測で会話本文や実ファイルへ変換しません。
- schemaが同じファイル名のまま変わる場合、未知テーブル、trigger、履歴DBの別版も検討します。保存対象が増える場合は、旧manifestの読み取りと削除承認を分け、coverage policyの追加またはschema更新の必要性を判断します。

完了条件は、対象版の削除で失われる情報と保存物との対応が説明でき、未対応の所有データを含む合成fixtureで削除を停止できることです。受入には、無関係なセッションのデータが残ることも含めます。

#### 0.162.1の確認結果と保全範囲

ソースは`rust-v0.162.1`のcommit `092d3acd6bec3e3a14bdc7e7a2810ab628ab759d`に固定しました。[stateの削除処理](https://github.com/openai/codex/blob/092d3acd6bec3e3a14bdc7e7a2810ab628ab759d/codex-rs/state/src/runtime/threads.rs)、[rollout・履歴DBの削除](https://github.com/openai/codex/blob/092d3acd6bec3e3a14bdc7e7a2810ab628ab759d/codex-rs/thread-store/src/local/delete_thread.rs)、[ボードのcleanupを登録する処理](https://github.com/openai/codex/blob/092d3acd6bec3e3a14bdc7e7a2810ab628ab759d/codex-rs/core/src/thread_manager.rs)を確認しました。

- rolloutと履歴DBの4テーブルは、既存の全物理ファイル・所有ID・継承境界の保全契約を維持します。
- `threads`の選択用metadataと`thread_spawn_edges`はmanifestへ保存します。アプリのカタログ全体や表示状態を復元する契約には広げません。
- `thread_attachments`の連動削除とroot所有ボードのcleanupは、既存の保存・再照合・残存検査で扱います。
- 明示的に削除される`thread_dynamic_tools`を新たに保存対象へ加えました。opaqueなschema文字列と元の整数値を保存し、`thread-dynamic-tools-v1`のcoverageを追加します。未知の列・値型・所有関係では停止します。
- 診断ログと導出されたmemoryは運用データとしてexport対象外です。memoryは[既存の各版を削除する処理](https://github.com/openai/codex/blob/092d3acd6bec3e3a14bdc7e7a2810ab628ab759d/codex-rs/state/src/runtime/memory_versions.rs)も確認しました。queueは待機中入力があれば保護し、goalは未完了なら保護します。完了済みgoalの管理DB全体は保存対象に加えません。履歴内の対応するgoalイベントはrawとして残します。

state DBでは、`threads`からたどれる外部キーと、スレッドやセッションを識別する列を手掛かりに所有テーブルを調べます。未分類の行や未対応のトリガーがあれば変更を止めます。所有関係を別の方法で表す将来の形式までは検出できないため、公式CLIの対応版も制限します。

#### 0.177.3の差分と未対応の範囲

**0.177.3をWindowsのアーカイブ・削除に追加しました。** 版の一致だけで削除を許可しません。一覧、計画、export、保存済み履歴の閲覧は公式CLIを起動せず、実際のファイルとDBの構造を検査します。アーカイブと削除は[公式CLIがサーバーを起動する](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/tui/src/session_archive_commands.rs#L275-L297)ため、操作の対象外にある履歴も起動時に変換されるおそれがあります。オプションの存在を調べるだけでは、変換の抑止が有効か判断できません。

起動に使うCLIと、state DBの適用済み移行の最終番号を組にして検証します。0.159.2と0.160.1は58、0.162.1は59、0.177.3と[0.180.0](#01800の画像保全と対応範囲)は64です。未検証の組み合わせ、移行記録の欠落・失敗、必要なテーブルや列の不一致、対象コマンドのインターフェースの違いがあれば操作を止めます。これは全DDLの同一性の証明ではありません。さらに[公式の削除処理](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/state/src/runtime/threads.rs#L1210-L1258)に合わせて、対象ごとに次の情報を検査します。

- [レビューへのフィードバック](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/state/migrations/0060_guardian_review_feedback.sql)は外部キーの連動削除、[既読情報](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/state/migrations/0061_thread_read_state.sql)は明示的な削除の対象です。どちらも対象の行を`session-state.jsonl`に保存し、バイナリ、NULL、空文字列を区別します。
- [セッション内のID対応表](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/state/migrations/0063_session_model_ids.sql)は外部キーを持たず、[削除時に`session_id`を使います](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/state/src/runtime/model_ids.rs#L207-L213)。この表も同じファイルに保存します。所有者を示す列名に`session_id`を含め、参照テーブルとトリガーも調べます。
- [親に紐づくスレッド](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/state/migrations/0062_threads_attached_parent.sql)は通常の子孫や`history_base`だけでは判断できません。公式実装は[履歴のメタデータで`attached_thread`と`forked_from_id`を組み合わせ](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/rollout/src/rollout_reference_index.rs#L123-L137)、[削除対象外の子が残るか検査します](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/thread-store/src/local/delete_thread.rs#L39-L58)。DBと現在の履歴で親子関係を照合します。親だけの選択で子を巻き込まず、別々に保存・選択した子を先に削除します。情報が不一致なら関係する対象を保護します。両者の直接削除とアーカイブ、同一の連動削除グループでの処理には対応しません。

[合成試験](../../tools/agent/codex/manage-codex-sessions.test.mjs)は、確認後に増えた行、索引外の履歴に残る参照、削除後や再試行時に残った行を検出します。[ボードの初期化](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/message-board/src/local/pool.rs#L22-L90)と[削除処理](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/message-board/src/local/lifecycle.rs#L64-L89)では旧DBに加える項目が異なるため、テンプレート表だけを追加した状態も検証します。[ターンのキャッシュ](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/app-server/src/turn_metadata/worker.rs#L32-L72)は履歴から作られるため、保全対象には含めません。キャッシュや診断ログの完全消去は保証しません。

Windows版の公式CLIを使った[隔離試験](../../tools/agent/codex/session-cli-compatibility.test.mjs)では、自動圧縮・移行が実際に起きる対照条件と、起動設定で抑止した条件を比較しました。6種類の合成履歴をそれぞれplainとZstdで保存し、公式CLIによる移行と表示内容、保存後の削除、無関係な行の保持を確認しました。別の試験で親だけの削除の拒否と子からの削除、アーカイブ先での元バイト列と所有情報の保持も確認しています。全履歴型、他OS、個々の導入先や実際の保存媒体の受入は含みません。

#### 0.180.0の画像保全と対応範囲

Windowsのアーカイブと削除では、0.180.0とstate DBの移行番号64の組み合わせを追加しました。0.177.3から[通常の移行定義](https://github.com/openai/codex/tree/rust-v0.180.0/codex-rs/state/migrations)の最終番号は変わりませんが、別のDBに画像を保存する経路があります。[画像の別保存](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/features/src/lib.rs#L1770-L1777)は既定で無効です。保守処理でも新規の別保存を無効にします。

**画像の別保存を無効にしても、最後の所有者を削除すると画像本体が消えます。** [削除処理](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/thread-store/src/local/delete_thread.rs)は[所有者を示す行](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/state/src/sqlite/rollout_images.rs#L275-L332)をスレッドID単位で消します。[DBのトリガー](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/state/rollout_images_migrations/0001_images.sql)が最後の所有者を失った画像を削除します。[履歴の画像欄](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/rollout/src/image_envelope.rs)には代替画像が入るため、履歴のバイト列の一致だけでは画像の保存を証明できません。

- [読み取り処理](../../tools/agent/codex/session-rollout-images.mjs)は `rollout-images/images_1.sqlite` の構造と所有関係を検査します。対象が所有する各行のスレッドID、セッションID、ダイジェスト、画像本体を `rollout-images.jsonl` に保存します。別スレッドだけが所有する画像は含めません。参照先をパスとして開きません。
- 保存ファイルは通常のハッシュ照合と同期の対象です。元のBLAKE3値と画像本体の一致、各画像欄と保存した本体の対応は未検証です。所有者がいる場合は部分保存とし、そのスレッドを含むグループの直接削除と保存後削除を止めます。保存後削除では、保存時に警告がなかった旧形式でも履歴の各行の最上位に `images` があるか再検査します。
- 直接削除では、対象となる非圧縮の履歴を先頭のメタデータに続けて読みます。所有行がなくても最上位に `images` があれば、そのグループを保護します。確認後に再検査し、グループごとの処理後は物理ファイルの一覧と参照関係を取り直して、次のグループの本文を再検査します。
- 画像DBが読めない場合や未知の構造を検出した場合は、所有者なしと扱いません。確認後と操作前に所有者を調べ直し、操作後や再試行時には索引から消えたスレッドの所有行も確認します。画像を持たない別のグループは、DBが正常で他の保護条件を満たせば処理できます。
- [メッセージの環境情報とツール出力の分類](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/protocol/src/items.rs)を検査対象に加えました。環境IDやパスは記録上の値として扱います。[親子関係の確認](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/thread-store/src/local/delete_thread.rs#L90-L122)では、履歴が失われた後もDBに子が残る場合があります。引き続きDBと物理的な履歴の一致が確認できない対象は保護します。

### 2. 履歴schemaと診断を更新する

- 公式の保存対象型と現在の`session-record-schema.mjs`を比較し、通常のターン開始・利用量更新などを含めて差分を整理します。既知の古い形式と新しい形式を合成fixtureで固定し、plain/zstdの両方で検証します。
- 未対応理由を、本文を出さずにレコード種別、フィールド位置、期待した型と実際の型へ絞れるようにします。欠落、省略時のdefault、nullable、整数token、enum、入れ子構造を個別に扱います。公式decoderが受け入れることと、境界検証に十分なことを区別します。
- フォーク・revert・compaction・継承prefix・ordinal・所有IDの既存検査を維持します。将来の未知variant、不正な整数、矛盾する別名、途中で切れたzstd終端は、対応範囲を広げた後も拒否します。

完了条件は、対応を追加したfixtureが公式CLIの移行・履歴取得とも整合し、未知schemaのraw保存と未検証表示、保存後削除の停止が回帰しないことです。以前の保存物が未検証だった場合は、その保存物を書き換えて検証済みにせず、新しい検証付きスナップショットを作ります。

### 3. 権限診断の履歴読み取りを共通化する

`inspect-codex-permissions.py`の`.jsonl`だけを探す経路を、Node側の既存の制限付きrollout readerと接続します。Pythonは設定の解釈を担い、zstd decoderを別実装として増やしません。

現行世代の解決にはstate DBと所有関係を用い、更新時刻だけでは選びません。圧縮のみ、archive内、複数世代、継承先にしか文脈がない場合の取得範囲を定義します。plain/zstdの重複、所有者の不一致、読み取り不能、未対応schema、解決不能な継承は、存在しないセッションと区別します。診断は設定変更を伴いません。

完了条件は、同一内容のplain/zstdから同じ権限情報を得られ、不確かな候補を任意に選ばず理由を示して停止することです。

### 4. 候補CLIを隔離環境で受け入れる

先にこの文書の[CLI起動時更新の検証](#削除cliの起動時更新を抑止する)を行います。公式配布物と対象ソースを固定し、使い捨ての合成homeで次を確認します。

- migrationとcompressionを有効にした正の対照では、fixtureに実際の更新が起きます。保守用起動では更新が起きず、既存daemonやremote接続を再利用しません。
- 存在しないIDのエラーだけでなく、実在するfixtureのarchive・保存後deleteが完了します。所有する全物理ファイル、全所有IDの履歴DB行、ボード、添付membership、監査で増えた保存対象を前後で確認します。
- 途中失敗と再試行、削除前の再比較、保存ファイルの同期失敗、削除後の残存検出を確認します。CLIの終了コードだけを完了条件にしません。

候補版を検証するテスト経路と、本番の版ガードを分けます。候補版を試すための本番用環境変数によるガード解除は設けません。隔離検証が通ってからadapterと対応版一覧を更新し、セッション・圧縮・export・lineage・権限診断の回帰テストを実行します。

### 5. 保存物の互換性と配布を確認する

既存のmanifest v2/v3とbatch v1/v2を読み続けられることを確認します。新しい保全条件を満たさない保存物は、閲覧できても削除根拠としては使いません。旧保存物を残したまま再exportでき、選択、保存範囲、削除直前比較、完了確認、再試行が同じ契約を使うことを確認します。

CLI runtimeの変更は`tools/agent/`に置き、installerが対応する版を一式配布することを検証します。インストール済みruntimeとcheckoutの一致を確認してから実環境で読み取り診断を行います。plugin cacheへの実行時依存は追加しません。

### 6. 外部ターミナルでの調査と最終確認

調査用の[inspect-codex-session-compatibility.mjs](../../scripts/inspect-codex-session-compatibility.mjs)を追加しました。Node.js 26.10.0以降の安定版を使い、Codexアプリ・CLIなどの書き込み元を閉じて、通常のPowerShellから実行します。引数と終了コードは`--help`で確認できます。

スクリプトはcheckoutのコードを使い、公式CLIの起動、export、archive、delete、設定変更を行いません。`--report`で新規レポートを指定し、調査範囲を次のいずれかから選びます。

- `--source-only` は元の履歴側だけを調べます。保存先へアクセスせず、`--export-root`や`--verify-exports`との併用はできません。
- `--export-root <directory>` は指定した既存の保存先も調べます。保存済みデータを再検査する場合はこちらを使います。

レポートは元のhome、調査対象のエクスポート先、Git checkoutの外に作成し、既存ファイルへの上書きを拒否します。SQLiteは読み取り専用ですが、WAL/SHMの調整ファイルが作られる可能性は残ります。

- どちらの範囲でもセッションmetadata、home直下のSQLiteテーブル構造と外部キーを調べます。`--export-root`を指定したときは保存先直下のsnapshot manifestも読みます。カスタムDB配置とbatch receiptの完全検証は対象外です。
- `--scan-history`で、active/archive内の認識可能なrolloutファイル名を持つ全ファイルを読みます。同じrollout IDの複数ファイルもそれぞれ数えます。レコードschemaの走査であり、系譜・所有者・全保存範囲の検証ではありません。
- `projectionHints`は、同じファイルの先行するターン開始記録と結び付かない`item_completed`の件数と該当ファイル数を示します。`limitedFiles`が正なら一部のファイルで集計上限に達しています。継承や別ファイルはたどりません。[表示用の履歴を作る処理](https://github.com/openai/codex/blob/58a34cdec07973026e933ce8ee6d436df11d22b9/codex-rs/app-server-protocol/src/protocol/thread_history.rs#L1689-L1698)で項目が省かれても、元ファイルや保存物には残る場合があります。件数を消失の判定に使いません。
- `--verify-exports`で保存済みsnapshotのdigestと既存readerによる整合性検査を追加します。容量に応じて時間がかかり、既存の処理量上限に達した場合は未完了として報告します。元データとの一致や復元可能性までは証明しません。
- レポートには本文やDB行の値を保存せず、型とフィールド名、件数、検査結果を出します。それでも実環境の情報なので、リポジトリへ取り込みません。読み取り不能と空の一覧を区別し、一部だけ読めた状態を成功と扱いません。

端末固有のドライブや設定値はコード・fixture・この計画へ固定しません。読み取りの完了と、互換性の受入や削除の承認は別です。元の履歴だけを調べたときは、保存済みデータの検査は未実施です。調査結果を確認し、上記1〜5の実装と合成検証を終えてから、停止中の実環境で再診断します。実データの新規export・削除は別の明示的な操作として扱います。

### 変更の分け方と着手順

最初に調査スクリプトで追加調査を行い、その結果と公式ソースを使って保存対象の差分を確定します。続いて「保全契約とschema」「権限診断」「候補CLIの受入と配布」の順に、レビュー可能な変更単位へ分けます。新しい保存対象が見つかれば、対応版追加より先にその保全を完成させます。

この計画の完了は、対象版のソース監査、合成回帰、公式CLIの隔離受入、配布物の一致、停止中の実環境での読み取り確認がそれぞれ記録できた時点です。実環境の測定結果は非公開の調査記録に置き、公開文書には対応条件・未検証条件と再現可能な合成検証だけを残します。

### 実装と受入の状態

Windows向けの0.180.0ではnpmの`@openai/codex@0.180.0-win32-x64`を使い、registryのSHA-512 integrityと配布アーカイブを照合しました。アーカイブ内と試験対象の実行ファイルのSHA-256も一致しました。試験対象のCLIをPATHで選択してから、次のコマンドを実行します。候補版の試験は、runtimeを使い捨てディレクトリへコピーし、そのコピーだけに候補を追加します。本番コマンドには環境変数による版ガード解除を設けません。

```powershell
$env:AGENT_TEST_CODEX_COMPAT = '1'
$env:AGENT_TEST_CODEX_CANDIDATE = '0.180.0'
node --test --test-concurrency=1 tools/agent/codex/session-cli-compatibility.test.mjs
```

対応版への追加後は`Remove-Item Env:AGENT_TEST_CODEX_CANDIDATE`で候補指定を外し、同じ試験を実行します。どちらも隔離した合成データを使います。0.180.0の検証範囲は[画像保全と対応範囲](#01800の画像保全と対応範囲)を参照してください。

#### 0.180.0での受入記録

候補版の隔離試験を通した後、通常の版チェックを使って[公式CLI試験](../../tools/agent/codex/session-cli-compatibility.test.mjs)を再実行しました。起動時の圧縮と移行をそれぞれ有効にした対照と抑止時のバイト列を比較しました。通常の履歴とZstd圧縮した履歴で、公式の移行、ターンの取得、書き出し、削除を確認しました。送信元環境とツール出力の追加項目も移行後に照合しました。ボード、添付情報、動的ツール、セッション状態、親子の削除順、アーカイブ先での保持も検査しています。

画像については、合成の共有画像を持つ対象で書き出しと削除の停止を確認しました。アーカイブ後にも所有者の行と画像本体が変わらないことを確認しました。対照として使い捨ての環境内で公式CLIを直接実行し、最初の所有者を削除しても共有画像が残り、最後の所有者を削除すると消えることを確認しました。さらに、所有者の行がない状態で履歴に外部画像の参照だけを加えると、直接削除は確認入力の前に停止し、履歴が変化しないことを確認しました。同じ合成履歴を参照追加前に戻した対照では、アダプター経由で公式CLIの削除が完了し、索引とファイルの両方から消えました。画像の読み込み・描画や完全復元の試験は含みません。[互換性の調査スクリプト](../../scripts/inspect-codex-session-compatibility.mjs)のDB構造調査には画像DBを含め、所有者IDや画像本体は記録しません。

合成履歴には、[本文要素の出所](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/protocol/src/models/item_metadata.rs)、[出力の注釈と対数確率](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/protocol/src/models.rs#L980-L992)、[保存対象のGuardian応答完了記録](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/rollout/src/policy.rs#L146-L148)を含めます。公式の移行前後で、通常のメッセージ、エージェント間の送信、応答完了記録、会話短縮時の置換履歴と保持文脈を照合します。複数の記録形式が混在する場合は表示上の重複に関する警告だけを許し、原本の一致と履歴境界の検証成功を別々に確認します。

[削除計画の回帰試験](../../tools/agent/codex/manage-codex-sessions.test.mjs)では、分岐元の通常履歴とZstd圧縮履歴の両方を使います。分岐後の追記では削除対象が変わらず、引き継いだ範囲を同じ長さで書き換えると、確認入力時の変更でも削除前に停止することを検査します。未知の出所や不正な使用量、短縮時の不正な入れ子については原本の保存と削除の停止を確認します。

実際の保存先での確認、他OS、デスクトップアプリ固有の保存形式、導入済みランタイムの更新はこの受入の対象外です。

#### 0.177.3での受入記録

この版でもnpmの `@openai/codex@0.177.3-win32-x64` とregistryのSHA-512 integrityを照合しました。

- Windows版の候補を追加した試験用コピーと、登録後の通常の実装で、起動時の変換抑止、ページ分割された履歴の保存と削除、親に紐づくスレッドの削除順、アーカイブの4試験を通過しました。通常の`npm run check`ではこの公式CLI試験を省略するため、版を追加するときは別に実行します。
- 一時インストール先のCodex用モジュールが配布元と一致することを確認し、そこから合成履歴をexportして、保存済みバッチを指定した削除計画を検査しました。調査スクリプトでは、元の履歴だけを調べる経路と、保存済みスナップショットの整合性も調べる経路を確認しました。
- 個々の導入先での配布、書き込み元を閉じた状態での診断、実際の保存先にある既存データの再検査は別途必要です。隔離試験の成功は、実データの削除を許可する根拠にはなりません。

#### 0.162.1での受入記録（2026年10月15日）

- **ソース監査と保全の追加：実装済み。** 動的ツール定義の保存・変更検出・確認後再比較・削除後と再試行時の残存検査、旧coverageとの互換判定、未知のstate所有行・triggerの停止を合成fixtureで検証しています。
- **履歴schemaと診断：実装済み。** 追加のplan種別、turn attribution、Guardian metadata、終了時error、サブエージェント情報、任意のsummaryを対応型として追加しました。フィールド位置と型を示す診断を加え、未知variant・不正な整数token・入れ子の不整合を拒否する条件は維持しています。
- **権限診断：実装済み。** Nodeの共通readerでplain/zstd、state DBの現行世代、archive、同じ所有者の継承prefixを扱います。別所有者の親から子の権限を推定しません。rollbackの投影は未対応で、理由付きの未取得として停止します。
- **公式CLIの隔離受入：候補版と更新後の本番adapterで、それぞれ3試験を通過。** migration・compressionの正負対照、5種類のfixtureをplain/zstdの計10条件で移行・投影・保存後削除する試験、実在するfixtureのarchiveを確認しました。動的ツールを含む対象行の削除と無関係な定義の保持も確認します。Node.js 26.10.0を使用するWindowsの条件であり、他OSや将来版までの検証ではありません。
- **回帰と配布：検証済み。** `npm run check:agent-dev`、調査スクリプトの5試験、`npm run check:plugins`を通過しました。インストーラーの合成試験は補助ファイル一式の配布とruntime一致を検証します。実際の配布前にも既存runtimeを退避し、配布後に`agent info`のruntime IDでcheckoutとの一致を確認する手順を使います。
- **個別環境での最終確認：導入先ごとに実施。** 更新したruntimeの配布後、書き込み元を閉じた環境で再診断します。個別環境での完了状況と診断結果は非公開の記録で管理します。保存先が利用できない間は、既存exportの再検査・再exportを完了扱いにしません。旧保存物は保持し、不足するcoverageを新しいスナップショットで補う作業と、実データの削除は別操作です。

## 課題の分類と現在の状態

2026年10月7日時点の整理です。「実装済み」はこのリポジトリの実装と合成fixtureでの確認を指し、配布済みCLIへの反映や既存の保存物の完全性を保証するものではありません。

- **履歴DBの保存・照合範囲の不足：修正済み。** 非圧縮でも、セッションIDと所有rollout IDが異なると一部のDB行が対象から漏れました。合成fixtureで再現し、全所有IDとlegacy IDを対象にする修正を検証しました。
- **フォーク履歴の境界検証：通常のターンとcompactionを含むsubsetを実装・合成fixture検証済み。** byte境界・整数token・連続ordinal・参照関係を共通処理で検査します。policy v2でmetadata・event・context・ツール結果に加え、compactionのcheckpoint、MCPと既知の拡張項目へ対応範囲を広げ、公式CLIの移行・履歴取得・export後削除とも照合しました。未対応schemaはraw保存と未検証警告、exported deletionの停止で扱い、固定版の保存対象variantへ対応を追加しています。全値域・パス表現や実データの完全性を保証するものではありません。
- **削除CLIの起動時更新：0.159.2と0.160.1のadapterを隔離fixture検証済み。** daemonを再利用せず、migrationとcompressionを一回限りのoverrideで無効にします。未知版・remote環境は停止します。
- **所有ファイルの検査・revert元の重複保存・削除後の確認不足：修正・合成fixture検証済み。** 自身の継承元は全体を一度だけ保存し、prefixを別途検証します。リンクを含む不完全な一覧は拒否し、保存中の追加はID集合だけでなく物理ファイル集合で検出します。公式delete後と同じバッチの再計画では、索引・所有ファイル・所有IDの履歴DB行の不在を確認します。
- **plainとzstdの共存時の検査漏れ：停止ガード実装・合成fixture検証済み。** 同じrolloutの両形式共存や重複配置では停止します。単独の圧縮版はstrict readerで終端まで検証し、plainだけを選んで検査済みと扱う経路は設けません。詳細は[圧縮計画の混在形式の検証](ai-dotfiles-compressed-session-plan.md#混在形式の検証漏れを先に塞ぐ)で管理します。
- **zstdの読取・manifest v3・圧縮削除：初期対応を実装。** Node 26.10.0／Windowsの合成fixtureとCLI 0.159.2の隔離homeで検証しました。未知lineage schemaの削除停止と両形式共存の停止を維持します。 [圧縮対応計画](ai-dotfiles-compressed-session-plan.md)で管理します。
- **エージェント用メッセージボードの保全不足：保存・照合・削除後確認を実装・合成fixture検証済み。** 対象IDが所有する別DBの情報を保存し、`delete --exported`で元データと照合します。公式0.159.2でもplain/zstdの保存後削除と、無関係なボードの保持を確認しました。実環境での利用状況や過去の消失を確認したものではありません。

**固定版を対象とする共通実装の追加項目は検証済みですが、すべての環境・保存条件の受入が完了した状態ではありません。** 通常のpaginated履歴でも、未対応のmetadata・event・context等を含むと境界検証が未検証になり、保存後の削除を停止します。この制約は圧縮の有無に関係なく適用し、将来版や未対応表現の追加は個別の互換性作業として扱います。添付membership metadataは保存・照合へ追加し、保存ファイルのOS同期も実装しました。アプリの完全復元と物理的な停電耐久性は保証範囲に含めません。未実施の受入試験は末尾に残し、確認済みの消失不具合とは区別します。

## 根拠と用語

不具合調査の基準は[ai-dotfiles commit d4747236](https://github.com/peaceroad/ai-dotfiles/commit/d4747236a2d079d96dfc47d71e23783b21e6600c)、公式動作の基準は[Codex commit 822e58cc](https://github.com/openai/codex/commit/822e58cc3d666166c7446c5b1ea2e52f5d09594c)です。前者はDB修正前の比較元であり、現在の作業版を示すものではありません。公開mainの実装と、利用者が使う配布版の動作は区別します。

セッションIDは会話の安定した識別子、rollout IDは履歴世代の識別子です。revert等によって、一つのセッションが複数のrolloutを所有する場合があります。以下ではセッションIDをT、所有するrollout IDをRまたはR1・R2と書きます。フォークが参照する外部祖先は、そのセッションの所有rolloutには含めません。

## 作業順と完了条件

1. **DB保全の修正を確定する。** 実装・回帰テスト・利用説明を同じ変更単位にまとめる。この修正は圧縮readerやNode.js 26への移行に依存しない。
2. **削除前の防護を先行する。** CLI起動時更新の抑止と、未検証の圧縮siblingがある場合の停止をそれぞれ実装・検証する。安全な起動条件を確認できない版・接続方式は削除に使わない。
3. **共通の履歴境界検証を非圧縮で実装する。** 検証できる範囲、未検証時の保存・表示、削除停止を確定する。
4. **圧縮readerとv3 export・閲覧を実装する。** 共通のDB・境界検証を再利用し、plain/zstd混在の試験を追加する。
5. **圧縮削除の受入条件を満たしてから有効化する。** 対象となる全物理ファイルの保存・照合、参照保護、安全なCLI起動、実行結果の確認をそろえる。

各課題は独立した変更単位にし、完了状態は担当文書だけで管理します。この計画と圧縮計画は、実装修正とは別の文書コミットにまとめても構いません。未実装の計画をコミットすることと、機能を利用可能にすることは別の判断です。

- [x] DB保全：非圧縮の合成fixtureで所有ID集合・4テーブルの保存・変更検出・旧v2互換を検証する。
- [x] 起動時更新：CLI代役による引数検査と、対応実CLI・隔離homeでの抑止効果を検証する。
- [x] 履歴境界：plainの境界fixture、未検証coverage、削除停止を検証する。
- [x] 保存・削除結果：revert元の一度だけの全体保存、同一IDを持つ物理ファイルの追加、リンクを含む一覧の拒否、再検査時の全体診断、削除後・再計画時の所有ファイルと4テーブルの残存検出を検証する。
- [x] 通常のターンに使うschemaを拡張する。公式payload定義に基づく合成fixtureで、未知型の停止を維持しながらplain/zstdの保存・検索・削除計画を通す。隔離homeの実CLIで移行・履歴取得とexport後削除を照合する。
- [x] compactionのcheckpoint・retained context、MCPの完了項目、待機・Web検索・画像生成の既知の拡張項目を追加する。plain/zstdの境界、checkpoint前後のprefix、混在する履歴世代、不正な入れ子の拒否、公式CLIの投影・読取・export後削除を合成fixtureで照合する。
- [x] ファイル変更・レビュー・hook・サブエージェント・hosted Web検索と画像処理の完了項目、エージェント間通信を追加する。辞書・状態・別名の入れ子検証、plain/zstdの保存・検索・削除計画と、公式CLIの投影・export後削除を合成fixtureで照合する。
- [x] 未保存のメッセージボードを持つ対象の削除を停止する。所有root、破損・未知schema、確認後の追加、索引消去後にボードだけが残るケースを合成fixtureで確認する。
- [x] ボードの投稿・チャンネル・購読情報をexport・保存済みcoverage・削除前照合・削除後確認へ統合する。未知DBでの停止、無関係なボードの除外、同時更新検出、旧保存物との互換を維持する。
- [x] 固定版0.159.2の永続化policyで保存する残りのvariantを実装し、入れ子の拒否と公式側の読取を検証する。新しい版や任意の将来の拡張型への対応は、その都度の保守とする。
- [x] 添付membership metadataの保存・削除前照合・削除後確認を、合成fixtureと公式CLIで検証する。
- [x] 保存物のOS同期を公開・再利用・exported deletionへ組み込み、同期失敗時の停止を合成fixtureで検証する。物理的な停電試験とは区別する。

## 圧縮とは独立した履歴DB保全の修正

**状態は実装・合成fixture検証済みです。非圧縮セッションにも成立する保存・照合範囲の不足を、圧縮対応から切り分けて修正しました。** 修正前の合成fixtureでは、rollout ID側のDB行が保存されず、その行だけの変更でも削除計画を通ることを再現しました。修正後は4テーブルの保存、追加・更新・削除の検出と削除呼出しの停止、複数世代とlegacy ID、外部祖先の除外、旧v2閲覧と新しい保存契約への切替を検証しています。既に削除済みの実セッションや保存先を検査した結果ではありません。

### 発生条件と影響

安定セッションIDをT、同じセッションが所有するrollout IDをRとします。revert等によってTとRが異なり、履歴DBにRをキーとする行がある場合が対象です。Codexの履歴DB投影は、列名が `thread_id` でも [immutable rollout IDをキーにする設計](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/thread-store/src/local/mod.rs#L162-L166)で、[writerもrollout IDを渡します](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/thread-store/src/local/live_writer.rs#L352-L360)。公式削除は [所有するrollout IDの集合を収集](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/thread-store/src/local/delete_thread.rs#L30-L63)し、[legacy互換のstable thread IDも加えてDB履歴を削除](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/thread-store/src/local/delete_thread.rs)します。

修正前のai-dotfilesの [DB抽出は渡された単一IDだけを検索](https://github.com/peaceroad/ai-dotfiles/blob/d4747236a2d079d96dfc47d71e23783b21e6600c/tools/agent/codex/session-export-batches.mjs#L63-L86)し、[export](https://github.com/peaceroad/ai-dotfiles/blob/d4747236a2d079d96dfc47d71e23783b21e6600c/tools/agent/codex/manage-codex-sessions.mjs#L699-L712)と [削除前の再照合](https://github.com/peaceroad/ai-dotfiles/blob/d4747236a2d079d96dfc47d71e23783b21e6600c/tools/agent/codex/manage-codex-sessions.mjs#L869-L874)の両方が `reader.lines(row.id)`、つまりTを渡します。このため、Rに属する `thread_turns`、`thread_items`、`thread_realtime_items`、`thread_history_projection_state` の行が保存・照合から落ち得ます。export後から削除前照合までにRの行だけが変わり、Tの行や他の検査対象が変わらない場合、その変更をこのDB照合では検出できません。

影響は「対応する履歴DB行を保全した」「保存後のDB変更を照合した」という保証の不足です。固定commitの静的コードと合成fixtureで確認した問題です。実セッションでの消失事故を確認したものではありません。raw rolloutが完全に保存されていれば会話が必ず失われるとは言えず、Codex自身も [SQLiteを再構築可能なviewとして扱っています](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/thread-store/src/local/live_writer.rs#L352-L360)。

### 実装した範囲

- 同一セッションが所有する全rollout IDとlegacy互換のstable session IDを集め、重複排除したDB対象ID集合を共通処理で作る。Tだけ、またはcurrent rolloutだけへの置換で済ませない。

- DB抽出・保存・削除前の再照合は同じ対象集合、テーブル範囲、決定的な出力順序を使う。削除前には所有集合も再取得し、保存時からの追加・消失・変更を検出して停止する。

- 独立修正の保存契約はv2を維持し、既にdigest対象のcoverageへ `indexedHistory` を追加した。内容はpolicy版 `owned-rollout-ids-v1`、ソート済み対象ID集合、対象テーブル、DBの有無、対応member名とする。memberのbytes・SHA・行数はfilesへ記録する。既存v2のdigest関数は変えず、旧bundleは閲覧可能に保つ一方、新しい保全記録がないbundleは削除の前に再exportを求める。旧bundleの閲覧と、既存v2 readerによる新bundleの検証を合成fixtureで確認済み。圧縮用v3の完成待ちにはしない。

- 外部祖先のrollout IDは、同一セッションの所有集合に混ぜない。フォークの参照元であることだけを理由に、親のDB履歴全体を追加保存しない。

- 対象は `session-export-batches.mjs` のDB抽出と、`manage-codex-sessions.mjs` のexport・削除前照合、manifestの記録・検証、および回帰テスト。圧縮decoderやruntime変更とは別の変更単位にする。

### 検証した受入条件

回帰ケースは[session-export.test.mjs](../../tools/agent/codex/session-export.test.mjs)と[manage-codex-sessions.test.mjs](../../tools/agent/codex/manage-codex-sessions.test.mjs)にあります。以下は合成データによる確認範囲です。

- 非圧縮の合成fixtureでT≠Rを作り、R側だけに4テーブルの行を置いても保存される。

- 同じTがR1・R2を所有するケースと、legacyのT行も残るケースで、対象集合に欠落・重複がない。

- export後にR側だけのDB行を追加・更新・削除した各ケースで、削除前照合が停止し、公式deleteの代役への呼出しが0回になる。

- export後に所有rollout集合が変わった場合は停止する。外部祖先の対象外DB行はbundleへ混入しない。

- 既存の非圧縮export、v2閲覧、TとRが同じlegacyケースの回帰を通す。`coverage.indexedHistory` のID・policy・memberの単独改変は検出し、記録のない旧bundleは閲覧できても新しい削除判定には通さない。圧縮対応を追加した段階では同じ試験をplain/zstd混在にも適用する。

非圧縮経路の受入条件は検証済みです。圧縮export・削除を追加する際は、このDB対象集合の規則を引き継ぎ、混在形式の試験を追加します。

### 履歴DBの文字列とファイルidentity

履歴DBのTEXTをNodeのSQLite bindingへそのまま文字列化させると、不正UTF-8の異なるbytesが同じ置換文字となり、保存後の変更を検出できない場合がありました。TEXTはBLOBへcastしてから厳格なUTF-8 decoderで検査し、元がBLOBの値と区別します。DBの文字コードはUTF-8、保存値は有効な文字列・安全整数・有限REAL・nullに限定します。範囲外整数や非有限数、BLOB、生成列などの未対応構造では停止します。対応する行のJSON表現・順序と`owned-rollout-ids-v1`は変えません。

ボード・添付metadata readerと同様に、読取前後のDBパスの`dev`・`ino`・`birthtime`を照合し、未知DB版の出現も最終検査で拒否します。開いた古いDBハンドルの`data_version`が変わらなくても、同名パスが別DBに置き換われば完了snapshotを公開しません。書き込み元を終了する運用条件は維持し、並行更新全体への排他や完全整合性の保証にはしません。

合成fixtureは、不正UTF-8間の変更、置換文字を保存した旧形式と不正な元DB行との誤一致、BOM・NULを含む有効な文字列の保持、数値・null、未対応encoding・値型、DB差し替え・未知版出現を検査します。Windowsでは開いたSQLiteの差し替えをOSが拒否する条件を別に扱います。既存のsnapshotは変更せず、削除前の元DB照合を新しいreaderでやり直します。すでに削除した元データを復元できるという主張ではありません。

## 削除CLIの起動時更新を抑止する

**削除CLI自身が、最後の照合後に履歴を更新し得る経路を先に閉じます。** 現行ai-dotfilesは [公式CLIのdeleteを呼び](https://github.com/peaceroad/ai-dotfiles/blob/d4747236a2d079d96dfc47d71e23783b21e6600c/tools/agent/codex/manage-codex-sessions.mjs#L1166-L1172)、公式CLIは [app-serverを起動してからthread/deleteを実行](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/tui/src/session_archive_commands.rs#L82-L117)します。その初期化は、設定次第で [background migrationとcompressionを非同期に開始](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/core/src/thread_manager.rs#L456-L505)します。全クライアントを閉じる条件だけでは、この起動処理を防げません。

最後のinventory・SHA照合後に起動workerがplainをzstdへ変換すると、新しい物理表現を保存しないまま削除する順序があり得ます。この更新経路は固定した公式コードで確認し、0.159.2の隔離homeでも起動時圧縮を再現しました。実データの消失事故を確認したという意味ではありません。

- CLI起動を共通処理に集約し、実行ファイル・版、source-home、一回限りの設定上書き、接続方式を検査します。0.177.3では`--no-daemon --disable local_thread_store_compression --disable background_paginated_rollout_migration`を使います。0.180.0ではさらに`--disable rollout_image_blobs`を指定します。0.162.1以前の対応版では`--no-daemon`と各featureを無効にする`-c`指定を使います。[設定の読取経路](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/tui/src/session_archive_commands.rs#L237-L243)を確認し、配布CLIで抑止の効果を検証します。

- 新規のローカルapp-server起動を基本にし、既存daemon・remoteへの暗黙接続で設定やsource-homeが変わらないことを確認する。`--no-daemon` 等の対応状況・引数順も版別に検証する。固定commitの [daemon再利用の判定](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/tui/src/daemon_startup.rs#L90-L139)は、この二つのfeature overrideを再利用許可対象にしていません。

- 利用者のconfigは恒久変更しない。対象版・接続方式で起動時更新を抑止できる証拠がなければ、plain・zstdとも削除を停止する。helpやversionの存在確認だけでは合格にしない。

- 単体試験ではCLIの代役で引数・home・未知版の拒否を確認する。互換試験では、両featureがONの使い捨てhomeにmigration対象とcoldなplain fixtureを置き、対応する実CLIで一回限りのOFF指定が有効になり、起動workerによる変換が始まらないことを観測する。未指定なら起動する対照条件も設け、削除が速く終わっただけの偽陽性を避ける。

- 実CLI互換の証拠を得られるまでは削除解禁条件を満たさない。DB・lineage・物理inventoryの検証を通ったことを、この未確認条件の代わりにしない。

### 実装と互換試験

`runOfficialCodex`が版・接続・overrideを共通管理します。[互換試験](../../tools/agent/codex/session-cli-compatibility.test.mjs)は`AGENT_TEST_CODEX_COMPAT=1`で明示実行し、通常のテストではskipします。0.159.2の合成homeで、coldなplainファイルの圧縮とlegacyからpaginatedへの移行をそれぞれONの対照条件で観測し、OFF条件で元bytesと設定の不変を確認しました。archive/deleteは存在しない合成UUIDを対象とします。短時間で終了するコマンドだけでは移行workerの抑止を証明できないため、移行試験では同じ配布CLIのlocal app-serverをinitializeして観測時間を確保しています。通常の単体試験では引数・home・未知版・remote拒否・実行途中の版変更を確認します。


### CLI対応版の追加

[起動設定の一覧](../../tools/agent/codex/manage-codex-sessions.mjs)（`CLI_PROFILES`）に公式CLIごとの起動引数とstate DBの移行番号を定義します。help、実行時の検査、互換試験で同じ一覧を使います。CLIの版から履歴の形式は推定しません。現在の対応版では`_sqlx_migrations`が1から所定の番号まで連続し、すべて成功していることを確認します。Nodeの最低版判定は別に行います。

0.160.1では、公式配布物のdigestを照合したCLIを使い、起動時の圧縮・移行のON/OFF対照試験と、4種の履歴fixtureそれぞれのplain/zstd読取・export・公式削除・残存確認を通しました。0.159.2からの主要な起動・削除・圧縮経路に変更がないことも公式ソースで照合しています。追加された[SQLite回収worker](https://github.com/openai/codex/blob/rust-v0.160.1/codex-rs/state/src/runtime/reclamation.rs)は、[DB別設定](https://github.com/openai/codex/blob/rust-v0.160.1/codex-rs/state/src/sqlite.rs)でログDBだけが有効であり、履歴・状態・キュー等のDBは対象外です。CLIの版が新しいことだけでは起動時挙動を判断できない例として区別します。

後続版への更新は次の順に行います。

1. 公式配布物と起動・削除・保存形式・背景workerの変更を確認し、候補版を[隔離試験](../../tools/agent/codex/session-cli-compatibility.test.mjs)の候補一覧に登録する。本番の対応版一覧は維持する。
2. その版のCLIを試験プロセスのPATHで選ぶ。Windowsと圧縮対応Nodeの環境で、`AGENT_TEST_CODEX_COMPAT=1`と`AGENT_TEST_CODEX_CANDIDATE`に指定した候補版を使い、`node --test --test-concurrency=1 tools/agent/codex/session-cli-compatibility.test.mjs`を実行する。候補版の許可は試験用にコピーしたruntimeだけに適用する。
3. 対照条件、起動抑止、保存、削除後確認が通ったら本番の対応版一覧を更新し、候補指定を外して同じ隔離試験を再実行する。単体回帰と説明の更新を終えてから配布する。未知のDB・payload・接続方式の停止条件を緩めて合格扱いにしない。

対応版同士でも、操作途中にCLIの版が変わったら停止します。明示的な版登録は、既存のファイル・DB・参照保護を省略するものではありません。

## 圧縮とは独立した履歴境界の共通検証

**共通validatorは通常のターンを含むsubsetへ拡張済みで、残るschemaへの対応を進める段階です。圧縮readerの展開後bytesにも同じ検証を適用します。** 比較元の [依存元の検査](https://github.com/peaceroad/ai-dotfiles/blob/d4747236a2d079d96dfc47d71e23783b21e6600c/tools/agent/codex/session-export-content.mjs#L67-L143)はbyte範囲、LF終端、metadataと一部のordinal関係を確認するものでした。この節では、追加したbyte境界とordinalの対応規則、検証できない入力の扱いを定めます。実データのordinal不整合や消失事故を確認したという意味ではありません。

境界検証は[`session-lineage.mjs`](../../tools/agent/codex/session-lineage.mjs)、payload定義は[`session-record-schema.mjs`](../../tools/agent/codex/session-record-schema.mjs)、境界fixtureは[`session-lineage.test.mjs`](../../tools/agent/codex/session-lineage.test.mjs)です。保存済みcoverageを信用するだけでなく、exported deletionの計画でも保存bytesから再計算します。policyは`rollout-prefix-v2`です。旧v2や旧`plain-prefix-v1`の保存物は閲覧できますが、削除には新policyを含む再exportが必要です。既存snapshotは書き換えず、新policyの保存物を別に作ります。

v2では、基本metadataとmessage・function_callに加え、metadataの既知追加項目、ターン開始・終了、設定、推論、ツール戻り値、対応する完了項目、usage・world stateなどを検証します。根拠はCLI互換対象と同じ0.159.2の[protocol](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/protocol/src/protocol.rs)、[response models](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/protocol/src/models.rs)、[turn items](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/protocol/src/items.rs)です。入れ子のvariant、必須項目、null、整数token、パス型まで検査し、type名だけで検証済みにしません。未知fieldや未対応variantはunverifiedのままです。通常の直接削除は保存証明を使わないため、このcoverage検査の適用先はexportと`delete --exported`です。

compactionの追加根拠は、同じ版の[rollout payload](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/history/src/rollout_payload.rs)、[checkpointとmetadata](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/history/src/lib.rs)、[retained context](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/history/src/retained_context.rs)、[MCP](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/protocol/src/mcp.rs)、[拡張項目](https://github.com/openai/codex/tree/rust-v0.159.2/codex-rs/ext/items/src)です。置換履歴とmetadataの件数一致、guardian履歴、保持文脈、MCP resource origins、resume metadataを検査します。MCP結果など、公式定義が任意のJSONとする部分は外枠の型と区別します。JSON escapeに由来する孤立サロゲートはkeyも含めて検出し、未検証にします。

この追加では`rollout-prefix-v2`を維持します。既存の検証済みsnapshotは削除前の再検証を通れば利用でき、未検証の警告付きsnapshotは新実装で再exportします。checkpointやツール結果のraw保全は、`conversation.md`での全面的な表示・検索や、export前に失われた短縮前の全文の復元を意味しません。

JSONL parserは元bytesからBOMを消さず、空行にはJSONのASCII空白だけを認めます。文字列外のNBSPやBOMをtrimしてverifiedへ変えることはせず、不正JSONとして停止します。CRLFとASCII空白はbytesに含めたまま受け付け、文字列内のBOM・Unicode空白は保持します。任意JSONにも数値の有限性を確認し、`1e400`のようにJavaScriptでoverflowする記録はrawを保持したunverifiedにします。構文は引き続きJSON.parseで検査し、その後、行長上限内のraw scalar tokenを反復走査します。reviverが見ない上書き前の重複keyの値も対象とし、overflowや孤立サロゲートを後続の値で隠せないようにします。構造parserや再帰的なtree walkは追加せず、正常な重複key・数値文字列・escape・surrogate pairは保持します。これは保守的な対応範囲の制限であり、公式CLIの全依存featureや数値decoderとの完全互換を確認したものではありません。旧v2/v3の同policy・verified保存物も、保存bytesの再検証に失敗すれば削除を許可しません。

開発作業の追加schemaは、同じ版のprotocolとturn itemsを根拠にします。ファイル変更の辞書は各変更内容、レビューは対象variant・結果・行範囲、エージェント操作は送受信ID・状態・役割の別名を検査します。hosted Web検索と拡張Web検索はactionのtagが異なり、両者を混同しません。エージェント間通信は送信元・宛先のpathと必須booleanを検査します。これらのpathや通信内容を使った追加の読取・操作は行わず、保存・削除の対象範囲は既存の親子グループ・所有者・継承履歴規則に従います。`development-turn.mjs`の合成fixtureは既存のcompaction fixtureを含め、混在したターンでも検証します。

`persisted-turn.mjs`では[永続化policy](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/rollout/src/policy.rs)を基準に、残るresponse variant、目標更新、旧形式の完了event、[realtime記録](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/protocol/src/realtime.rs)、[安全性分類スコア](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/protocol/src/security_risk.rs)を追加しました。公式migration後もresponse/realtime/scoreが保持されること、`thread/timeline/list`にrealtime項目が現れることを確認し、plain/zstdのexportと公式削除まで通しています。安全性分類スコアは会話表示に混ぜず、文字起こしのみ表示します。

合成ターンではplain/zstdの同値性、保存済み検索、削除計画、未対応payloadや不整合checkpointで削除呼出しが0回になることを確認します。実CLI互換試験では公式migrationが作るpaginated履歴を`thread/turns/list`で読み、ユーザーメッセージ・応答・コマンド実行と、compaction・MCP・既知の拡張項目を確認してからexportと公式削除を行います。これにより、こちらのvalidatorだけが受け付けるfixtureではないことを照合します。全variantを公式decoderで個別検証したという意味ではありません。

未検証の理由はmetadata未対応、record schema未対応、ordinal欠落、ordinal不連続を区別し、理由ごとの最初の行番号だけを記録します。ログ内容を診断文字列へ展開せず、警告表示を一定量に保ちます。scalarの判定とobjectの許可fieldは起動時に組み立てて共有し、recordごとのschema再構築や外部依存は追加しません。

### 初期実装で検証する範囲

初期の削除判定は、**検証できる保守的な部分集合**に限定します。公式projectionは [未知record・ordinal欠落を読み飛ばし、gap・重複・逆行も区別して扱う](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/thread-store/src/local/thread_history_materialization.rs#L150-L240)ため、下記の連続ordinal規則をCodex公式の全仕様とは説明しません。未知recordの数だけordinalを進めたり、単純な行数や最大ordinalで代用したりしない方針です。

1. `history_base.thread_id` は参照先rollout IDとして解決する。所有者はsession metadataとファイルidentityで照合し、正しいrevertでrollout IDとstable thread IDが異なること自体は拒否しない。曖昧な候補、循環、所有者不一致、未対応history modeを推測で通さない。

2. 参照元が指定する `end_byte_offset=N` は、[plainとzstdで共通の元JSONL byte位置](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/rollout/src/seekable_reader.rs#L1-L106)とする。0より大きく展開長以下、N−1がLF、先頭からNまでが完全なUTF-8とJSONLであることを確認する。CRLFのCRや空白もbytesに含め、文字数やJSON再出力から換算しない。

3. 参照先自身のhistory_baseのend ordinalをB、baseがなければB=0とする。[session_metaのordinalはB](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/rollout/src/ordinal.rs#L23-L51)、[その本文はB+1から](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/thread-store/src/local/rollout_lineage.rs#L177-L201)として別に数える。指定EはE≥B+1を必須とし、それ未満はinvalidとする。rootのmetadata-only prefixや、E=B+1となる空の中間segmentを許可する。

4. 先頭metadataを検査した後、期待ordinalをB+1で開始し、Nまでの空白行はbyte位置だけ進める。各recordは固定した対応schemaでpayloadまで検証し、ordinalが期待値なら1進める。prefix全体を既知schemaと連続ordinalで検証できた場合は、Nに到達した時の期待値が指定された `end_ordinal_exclusive=E` と一致することを必須にする。未知のnested variantも検査対象にし、top-level typeのallow-listだけで [公式のtyped decode](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/rollout/src/lib.rs#L52-L73)と同じ結果だとみなさない。

5. offset・ordinalは元の数値表現を失わずに読み取る。初期対応は非負の10進整数tokenとJavaScriptの安全整数範囲に限定し、小数・指数表記・負数・範囲外を拒否する。加算前のoverflowも検査する。`JSON.parse` 後の `Number.isSafeInteger` だけではparse時の丸めを排除できないため、数値tokenを保持する処理を境界parserへ含める。

6. N以降のrecordはprefixのordinal判定に使わない。外部祖先はNまでを保存し、同一セッション所有のrevert元は削除対象として全体を保存する。全体保存とprefixの検証は別々に扱う。zstdのcontainer終端検証は別の検査として最後まで行う。prefixの一致とsource全体の正常性を別々の結果として返す。

### 結果と既存機能への適用

validatorは、policy版、参照rollout ID、N、E、B、prefixのbytes・SHA、検証結果を返します。対応するrecordとpayload schemaはテストと同じ定義を使い、主たる依存prefixと所有追加rolloutのhistory_baseの両経路から呼びます。境界検証中もbyte進捗を更新します。

- `verified`：上記のbyte・ordinal・metadata・lineage条件をすべて満たす。plain/zstdで同じ結果になることを要求する。

- `unverified`：JSONLとして保持できるが、未知record、未知payload variant、ordinal欠落・gap・重複・逆行などが保守的な対応範囲を外れる。raw bytesを変えずに参照用exportへ残せる場合は警告と部分coverageを付け、表示履歴が完全・lineage検証済みとは表示しない。削除は停止し、既存の「raw保存済みだから許可する警告」にこの警告を追加しない。

- `invalid`：UTF-8やJSONの破損、整数の表現・範囲違反、途中record、EOF超過、検証可能なrecord列でのNとEの不一致、metadata不整合・循環。完了exportや削除証明を作らない。

ordinal免除はlegacyかつhistory_baseがない既存セッションだけに限定し、従来のJSONL検査を維持します。paginatedでhistory_baseがない場合はB=0で検証し、legacyなのにhistory_baseがある入力を免除経路へ通しません。一つでも未知record・ordinal欠落・gap等を含むprefixは期待ordinalを確定できないため、単純集計した末尾値がEと違っても、それだけでinvalidへ格上げせずunverifiedを維持します。不正JSONや物理byte境界の違反があればinvalidを優先します。manifestには検証policyと結果をdigest対象のcoverageへ記録し、表示用の完全性と削除の可否を区別します。

### 境界検証の合成fixture

- root metadata 0、本文1・2、本文2のLF直後でN、E=3は成功。同じNでE=2・4は不一致。metadataだけならE=1で成功。

- B=4の参照先でmetadata 4、本文5、E=6は成功。metadataだけでE=5の [空の中間segment](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/thread-store/src/local/rollout_lineage_tests.rs#L50-L103)も成功。E≤Bはinvalid。

- NがUTF-8文字途中、JSON行途中、LF直前、0、EOF超過なら拒否。日本語・CRLF・空白行は元bytesで数え、空白行でordinalを増やさない。

- 未知ordinal 1の後に既知ordinal 1が来る場合、未知行を数えて後続を重複扱いにしない。公式には [再利用を許す試験](https://github.com/openai/codex/blob/822e58cc3d666166c7446c5b1ea2e52f5d09594c/codex-rs/thread-store/src/local/thread_history_materialization_tests.rs#L2485-L2555)がありますが、初期subsetではrawを保持した未検証結果にする。

- 未知record後に既知recordが続き、単純集計の末尾値がEと違ってもunverifiedを維持する。既知1→3のgap、1→1の重複、2→1の逆行、ordinal欠落、未知nested variantも未検証。小数・指数・負数・安全整数外・加算overflow、壊れたJSONはinvalid。

- 多段fork、正しいrevert、空segment、曖昧な候補、欠落祖先、循環、所有者不一致を分ける。欠落・曖昧な祖先は既存の部分export警告を維持し、削除は通さない。

- 同じ展開bytesをplainとzstdで与えて、N・E・prefix SHA・結果を一致させる。N以降だけを変えてもprefix判定は変わらず、壊れたzstd終端は別のsource検査で失敗する。

- 未検証・invalidを含むexportについて、削除CLIの代役への呼出しが0回になることを確認する。

## 既存の保存物と保全契約

### エージェント用メッセージボード

公式0.159.2は[thread storeの削除処理](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/thread-store/src/local/delete_thread.rs)からhostのcleanupを呼び、[coreの登録処理](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/core/src/thread_manager.rs)を通じて[ボードを削除](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/ext/agent-message-board/src/local/lifecycle.rs)します。対象は`agent_message_board_1.sqlite`のroot IDに属する`channels`、`posts`、`subscriptions`、`subscription_opt_outs`です。`deleted_boards`には再作成防止のtombstoneを残します。子IDだけでは親rootのボードに一致せず、archiveはこのcleanupを呼びません。破損DBを公式側が退避・再作成する経路もあるため、読めないDBを「対象データなし」と扱えません。

`session-message-board.mjs`は従来の5テーブルと、存在する場合は`board_templates`の列・型・主キーを検査します。未知のtrigger・view・外部キーやDB整合性の問題があれば停止します。読み取り専用transactionから対象IDの行を主キー順で逐次取得し、テーブル名付きJSONLへ保存します。64bit整数は`$integer`の十進文字列として丸めずに保持します。本文中のJSONやパスを解釈して操作・外部収集することはありません。

保存範囲は`coverage.messageBoard`の`root-board-v1`、テンプレート表がある場合は`root-board-v2`としてdigestに含めます。DBの有無・対象ID・テーブル・member・整数表現を記録し、チャンネルの説明欄があれば保存します。直接削除はボードを持つ対象を保護し、保存済みの削除は対象の全行を元DBと照合してから許可します。別のボードの削除で空のテンプレート表だけが追加された場合、v1の保存内容と現在の対象の全行が一致すれば再利用できます。DB接続とクエリは一回のexport／削除計画内で共有し、確認後と各操作前は作り直します。別接続からのcommit、DBの出現・差し替え、未知版の出現も検査します。

旧保存物は読み続けます。ボードcoverageがなければ、最新のtransactionで未保存のボード情報がないことを確認できる場合だけ削除可能です。新coverageがある場合はDBの有無と対象行の一致を要求します。削除後と索引消去済みの再計画では投稿・チャンネル・購読情報の残存を検出し、tombstoneだけなら完了を妨げません。公式CLIの合成fixtureでも、対象ボードの削除と無関係なボードの保持を検証しました。

### 添付membership metadataと保存同期

公式0.159.2の[`0051_thread_artifacts.sql`](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/state/migrations/0051_thread_artifacts.sql)はthread所有の関連情報を定義し、[`0055_thread_attachments.sql`](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/state/migrations/0055_thread_attachments.sql)で現在の名前へ移行します。thread削除によるcascadeの対象です。`session-attachment-metadata.mjs`は現在の列・型・所有外部キーを検査し、対象IDの行を順序固定で保存します。64bit整数・UTF-8本文を保持し、JSON payloadやパスをたどりません。旧table名・未知構造・同時更新は停止します。

`coverage.attachmentMetadata`に`thread-attachments-v1`を記録し、保存後の変更・確認後の追加・削除後の残存を検査します。旧保存物は現在の対象に未保存の添付情報がない場合だけ削除に使えます。添付先の物理データ、アプリ固有の設定・sidecar、project/worktreeの完全復元はこの保存契約の対象外です。独立したtranscript sidecarの存在を仮定しません。

公開前に全保存memberとmanifestを同期し、再利用する保存物にも同じ同期を行います。バッチも同期してから公開します。exported deletionは確認後の照合を通った保存物とバッチをもう一度同期し、失敗すれば公式CLIを呼びません。POSIXではディレクトリも同期します。WindowsではNodeからディレクトリ同期を要求できないため、ファイルの同期だけを保証範囲にします。OSが同期要求を受理したことは、機器の内部キャッシュや突然の切断・停電に対する保証ではありません。

### 既存bundleの扱い

DB修正は今後のexportと削除前照合を改善します。既に作成されたbundleへ欠けたDB行を追記したり、削除済みの元データを復元したりするものではありません。元セッションが残っている場合は新しいexportを作り、削除計画を再検証します。元セッションを削除済みの場合は、保存済みのraw rollout・追加rollout・DB行・coverageを読み取り専用で確認し、証明できる保存範囲を区別します。確認前に旧bundleを削除・上書きしません。

DBの構造検査が成功しても、削除前の全履歴が残っている証明にはなりません。exportは参照用の保存物であり、Codexへの再取り込みや完全復元を保証しないという[既存の保全契約](../codex/codex-session-management.md)を維持します。

圧縮対応と分けて追跡する残件は次のとおりです。今回の不具合修正をコミットしても、これらの完了を意味しません。

- **型の保守範囲。** [0.159.2の永続化policy](https://github.com/openai/codex/blob/rust-v0.159.2/codex-rs/rollout/src/policy.rs)を基準とし、realtime・response item・eventの保存variantを検証する。将来版や新しい拡張型は追加レビューを必要とする。公式payload定義と合成fixtureを根拠に、正常な履歴を保存・検証・削除まで通す試験と、未知型や破損入力では削除しない試験を対にする。削除停止を解除するためだけに検査を省略しない。

- **保全対象の範囲。** 添付membership metadataは実装済み。アプリ固有sidecarの完全復元は対象外とする。圧縮計画の[フォーク履歴の境界と添付物](ai-dotfiles-compressed-session-plan.md#フォーク履歴の境界と添付物)に現行範囲と根拠をまとめています。外部添付payloadまで削除されると推測しないことが必要です。
- **保存耐久性の外部検証。** ファイル同期と失敗時の削除停止は実装済み。Windowsのディレクトリ同期、外付けdrive・OS・機器ごとの突然の切断や停電後の保持は未検証。圧縮計画の[同時更新と途中失敗](ai-dotfiles-compressed-session-plan.md#同時更新と途中失敗)に検討条件をまとめています。読めることと、停電後にも残ることは同じ保証ではありません。

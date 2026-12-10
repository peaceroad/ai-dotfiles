# ローカル記録の契約とCLI

> [英語の実行用文書](../../../../../../plugins/dot-toolkit/skills/dot-work-priority/references/local-coordinator.md)の全文日本語訳です。実行用の正本は英語版です。

## 何を保存するか

CLIはネットワークを使わず、ジョブ・タスク・送信を実行しない。Python 3標準ライブラリとLinuxの`flock`・`O_NOFOLLOW`を使う。使わない実行経路、同じ担当IDを共有するプロセス、他ホストとの分散排他は対象外である。

可変設定と記録は、必須引数`--state-dir`で選ぶ私用ディレクトリの`ledger.json`に保存する。保存先の親は既存である必要がある。プラグイン配下はCLIも拒否する。リポジトリや他の配布対象からも外すこと。固定パス、実在のチャンネル・相手・案件は同梱しない。

CLIは状態ディレクトリ自体をロックする。`status`と`list`は、空のディレクトリにロックファイルを作らずに状態を確認できる。初期化では、明示的な確認と対象範囲を検証してからディレクトリを作る。既存の台帳に`.lock`があれば、そのファイルも引き続きロックに使う。新しく作る台帳では、同じロックを共有するため、すべての呼出元で更新後のCLIを使う。

保存内容は次のとおり。

- `schema_version`：形式の版。現在は1。未対応版を推測して読まない。
- `store_id`と`revision`：台帳の世代と更新番号。すべての更新で直前に読んだ値を指定する。
- `scope.sources`と`scope.routes`：導入時に与える受信元と経路の識別子。実際の受信資格や送信許可を証明するものではない。変更用コマンドはない。範囲変更が必要なら既存記録を保全し、許可済みの移行を別に設計する。
- `history.confirmed`と`evidence_ref`：過去の保留・既存結果・未確定操作を照合できたか。新設直後は必ず未確認。照合の実施は操作者が担い、CLIは参照の存在・内容・権限を検証しない。
- `primary`：優先処理の`run_id`、`state`、記録時刻`observed_at`。時刻はUTC。起動・終了の実測ではなく、操作者が確認した状態の記録。
- `items`：`event_id`、`source_id`、`message_id`、`thread_id`、`route`、`state`、`worker_run_id`、`ack_id`、`result_id`のみ。本文、素材、要約、認証情報は保持しない。

識別子は1〜200文字のASCII英数字と`_ . : + -`で、先頭は英数字。値は文字列のまま保存し、Slackなどの小数付きIDも数値変換しない。`thread_id=null`を根メッセージIDに書き換えない。送信時の解決は元サービスの契約に従う。IDに文章・秘密を埋め込まない。許可文字の検査は秘密検出ではない。形式が合わない実IDは切り詰め・丸め・別ID化で通さず、既存の管理基盤を使うか対応を明示的に設計する。

## 導入と操作

`C`にはこのスキルの`scripts/coordinator.py`、`S`には許可済みの私用保存先を指定する。`STORE`と`REV`は各操作直前の`status`または`list`の返値を使う。以下の識別子は架空であり、実運用の値へ読み替える。

```sh
python3 -B "$C" --state-dir "$S" status
python3 -B "$C" --state-dir "$S" list

# 初回導入または復旧方針を確認した後だけ実行。過去の記録は復元されない。
python3 -B "$C" --state-dir "$S" init --confirm-new-store \
  --json '{"sources":["source-demo"],"routes":["direct","scheduled"]}'

# 元の受付先、実行基盤、成果物から残作業と未確定操作を照合した後。
python3 -B "$C" --state-dir "$S" confirm-history \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"evidence_ref":"reconciliation-demo"}'

# 各更新後にSTOREとREVを読み直す。架空の待機状態を実在状態として登録しない。
python3 -B "$C" --state-dir "$S" set-primary \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"run_id":"run-demo","state":"waiting"}'

python3 -B "$C" --state-dir "$S" enqueue \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"event_id":"event-demo","source_id":"source-demo","message_id":"message-demo","thread_id":null,"route":"direct"}'

# 受付返信を確認したときだけ記録。pendingのまま記録できる。
python3 -B "$C" --state-dir "$S" record-ack \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"event_id":"event-demo","ack_id":"ack-demo"}'

python3 -B "$C" --state-dir "$S" transition \
  --expect-store "$STORE" --expect-revision "$REV" \
  --json '{"event_id":"event-demo","worker_run_id":"worker-demo","state":"in_progress"}'
```

`--json -`で標準入力から渡せる。成功は終了コード0、入力・記録・安全検査・I/Oの失敗は2。エラーは入力本文やOSのパス詳細を出力しない。状態照会に記録がない場合は`record_status=unconfirmed`、`items=null`、`claim_block=state_missing`。空配列を返して確認済みの空キューに見せない。

`init`以外は保存先・記録を暗黙に新設しない。`init`は既存台帳や不明ファイルを上書きしない。新しい実在イベントは履歴未確認でも登録できるが、`confirm-history`で元の作業との照合を記録するまで着手できない。新設したことと、過去に案件がなかったことは別である。

## 着手、所有、状態遷移

優先処理は`running`、`waiting`、`stopped`、`failed`、`completed`、`unknown`を区別する。未記録または`unknown`、履歴未確認、`running`の間は、案件の`in_progress`への遷移を拒否する。`waiting`では着手できるが、実行中の副作用が残っていないことを外側で確認する。

別実行への置換は、現在が`running`、`waiting`、`unknown`なら拒否する。元の実行を照合して必要な許可を得たときだけ、`set-primary --replace-run EXACT_OLD_RUN_ID`で置き換えられる。この引数は承認を取得する機能ではない。時刻による自動解放はない。

履歴未確認、または随時案件が`in_progress`・`unknown`なら、優先処理の`running`登録を拒否する。これはCLIの記録境界であり、外側で起動済みの処理を止めるものではない。優先処理は実際の起動直前に登録し、登録に失敗したら起動しない。復旧中に既存の実行を発見した場合は元の実行基盤を正本として扱い、履歴の照合前に新規起動しない。実際の停止・待機を確認してから状態を変更する。

案件の遷移は次のとおり。

- `pending → in_progress`で担当を取得する。
- `pending → cancelled`で、元の依頼の取消を確認した担当が未着手のまま終端化する。優先処理の実行中や履歴未確認でも可能だが、確認できた当該依頼だけを対象とする。
- `in_progress → approval_wait / unknown / delivered / failed / cancelled / pending`。
- `approval_wait → in_progress / unknown / failed / cancelled / pending`。
- `unknown → in_progress / failed / cancelled / delivered / pending`は、外部操作の結果を先に照合したときだけ使う。CLIは照合を実施しない。
- `failed → pending`で同じ担当が再投入できる。再試行の許可と元操作の安全性は別に判断する。
- `delivered`と`cancelled`は終端。同じ状態の再確認は可能。

非pending状態には担当IDが必須で、同じ担当だけが更新できる。`pending`へ戻すと担当を解放する。強制奪取・時刻による失効はない。担当が失われた場合は[復旧](recovery.md)へ進む。

`delivered`には、実際に確認できた結果の`result_id`が必要。`ack_id`・`result_id`は一度記録した別の値に置き換えられない。登録済みイベントを再登録しても、同じ識別情報なら既存案件を返し、状態は戻さない。識別情報の衝突や、同じ受信元・メッセージを別イベントとして登録した場合は拒否する。

`store_id`または`revision`が古い更新は拒否する。値を機械的に差し替えて再試行せず、最新記録と実際の操作を照合して判断し直す。台帳の巻戻しは同じ世代・revisionを再現し得るため、これだけで古いバックアップの再使用を検出できるとは限らない。

## ファイル保護と保証の範囲

状態ディレクトリは現ユーザー所有の0700、ファイルは0600・通常ファイル・単一hardlinkに限定する。パス要素のsymlink、不正権限、壊れたJSON、重複キー、未対応形式、定義外キーを拒否する。権限を広げて検査を迂回しない。

JSON入出力は2MiBまでで、終端案件も台帳に残る。容量上限に達すると受付や状態更新が拒否される。自動削除・圧縮は行わないため、継続運用では容量を確認し、必要になったら書込みを止めて既存記録を保管し、[復旧と同じ照合手順](recovery.md)で許可済みの新世代へ移行する。上限到達は作業や送信の完了を意味しない。

ローカルの排他と同一ディレクトリ内の一時ファイル・`fsync`・原子的置換を使う。更新後に失敗した場合も、保存済みかを読み戻してから再試行する。外部送信は同じトランザクションではない。`ack_id`や`result_id`がないだけで未送信と判断しない。CLIを使わない経路、OS障害、別ホスト、状態の巻戻しまで含む完全な排他・永続性は保証しない。

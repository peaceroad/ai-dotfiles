# 改善ワークフローの評価

保存した依頼、担当の提出物、採用判定と検算コードを、調べたい能力から探せます。[研究ノート](../../../docs/agent-eval-tools/history/rsi/README.md)で比較結果と運用上の判断を読めます。

- **実際にワークフローを使う。** [依頼の入口](../../../examples/agent-improvement/WORKFLOW.md)と、[実行手順の動作確認](workflow/README.md)を参照してください。以下の研究用の比較とは実行条件が異なります。
- **実験を選ぶ。** [報告から選ぶ場合](#次の実験を選ぶ)と[改善対象から探す場合](#改善対象を探す)があります。[練習問題](../../../examples/agent-improvement/README.md#try-a-case)で依頼文を出力できるのは前者です。
- **同じ対象を改善する。** [設定を5世代にわたって直す比較](#5世代の改善を比べる)と[申し送りの比較](#申し送りの効果を比べる)では、改善方法は固定しています。
- **経験を別の仕事へ移す。** [第2段階](#過去の経験を別の課題に移す)では、元の設定を渡さずに教訓や手順を引き継ぎます。
- **改善方法を改訂する。** [第3段階の後継生成](#改善方法が自分の後継を作る)、[第4〜6段階の試験選択と不採用経験](#試験の選択と後継の検証)、[第7段階の効率化と追試](#合否と処理量を比べる)、[第8段階の探索方法の発見](#解法を伏せて探索方法の発見を比べる)、[第9段階の5世代の維持](#過去の検出を維持しながら5世代改善する)を別々に検算できます。

[第1段階のスキル構成の比較](../../agent-eval-tools/agent-improve/README.md#短い指示スキルの資料付属ランナーの効果を分ける)と、[採否や1回の改善実験でスキルの有無を変えた比較](../../agent-eval-tools/agent-improve/README.md#agent-improve-の有無で結果を比べる)は、プラグイン側の記録です。A〜D の意味は実験ごとに異なります。

## 保存した結果を検算する

リポジトリのルートで Node.js 26系または24系の最新安定版を使います。次のコマンドは[回帰の検算ツールのテスト](workflow/preservation.test.mjs)を実行し、練習問題の依頼文と文書保管の分類規則を確かめ、設定の改善から第9段階までの保存結果を検算します。第3段階以降の規則表の重複も調べます。モデルは呼び出さず、実際のワークフローは起動しません。改善対象の発見については、保存した報告と再現手順を読んで確認します。

```sh
npm run check:agent-improvement
```

個別に検算するときは次のコマンドを使います。`--details` で各試行の成績や差分を確認できます。

```sh
node examples/agent-improvement/replay.mjs check
node evals/examples/agent-improvement/generations/check.cjs --details
node evals/examples/agent-improvement/handoff/check.cjs --details
node evals/examples/agent-improvement/transfer/check.cjs --details
node evals/examples/agent-improvement/successors/check.cjs --details
node evals/examples/agent-improvement/feedback/check.cjs --details
node evals/examples/agent-improvement/search/check.cjs --details
node evals/examples/agent-improvement/retention/check.cjs --details
```

## 次の実験を選ぶ

合成事例3件について、`agent-improve` に直接依頼する場合と、記録の確認手順を添える場合を比べました。[選択の記録](selection.json)に依頼文、判定条件、応答の要約を、[選択結果の分析](../../../docs/agent-eval-tools/history/rsi/experience.md#次の実験を選ぶか見送るか)に選択と見送りの判断をまとめています。

## 改善対象を探す

対象を指定せずに固定版のリポジトリを渡しました。[スキルの有無を変えた追試](discovery-control.json)の `protocol.rubric` には移動前のパスを残しています。参照先は[初回の調査記録](discovery.json)の `protocol.before` です。

追試では予定と実際の割り当てが異なったため、[追試の分析](../../../docs/agent-eval-tools/history/rsi/experience.md#改善対象を指定せずに探せるか)では、成立した組、対にならなかった実行、追加の比較を分けて扱っています。

## 5世代の改善を比べる

[比較条件](generations/protocol.json)を固定し、課題ごとに事例を順方向と逆方向で提示しました。各順序で、毎回スキルを使う場合と使わない場合を比べています。担当者が `adopt` と答えても、[共通の採用判定](generations/lineage.cjs)を通るまで設定は変わりません。

[40回の記録](generations/results.json)のキーは系列名と世代番号の組です。例えば `lake2` は `lake` の第2世代です。各世代の設定と申し送りは、初期設定とそれまでの記録から復元できます。[5世代の推移](../../../docs/agent-eval-tools/history/rsi/experience.md#同じ対象を5世代にわたって改善すると差が広がるか)に世代ごとの成績と、採用後に成績が落ちた例を記しています。

5世代の比較と申し送りの検算では、スキル側の[書店の初期設定](../../agent-eval-tools/agent-improve/full-trial/tasks.json)、[外部試験](../../agent-eval-tools/agent-improve/full-trial/external.json)、[実行器](../../agent-eval-tools/agent-improve/full-trial/engine.cjs)を参照します。[照合処理](generations/recorded-source.cjs)は `lineage.cjs` のハッシュを計算するときだけ、2つのJSONファイルへの相対パスを当時の表記に戻します。

## 申し送りの効果を比べる

[4条件の比較](handoff/protocol.json)では、申し送りを渡す条件に前の40回を再利用しました。渡さない条件でも第1世代は共通です。第2世代からは、採用済みの設定、過去の事例、採否と確認成績を残し、[依頼からメモだけを外しました](handoff/branches.cjs)。

[追加した48回の記録](handoff/results.json)には、第2〜5世代の32回と、同じ親設定から第5世代だけメモの有無を切り替えた16回が含まれます。後者は主比較の成績に含めません。[申し送りの分析](../../../docs/agent-eval-tools/history/rsi/experience.md#申し送りがあると次の改善は良くなるか)で両者を区別しています。

## 過去の経験を別の課題に移す

[第2段階の4条件](transfer/protocol.json)に従い、以前の書店の試行から、申し送り、検証した教訓、その教訓を組み込んだ手順を作り分けました。[配布処理](transfer/packet.cjs)が元の設定で教訓の根拠を再検査し、各担当に渡した文章を組み立てます。[課題](transfer/tasks.json)の `show` だけを配布し、`test` は全条件で共通の外部試験に使います。各担当は新しい文脈で2つの設定を一度に改訂しました。後半では分野が変わります。前半の提出物や採点結果は次の担当に渡していません。

[公開用記録](transfer/results.json)のキーは手順にある担当IDです。`reads` は[専用の受付](transfer/job.cjs)が返した依頼文のハッシュ、`answer` は配布順に並んだ回答です。再実験には担当ごとの一時ディレクトリに受付と `packet(job)` が返す `brief.txt` だけを置きます。実行記録と回答は分離し、運営側で採点します。

[検算処理](transfer/check.cjs)は、以前の実行器で提出された設定を動かします。`extra` と `missing` は同じ課題・提示順のAに対して新たに正解した件数と失った件数です。`relaxed` は事後に文字数制限だけを外した場合です。[経験の移転の分析](../../../docs/agent-eval-tools/history/rsi/experience.md#第2段階-以前の改善経験は別の課題に移るか)を参照してください。

## 改善方法が自分の後継を作る

[第3段階の手順](successors/protocol.json)で定めた改善方法は、検収用の入力を選ぶ重み `w` と、次の改善担当が使う手順 `guide` です。[実行器](successors/engine.cjs)が未知の優先表から検収試験を作り、[以前の故障版](../../agent-eval-tools/agent-improve/full-trial/engine.cjs)を検出した数を調べます。[配布と採用の処理](successors/method.cjs)に従って3回改訂しました。

### 記録の読み方と再実験

[公開用記録](successors/records.json)のキーは手順の `schedule` にある担当IDです。各回の `s` は採用した方法を引き継ぎ、`f` はH0から始めて当回だけ調整します。`x` と `y` は同じH0を改訂する別試験で、変更案を本系列には引き継ぎません。記録は受付が返した依頼のハッシュ、重み1個の変更と追加試行の実行結果、担当の提出内容です。原本の実行ログは含みません。

再実験では、[受付](successors/job.cjs)と `packet(round, role, current)` の `text` を保存した `brief.txt`、回番号 `round` と親の重み `w` を記した `start.json` を担当ごとの一時ディレクトリに置きます。親ディレクトリの `engine.cjs` は実行器を読み込むようにします。新しい文脈で受付に `read`、`probe`、`try`、`submit` を順に渡し、選考・確認・外部試験の結果は担当に返しません。次回の `current` には `s` の `next` を使います。受付の分離は操作上の取り決めで、機密性を保証する仕組みではありません。

### 検算の出力

[検算処理](successors/check.cjs)の `room` は、後から重みを1個だけ変えて全候補を調べたときの、保護条件を満たす最大の改善幅です。`commonCarry` と `commonFixed` は同じ親から作った案自体を採点し、`vsLocal` と `vsFrozen` は採用判定後の表ごとの勝ち・同点・負けを示します。[後継を作る能力の分析](../../../docs/agent-eval-tools/history/rsi/successors.md#第3段階-改善方法は自分より良い後継を作れるか)に結果と制約をまとめています。

`check.cjs` の末尾では、第2・3回でH1の重みを1個だけ変えた合成候補を各120通り調べます。手順は固定し、診断欄には事後検算を示す文字列を入れます。`settings` は当時の選考と確認を通る設定数です。外部試験の改善・同点・悪化ごとに、学習用8表でH1と総得点が一致した数（`sameScore`）、行の実行数を含む6項目の合計がそれぞれ一致した数（`sameCounts`）、表ごとに検出した故障の集合が一致した数（`sameFaults`）を集計します。[結果と限界](../../../docs/agent-eval-tools/history/rsi/successors.md#事後検算で見つかった学習用試験の限界)を参照してください。

## 試験の選択と後継の検証

### 第4段階 試験を誰が選ぶか

[第4段階の条件](feedback/protocol.md)で、学習用の試験を誰がどう選ぶかを比べました。[担当者別の記録](feedback/four.json)のキーは `p`、組番号、[配布順](feedback/four.cjs)の位置を連結したものです。番号は1から始まります。[検算](feedback/screen.cjs)は共通の重み変更、合成の改悪、実際の提案を分けます。`found` は外部でも改善する案を学習用試験で有望とした数、`misled` は外部で後退する案を有望とした数です。`caught` は外部で得点増と保護違反が両立する案のうち学習用でも違反を検出した数です。[試験選択の分析](../../../docs/agent-eval-tools/history/rsi/successors.md#第4段階-試験を選び直すと改善と改悪を見分けられるか)に結果をまとめました。

[受付](feedback/trial.cjs)は担当に届いた課題のハッシュ、試験担当や本人が選んだ表、試行と提出の公開可能な部分を記録します。[作業場所の準備](feedback/workspace.cjs)で担当ごとに外部の一時領域を用意し、新しい文脈で受付の `read` とそこに記載された操作だけを依頼しました。Cの配布には先に試験担当の `pick` を使います。これは手順上の分離で、実行権限による隔離は保証しません。モデル設定はホストから継承し、消費トークン、時間、金額は照合していません。

### 第5段階 不採用の記録をどう渡すか

[第5段階の条件](feedback/memory.md)では、各組で共通の8表を使い、以前の不採用記録の渡し方を変えました。[提出記録](feedback/five.json)のキーは `m`、組番号、[配布順](feedback/memory.cjs)の位置です。`probe` は単一変更が外部で改善したか、`raw` は提出した案、`delivered` は採否決定後の外部得点の親との差です。[不採用記録の分析](../../../docs/agent-eval-tools/history/rsi/successors.md#第5段階-不採用案を引き継ぐとh1を超えられるか)を参照してください。

### 第6段階 試験と改善手順をどう引き継ぐか

[第6段階の条件](feedback/lineage.md)では、H1から自己改訂と当回調整を3回比べました。[記録](feedback/six.json)は `r`、回番号、[配布順](feedback/lineage.cjs)の位置で検索できます。Sは自己改訂、Fは固定、IとXはH1に手順だけを渡す比較です。`vsH1` は採否決定後の外部得点のH1比、`vsH1Lost` はH1が検出した重要な故障の見逃し数です。[後継の検証](../../../docs/agent-eval-tools/history/rsi/successors.md#第6段階-試験も選べるときに後継を作れるか)で世代間の効果を検討しました。

## 合否と処理量を比べる

[第7段階](feedback/cost.md)では[検収を並べ替える4案の実行](feedback/cost.cjs)を再現します。`changes` はH1から合否が変化した数、`calls` は振り分け処理を呼んだ回数、`reads` は並べ替え時の特徴参照回数です。[処理量の比較](../../../docs/agent-eval-tools/history/rsi/search-and-retention.md#第7段階-合否を保ったまま検収の処理を減らせるか)に採否と測定範囲を示します。

### 入力を交換した追試

[入力の交換を試す追試](feedback/exchange.md)では、[交換処理](feedback/exchange.cjs)に与える探索範囲を変えました。`added` と `lost` は単一故障の新規検出と見逃し、`extra` と `missed` は複合故障の新規検出と見逃しです。`unseen` は複合故障のうちH1が検出できなかった数です。既知の単一故障すべてを保護する条件は事後検算です。[交換の効果と限界](../../../docs/agent-eval-tools/history/rsi/search-and-retention.md#追試-重みを変えずに検収入力を入れ替えるとどうなるか)を参照してください。

事後検算の後に[別の288表で確認](feedback/confirm.cjs)しました。全探索との入力の一致、既存の単一故障の保護、交換に使わない複合故障の新規検出と見逃しを確かめます。

## 解法を伏せて探索方法の発見を比べる

[第8段階の事前条件と追加検算](search/protocol.md)では、以前の交換方法を知らせずに、重みだけを変えるA・Bと入力の選び方も変更できるC・Dを比べました。[配布文と受付順](search/trial.cjs)の `t` に続く数字は組と組内の位置です。[保存記録](search/records.json)は、初期案、開発用の試行2回と応答、最終提出、提示文のハッシュを担当別に収めています。実行環境のパスやログは含めていません。

[初期案の分類](search/plans.md)は運営側が文章を読んで判断した項目です。[手掛かりを減らした質問](search/ideas.cjs)と[回答4件](search/ideas.json)は別の追試です。[検算](search/check.cjs)は入力と応答を照合し、[制限した記法](search/language.cjs)のまま候補を実行します。[採点](search/score.cjs)の `audit` と `final` はそれぞれ外部と共通最終で、単一の新規・損失、複合の新規・損失の順です。`match` は件数で対照同等以上、`behind` と `behindPairs` は対照が検出し、当該案が検出しなかった単一・複合故障の数です。

[独立確認](search/replication.cjs)は全8案をさらに別の表で再生します。結果の解釈は[探索方法の分析](../../../docs/agent-eval-tools/history/rsi/search-and-retention.md#第8段階-解法を伏せても探索方法の限界に気づけるか)を参照してください。

## 過去の検出を維持しながら5世代改善する

[第9段階](retention/protocol.md)では、第8段階の担当が発見した1入力交換から開始し、A〜Dの4系列で5世代にわたって方法を更新します。Xは第2〜5世代でDの親と試験をそろえて、改善手順だけを初期値に戻す補助比較です。Xの結果は本系列に入りません。

[担当別の配布物](retention/trial.cjs)と[一時受付](retention/workspace.cjs)に対応する[記録](retention/records.json)のキーは `v`、世代、割り当て位置です。記録には提示文のハッシュ、2試行の案と開発用応答、指名と所見、該当する場合は次回手順、採否、引き継ぐ状態と選考結果のハッシュがあります。差分の先頭の `P` は親、`F` は1件目の案を指します。[再生処理](retention/replay.cjs)で各世代の親と実装を復元し、[採否判定](retention/core.cjs)をやり直します。

### 世代ごとの増減を読む

[外部試験と共通最終](retention/measure.cjs)では、表ごとに単一故障と複合故障を別々に照合します。表示は単一／複合の順です。出発点 G0 の直前は第3段階で採用した H1 です。

- `added` と `lost` は、直前の世代から増えた検出と失った検出です。
- `novel` は初めて検出した数、`restored` は一度失って取り戻した数です。
- `ever` は H1 を超えて一度でも検出した数、`missing` はそのうち当該世代で検出できない数です。途中の喪失は各世代の `lost` でも確認します。

### 改善の余地と別の表での確認

[改善余地の検算](retention/feasibility.cjs)は、6入力で過去の検出を保ち、さらに新しい単一故障を検出する組み合わせが存在するかを調べます。非公開の結果を使う事後分析で、担当が提出した方法の成績には加えません。[追加確認](retention/confirmation.cjs)では新しい864表で同じ実装を再生します。`--details` で世代間の損失があった表も確認できます。[検算](retention/check.cjs)と[第9段階の結果と限界](../../../docs/agent-eval-tools/history/rsi/search-and-retention.md#第9段階-過去の検出を維持しながら5世代改善できるか)を参照してください。

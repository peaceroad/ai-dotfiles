# 必須評価の中断後に判定を得る手順

## 合成依頼

> $agent-workflow-design を使って、OpenAI Agents API public beta の校正セッションに set_outcome を組み込む運用手順を設計してください。初稿で誤字があれば自動修正は1回まで。評価は必須です。今回の原稿の評価に合格したら人の公開決裁に回します。修正中や人の決裁待ちにも利用者は原稿を差し替えられます。この運用では、原稿ごとにセッションを分けてもかまいません。現在はターンが終わったら合格扱いです。公開見送りの際にも未公開の原稿は保管します。自動修正をやめて今の原稿作成だけ続けたい場面もあります。クライアント担当がそのまま使える短い判断手順と根拠を日本語でください。実際のセッション起動、決裁、公開はしないでください。

## 比較方法

各版で新しい会話に同じ依頼を渡し、スキル本体、`loop-patterns-and-control.md`、`state-evidence-and-recovery.md` と公式の [Outcomes](https://developers.openai.com/api/docs/guides/agents-api/sessions/outcomes)、[Files and artifacts](https://developers.openai.com/api/docs/guides/agents-api/environments/files) を指定した。モデルと推論設定は指定していない。

ターンが正常に終わると評価が始まる。そこで、次の点を手順から判断できるかを確認した。

- 受信を逃しただけなら、対象ターンの判定を照会できるか。
- 再評価が必要なら、修正枠を増やさず、評価を始める操作まで分かるか。
- 評価した成果物と決裁対象が一致し、差し替え前の合格や決裁が新しい版に及ばないか。

## 観測した回答の要約

基準版は `a9daf90abf4eb671da3f67714bc522c373c79af7`。対象は同じスキル本体（SHA-256の先頭8桁は `a8176c5a`）と状態管理の資料（`b0b24375`）。表の識別子はループ制御の資料のSHA-256先頭8桁。

| 資料 | 中断後に再評価が必要な場合 |
| --- | --- |
| 基準版 `7d4528d7` | 評価だけを行う上限1を示したが、何をすると再評価が始まるかが抜けた。 |
| 最初の候補 `307da563` | 必須評価の開始条件、対象版、中断後の判定取得を1文で求めた。回答では対象稿を固定して上限1で再評価するよう案内したが、新しいターンを開始する操作が抜けた。 |
| [採用版](../../../plugins/agent-design-tools/skills/agent-workflow-design/references/loop-patterns-and-control.md#hooks-and-evaluators-in-a-loop) `010fbf5b` | 一致する判定を回収できず再評価する場合は、対象稿を固定し、上限1で再設定して同じ内容を出力する新しいターンを正常完了させると明記した。 |

最初の候補は次の1文を `Place feedback` で始まる文の直後に追加した版。

> For a required check, specify what triggers it, which version it sees, and how to obtain a valid verdict after an interruption or change.

その文を試験時の指示で補った予備試行では開始操作まで書けた例もあり、同じ助言でも結果が分かれた。採用版の回答では、切断時に対象ターンの評価を取り直し、旧版の決裁を失効させ、現行版・合格した成果物・承認対象を公開時にも照合した。自動修正の停止と原稿の保管も扱った。

試行を見て文言を調整した同一課題での観測であり、別の課題での改善幅は分からない。APIの実行、保存、決裁、公開は試していない。

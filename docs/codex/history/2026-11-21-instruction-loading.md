# 共通指示を設計したときの読み取り上限

## 2026年11月21日に確認したCodexの実装

2026年11月21日に確認したOpenAIのCodex公開リポジトリのコミットは [`66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c`](https://github.com/openai/codex/commit/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c) です。この版では、次の3点が読み方の判断に関わります。

- **モデル向けの指示。** GPT-6.2 Astra向けの指示は、独立した検索や読み取りを1回の `functions.exec` で並行実行し、各結果を確認するよう促しています。並行実行と、複数の長い本文を同じ出力枠でモデルに渡すことは別の判断です。名前やサイズの取得はまとめられますが、必要な指示本文はファイルごとに出力枠を分けます。[モデル定義](https://github.com/openai/codex/blob/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/models-manager/models.json#L258)
- **内側の出力上限。** ファイルを読むために使う `exec_command` の既定の出力予算は10,000トークンです。プロセスが正常終了しても、返される本文には出力制限が適用されます。[既定値](https://github.com/openai/codex/blob/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/core/src/unified_exec/mod.rs#L74)・[既定値の適用](https://github.com/openai/codex/blob/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/core/src/unified_exec/mod.rs#L218)・[出力の切り詰め](https://github.com/openai/codex/blob/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/core/src/unified_exec/output.rs#L40)
- **外側の出力上限。** 内側の読み取りがそれぞれ収まっても、`functions.exec` からモデルに返す結果には別の出力予算があります。この版の既定はこちらも10,000トークンです。複数の完全な本文をまとめると、外側で一部が省略され得ます。[外側の既定値](https://github.com/openai/codex/blob/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/code-mode-protocol/src/runtime.rs#L17)・[結果を予算内に収める処理](https://github.com/openai/codex/blob/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/code-mode-runtime/src/output/output_render.rs#L62)・[対応するテスト](https://github.com/openai/codex/blob/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/code-mode-runtime/src/output/output_render_tests.rs#L24)

上記の実装を調べた後、[出力予算を変えた再現試験](../../../evals/codex-agents/runs/gpt-6.3-waiting/README.md#読み取りの内側と外側)でも、内側に全文が届き、外側で中央だけが欠ける場合を確認しました。この指示で実タスクの成功率がどれだけ変わるかは未測定です。

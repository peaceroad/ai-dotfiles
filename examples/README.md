# 目的から実例を選ぶ

ここには、エージェントに渡す手順、単体スキル、プラグインの実例があります。それぞれ個別に試せます。

## 改善対象を探して試行を重ねる

[`agent-improvement/`](agent-improvement/README.md) は、過去の改善を維持しながら次の変更案を比較するワークフローです。エージェントに [WORKFLOW.md](agent-improvement/WORKFLOW.md) と調べるプロジェクトを指定します。最初は対象と比較方法の提案までを頼めます。

[日本語の依頼例と再開方法](../docs/agent-improvement/README.md) · [保存済みの実験結果を検算する](../evals/examples/agent-improvement/README.md#保存した結果を検算する)

## WebページやPDFを読み手の言語で説明する

[`gemini-in-chrome/explain-page/SKILL.md`](gemini-in-chrome/explain-page/SKILL.md) は、Gemini in Chrome向けの指示の作例です。対象の選び方、回答言語の決め方、非公開リンクを回答に含めないための条件を読めます。たとえば、英語の資料について日本語で「このページの要点を教えて」と頼んだときの扱いを確認できます。

## 2つのスキルのファイルを比較する

[`skill-diff-plugin/`](skill-diff-plugin/README.md) は、同じスキルの手元の版と配布元の版を比較するプラグインの例です。比較するフォルダは自分で用意します。両者の共通の出発点となった版も指定すると、差のあるファイルがどちらの側で変わったかを調べられます。

[比較用CLI](skill-diff-plugin/README.md#cli-no-third-party-dependencies) にはPython 3.12と、リンクをたどらずにファイルを開けるPOSIX環境が必要です。Windowsには対応していません。MCP経由で使う場合は[追加のセットアップ](skill-diff-plugin/README.md#optional-mcp-setup)が必要です。

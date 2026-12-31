# 組み込みのskill-creatorの版と設計スキルの使い分け

2026年11月21日に、Codexの[確認コミット `66618f0`](https://github.com/openai/codex/commit/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c)と8月13日版を比較しました。両版の`SKILL.md`は同じGit blobで、参照資料、UIメタデータ、アセット、ライセンスにも差はありませんでした。変わったのは`scripts/`です。[8月13日版の配布内容](https://github.com/openai/codex/tree/5e32f728f1f86a967c6be057351f12505778df8f/codex-rs/skills/src/assets/samples/skill-creator)・[確認時点の配布内容](https://github.com/openai/codex/tree/66618f0512ccd43ebd9784f3f0af3f9e93ca6d0c/codex-rs/skills/src/assets/samples/skill-creator)

- **9月1日** — リポジトリ全体のPython整形で、`generate_openai_yaml.py`、`init_skill.py`、`quick_validate.py`の3本が更新されました。上記2版の各ファイルをPythonの抽象構文木で比較すると3本とも一致します。スキルの選択条件や作成手順を改める変更は確認されていません。[整形コミット #42109](https://github.com/openai/codex/commit/84aa75204ad604bcf498df180d128181c89b2f0b)
- **8月13日** — 作成指針と検証の改訂で、短く識別しやすい説明、用途別の参照、依頼に合った作成手順が明確になりました。複雑さやリスクに見合う場合に独立した実行検証を使い、初期化時の雛形を簡素にし、検証器で未完成のプレースホルダーを検出する方針もこの版に含まれます。[作成指針の改訂 #38384](https://github.com/openai/codex/commit/5e32f728f1f86a967c6be057351f12505778df8f)

組み込みスキルの配布時期は製品によって異なります。手元の作成指針は`skill-creator/SKILL.md`で確認できます。上の2版は本文が同じなので、どちらの配布内容と一致するかを調べるには、`scripts/`の3ファイルもそれぞれの版と比較してください。

このページの使い分けは各スキルの指示から整理しました。[スキル名を指定しない複合依頼](../../../evals/agent-design-tools/prompt-design/skill-discovery-and-routing.md#スキル名を指定しない複合依頼)では、複数のスキルを参照した例があります。自動選択の精度や、どの時点で各スキルを選んだかは測定していません。

設計の経緯は[旧Astraガイドとの照合](astra-blog-review.md)、[GPT-6.2の評価](gpt-6.2-design-review.md)、[ワークフローの初回改訂](../../agent-workflow-design/history/initial-review.md)と[再監査](../../agent-workflow-design/history/second-review.md)に残しています。

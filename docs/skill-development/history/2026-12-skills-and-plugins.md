# Codexのスキルとプラグインの調査範囲

[スキルとプラグインのガイド](../codex-skills-and-plugins.md)の全体は2026年9月時点の調査です。2026年12月にスキルの初期一覧、プラグイン形式、OpenAI向けの設定、開発用コマンドと復旧手順を再確認しました。[Agent Skills仕様](https://agentskills.io/specification)、[Agent Plugins仕様](https://agent-plugins.org/specification)、[OpenAIのパッケージ作成ガイド](https://developers.openai.com/plugins/build/plugins)を参照しています。クライアントごとの対応状況は利用する版で確認してください。

## 作成ツールが案内する保存先

調査した `skill-creator` の手順には、保存先を指定しない場合に `$CODEX_HOME/skills` または `~/.codex/skills` を使う記述がありました。参照したOpenAIの資料では、ユーザー用とリポジトリ用に `.agents/skills` を案内していました。これだけで旧パスの廃止や今後の既定値は判断できません。作成先と実際に読み込まれる場所を照合してください。

## プラグインの利用と作成の違いを調べたときの条件

`plugin-creator-agent-plugins`がportable packageの作成、検証、配布を扱うのに対し、`plugin-management`は既存プラグインを利用する側の発見、接続、権限、依存関係、削除を扱います。2026年8月31日に確認した`openai-curated-remote`版の指示では、まず利用可能な組み込み機能、次に接続済みプラグインを選び、外部サービスやデータソースが必要で既存の手段ではアクセスできない場合にだけ、新しいプラグインを検索・提案します。

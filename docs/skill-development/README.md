# 開発中のスキルを使う

自分で編集しているスキルを手元で試す場合、まず[どの場所から読み込まれるか](codex-skills-and-plugins.md#ローカルスキルの読み込み場所)を調べます。同名のスキルが複数の経路から読み込まれないよう、導入方法を確認してください。

## 編集元を決める

- **指示や資料を繰り返し直す**なら、[開発元を直接参照するリンク](../skill-links.md#コマンドから登録変更解除する)を作ると、変更のたびにコピーせずに済みます。
- **配布したときの動作を確かめる**なら、[プラグインを検証](../agent-plugin-tools/README.md)した上で、[単体スキルと重複しない環境](codex-skills-and-plugins.md#ローカル開発の二つの経路)で導入を試します。
- **構成から検討する**場合は、[スキルとプラグインの違い](codex-skills-and-plugins.md#スキルとプラグインの関係)や[用途別の選び方](codex-skills-and-plugins.md#用途別の選び方)を確認してください。

## 利用者の設定や記録を置く

[`~/.agents/` とプロジェクトの使い分け](../agents-directory.md)を確認し、必要に応じて[利用者の設定](agents-config-local-convention.md)と[作業記録](agents-notes-local-convention.md)の規約を参照してください。

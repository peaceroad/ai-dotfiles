# dot関連の現行ソースをまとめて確認する

dot-toolkitと関連パッケージを変更したときに使う、ローカルの読取専用検査です。通常のdot作業、クラウドの定期保守、起動時の確認には追加しません。

## 公開ソースを確認する

ai-dotfilesのルートで実行します。Node.jsの要件はリポジトリの`package.json`に従います。

```sh
npm run check:dot-sources
```

検査処理自身の合成テストを実行してから、現行ソースを確認します。対象は協業・開発スキルを含むdot-toolkit、標準導入候補のagent-design-tools・agent-eval-tools・agent-plugin-toolsと、dot関連の日本語ガイド、共通の定期実行本文です。

## 関連する非公開ソースも確認する

設定済みの指示や関連プラグインを持つリポジトリがある場合は、そのローカルパスを明示します。利用・読取りが許可された対象だけを指定してください。

```sh
node scripts/check-dot-sources.mjs --related-root <configured-instructions-repository>
```

追加先の`plugins/`、`dots/`、関連プラグインの`docs/<plugin>/`と`docs/operations/`を読みます。`dots/<dot>/ai-dotfiles/agents/plugins/`の設定済みパッケージと、`dots/<dot>/ai-dotfiles/agents/skills/`の設定済み単体スキルも対象です。公開用の空欄テンプレートと個別設定の本文を同一にはしません。

検査はネットワーク取得、登録、導入、更新、ログ保存を行いません。非公開ソースを指定した結果にはその相対パスや設定上の名前が含まれることがあるため、結果をそのまま公開リポジトリへ保存しません。

## 確認することと限界

- パッケージの構造は、既存の[検証器](../../plugins/agent-plugin-tools/skills/plugin-creator-agent-plugins/scripts/validate-agent-plugin.mjs)で確認します。設定済み単体スキルも、必須のSKILL.mdとfrontmatterを同じ検証処理で確認し、同梱参照をリンク検査の対象にします。
- Markdownの通常のインラインリンクとATX見出しへの参照を確認します。コード例、外部URL、空欄テンプレートのリンク値は対象外です。任意のMarkdown方言や外部URLの到達性は検証しません。
- `skill-selection.md`の追加候補を、対応するソースの名前・完全なdescriptionと照合します。単体スキルはそのdotのソースと照合します。プラグインは、そのdotの設定済みパッケージ、関連リポジトリ直下の共通パッケージ、公開パッケージの順に存在する取得元を使います。優先する取得元が不完全な場合に別の取得元で代用せず、ファイルも混ぜません。候補のためにクラウドのINDEXや採用記録を変更しません。
- 保存済みの`dots/<dot>/ai-dotfiles/agents/skills-state/INDEX.md`と、復旧資料の`dots/<dot>/recovery/<snapshot>/ai-dotfiles/agents/skills-state/INDEX.md`は、クラウドへ配置したときの相対参照です。選択キー・参照形式・重複を確認しますが、バックアップに本体が同梱されているとは要求せず、保存時のdescriptionを現在の公開ソースへ書き換えません。通常の文書リンクは引き続き検査します。
- カスタム指示の日英ファイルの対と、共通プラグインに既存の全文訳ツリーがある場合のスキル・参照ファイルの対応を確認します。翻訳の意味、許可の同等性、段落の抜けは人またはモデルによる通読が必要です。

`.tmp`、Git管理領域、依存パッケージ、過去の評価記録は探索対象にしません。Git履歴や固定ハッシュを必要とせず、未コミットの現在のファイルも確認します。過去版の検査を通すために、当時のハッシュや判定を書き換えません。

終了コードは、検査上の問題がなければ`0`、問題を検出した場合は`1`、引数や読取りなどで検査を完了できなければ`2`です。結果はソース構造の確認であり、保存済み設定・実際のINDEX・Pages・定期実行への反映や自然なスキル選択、送信の成功を証明しません。

## 変更に応じて併用する確認

dot-toolkitの指示、判断ケース、検査処理を変更した場合は、既存の検査も実行します。

```sh
npm run check:dot-toolkit
node evals/dot-toolkit/suite.mjs check
```

判断ケースの意味と未検証の実利用範囲は、[受入確認](../../evals/dot-toolkit/README.md)を参照してください。関連プラグインの実装を変えた場合は、その実装に対応する既存テストを併用します。横断検査のためだけに制作・送信・タスク起動を実行する必要はありません。

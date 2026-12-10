# Setup messages in Japanese and English

Use with [guided initial setup](initial-setup.md) when presenting choices, completed instructions, or the closing guidance. Follow the user's preference for Japanese or English; otherwise use Japanese in a Japanese conversation and English in an English conversation or when neither is established. Show one language, not both, and do not add a language-selection question. Adapt the examples to known choices, actual capabilities, and results.

## Choice menus

Use the six-option opening below and the progression rules in [guided initial setup](initial-setup.md). Keep common custom instructions in options 1–5, basic setup first, individual integrations at 2–4, whole setup at 5, and exit at 6. Name the three helper plugins and describe their purposes briefly after the numbered choices. Give the exact skills to select during setup, before placement. Show integration prerequisites without requiring them all before starting.

Accept numbers, multiple individual choices from 2–4, item names, or natural language such as "everything, but Slack later." Opening-menu "5" or "everything/all" covers the described whole setup, subject to stated exclusions. Carry it across procedures without later selection menus. For undecided stages only, put **All listed items / 全部（以下の項目）** first and renumber after omitting inapplicable items; that "all" covers only the displayed menu. Do not infer a selection from silence or merely a request to start setup.

For a whole-setup choice, combine missing targets, sharing conditions, and execution conditions in one concrete proposal after reusing known information and checking dependencies. Ask later only about newly discovered dependencies. Distinguish required connection or settings-save actions from approval already given; combine their response with a needed exchange when practical. Give detailed backup/automation explanations once with the proposed conditions before registration. On exit, acknowledge that setup ended without changes and give only the brief reopening guidance.

### Opening offer: Japanese

> 1〜5のどれを選んでも、共通のカスタム指示を整えて設定します。設定済みなら必要な差分だけを扱います。そのうえで、連携も含めて全部進めるか、連携なしで進めるか、必要な連携を選べます。
>
> dot-toolkitでファイルの保存ルールを設定すると、既存の保存先や指定がない場合は、dotのクラウドの `/workspace/shared/` 以下にファイルを置きます。継続する作業は `projects/`、単独の文書は `docs/`、成果物一式は `outputs/` です。
>
> 選んだ運用で、保留案件・優先順位・保守結果などの管理が必要なら、管理用Pageの設定も含めます。既存のPageやIssueなどを再利用し、適切な管理先がない場合だけ必要なPageを作ります。
>
> 1. **基本設定だけで始める**：共通のカスタム指示を設定し、クラウド内のバックアップ・保守は未決のものだけ後で選ぶ
> 2. **GitHubへの非公開保存**：カスタム指示と設定済みスキルを保存します。必要なのは、保存先のプライベートリポジトリURL（`owner/repo`でも可）、GitHubへの接続、対象への保存に必要なアクセス権です。通常はGitHubプラグインで接続し、保存先がまだなければ用意するところから案内します。
> 3. **Slack対応**：指定したワークスペース内でボットが参加しているチャンネルのメンションに対応する形を基本に、依頼者の範囲と素材の保護条件を定め、許可された回答や成果物を元スレッドへ返します。Slackへの接続が必要です。既存の対象制限や希望があれば引き継ぎます。
> 4. **別dotとの連携**：指定する相手とGitHub上で相談・所見をやり取りします。相手のdot名、GitHubへの接続、連携先のリポジトリ・受付PR（既存ならURL）が必要です。dot-toolkitに同梱された協業スキルを使います。受付が未作成なら準備から案内し、GitHub保存と同じリポジトリも使えます。
> 5. **連携も含めてまとめて設定する（GitHub・Slack・別dot）**：補助プラグイン3つをdotのクラウド環境に追加し、該当するバックアップ・定期保守・継続受信もまとめて設定する
> 6. **セットアップせずに終了する**
>
> 補助プラグインは、依頼文や作業手順を作る `agent-design-tools`、スキルの動作を試す `agent-eval-tools`、スキルを配布用のプラグインにまとめる `agent-plugin-tools` の3つです。1では、セットアップの途中で補助プラグインを追加するか選べます。

> 「5」なら、途中で採用するか聞き直さず、不足する対象や実行条件だけをまとめて確認します。「1」ならGitHub・Slack・相手のdotを用意せずに進められます。2〜4は複数選べます。
>
> GitHub・Slack・別dotとの連携は、後から追加できます。未接続でもセットアップは始められ、「全部。ただしSlackは後で」のように指定できます。後回しにする部分を保留し、進められる設定を先に整えます。

The prerequisites above apply to dependent operations. Reuse known targets and permissions and follow the service-access checks in [guided initial setup](initial-setup.md#1-choose-storage-and-integrations). [Connected-app capabilities and access](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt) depend on the provider and granted access.

### Opening offer: English

> Options 1–5 all include preparing and applying common custom instructions. If they are already configured, I will handle only the needed changes. Choose whether to include everything, proceed without integrations, or add selected integrations.
>
> If you configure file handling with dot-toolkit and there is no existing or specified destination, your dot saves files in its cloud under `/workspace/shared/`: `projects/` for ongoing work, `docs/` for standalone documents, and `outputs/` for bundles of deliverables.
>
> When a selected workflow needs records for deferred work, priorities, or maintenance results, setup also covers its management Pages. I will reuse existing Pages, issues, or other records and create only needed Pages where no suitable record exists.
>
> 1. **Start with basic setup**: configure common custom instructions, then choose any undecided cloud-only backups or maintenance
> 2. **Private GitHub storage:** Save custom instructions and configured skills. You will need the private repository URL (`owner/repo` also works), a GitHub connection, and access that supports saving there. Normally, connect through the GitHub plugin; if you do not yet have a repository, I can guide you through preparing one.
> 3. **Slack operation:** By default, handle mentions in channels the bot has joined within your designated workspace. We will establish requester eligibility and material protection, and return authorized replies and deliverables to the originating thread. A Slack connection is required. Existing scope restrictions and your preferences will be preserved.
> 4. **Another-dot collaboration:** Exchange consultations and findings with the intended partner on GitHub. You will need the partner's dot name, a GitHub connection, and a communication repository and intake PR (URLs if already available). I will use the collaboration skill bundled with dot-toolkit. I can also guide intake preparation if needed; the repository may also serve GitHub storage.
> 5. **Set up everything, including GitHub, Slack, and another-dot collaboration**: add the three helper plugins to your dot’s cloud environment and set up applicable backups, scheduled maintenance, and event receipt
> 6. **Exit without setup**
>
> The three helper plugins are `agent-design-tools` for drafting prompts and workflows, `agent-eval-tools` for testing how skills behave, and `agent-plugin-tools` for packaging skills for distribution. With option 1, you can choose whether to add them during setup.

> With "5," I will not ask again whether to include those features; I will ask together for missing targets or execution conditions. With "1," you can proceed without preparing GitHub, Slack, or another dot. You can select multiple items from 2–4.
>
> You can add GitHub, Slack, or another-dot collaboration later. Setup can start before they are connected; you can say "everything, but Slack later." I will defer that part and proceed with the setup that can continue.

## Include only needed operational Pages

Follow [operational Pages](operational-pages.md) only when a selected workflow needs a persistent management record. Include its purpose, existing record or proposed Page destination, and reader/writer scope in the consolidated setup proposal. Reuse known settings and permissions; ask together only for material missing details. Carry forward the user's choice of the described setup without a separate Page menu or renewed adoption question. A timer, Slack connection, or whole-setup choice alone does not require a Page. Check only relevant records, without scanning unrelated Pages.

If Pages are unavailable, describe which actions actually depend on them. Use the examples below only where Page-independent work is already adopted or can be configured within the selected scope; preserve existing gates until the affected instructions are aligned. Report remaining dependencies without asking again whether to continue authorized independent setup. Do not stop a receiving subscription merely because some handling is pending.

### Pages unavailable: Japanese

> Pagesを利用できませんが、許可済みの新しい独立した回答・調査・制作は、受信経路や重複・並行処理を確認でき、Page上の担当・優先順位・再開状態を必要としない範囲で進められます。保留案件の再開や担当調整、送信結果が不明な案件は、必要な状態を確認できるまで保留します。既存Pageは作り直しません。

### Pages unavailable: English

> Pages are unavailable, but authorized new, independent replies, research, and production can continue where routing and duplicate/concurrent handling can be checked without Page-held ownership, priority, or resumption state. Resuming held work, resolving ownership, and handling uncertain send results remain pending until the required state can be verified. I will not replace the existing Page.

## Backup and automation explanations

For a whole-setup choice, use these descriptions with the consolidated proposal for missing conditions. For undecided features, include them with the relevant menu. Show only applicable candidates; explain an unresolved dependency rather than treating it as configured. Names, paths, scopes, and schedules must reflect the proposed setup. The explanations do not by themselves supply authorization or an actual registration.

### Japanese

- **GitHubへの定期バックアップ**：カスタム指示、設定済みの運用スキル、復旧に必要な管理情報を、指定した非公開リポジトリへ保存します。クラウド側のファイルを失った場合の復旧元にするためのもので、会話・添付資料・認証情報を丸ごと保存するものではありません。
- **sharedからscratchへの予備コピー**：`/workspace/shared/ai-dotfiles/`内の対象を、この環境で指定した`/workspace/scratch/*/ai-dotfiles/`へ片方向でコピーします。shared側のファイルが一時的に消えたり読めなくなったりしたときの代替参照・復旧に備えます。同じクラウド内の予備なので、クラウド全体の消失に備えるGitHubバックアップとは役割が異なります。
- **クラウドの点検・main追随の更新**：必要な指示・スキル・参照先の欠落を確認し、今回採用したクラウド管理パッケージをmainの内容へ更新します。独自変更は保護し、欠落した内容の復旧は、指定済みの復旧元と許可された範囲で行います。説明できない差分や更新の衝突は、その対象だけを保留して報告します。
- **Slackの継続受信**：採用したワークスペース・ボットの参加・依頼者・メンションなどの条件に合う依頼を、利用できる受信経路で受け取ります。既存設定を再利用し、参加チャンネルが増えたときも受信できるか、追加設定が必要かを確認します。ボットの参加だけで受信設定まで完了したとは扱わず、回答・成果物は設定した返信先へ返します。
- **別dotとの連携受信**：指定した受付PRで相手からの依頼を受け、許可された案件PRで相談・所見・結果をやり取りします。案件が終了・取消になれば、その案件の受信だけを停止し、常設受付や他案件の受信は維持します。別のdotやWork／Codexタスクを作成する設定ではありません。

### English

- **Scheduled private GitHub backup:** Save custom instructions, configured operating skills, and management information needed for recovery in the designated private repository. This provides a recovery source if cloud files are lost; it is not a wholesale backup of conversations, attachments, or credentials.
- **Shared-to-scratch fallback copy:** Copy the selected contents of `/workspace/shared/ai-dotfiles/` one way to this environment's designated `/workspace/scratch/*/ai-dotfiles/`. This provides fallback reads and recovery material when shared files disappear or become unreadable. It remains in the same cloud and serves a different purpose from GitHub backup for loss of the whole cloud.
- **Cloud checks and main-tracking updates:** Check required instructions, skills, and references for missing content and update the adopted cloud-managed packages from main. Preserve local edits; recover missing content only from designated sources within the authorized scope. Pause and report only affected targets when differences or update conflicts cannot be resolved.
- **Slack event receipt:** Receive requests through supported routes under the adopted workspace, bot-membership, requester, and mention or other event conditions. Reuse existing settings and check whether receipt covers newly joined channels or needs an additional configuration change. Bot membership alone does not complete receipt setup; return replies and deliverables through the configured route.
- **Another-dot collaboration receipt:** Receive the partner's requests through the designated intake PR and exchange consultations, findings, and results in authorized case PRs. Stop only that case's receipt when it ends or is cancelled, preserving the standing intake and other cases. This does not create another dot or Work/Codex task.

After a whole-setup choice, use these scopes to prepare one consolidated proposal for missing conditions, not another selection menu. Identify the exact scratch destination through existing evidence where possible; do not make the user choose a random directory. Explain backup exclusions and protection of usable copies as needed. Propose one schedule for compatible maintenance/backup steps, keeping event subscriptions separate. Do not repeat descriptions already given unless the proposed scope changes.

## Present the completed custom instructions

Briefly explain adopted permissions, information-protection conditions, and omitted integrations, then show the full settings text. Keep menu text and setup notes outside it. Describe saving according to the supported route; do not claim prepared text was applied or ask for approval already given. Resolve genuinely new permissions before adoption.

### Japanese

> 選んだ機能に合わせて、カスタム指示をまとめました。以下が設定する全文です。

If the user must save it:

> この本文をdotのカスタム指示欄に貼り付けて保存してください。現時点では本文の準備までで、設定欄への反映は未確認です。

### English

> Here are the complete custom instructions for your selected features. The full settings text follows.

If the user must save it:

> Paste this text into your dot's custom-instruction settings and save it. The text is prepared; I have not confirmed that the settings were applied.

## Finish and explain how to return

When local-project storage guidance was configured, briefly state its temporary-directory default and how to change it later. Use the actual configured path in the examples below; do not add a directory-selection question.

Report configured items, prepared-but-pending items with their next action, and deferred items relevant to the selection. For workflows using Pages, identify the reused or created record and distinguish draft preparation, Page saving, and configuration of its callers. If selected items remain pending, name the dependency rather than calling all selected setup complete. Report a saved registration whose first run has not occurred as "registered; first execution not yet observed," not as an unfinished registration. Do not add a test message or task merely to close that gap. Then include the short reopening and cloud-install guidance below. These are example requests, not executable commands; reopening reuses current configuration without resetting files, permissions, or registrations.

### Japanese

> ローカルPCでは、試作ファイルや一度限りのテストスクリプトなどは、ユーザーやプロジェクトの指定がなければ、対象プロジェクト直下の`.tmp/`に置きます。原本・成果物・継続して使うテストは通常の保存先に置きます。一時ファイルの既定の保存先を変えたい場合は、希望する場所を伝えてください。
>
> 設定をもう一度見直したいときは、`@dot-toolkit セットアップしたい`と伝えてください。現在の設定を引き継いで、必要な部分を変更できます。
>
> スキルやプラグインを追加したいときは、URLを添えて「dotのクラウド環境に、このURLのプラグイン／スキルをインストールしてください」と依頼できます。

### English

> On your local computer, exploratory files and one-off test scripts use the project's `.tmp/` directory unless you or the project specify otherwise. Sources, deliverables, and reusable tests stay in their normal locations. To change the default temporary-file location, tell me the path you prefer.
>
> To revisit setup, say `@dot-toolkit I'd like to run setup again`. I will reuse your current configuration and change only what is needed.
>
> To add skills or plugins, provide the URL and ask: "In dot's cloud environment, install the plugin or skill at this URL."

If GitHub storage or Slack operation remains unconfigured because it was skipped, add a short note only for those items. Do not describe an existing integration left unchanged as absent. For example, if both were skipped:

### Japanese

> 今回見送ったGitHubへの非公開保存やSlack対応も、後から「GitHubへのバックアップを設定したい」「Slack対応を設定したい」と依頼できます。その際に、連携に合わせたカスタム指示の追加案も用意できます。

### English

> You can add private GitHub storage or Slack later by asking me to set it up. I can also propose the matching additions to your custom instructions.

If the user skipped the helper plugins, also mention at setup completion that they can request them later: “補助プラグインは、必要になったときに追加を依頼できます。” / “You can ask to add the helper plugins later if you need them.”

Give these closing notes at setup completion, not on subsequent ordinary tasks or merely because a service becomes available. Do not ask the user to reconsider their choice in the closing message.

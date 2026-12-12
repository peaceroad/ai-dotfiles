# Setup messages in Japanese and English

Use with [guided initial setup](initial-setup.md) when presenting choices, completed instructions, or the closing guidance. Follow the user's preference for Japanese or English; otherwise use Japanese in a Japanese conversation and English in an English conversation or when neither is established. Show one language, not both, and do not add a language-selection question. Adapt the examples to known choices, actual capabilities, and results.

## Choice menus

Use the six-option opening below and the progression rules in [guided initial setup](initial-setup.md). Keep common custom instructions in options 1–5, basic setup first, individual integrations at 2–4, whole setup at 5, and exit at 6. Name the three helper plugins and describe their purposes briefly after the numbered choices. Give the exact skills to select during setup, before placement. Show integration prerequisites without requiring them all before starting.

Accept numbers, multiple individual choices from 2–4, item names, or natural language such as "everything, but Slack later." After the scope has been explained, opening-menu "5" or "everything/all" selects that scope, subject to stated exclusions. For an earlier blanket request, use the single scope-and-conditions exchange in guided initial setup. Carry selected features across procedures without asking about them again. Only in helper-plugin and automation menus with undecided features, put **All listed items / 全部（以下の項目）** first and renumber after omitting inapplicable items; that "all" covers only the displayed menu. Do not infer a selection from silence or merely a request to start setup.

For a whole-setup choice, combine missing targets, sharing conditions, and execution conditions in one concrete proposal after reusing known information and checking dependencies. Ask later only about newly discovered dependencies. Distinguish required connection or settings-save actions from approval already given; combine their response with a needed exchange when practical. Give detailed backup/automation explanations once with the proposed conditions before registration. On exit, acknowledge that setup ended without changes and give only the brief reopening guidance.

### Opening offer: Japanese

> dot-toolkitの初期設定を始めます。基本設定だけで始めるか、GitHubやSlack、別のdotとの連携も設定するかを選べます。連携は後から追加できます。
>
> どの設定でも、今後のdotの回答や作業の進め方、ファイルの扱い、情報を外部に送る前の確認ルールを「カスタム指示」にまとめます。すでに設定がある場合は、反映前に変わる点をお伝えします。
>
> クラウドで作るファイルは、今の保存方法を続けることも、自分のルールを指定することもできます。標準の保存方法では、利用者やプロジェクトが指定した場所、その作業で使っている保存先の順に優先します。どちらもなければ、dotのクラウドの `/workspace/shared/` 以下で、案件の資料や成果物は `projects/` にまとめ、案件に属さない単独の文書には `docs/`、独立した成果物一式には `outputs/` を使います。どの方法でも、今あるファイルは移動しません。
>
> ローカルPCでは、指定先がなければ一時ファイルが必要になったときだけプロジェクト直下に `.tmp/` を作って使います。別の場所を使いたい場合や、このルールが不要な場合は、番号と一緒にお知らせください。
>
> 保留中の仕事や優先順位、保守結果を記録する必要があれば、既存のPageやIssueを使い、適切な記録先がない場合だけ管理用Pageを作ります。
>
> 1. **基本設定だけで始める**　外部サービスへの接続は不要です。クラウド内のバックアップや定期保守を使うかは、後で選べます。
> 2. **GitHubに非公開で保存する**　カスタム指示と設定済みスキルを保存します。GitHubへの接続と、保存先の非公開リポジトリ（URLまたは `owner/repo`）への書き込み権限が必要です。リポジトリがなければ準備から案内します。
> 3. **Slackで応答・議論する**　Slackに接続し、指定したワークスペースでボットが参加しているチャンネルを対象にします。本人からのメンションなど受け取れる依頼、資料の扱い、返信先を決めます。ほかのdotと意見を交わす場合もこちらです。自動受信は後で選べます。
> 4. **GitHubでほかのdotと連携する**　GitHubに接続し、相手ごとに許可する作業と共有範囲を決めます。既存のIssueやプルリクエスト（PR）で相談する場合は、そのURLを使います。案件を継続して受け付ける方式を選んだ場合は、受付PRの確認や準備も案内します。
> 5. **連携も含めてまとめて設定する**　GitHub・Slack・別dotとの連携に加え、補助プラグイン3つをdotのクラウドに追加します。該当するバックアップ、クラウドの定期点検とパッケージ更新、Slackや別dotからの依頼の継続受信も設定します。選んだ機能は聞き直さず、保存先や権限、実行時刻など、未定の条件だけをまとめて確認します。
> 6. **セットアップせずに終了する**
>
> 補助プラグインは、依頼文や作業手順を作る `agent-design-tools`、スキルの動作を試す `agent-eval-tools`、スキルを配布用にまとめる `agent-plugin-tools` の3つです。1を選んだ場合は、途中で追加するか選べます。
>
> 希望する番号を教えてください。2〜4は複数選べます。「5。ただしSlackは後で」のように、後回しにする連携も指定できます。ファイルの保存方法に希望があれば、番号と一緒に教えてください。

The prerequisites above apply to dependent operations. Reuse known targets and permissions and follow the service-access checks in [guided initial setup](initial-setup.md#1-choose-storage-and-integrations). [Connected-app capabilities and access](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt) depend on the provider and granted access.

### Opening offer: English

> Let’s set up dot-toolkit. You can start with the basics or connect GitHub, Slack, or another dot. You can add integrations later.
>
> Whether you choose the basics or add integrations, we’ll set custom instructions for how your dot answers, carries out tasks, handles files, and checks what it may share. If you already have instructions, I’ll explain what will change before applying them.
>
> For new cloud files, you can keep your current approach, use the standard layout, or describe your own rule. With the standard layout, your dot uses the location you or your project specified, or keeps using the existing location. If neither is available, it uses folders under `/workspace/shared/` in its cloud: `projects/` for project files and their deliverables, `docs/` for standalone documents, and `outputs/` for deliverable bundles outside a project. Your existing files stay where they are.
>
> For temporary files on your computer, I’ll use the folder you or your project specifies. Otherwise I’ll create `.tmp/` inside the project only when needed. You can name another folder or skip this rule when you reply.
>
> If we need to track deferred work, priorities, or maintenance results, I’ll use an existing Page or issue and create a management Page only if there’s no suitable record.
>
> 1. **Start with the basics.** No external connection is needed. You can decide later whether to add cloud backups or scheduled maintenance.
> 2. **Save privately to GitHub.** Back up your custom instructions and configured skills. You’ll need a GitHub connection and write access to a private repository (URL or `owner/repo`). I can help you prepare one.
> 3. **Reply and discuss in Slack.** Connect Slack for channels your bot has joined in the chosen workspace. We’ll check which requests, such as your own mentions, can reach your dot, how to handle materials and where it may reply. Choose this for discussions with other dots too. Automatic receipt is a later choice.
> 4. **Work with other dots on GitHub.** Connect GitHub and specify what each partner may do and see. For a consultation on an existing issue or pull request (PR), use its URL. If you choose standing intake for new cases, I can help you find or prepare the intake PR.
> 5. **Set up everything together.** Set up GitHub, Slack and collaboration with other dots, and add three helper plugins to your dot’s cloud. This also sets up applicable backups, scheduled cloud checks and package updates, and ongoing receipt of applicable requests from Slack and GitHub. I’ll only ask for details we still need, such as where to save files, who has access, and when tasks should run.
> 6. **Exit without setup.**
>
> The helpers are `agent-design-tools` for drafting prompts and workflows, `agent-eval-tools` for testing skills, and `agent-plugin-tools` for packaging skills for distribution. With option 1, you can decide during setup whether to add them.
>
> Which option would you like? You can combine options 2–4 or defer an integration, for example, “5, but Slack later.” If you already have a preference for storing files, you can include it in your reply.

### After the user chooses

Continue from their answer in the same language. Use these transitions where applicable:

- Basic or individual setup: start with what the choice will set up. For selected integrations, ask together for missing destinations, access or sharing conditions. When helpers or automations are still undecided, introduce each menu by saying what its choices change, then ask which items to include. Offer a way to skip. Keep earlier answers when moving between menus.
- Whole setup: name the work that will proceed and any requested exclusions. Give the proposed settings once, ending with the details the user still needs to supply or decide. If only the time is missing, for example: “定期バックアップは毎日午前9時（日本時間）でよいですか。” / “Would 9 a.m. Japan time each day work for the backup?” Use the actual task and timezone. When all conditions are settled, proceed.
- Exit: acknowledge the choice and give the reopening phrase. Omit the remaining stages.

### Cloud file storage when the preference is unknown

Use this question only under the [cloud file storage decision](initial-setup.md#cloud-file-storage). If the opening reply settles it, apply that choice directly. When other conditions are missing, include this question in the same exchange. Accept a number in the context of this question, a label, or a description. Choosing to keep the current approach settles this step, even on first setup.

> これからdotのクラウドで作るファイルは、どのように保存しますか？　今あるファイルは移動しません。
>
> 1. **今のまま**　保存方法はそのままです。新しいルールを追加せず、次の設定に進みます。
> 2. **標準**　指定先や既存の保存先を優先します。どちらもない場合は、`/workspace/shared/` 以下の `projects/`（案件の資料と成果物）、`docs/`（単独の文書）、`outputs/`（案件に属さない成果物一式）を使います。
> 3. **自分のルール**　「案件ごとのフォルダーに資料も成果物もまとめたい」のように、希望をそのまま伝えてください。

> How would you like your dot to organize new files in its cloud? Your existing files will stay where they are.
>
> 1. **Keep things as they are.** We’ll keep your current approach and move on to the next setup step without adding a storage rule.
> 2. **Use the standard layout.** Your specified or existing locations take priority. When neither applies, use `projects/` for project files and their deliverables, `docs/` for standalone documents, and `outputs/` for deliverable bundles outside a project. These folders are under `/workspace/shared/`.
> 3. **Use my own rule.** Describe what you’d like in your own words, for example, “Keep the source files and deliverables together in one folder per project.”

### Local temporary files

Use the following note if the opening offer was skipped or did not disclose the fallback. When no preference is known, end that turn with the setup proposal; apply it after the user responds. If the user already answered the opening offer with the fallback disclosed, or supplied their own choice, summarize the resulting setting without asking again.

> ローカルPCの一時ファイルには、ユーザーやプロジェクトの指定先を優先します。指定がなければプロジェクト直下の `.tmp/` を使い、一時ファイルを書き込むときにだけ作ります。別の場所を使いたい場合や、一時保存先のルールを追加したくない場合は、その希望も一緒に伝えられます。

> For temporary files on your local computer, I’ll use the folder you or your project specifies. Otherwise I’ll use `.tmp/` in the project and create it only when I need to write a temporary file. You can name another folder or ask me to leave the temporary-folder rule out.

### Line endings in the setup proposal

Include this one-line note with the proposed text if it introduces the LF default. Use the actual scope of any existing or requested CRLF rule.

> テキストの改行はLFが既定です。CRLFが必要なら、対象のプロジェクトをdotに伝えるか、カスタム指示の改行ルールを直接編集できます。

> Text files use LF line endings by default. If a project needs CRLF, tell your dot which project it is or edit the line-ending rule in your custom instructions.

## Include only needed operational Pages

Follow [operational Pages](operational-pages.md) only when a selected workflow needs a persistent management record. Include its purpose, existing record or proposed Page destination, and reader/writer scope in the consolidated setup proposal. Reuse known settings and permissions; ask together only for material missing details. Carry forward the user's choice of the described setup without a separate Page menu or renewed adoption question. A timer, Slack connection, or whole-setup choice alone does not require a Page. Check only relevant records, without scanning unrelated Pages.

If Pages are unavailable, describe which actions actually depend on them. Use the examples below only where Page-independent work is already adopted or can be configured within the selected scope; preserve existing gates until the affected instructions are aligned. Report remaining dependencies without asking again whether to continue authorized independent setup. Do not stop a receiving subscription merely because some handling is pending.

### Pages unavailable: Japanese

> 今は管理用Pageを開けません。新しい依頼は、どこから届いたか、重複や担当の競合がないかを確認でき、Pageの記録を使わずに対応できるものから進めます。保留中の案件の再開や担当の調整、送信済みか分からない案件は、必要な記録を確認できるまで待ちます。既存のPageはそのまま残します。

### Pages unavailable: English

> I can’t open the management Page right now. I can still handle authorized new requests when I can verify their source, rule out duplicate or competing work, and proceed without the Page. I’ll wait for the relevant records before resuming a held case, resolving ownership, or retrying a message whose delivery is uncertain. The existing Page will stay in place.

## Backup and automation explanations

For a whole-setup choice, use these descriptions with the consolidated proposal for missing conditions. For undecided features, include them with the relevant menu. Show only applicable candidates; explain an unresolved dependency rather than treating it as configured. Names, paths, scopes, and schedules must reflect the proposed setup. The explanations do not by themselves supply authorization or an actual registration.

### Japanese

- **GitHubへの定期バックアップ**　カスタム指示、設定済みスキル、復旧に必要な管理情報を、指定の非公開リポジトリに保存します。クラウドのファイルを失ったときに使う控えです。会話・添付資料・認証情報は含めません。
- **クラウド内の予備コピー**　`/workspace/shared/ai-dotfiles/` の対象ファイルを、この環境で指定した `/workspace/scratch/*/ai-dotfiles/` に片方向でコピーします。元のファイルを読めないときに使えます。同じクラウド内に置くため、クラウド全体を失った場合の復旧には使えません。
- **クラウドの点検とパッケージ更新**　必要な指示やスキル、参照先がそろっているか点検し、欠落があれば許可された範囲で指定の復旧元から戻します。更新するパッケージは事前に名前を示します。Gitから取り込んだパッケージは通常 `main` に追随し、版の指定や独自の変更を保ちます。直接編集するスキルは更新対象に含めません。差分の理由が分からない場合や変更が競合する場合は、その対象だけ保留してお知らせします。
- **Slackの依頼を継続して受け取る**　指定したワークスペースで、依頼者やメンションなどの条件に合う依頼を受け、決めた返信先に回答や成果物を返します。既存の受信設定を確認し、ボットが新しいチャンネルに参加したときに追加設定が必要かも確かめます。
- **GitHubでほかのdotからの依頼を継続して受け取る**　許可した相手と対象の受信条件を設定します。常設受付を使う場合は、受付PRで新しい依頼を受け、案件PRで相談や結果をやり取りします。終了・取消時に止めるのはその案件の受信だけです。別のdotやWork／Codexタスクは作成しません。

### English

- **Scheduled private GitHub backup:** Save custom instructions, configured operating skills, and management information needed for recovery in the designated private repository. This provides a recovery source if cloud files are lost; it is not a wholesale backup of conversations, attachments, or credentials.
- **Shared-to-scratch fallback copy:** Copy the selected contents of `/workspace/shared/ai-dotfiles/` one way to this environment's designated `/workspace/scratch/*/ai-dotfiles/`. This provides fallback reads and recovery material when shared files disappear or become unreadable. It remains in the same cloud and serves a different purpose from GitHub backup for loss of the whole cloud.
- **Cloud checks and main-tracking updates:** Check required instructions, skills, and references for missing content and update only the Git packages named in the proposal, following main unless a different version was specified. Preserve local edits; recover missing content only from designated sources within the authorized scope. Pause and report only affected targets when differences or update conflicts cannot be resolved.
- **Slack event receipt:** Receive requests through supported routes under the adopted workspace, bot-membership, requester, and mention or other event conditions. Reuse existing settings and check whether receipt covers newly joined channels or needs an additional configuration change. Bot membership alone does not complete receipt setup; return replies and deliverables through the configured route.
- **Ongoing GitHub requests from other dots.** Configure receipt for authorized participants and targets. With standing intake, receive new cases at the intake PR and exchange findings and results on case PRs. When a case ends or is cancelled, stop only its receipt. This does not create another dot or Work/Codex task.

After a whole-setup choice, use these scopes to prepare one consolidated proposal for missing conditions, not another selection menu. Identify the exact scratch destination through existing evidence where possible; do not make the user choose a random directory. Explain backup exclusions and protection of usable copies as needed. Propose one schedule for compatible maintenance/backup steps, keeping event subscriptions separate. Do not repeat descriptions already given unless the proposed scope changes.

## Present the completed custom instructions

Before applying, briefly explain the new defaults or the changes from existing settings and their practical effects, including permissions, information protection and omitted integrations. Then show the full settings text. Keep menu text and setup notes outside it. Describe saving according to the supported route; do not claim prepared text was applied or ask for approval already given. Resolve genuinely new permissions before adoption.

### Japanese

> 選んだ内容をカスタム指示にまとめました。設定する全文は次のとおりです。

If the user must save it:

> 本文の準備ができました。反映するには、上の全文をdotのカスタム指示欄に貼り付けて保存してください。

### English

> Here are the custom instructions for the setup you chose.

If the user must save it:

> The text is ready. To apply it, paste the full text above into your dot’s custom-instruction settings and save it.

## Finish and explain how to return

If a temporary-folder rule was configured, use its actual path in the closing example. If the user skipped that rule, omit the temporary-folder note. No further choice is needed.

Report configured items, prepared-but-pending items with their next action, and deferred items relevant to the selection. For workflows using Pages, identify the reused or created record and distinguish draft preparation, Page saving, and configuration of its callers. If selected items remain pending, name the dependency rather than calling all selected setup complete. Report a saved registration whose first run has not occurred as "registered; first execution not yet observed," not as an unfinished registration. Do not add a test message or task merely to close that gap. Put any action the user needs to take next immediately after the results. If none is needed, finish without another question. Keep the following reopening and cloud-install guidance brief. These are example requests, not executable commands; reopening reuses current configuration without resetting files, permissions, or registrations.

### Japanese

> ローカルPCの一時ファイルには、ご指定の場所か、プロジェクトで決めた場所を使います。指定がなければプロジェクト直下の `.tmp/` を使い、一時ファイルを書き込むときにだけ、必要に応じてフォルダーを作ります。原本や成果物、繰り返し使うテストは通常の保存先に置きます。一時保存先は後から変更できます。
>
> 設定をもう一度見直したいときは、`@dot-toolkit セットアップしたい`と伝えてください。現在の設定を引き継いで、必要な部分を変更できます。
>
> 標準の3つ以外のスキルやプラグインを追加したいときは、配布元のURLを添えて「これをdotのクラウド環境に追加して」と依頼できます。

### English

> When saving exploratory files or one-off test scripts on your local computer, I use the temporary directory you or the project specify, defaulting to the project's `.tmp/` directory. If the directory is missing, I create it at that point. Sources, deliverables, and reusable tests stay in their normal locations. To change the default temporary-file location, tell me the path you prefer.
>
> To revisit setup, say `@dot-toolkit I'd like to run setup again`. I will reuse your current configuration and change only what is needed.
>
> To add a skill or plugin from outside the standard helper set, send its source URL and ask me to add it to your dot’s cloud environment.

If GitHub storage or Slack operation remains unconfigured because it was skipped, add a short note only for those items. Do not describe an existing integration left unchanged as absent. For example, if both were skipped:

### Japanese

> GitHubやSlackを使いたくなったら、「GitHubへのバックアップを設定したい」「Slack対応を設定したい」と伝えてください。その連携に必要な指示を追加できます。

### English

> You can add private GitHub storage or Slack later by asking me to set it up. I can also propose the matching additions to your custom instructions.

At completion, mention only standard helpers the user deferred and that remain unconfigured. Their source is already known, so use a name-only example for a deferred helper. For example, if skill evaluation was deferred: “スキルの動作を試したくなったら、『agent-eval-toolsを追加して』と依頼できます。” / “When you want to try out a skill, just ask me to add agent-eval-tools.”

Give these closing notes at setup completion, not on subsequent ordinary tasks or merely because a service becomes available. Do not ask the user to reconsider their choice in the closing message.

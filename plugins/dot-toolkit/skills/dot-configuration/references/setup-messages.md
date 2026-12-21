# Setup messages in Japanese and English

Use with [guided initial setup](initial-setup.md) when presenting choices, completed instructions, or the closing guidance. Follow the user's preference for Japanese or English; otherwise use Japanese in a Japanese conversation and English in an English conversation or when neither is established. Show one language, not both, and do not add a language-selection question. Adapt the examples to known choices, actual capabilities, and results.

## Choice menus

Use the six-option opening below and the progression rules in [guided initial setup](initial-setup.md). Keep common custom instructions in options 1–5, basic setup first, individual integrations at 2–4, whole setup at 5, and exit at 6. Name the three helper plugins and describe their purposes briefly after the numbered choices. Give the exact skills to select during setup, before placement. Show integration prerequisites without requiring them all before starting.

Accept numbers, names or natural language. Interpret a number or “all” only within the currently displayed question. If multiple plausible meanings remain, clarify just the ambiguous choice. Carry answers, exclusions and deferrals forward. Do not infer a selection from silence or a request to start. After the opening scope has been explained, “5” or “everything” selects that scope subject to exclusions. For an earlier blanket request use the single scope-and-conditions exchange in guided initial setup.

Show at most one numbered question per turn. Bundle related missing details in plain language. For optional helpers and automations omit decided and inapplicable items. With several choices, put **All listed items / 全部（以下の項目）** first, renumber the displayed options and include a final choice that names exactly what stays unconfigured. With one candidate, ask whether to include just that item. With none, skip the question. Do not repeat a menu after a clear choice.

Use “今回は補助プラグインを追加しない” or “今回は自動実行を設定しない” as appropriate. In English use “Do not add helpers now” or “Do not set up automations now”. Keep existing settings and continue the requested setup. Mention once per exchange that the user can set up the omitted options at any time through dot-toolkit. If combining examples, include that reminder only once.

For a whole-setup choice, combine missing targets, sharing conditions, and execution conditions in one concrete proposal after reusing known information and checking dependencies. Ask later only about newly discovered dependencies. Distinguish required connection or settings-save actions from approval already given; combine their response with a needed exchange when practical. Give detailed backup/automation explanations once with the proposed conditions before registration. On exit, acknowledge that setup ended without changes and give only the brief reopening guidance.

### Opening offer: Japanese

> dot-toolkit 0.8.1で何を設定しますか？　1〜5では、回答・作業の進め方、ファイルの扱い、外部共有のルールをカスタム指示にまとめ、反映前に変更点と全文をお見せします。
>
> 1. **基本設定**　外部接続は不要です。補助プラグインや定期保守は後で選べます。
> 2. **GitHubに非公開で保存**　指示とスキルを保存します。GitHubへの接続、非公開リポジトリのURLと書き込み権限が必要です。
> 3. **Slackで応答・議論**　Slackに接続し、ボットが参加しているチャンネルでの依頼者・作業範囲・資料の扱い・返信先を決めます。自動受信は後で選べます。
> 4. **GitHubで別のdotと連携**　GitHubに接続し、相談先のIssueやPR、どれが自分のdotか、相手ごとの作業・共有範囲を確認します。
> 5. **まとめて設定**　GitHubへの非公開保存、Slack、別のdotとの連携に加え、補助プラグイン3つ、該当する定期バックアップ・点検・更新・依頼の継続受信を設定します。
> 6. **変更せず終了**　後からいつでもdot-toolkitで設定できます。
>
> 補助プラグインは、依頼文や手順を作る `agent-design-tools`、スキルを評価する `agent-eval-tools`、配布用にまとめる `agent-plugin-tools` です。保留案件や担当、保守の記録には既存の記録先を使い、必要な場合だけ管理用Pageを作ります。
>
> 設定とスキルは、このdotの作業場所にある `ai-dotfiles/` で管理します。仕事のファイルは今のまま、標準、独自ルールから選べます。標準では指定先や既存の場所を優先し、必要に応じて案件に `projects/`、単独の文書に `docs/`、独立した成果物に `outputs/` を使います。今あるファイルは移動しません。
>
> ローカルPCの一時ファイルは、指定がなければ必要なときだけプロジェクト直下の `.tmp/` に置きます。変更や省略もできます。
>
> 番号か言葉でお答えください。2〜4は複数選べます。「5、ただしSlackは後で」「1、ファイルは今のまま」のように希望も添えられます。

The prerequisites above apply to dependent operations. Reuse known targets and permissions and follow the service-access checks in [guided initial setup](initial-setup.md#1-choose-storage-and-integrations). [Connected-app capabilities and access](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt) depend on the provider and granted access.

### Opening offer: English

> What would you like to set up in dot-toolkit 0.8.1?
>
> Options 1–5 include custom instructions for answers, work, file handling and what your dot can share. I’ll show you the changes and full text before applying them.
>
> 1. **Basic setup.** No external connection is required. You can choose helpers and scheduled maintenance later.
> 2. **Save privately to GitHub.** Back up your custom instructions and configured skills. You’ll need a GitHub connection and write access to a private repository (URL or `owner/repo`). I can help you prepare one.
> 3. **Reply and discuss in Slack.** Connect Slack for channels your bot has joined in the chosen workspace. Decide whose requests to accept, including those from other members or dots, what work to do, how to handle materials and where to return results. Automatic receipt is a later choice.
> 4. **Work with other dots on GitHub.** Connect GitHub, identify which partners are your dots and specify what each may do and see. For a consultation on an existing issue or pull request (PR), use its URL. If you choose standing intake for new cases, I can help you find or prepare the intake PR.
> 5. **Set up everything together.** Include private GitHub storage, Slack, collaboration with other dots, all three cloud helpers and applicable scheduled backups, checks, updates and ongoing receipt of requests.
> 6. **Exit without setup.** You can return to dot-toolkit at any time to configure these options.
>
> The helpers are `agent-design-tools` for drafting prompts and workflows, `agent-eval-tools` for testing skills, and `agent-plugin-tools` for packaging skills for distribution.
>
> If we need to track deferred work, priorities, or maintenance results, I’ll use an existing Page or issue and create a management Page only if there’s no suitable record.
>
> I’ll keep settings and skills in `ai-dotfiles/` under this dot’s assigned work area. For work files, keep your current approach, choose the standard layout or specify your own rule. The standard layout uses your chosen or existing locations first. When you need new ones, it uses `projects/` for projects, `docs/` for standalone documents and `outputs/` for independent deliverables. Existing files stay in place.
>
> For temporary files on your computer, I’ll use the folder you or your project specifies. Otherwise I’ll create `.tmp/` inside the project only when needed. You can name another folder or skip this rule when you reply.
>
> Which option would you like? You can combine options 2–4 or defer an integration, for example, “5, but Slack later.” If you already have a preference for storing files, you can include it in your reply.

### After the user chooses

Continue from their answer in the same language. Use these transitions where applicable:

- Basic or individual setup: start with what the choice will set up. For selected integrations, ask together for missing destinations, access or sharing conditions. When helpers or automations are still undecided, introduce each menu by saying what its choices change, then ask which items to include. Offer a way to skip. Keep earlier answers when moving between menus.
- Whole setup: name the work that will proceed and any requested exclusions. Give the proposed settings once, ending with the details the user still needs to supply or decide. If only the time is missing, for example: “定期バックアップは毎日23:00（日本時間）でよいですか。” / “Would 23:00 Japan time each day work for the backup?” Use the actual task and timezone. When all conditions are settled, proceed.
- Exit: acknowledge the choice and give the reopening phrase. Omit the remaining stages.

### Respond to the current step

Use the relevant transition only. These are examples, not additional confirmation steps.

- **Basic setup with explicit deferrals.** “1、ファイルは今のまま。追加や自動実行は後で” → “仕事の保存方法は変えません。設定とスキルの管理場所を確認し、基本のカスタム指示をお見せします。今回は補助プラグインの追加と自動実行の設定は行いません。必要になったら、いつでもdot-toolkitで追加できます。” / “I’ll keep your file layout, verify the assigned location and show the basic instructions. I won’t add helpers or set up automations now. You can add them anytime through dot-toolkit.”
- **Existing setup.** “0.7からZIPだけ更新した” → “設定を引き継ぐため、どこまで移行できているか確認します。以前のファイルや登録はそのまま残し、変更が必要な箇所をお伝えします。” / “I’ll check which parts of the move remain and report the changes needed, leaving the existing files and registrations in place.”
- **Unknown location.** Explain what could not be verified and what can continue. Never show an invented path in ready-to-save instructions. If assignment is already clear, do not ask for a directory, ID or a second management location.

### GitHub collaboration

For named partners, include missing identity details in the existing exchange. Adapt the example to the actual partners and permissions. Offer delegation only for standing assignments. If already authorized, summarize what applies and continue. If no trusted route can attribute each request, explain the gap and continue with authorized consultation.

> 連携するAとBのうち、あなたが所有するdotを教えてください。複数でも、該当なしでも構いません。自分のdotには、常設受付であなたの依頼の取り次ぎや、新しい作業の依頼を任せられます。あなたのリポジトリで許可済みの操作をどこまで任せますか？　「Aは同じ範囲」「BはPR作成まで」「どちらも相談だけ」のように指定できます。

> Which of A and B are your dots? You can name both or neither. At standing intake, the dots you designate can relay requests and initiate new ones. May they request the same operations you already allow on your repositories? You can narrow that scope, for example by letting A request work only up to PR creation. Other owners' dots can still consult within the agreed scope.

Show the actual repository owner and action list, including whether push, merge and closure are covered. State the return route and private outcome policy. Omit the offer to reuse permissions if there are none. Describe any proposed new permissions before asking for them.

### Cloud file storage when the preference is unknown

Use this question only under the [cloud file storage decision](initial-setup.md#cloud-file-storage). If the opening reply settles it, apply that choice directly. When other conditions are missing, include this question in the same exchange. Accept a number in the context of this question, a label, or a description. Choosing to keep the current approach settles this step, even on first setup.

> これからdotのクラウドで作るファイルは、どのように保存しますか？　今あるファイルは移動しません。
>
> 1. **今のまま**　保存方法はそのままです。新しいルールを追加せず、次の設定に進みます。
> 2. **標準**　指定先や既存の保存先を優先します。どちらもない場合は、このdotに割り当てられた作業場所の直下の `projects/`（案件の資料と成果物）、`docs/`（単独の文書）、`outputs/`（案件に属さない成果物一式）を使います。
> 3. **自分のルール**　「案件ごとのフォルダーに資料も成果物もまとめたい」のように、希望をそのまま伝えてください。

> How would you like your dot to organize new files in its cloud? Your existing files will stay where they are.
>
> 1. **Keep things as they are.** We’ll keep your current approach and move on to the next setup step without adding a storage rule.
> 2. **Use the standard layout.** Your specified or existing locations take priority. When neither applies, use `projects/` for project files and their deliverables, `docs/` for standalone documents, and `outputs/` for deliverable bundles outside a project. These folders are beside `ai-dotfiles/` in the assigned work area.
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
- **クラウドの点検とパッケージ更新**　必要な指示やスキル、参照先がそろっているか点検し、欠落があれば許可された範囲で指定の復旧元から戻します。更新するパッケージは事前に名前を示します。Gitから取り込んだパッケージは通常 `main` に追随し、版の指定や独自の変更を保ちます。直接編集するスキルは更新対象に含めません。差分の理由が分からない場合や変更が競合する場合は、その対象だけ保留してお知らせします。
- **Slackの依頼を継続して受け取る**　指定したワークスペースで、依頼者やメンションなどの条件に合う依頼を受け、決めた返信先に回答や成果物を返します。既存の受信設定を確認し、ボットが新しいチャンネルに参加したときに追加設定が必要かも確かめます。
- **GitHubでほかのdotからの依頼を継続して受け取る**　許可した相手と対象の受信条件を設定します。常設受付を使う場合は、受付PRで新しい依頼を受けます。案件別PRを使う場合は、そこで相談や結果をやり取りします。終了・取消時に止めるのはその案件の受信だけです。別のdotやWork／Codexタスクは作成しません。

### English

- **Scheduled private GitHub backup:** Save custom instructions, configured operating skills, and management information needed for recovery in the designated private repository. This provides a recovery source if cloud files are lost; it is not a wholesale backup of conversations, attachments, or credentials.
- **Cloud checks and main-tracking updates:** Check required instructions, skills, and references for missing content and update only the Git packages named in the proposal, following main unless a different version was specified. Preserve local edits; recover missing content only from designated sources within the authorized scope. Pause and report only affected targets when differences or update conflicts cannot be resolved.
- **Slack event receipt:** Receive requests through supported routes under the adopted workspace, bot-membership, requester, and mention or other event conditions. Reuse existing settings and check whether receipt covers newly joined channels or needs an additional configuration change. Bot membership alone does not complete receipt setup; return replies and deliverables through the configured route.
- **Ongoing GitHub requests from other dots.** Configure receipt for authorized participants and targets. With standing intake, receive requests at the intake PR. Use separate case PRs for findings and results only where adopted. When a case ends or is cancelled, stop only its receipt. This does not create another dot or Work/Codex task.

For a new setup, adapt [the schedule](automations.md#schedule-routine-work) to the agreed timezone, capabilities and selections. Explain which steps run on which occurrence. Omit unselected steps.

- 日本語「指定したファイルの有無と種類を05:00、11:00、17:00、23:00に点検します。欠落は許可された範囲でその都度復旧します。05:00は1回の保守で、点検に続けて配布元と照合し、差分があるときに更新します。非公開バックアップを選んだ場合は毎日23:00に保存します。08:00〜10:00は定型作業を避けます。」
- English “Check the designated files at 05:00, 11:00, 17:00 and 23:00. Recover confirmed losses within the agreed scope at any check. In the same 05:00 run, follow the check with a comparison of healthy packages against their sources and update verified differences. If selected, back up privately each day at 23:00. Keep routine work outside 08:00–10:00.”

For whole setup include missing details in the same proposal. Keep event subscriptions separate. Explain that maintenance alone writes nothing to GitHub. A backup can share a compatible registration with its own timing and checks. Protect the last usable copy if recovery is incomplete. Do not offer same-cloud replication.

### Optional reviews and sharing

Use only the relevant question at [the corresponding setup step](automations.md#offer-related-options), including when adding a feature later. Adapt it to known preferences. Keep optional work outside “all” for the opening menu. Do not repeat a choice or ask a second numbered question. If the owner skips it, continue setting up the requested feature.

**Skill reviews.** Combine the mode choice with missing input, destination and timing details. When the owner wants skill creation, suggest drafting. Confirm a safe private draft location and allowed checks before enabling writes.

> スキルの改善候補を毎日02:00に振り返りますか？　「提案だけ」「試作まで」「今回はこの設定を行わない」から選べます。試作では非公開の作業場所にスキル一式を作って検証します。クラウドへのインストールと普段使う一覧への追加は別に指定できます。後からいつでもdot-toolkitで設定できます。

> Would you like a daily skill review at 02:00? Choose recommendations only, prepare and check a draft, or leave this review unconfigured for now. Drafts stay in a private work area. Installing a draft in the cloud and selecting it for normal work are separate choices. You can set up the review anytime through dot-toolkit.

**Dot collaboration.** Ask alongside partner setup. Show only the selected service and reuse known dots and destinations. Confirm the authorized readers and topics, including whether to share skill findings. Explain that ordinary replies count toward prior delivery and that as-needed sharing follows a completed task or agreed milestone.

> 連携するdotに、役立った手順や注意点を共有しますか？　毎日03:30に振り返り、作業が一段落したときにも随時共有します。共有する場合は、どのdotに何を伝えるか、投稿先とあわせて教えてください。GitHubならIssueかPR、Slackならチャンネルかスレッドを指定できます。今回は設定しなくても、後からいつでもdot-toolkitで追加できます。

> Should I share useful procedures or pitfalls with your other dots? I can review completed work daily at 03:30 and share new findings as needed when a task or milestone ends. Which dots and topics should I include? For GitHub, name the issue or PR. For Slack, name the channel or thread. You can leave sharing off and set it up anytime through dot-toolkit.

## Present the completed custom instructions

Before applying, briefly explain the new defaults or the changes from existing settings and their practical effects, including permissions, information protection and omitted integrations. Then show the full settings text. Keep menu text and setup notes outside it. Describe saving according to the supported route; do not claim prepared text was applied or ask for approval already given. Resolve genuinely new permissions before adoption. Show the verified work area and what will stay in place. If it cannot be verified, keep dependent text in draft. Never invite the user to save unresolved placeholders.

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

For setup that uses cloud files, state whether the assigned location, INDEX and selected resources were verified. Report only observed results. If manual saving is needed, give the next action once. On return, check adoption and continue with the remaining work.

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

# Luma 0.29 feature guide

This guide maps the supplied roadmap to the preview. Descriptions cover the implemented scope. Device permissions, speech services and external AI providers need separate runtime checks.

| ID | Feature | How to use it |
| --- | --- | --- |
| 01 | Living home screen | Now shows time-aware scenery, daily completion and a current priority. |
| 02 | Animated AI presence | Coach shows an animated orb for input, replies and speech. |
| 03 | Timeline navigation | Timeline has a month grid, selected day and scrollable three-day agenda. |
| 04 | Dynamic backgrounds | Home theme → Weather combines four local time periods with five simulated or live conditions across the full Now page. Match app removes the landscape and uses the fixed app palette. |
| 05 | Gesture navigation | Swipe between dates in Timeline, swipe tasks right and long-press to edit. |
| 06 | Custom themes | Appearance has five presets and custom background and accent colors. |
| 07 | Micro-interactions | Task completion animates, updates progress and requests vibration where available. |
| 08 | Typography controls | Appearance adjusts font, size, weight, spacing and task density. |
| 09 | Distraction-free mode | Tap play for a black timer. Automatic focus runs on Now for due personal tasks. |
| 10 | Customizable home screen | Customize home reorders and hides sections. |
| 11 | Personality engine | Five sliders map named levels to readable model instructions. Inspect the prompt or test a sample with the active provider. |
| 12 | Custom assistant identity | Name the coach on first use or by chat. Studio adjusts voice, speaking rate and orb hue. |
| 13 | Adaptive coaching | Focus outcomes rank short starts, sprints and full sessions. Insights explains the ranking. |
| 14 | Emotional check-ins | Connected chat asks the model to adapt to fatigue and distress. Ordinary messages are sent to the provider without mood keyword overrides. |
| 15 | Conversation branching | Use Branch below a message and select conversations from the dropdown. |
| 16 | AI disagreement | Enable challenges in Studio for a local pushback prompt and connected coaching guidance. |
| 17 | Multiple coaching modes | Studio offers general, personal trainer, productivity, study and finance modes. |
| 18 | Custom system prompt editor | Studio edits custom instructions and previews the provider prompt. |
| 19 | Autonomous initiative | Now offers dismissible check-ins for due or overdue tasks, repeated unfinished sessions, overload and reviews. |
| 20 | AI decision explanations | Use Why below replies to inspect local inputs or the context supplied to the model. Provider internals are unavailable. |
| 21 | Interactive memory graph | Memory → Graph links records by common terms, topics and dates. Select neighbors or change the center. |
| 22 | Personal biography | Memory → Biography combines editable text with lasting records. |
| 23 | Memory importance | Capture distinguishes short-term logs and time-limited wording from long-term records. Override in Memory controls. |
| 24 | Contradiction detection | Fact changes trigger a choice for matching subject statements such as “My city is …”. Prior facts can be archived. Detection uses patterns. |
| 25 | Daily memory consolidation | Memory → Summaries groups daily records by topic, retains the original text and shows available source times. |
| 26 | Memory confidence | Capture → Memory controls offers Statement, Confirmed and Inference. |
| 27 | Incognito conversations | Coach shield opens a temporary thread. Closing it discards its messages. Local actions and saved context are disabled. |
| 28 | Life search | Life search handles keyword queries, common activity terms and relative dates across indexed records and conversations. |
| 29 | Memory timeline | Memory → Timeline filters by date, week or month. Events, birthdays and journals are searchable. |
| 30 | Encrypted portable backups | Privacy & backups exports and restores password-protected app data. Device permissions and session secrets stay local. |
| 31 | Automatic rescheduling | Overdue nudges lead to Planner → Rebalance. Recalculation respects constraints and requires approval. |
| 32 | Task dependencies | Task editor → Complete after enforces ordering and blocks premature focus and completion. |
| 33 | Task breakdown | Break it down creates editable steps from task-specific patterns. |
| 34 | Time estimation | Task editor suggests observed durations by title or category after timed completions. |
| 35 | Energy-based scheduling | Mark work demanding. Planner uses your chosen peak hour or repeated successful focus times. |
| 36 | Priority matrix | Planner → Priority matrix groups importance and urgency and dims tasks above your available time. |
| 37 | Accountability sessions | Halfway check-ins offer On track or I’m stuck. The latter records a delay and opens coaching. |
| 38 | Procrastination analysis | Capture a Delay with a reason tag. Insights counts repeated reasons and stuck sessions. |
| 39 | Adaptive focus timer | The coach suggests session lengths based on completion history and a break based on recent durations. |
| 40 | Minimum viable day | Planner → Essentials retains important tasks and prerequisites and proposes later slots for the rest. |
| 41 | Long-term goals | Goals generates dated tasks from a target date and monthly, weekly and daily milestones. Task editor can link additional work. |
| 42 | Weekly planning ritual | Sunday planning offers a next-week preview based on saved templates. Approval creates weekday copies. |
| 43 | Task templates | Save reusable task templates in the editor. Add copies in Planner. |
| 44 | Time debt | Planner and Insights compare unfinished work with tomorrow’s capacity. Now warns of overload in the evening. |
| 45 | End-of-day review | Daily review records wins, obstacles, changes and selected carry-forward. |
| 46 | Smart intervention overlays | Phone tools → usage access and overlay access. Start the monitor for reminders on selected distracting apps. |
| 47 | App-specific agreements | Enter the exact prerequisite task title in the app rule. Agreements are advisory and dismissible. |
| 48 | Intentional app opening | Enable opening prompts to consider a reason and set a time allowance. Reasons are not recorded. |
| 49 | Notification intelligence | Notification access enables local counts, category summaries and urgency flags. Raw notifications are excluded from storage. |
| 50 | Persistent notification | Enable persistent focus notification to display the active title, countdown and progress. |
| 51 | Home screen widgets | Add the combined Luma day widget for current task, completion bar, day summary and quick capture. |
| 52 | Quick Settings tiles | Add Android tiles for Focus, Capture, Pause and Voice from Quick Settings. |
| 53 | Location-based reminders | Set one place, coordinates and radius. Arrival checks require a running monitor and location permission. |
| 54 | Bluetooth triggers | Choose a paired device for connection reminders while monitoring. |
| 55 | Charging routines | Enable the charging routine for an evening review or sleep reminder after 18:00. |
| 56 | Screen-time classification | Enable usage access, classify installed apps and save today’s minutes to Insights. |
| 57 | Dismissal intelligence | Reminder timing adapts to recent dismissals. Overlay cooldowns can be adjusted separately. |
| 58 | Physical shortcut | Enable double volume-down inside Luma for voice chat. System-wide hardware interception is excluded. |
| 59 | Personal analytics dashboard | Insights includes period navigation and clickable completion bars for day, week, month and year. |
| 60 | Productivity heatmap | The activity heatmap covers 364 days. Select a cell to open its date. |
| 61 | Actual vs planned day | Planned vs actual shows scheduled times, measured focus and recorded completions. Untimed work has no measured duration. |
| 62 | Habit correlations | Log sleep, mood and screen time to calculate same-day correlations with completion. |
| 63 | Weekly AI report | Weekly report uses task counts and focus minutes. Connect a provider and approve evidence for model-generated guidance. |
| 64 | Personal records | Insights tracks longest timed session and consecutive completion and habit days. |
| 65 | Time allocation | Time allocation groups recorded focus minutes by task category. Untracked hours remain unknown. |
| 66 | Progress forecasting | Goals forecasts completion from the observed rate of milestone completion. |
| 67 | Monthly retrospective | Monthly reflection incorporates explicitly approved memories and measured progress. |
| 68 | Personal experiments | Start a seven-day experiment in Insights and compare daily completion with the prior week. |
| 69 | Continuous voice conversation | Coach mic uses device recognition and spoken replies, with an Interrupt control. Speech support depends on the device. |
| 70 | Quick thought capture | Capture identifies common log types and allows edits before saving. |
| 71 | Share-to-Luma | Share text, links, images, text files or PDFs with Luma on Android. PDF imports process the first page. |
| 72 | Receipt and document scanning | Scan images offline with the bundled English OCR model. Review extracted text before saving. |
| 73 | Shopping lists | Ask the coach to buy items, check them off, or view categories under Memory → Shopping. |
| 74 | Relationship intelligence | Record conversations as Person entries and schedule follow-ups. Matching chat commands ask for confirmation. |
| 75 | Birthday and event preparation | Event and birthday reminders appear up to seven days ahead. Birthdays recur annually. |
| 76 | Personal finance tracking | Log expenses in conversation and inspect totals and breakdowns by category in Insights. |
| 77 | Meal and hydration tracking | Log meals and water in chat or Capture. Configure in-app reminder intervals and times under Rules. |
| 78 | Personal journal | Memory → Journal supports private writing and optional reflection in the current chat. |
| 79 | Universal command palette | Search or Ctrl/Cmd + K exposes destinations, primary actions, task operations and record search. |
| 80 | AI-controlled settings | Coach accepts slash-prefixed setting changes and validates connected model proposals. Changes need approval. Permissions and secrets stay manual. |
| 81 | Provider manager | Onboarding and Models & usage test Groq, OpenRouter, Gemini, Ollama and custom compatible endpoints. Optionally remember a key with Android Keystore. |
| 82 | API usage monitor | View recorded requests, reported tokens, 429 counts and cost estimates based on user-entered rates. |
| 83 | Model routing | Choose separate chat and summary models in Models & usage. |
| 84 | Offline request queue | Enable the failed-message queue and retry manually when connected. |
| 85 | Biometric app lock | Android app lock uses the system biometric or device-credential prompt. It also hides external task details. |
| 86 | Privacy center | Privacy & backups lists local data categories, provider context and optional disclosures. |
| 87 | Undo history | History restores the state before any of the latest 20 in-session changes. It cannot undo external requests. |
| 88 | Settings search | Settings groups assistant, workspace and device controls. Search by name or related terms. Core toggles live under Profile & focus. |
| 89 | Automation builder | Rules & automations combines a trigger, condition and approved reminder, task or capture. Runs at most once per day in app. |
| 90 | Personal rules engine | Personal rules support before and after scheduling windows by title or category. Other instructions guide connected models. |

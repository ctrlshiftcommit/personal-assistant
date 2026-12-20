# Continuing Luma

## Project state

The previous chat reported a local v0.23 Android commit at `463d844`. The available GitHub repository and Cloud checkout only had the initial README at `9c9e07d`. This standalone 0.24 preview reconstructs the five described v0.23 flows from that handoff and adds the five items below. There is no migration from the earlier app. If the original source becomes available, compare both codebases and preserve the original package, signing setup, stored data and provider integrations when porting changes.

Keep future iterations to about five features at a time. Do not assume changes were pushed. See the README for build instructions.

## Five additions

- **02** · A canvas orb animates while idle, composing a message, waiting for a response and showing a reply. These states are visual. Voice input and output are separate future work.
- **10** · Reorder and hide sections on Now. The first visible section gets more space on wide screens. First use brings naming to the top of the phone layout.
- **11** · Adjust firmness, empathy, humor, directness and detail with a local preview. These values affect offline suggestions and the optional Groq instruction.
- **13** · Local suggestions use session outcomes to rank a full session, a five-minute start and a fifteen-minute sprint. Samples never train the ranking. Settings can pause it.
- **19** · In-app prompts respond to due work, missed starts, a session midpoint and the evening review. Each can be dismissed. Check-ins can also be switched off globally.

## Handoff notes

- The reconstructed flows are a time-aware home, coach naming by prompt or chat, monthly calendar, OLED focus, and private review with optional carry-forward. The product name remains Luma when its coach is renamed.
- The web UI lives in `src`. `src/model.ts` holds date and coaching logic. `android/MainActivity.java` loads the bundled page inside a WebView. The offline rules, optional single-message Groq requests, and basic Insights and Memory views are foundations for future work.
- Verify on a physical device, especially system bars, back navigation, keyboard resizing, vibration, timer recovery and storage. The browser tests mock Groq. Check live provider interoperability before relying on it.
- The original user deferred weather and moon phases. Later, offer time, weather or both as scene inputs. Consider an illustrated character with an umbrella in rain, winter clothing in snow, clouds, lightning, sun and an accurate lunar phase. Keep location optional.
- Candidates for a future batch include the interactive memory graph, approval-based rescheduling, task breakdown, minimum viable day and occasional time-debt summaries.

## Original roadmap

The list below records proposals from the supplied handoff. A star indicates the previous recommendations. It is not a completion checklist.

### 01 — UI & visual identity

| ID | Feature | Description |
| --- | --- | --- |
| 01 | ⭐ Living home screen | The interface changes throughout the day, based on your schedule, progress and current activity. |
| 02 | ⭐ Animated AI presence | A custom, fluid visual representation of Luma that reacts when listening, thinking, speaking or waiting. |
| 03 | Timeline navigation | A vertically scrolling timeline connecting yesterday, today and tomorrow. |
| 04 | Dynamic backgrounds | Procedural landscapes that change with time, weather and seasons. |
| 05 | Gesture navigation | Swipe between dates, swipe tasks to complete them, long-press to edit. |
| 06 | Custom themes | OLED black, paper white, forest, midnight, monochrome and user-defined colors. |
| 07 | Micro-interactions | Custom task completion animations, subtle vibrations and responsive transitions. |
| 08 | Typography controls | Adjustable font, weight, spacing, density and text size. |
| 09 | ⭐ Distraction-free mode | Show only the current task, remaining time and one actionable button. |
| 10 | Customizable home screen | Reorder, hide and prioritize elements according to personal preferences. |

### 02 — AI personality & intelligence

| ID | Feature | Description |
| --- | --- | --- |
| 11 | ⭐ Personality engine | Choose how strict, empathetic, humorous, direct and talkative Luma should be. |
| 12 | Custom assistant identity | Rename Luma and customize its appearance, voice and communication style. |
| 13 | ⭐ Adaptive coaching | Learn which motivational approaches actually improve your completion rates. |
| 14 | Emotional check-ins | Detect possible frustration or exhaustion from conversations and adapt suggestions. |
| 15 | Conversation branching | Branch an existing conversation from any message into a separate thread. |
| 16 | AI disagreement | Let Luma respectfully challenge excuses and unrealistic plans when enabled. |
| 17 | Multiple coaching modes | Personal trainer, productivity coach, study partner, financial coach and general assistant. |
| 18 | Custom system prompt editor | Edit individual aspects of the assistant’s behavior and preview the resulting prompt. |
| 19 | ⭐ Autonomous initiative | Luma proactively starts conversations when meaningful patterns or problems arise. |
| 20 | AI decision explanations | Show why Luma suggested something and which memories influenced that suggestion. |

### 03 — Memory & personal knowledge

| ID | Feature | Description |
| --- | --- | --- |
| 21 | ⭐ Interactive memory graph | Visualize connections between people, goals, habits, events and conversations. |
| 22 | Personal biography | An evolving, editable understanding of your life, preferences and priorities. |
| 23 | Memory importance | Automatically distinguish temporary information from long-term facts. |
| 24 | ⭐ Contradiction detection | Recognize when new information contradicts an existing memory and ask which is correct. |
| 25 | Daily memory consolidation | Combine related summaries while preserving original sources and timestamps. |
| 26 | Memory confidence | Distinguish confirmed facts, user statements and AI interpretations. |
| 27 | Incognito conversations | Temporary conversations excluded from persistent history and memory. |
| 28 | ⭐ Life search | Search everything using natural language, including tasks, memories and check-ins. |
| 29 | Memory timeline | Browse your personal history by month, week, day or significant event. |
| 30 | Encrypted portable backups | Export and restore your entire personal database using a password. |

### 04 — Productivity & accountability

| ID | Feature | Description |
| --- | --- | --- |
| 31 | ⭐ Automatic rescheduling | Recalculate the remaining day when you fall behind, subject to your approval. |
| 32 | Task dependencies | Understand that certain tasks must happen before others. |
| 33 | ⭐ Task breakdown | Convert intimidating goals into small, achievable actions. |
| 34 | Time estimation | Learn how long different activities actually take you. |
| 35 | Energy-based scheduling | Schedule demanding work during your most productive hours. |
| 36 | Priority matrix | Organize tasks by importance, urgency and available time. |
| 37 | ⭐ Accountability sessions | Luma checks in during an active task and asks about progress or obstacles. |
| 38 | Procrastination analysis | Identify recurring reasons for delaying particular activities. |
| 39 | Adaptive focus timer | Automatically suggest focus and break lengths based on previous sessions. |
| 40 | ⭐ Minimum viable day | When overwhelmed, generate a reduced plan containing only essential activities. |
| 41 | Long-term goals | Break yearly goals into monthly, weekly and daily milestones. |
| 42 | Weekly planning ritual | Automatically prepare next week's proposed schedule every Sunday. |
| 43 | Task templates | Save reusable routines for studying, cleaning, workouts and errands. |
| 44 | Time debt | Show how much unfinished work is accumulating and whether tomorrow is realistic. |
| 45 | End-of-day review | Ask what went well, what failed and what should change tomorrow. |

### 05 — Android intelligence & interruptions

| ID | Feature | Description |
| --- | --- | --- |
| 46 | ⭐ Smart intervention overlays | Detect prolonged use of distracting apps and remind you of your actual priorities. |
| 47 | App-specific agreements | Set rules such as Instagram only after studying. |
| 48 | ⭐ Intentional app opening | Ask why you're opening a selected distracting app and how long you intend to spend there. |
| 49 | Notification intelligence | With permission, summarize notifications locally and identify potentially important items. |
| 50 | Persistent notification | Display the current task, timer and daily progress in the notification shade. |
| 51 | ⭐ Home screen widgets | Current task, completion graph, quick capture and daily briefing widgets. |
| 52 | Quick Settings tiles | Start focus, capture a thought, pause coaching or speak to Luma. |
| 53 | Location-based reminders | Opt-in reminders when arriving home, reaching the gym or leaving work. |
| 54 | Bluetooth triggers | Recognize selected headphones, cars or other paired devices and suggest routines. |
| 55 | Charging routines | Trigger evening reviews and sleep preparation when you plug in your phone. |
| 56 | Screen-time classification | Categorize apps as productive, neutral or distracting, with manual correction. |
| 57 | Dismissal intelligence | Learn when reminders are consistently ignored and adjust their timing. |
| 58 | Physical shortcut | Launch a conversation from a supported hardware shortcut or Android gesture. |

### 06 — Analytics & insights

| ID | Feature | Description |
| --- | --- | --- |
| 59 | ⭐ Personal analytics dashboard | Custom interactive visualizations with daily, weekly, monthly and yearly views. |
| 60 | Productivity heatmap | A GitHub-style contribution graph showing consistency throughout the year. |
| 61 | ⭐ Actual vs planned day | Compare how you intended to spend your time with what actually happened. |
| 62 | Habit correlations | Explore relationships between sleep, mood, screen time and productivity. |
| 63 | Weekly AI report | Generate a personalized review with evidence and actionable recommendations. |
| 64 | Personal records | Track longest focus sessions, consistent routines and improved habits. |
| 65 | Time allocation | Visualize how your waking hours are distributed. |
| 66 | Progress forecasting | Estimate when you might achieve a goal at your current pace. |
| 67 | Monthly retrospective | Generate a narrative summary of the month using your approved memories. |
| 68 | Personal experiments | Try a routine for seven days and compare outcomes against your previous routine. |

### 07 — Communication & everyday assistance

| ID | Feature | Description |
| --- | --- | --- |
| 69 | ⭐ Continuous voice conversation | Hands-free conversation with interruption support and spoken replies. |
| 70 | Quick thought capture | Record an idea in seconds and let Luma categorize it. |
| 71 | Share-to-Luma | Share text, links, images and documents from other Android apps. |
| 72 | Receipt and document scanning | Extract information using on-device OCR. |
| 73 | Shopping lists | Maintain categorized lists through natural conversation. |
| 74 | Relationship intelligence | Remember important conversations and suggest thoughtful follow-ups. |
| 75 | Birthday and event preparation | Remind you ahead of important dates and help organize preparations. |
| 76 | Personal finance tracking | Record expenses conversationally and generate spending insights. |
| 77 | Meal and hydration tracking | Simple conversational logging with configurable reminders. |
| 78 | Personal journal | A dedicated writing space with optional AI reflection. |

### 08 — Advanced settings & quality of life

| ID | Feature | Description |
| --- | --- | --- |
| 79 | ⭐ Universal command palette | Search and execute any app action from one interface. |
| 80 | ⭐ AI-controlled settings | Expand tool calls so nearly every appropriate setting can be changed conversationally. |
| 81 | Provider manager | Support Groq, OpenRouter, Gemini, Ollama and custom compatible endpoints. |
| 82 | API usage monitor | Track tokens, requests, estimated costs and rate-limit responses. |
| 83 | Model routing | Use smaller models for summarization and larger models for complicated reasoning. |
| 84 | Offline request queue | Save pending requests and offer to process them when connectivity returns. |
| 85 | Biometric app lock | Protect conversations, memories and settings with Android biometrics. |
| 86 | Privacy center | Show what information is stored, collected and sent to each provider. |
| 87 | Undo history | Reverse recent AI actions and accidental changes. |
| 88 | Settings search | Find any setting instantly. |
| 89 | Automation builder | Create custom rules using triggers, conditions and approved actions. |
| 90 | ⭐ Personal rules engine | Define permanent instructions such as “Never schedule meetings before 10 AM.” |

Keep interruptions dismissible and independently configurable. The five destinations are Now, Timeline, Coach, Insights and Memory. Keep settings in an upper corner.

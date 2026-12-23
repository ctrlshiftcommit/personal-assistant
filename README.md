# Luma

Luma is a personal planner and accountability coach. This 0.29 preview uses a bundled React interface on Android and the web. It updates the standalone 0.28 preview. The original local v0.23 source and its signing setup were unavailable in this checkout.

## Appearance

In **Settings → Appearance**, choose a fixed **App theme** such as Graphite (dark), OLED (black) or Paper (light). Choose **Home theme → Match app** for the same colors throughout, or **Weather · Day and night** to change the entire Now page with local time and conditions. The landscape fills the top half of the screen and continues behind a frosted task list. The background, buttons and landscape update together. Other screens and dialogs keep the app theme.

**Home weather** lets you choose a condition or use Live with approximate coordinates. Live requests an Open-Meteo forecast while Now is open and refreshes hourly. If unavailable, Now uses clear skies and the current time. Fresh installs start on Match app. Existing Weather and Time and weather preferences upgrade to the combined Weather mode. Time alone upgrades to Match app.

## First launch

1. Enter your name and choose a name for the assistant. Upgrading from 0.25 keeps personal tasks, notes and conversations. Setup removes demo tasks.
2. Choose a role, give the assistant instructions and set the tone. Each personality level shows its exact instruction. Choose whether to include recent messages and approved memories.
3. Choose a provider, enter its API key and select **Test connection**. The test sends a short greeting request without profile data. Review the response and tap **Start chatting**. Provider charges may apply. **Use planner without AI** skips the connection and leaves chat in local command mode.

Open the side menu to switch views. Go to **Settings → Models & usage** to reconnect, change providers or forget a key. Test and save each new connection. Look under **Coach personality → View system prompt** to inspect the active instructions or send the sample prompt using **Test this tone**.

## Start here

- **Now** shows the day, due work and coaching prompts. Add your first task with a start time and duration. Tap the filter beside **Add task** for the planner. Swipe a task right to toggle completion, or tap it to edit.
- **Timeline** shows past, current and upcoming plans. Swipe horizontally to move one day, or use the month grid. A review can copy selected unfinished work to tomorrow.
- **Coach** sends regular conversation to the selected model. Use “Name yourself Nova” to rename your assistant. Prefix local commands with a slash, such as “/buy milk and bread”, “/spent 12 on lunch” or “/add task Read at 18:00”. The shield opens a temporary chat without local actions. A model can propose a task, a memory or a supported setting. Review the proposed action before approving. The model must return the expected format for a change to be recognized.
- **Insights** compares plans with timed focus, shows spending and routines, and summarizes trends. Sample tasks are excluded. Three paired days are needed for correlations.
- **Memory** holds notes, reflections and tagged records. Capture a thought or scan an English-language image. Review extracted text before saving. Use the graph to explore related records.
- **Search** or **Ctrl/Cmd + K** opens commands. **Settings** includes appearance, coaching, models, rules, backups, undo and Android controls.

See [all 90 feature paths and limits](docs/features.md) and [the development handoff](docs/next-chat.md).

## Data and permissions

Plans, preferences, records, chat history and usage counts are saved in local WebView or browser storage. Local storage is unencrypted and subject to the browser quota. Use **Privacy & backups** to export a password-protected file before clearing data or uninstalling. Password recovery is unavailable. Android app lock protects access to the interface. Encrypted export uses Web Crypto with AES-GCM and password-based key derivation. The session key, temporary chats, undo history and native permission grants are excluded.

The Android client sends requests directly to Groq, Gemini, OpenRouter, Ollama or a custom OpenAI-compatible chat completions endpoint. The native client refuses redirects. Use HTTPS or loopback HTTP and keep secrets out of endpoint URLs. Ollama defaults to the device running Luma. The browser version uses fetch and needs a server that permits browser requests. Prices are user-supplied per million tokens.

Keys are session-only by default. On Android, the optional **Remember key** setting encrypts one credential using a key held by Android Keystore. It is bound to the selected provider and URL, excluded from exported app data, and removed by **Disconnect and forget key**. Session keys expire on reload. Reconnect after reloading keyless endpoints. No model weights, provider keys or hosted backend are included.

Regular chat sends the latest message, names, time, role, style instructions, personal rules, custom prompt and next task. Optional context includes up to ten recent messages in this thread from the same model and destination, plus up to five approved long-term records if enabled. Temporary chat uses in-session messages, assistant name, style and role. It omits saved history, personal instructions, user name, task context, memories and rules. The selected provider still receives temporary messages. Report generation asks before sending evidence. Speech services may process audio online. Live weather shares rounded coordinates with Open-Meteo. Image OCR runs locally using bundled Tesseract. Android loads the scanner from the APK only when an image is opened. If Android stops the WebView renderer, use **Try again** to reopen Luma. In-progress edits and temporary conversations can be lost.

Android device features start disabled. Enable the features you want in **Phone tools**, grant corresponding Android access, and start the monitor for app interventions, charging, location or Bluetooth routines. Change monitor options while stopped and restart to apply them. The ongoing service notification offers a stop action. Review displayed task details on widgets and notifications before enabling them. Settings, biometric availability and background restrictions vary by phone.

## Build and test

Use Node 24 and npm. Run `npm ci`, then `npm run dev` for local development. Run `npm run build` to type-check and bundle the portable `dist/index.html`. Encrypted backups, speech and some browser APIs need a secure origin or localhost.

Run `npm test` for logic tests. After building, run `python tests/smoke.py` and `python tests/flows.py` with Python Playwright and Chromium installed. Run `python tests/provider.py` for onboarding, upgrades, chat privacy, error handling, confirmation and the simulated Android bridge. These automated tests use loopback servers and simulated providers.

To exercise the Android transport on the JVM, run `javac -d build/java-tests android/ProviderHttp.java tests/ProviderHttpTest.java`, then `java -cp build/java-tests dev.luma.companion.preview.ProviderHttpTest`.

For Android, set `ANDROID_HOME` to an SDK with platform 35 and Build Tools 35.0.0. Set `BUILD_TOOLS_VERSION` if your directory name differs. Use JDK 21, Bash and zip. Run `npm run apk` to compile, align, sign and verify `build/Luma-0.29-preview.apk`. The app needs Android 8 or later with an up-to-date System WebView. Android 10 or newer is needed for the biometric prompt. Older devices use credential verification.

Run `python tests/flows.py --apk build/Luma-0.29-preview.apk` to exercise the packaged web files in Chromium. This checks offline asset loading, including the on-demand OCR module. Test the Android UI and device integrations separately.

The generated debug signing key stays outside version control. Retain it privately for future preview updates. A fresh checkout generates a different key. Use a separate release signing process for distribution. Dependencies and third-party notices are listed in [NOTICE.txt](NOTICE.txt).

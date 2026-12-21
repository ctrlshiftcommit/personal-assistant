# Luma

Luma is a personal planner and accountability coach. This 0.25 preview uses a bundled React interface on Android and the web. It updates the standalone 0.24 preview. The original local v0.23 source and its signing setup were unavailable in this checkout.

## Start here

- **Now** shows the day, due work and coaching prompts. Name the coach, clear the sample tasks and add your first task. Tap the filter beside **Add task** for the planner. Swipe a task right to toggle completion, or tap it to edit.
- **Timeline** shows past, current and upcoming plans. Swipe horizontally to move one day, or use the month grid. A review can copy selected unfinished work to tomorrow.
- **Coach** handles local commands and optional provider conversations. Try “What’s next?”, “I’m tired”, “Buy milk and bread”, “Spent 12 on lunch”, “Set empathy to 80” or “Never schedule meetings before 10 AM”. Tap the shield for a temporary conversation.
- **Insights** compares plans with timed focus, shows spending and routines, and summarizes trends. Sample tasks are excluded. Three paired days are needed for correlations.
- **Memory** holds notes, reflections and tagged records. Capture a thought or scan an English-language image. Review extracted text before saving. Use the graph to explore related records.
- **Search** or **Ctrl/Cmd + K** opens commands. **Settings** includes appearance, coaching, models, rules, backups, undo and Android controls.

See [all 90 feature paths and limits](docs/features.md) and [the development handoff](docs/next-chat.md).

## Data and permissions

Plans, preferences, records, chat history and usage counts are saved in local WebView or browser storage. Local storage is unencrypted and subject to the browser quota. Use **Privacy & backups** to export a password-protected file before clearing data or uninstalling. Password recovery is unavailable. Android app lock protects access to the interface. Encrypted export uses Web Crypto with AES-GCM and password-based key derivation. The session key, temporary chats, undo history and native permission grants are excluded.

Offline coaching uses local rules and session history. To use a model, open **Models & usage**. Groq, Gemini and OpenRouter use session keys. Ollama defaults to the loopback address of the device running Luma. Custom endpoints use OpenAI-compatible chat completions. Servers must allow requests from the client origin. Keep keys out of endpoint URLs. Prices are user-supplied per million tokens.

A connected chat sends the current message, coach name, mode, style and configured instructions, rules and next task. Optional context shares recent conversation and up to five approved long-term records. Temporary chats omit saved history, task context, custom instructions, memories and rules. A provider can still receive temporary messages. Report generation asks before sending evidence. Speech services may process audio online. Live weather shares rounded coordinates with Open-Meteo. Image OCR runs locally using bundled Tesseract. Android loads the scanner from the APK only when an image is opened. If Android stops the WebView renderer, use **Try again** to reopen Luma. In-progress edits and temporary conversations can be lost.

Android device features start disabled. Enable the features you want in **Phone tools**, grant corresponding Android access, and start the monitor for app interventions, charging, location or Bluetooth routines. Change monitor options while stopped and restart to apply them. The ongoing service notification offers a stop action. Review displayed task details on widgets and notifications before enabling them. Settings, biometric availability and background restrictions vary by phone.

## Build and test

Use Node 24 and npm. Run `npm ci`, then `npm run dev` for local development. Run `npm run build` to type-check and bundle the portable `dist/index.html`. Encrypted backups, speech and some browser APIs need a secure origin or localhost.

Run `npm test` for logic tests. After building, run `python tests/smoke.py` and `python tests/flows.py` with Python Playwright and Chromium installed. Both tests start isolated loopback servers. Provider testing uses a simulated response.

For Android, set `ANDROID_HOME` to an SDK with platform 35 and Build Tools 35.0.0. Set `BUILD_TOOLS_VERSION` if your directory name differs. Use JDK 21, Bash and zip. Run `npm run apk` to compile, align, sign and verify `build/Luma-0.25-preview.apk`. The app needs Android 8 or later with an up-to-date System WebView. Android 10 or newer is needed for the biometric prompt. Older devices use credential verification.

Run `python tests/flows.py --apk build/Luma-0.25-preview.apk` to exercise the packaged web files in Chromium. This checks offline asset loading, including the on-demand OCR module. Test the Android UI and device integrations separately.

The generated debug signing key stays outside version control. Retain it privately for future preview updates. A fresh checkout generates a different key. Use a separate release signing process for distribution. Dependencies and third-party notices are listed in [NOTICE.txt](NOTICE.txt).

# Luma · personal assistant

Luma is an accountability coach for Android and the web. This standalone 0.24 preview was built in the README-only checkout at `9c9e07d` using the supplied v0.23 handoff. The earlier local source and signing key were unavailable. The preview has a separate application ID and data store. Keep any earlier installation and its data.

## Try it

Start on **Now**. Give the coach a name or keep Luma. Remove the examples with **Clear sample tasks**. Choose **Add task** and tap the task title to edit it. The play button starts the full timer. The coach offers a duration based on your recent focus sessions. In **Settings** you can enable automatic OLED focus on the Now screen.

**Timeline** shows dates and task plans. **Daily review** can copy selected unfinished tasks to tomorrow. **Coach** understands local commands such as “Name yourself Nova”, “What’s next?” and “I’m stuck”. **Insights** explains the coaching history. **Memory** holds notes and past reflections. Sliders in the top bar customize the home layout, and sliders next to the coach adjust its personality.

## Privacy and limits

- The offline coach uses rules and local completion history. It does not run a language model. Check-ins run in the open app. There is no background monitoring, overlay permission or microphone access.
- Browser or Android WebView storage holds the plan, preferences, notes, reviews, up to 100 chat messages and 30 focus outcomes. This storage has no additional app-level encryption. Clearing app or site data removes it.
- Groq chat is optional. When a session key is present, sending a chat request shares the current message, coach name, personality settings, and the next task title and duration with Groq. The key stays in process memory until disconnection or reload. The app sends no previous conversation or separate memory records. The browser must permit cross-origin requests to the provider.
- The Android build needs Android 8+ with a current Android System WebView. The package is debug-signed. Live Groq requests and physical Android behavior still need verification.

## Development

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. Run `npm test` for the model tests and `npm run build` for type checking and the portable, single-file `dist/index.html`. The browser smoke test runs with `python tests/smoke.py` after building and requires Python Playwright and Chromium.

For Android, set `ANDROID_HOME` to an SDK with platform 35 and Build Tools 35.0.0. Use JDK 21, Bash and zip. Set `BUILD_TOOLS_VERSION` if your Build Tools directory name differs. Run `npm run apk` to build, align, sign and verify `build/Luma-0.24-preview.apk`. Preserve the generated `build/debug.keystore` locally if you want future preview APKs to install over this build. Do not distribute the debug key.

See [the development handoff](docs/next-chat.md) for the feature list, implementation notes and remaining work.

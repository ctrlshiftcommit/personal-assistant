package dev.luma.companion.preview;

import android.Manifest;
import android.app.*;
import android.bluetooth.*;
import android.content.*;
import android.content.pm.*;
import android.graphics.*;
import android.graphics.pdf.PdfRenderer;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.speech.*;
import android.speech.tts.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.*;

public final class MainActivity extends Activity {
  private static final String ORIGIN = "https://appassets.androidplatform.net/";
  private static final String HOME = ORIGIN + "index.html";
  private WebView view;
  private final ProviderHttp provider = new ProviderHttp();
  private ProviderKey credential;
  private TextToSpeech voice;
  private SpeechRecognizer mic;
  private boolean ready, valid, authenticating, active, changing, voiceReady;
  private volatile boolean authorized;
  private ValueCallback<Uri[]> picker;
  private byte[] export;
  private long pressed;
  private Intent shared;
  private String utterance;
  private final List<JSONObject> events = new ArrayList<>();

  @Override
  public void onCreate(Bundle state) {
    super.onCreate(state);
    credential = new ProviderKey(this);
    if (Actions.locked(this)) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    view = new WebView(this);
    view.setVisibility(View.INVISIBLE);
    view.setBackgroundColor(0xff121414);
    FrameLayout frame = new FrameLayout(this);
    frame.setFitsSystemWindows(true);
    frame.addView(view);
    setContentView(frame);
    WebSettings settings = view.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    view.addJavascriptInterface(new Bridge(), "Luma");
    view.setWebChromeClient(
        new WebChromeClient() {
          @Override
          public boolean onShowFileChooser(
              WebView v, ValueCallback<Uri[]> result, FileChooserParams params) {
            if (!authorized) return false;
            if (picker != null) picker.onReceiveValue(null);
            picker = result;
            Intent intent =
                new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*");
            startActivityForResult(intent, 11);
            return true;
          }
        });
    view.setWebViewClient(
        new WebViewClient() {
          @Override
          public boolean onRenderProcessGone(WebView failed, RenderProcessGoneDetail detail) {
            // A dead WebView cannot be reused. Leave recovery to the user to avoid a crash loop.
            authorized = ready = false;
            view = null;
            picker = null;
            if (mic != null) mic.cancel();
            if (voice != null) voice.stop();
            frame.removeView(failed);
            failed.destroy();
            if (!isFinishing() && !isDestroyed()) {
              new AlertDialog.Builder(MainActivity.this)
                  .setTitle("Luma stopped displaying")
                  .setMessage(
                      "Your saved data is still on this device. Try again or update Android System"
                          + " WebView if this keeps happening.")
                  .setPositiveButton("Try again", (dialog, which) -> recreate())
                  .setNegativeButton("Close", (dialog, which) -> finish())
                  .setOnCancelListener(dialog -> finish())
                  .show();
            }
            return true;
          }

          @Override
          public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
            return true;
          }

          @Override
          public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
            String url = request.getUrl().toString();
            if (url.startsWith(ORIGIN)) {
              String path = url.substring(ORIGIN.length());
              String mime = null;
              if (request.isForMainFrame() && HOME.equals(url)) mime = "text/html";
              if (!request.isForMainFrame()
                  && path.matches("assets/[A-Za-z0-9_-]+[.](js|css|woff2)")) {
                if (path.endsWith(".js")) mime = "application/javascript";
                else if (path.endsWith(".css")) mime = "text/css";
                else mime = "font/woff2";
              }
              if (mime == null) return new WebResourceResponse("text/plain", "UTF-8", null);
              try {
                return new WebResourceResponse(
                    mime, mime.equals("font/woff2") ? null : "UTF-8", getAssets().open(path));
              } catch (IOException err) {
                return new WebResourceResponse("text/plain", "UTF-8", null);
              }
            }
            if (!request.isForMainFrame()
                && (url.startsWith("https://")
                    || url.startsWith("http://127.0.0.1:")
                    || url.startsWith("http://localhost:")
                    || url.startsWith("blob:")
                    || url.startsWith("data:"))) return null;
            return new WebResourceResponse("text/plain", "UTF-8", null);
          }
        });
    voice =
        new TextToSpeech(
            this,
            status -> {
              voiceReady = status == TextToSpeech.SUCCESS;
            });
    voice.setOnUtteranceProgressListener(
        new UtteranceProgressListener() {
          public void onStart(String id) {}

          public void onDone(String id) {
            runOnUiThread(
                () -> {
                  if (id.equals(utterance)) emit("speechEnd", "");
                });
          }

          public void onError(String id) {
            runOnUiThread(() -> emit("voiceError", "Speech playback unavailable"));
          }
        });
    accept(getIntent());
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    accept(intent);
    drain();
  }

  void accept(Intent intent) {
    if (Intent.ACTION_SEND.equals(intent.getAction())) shared = intent;
  }

  @Override
  protected void onResume() {
    super.onResume();
    active = true;
    if (view == null) return;
    if (Actions.locked(this) && !authorized) {
      authenticate(false);
      return;
    }
    reveal();
  }

  @Override
  protected void onPause() {
    active = false;
    if (mic != null) mic.cancel();
    if (voice != null) voice.stop();
    super.onPause();
  }

  @Override
  protected void onStop() {
    super.onStop();
    if (Actions.locked(this)) {
      authorized = false;
      if (view != null) view.setVisibility(View.INVISIBLE);
    }
  }

  void reveal() {
    if (view == null) return;
    authorized = true;
    view.setVisibility(View.VISIBLE);
    if (!valid) {
      valid = true;
      view.loadUrl(HOME);
    }
    drain();
  }

  void authenticate(boolean toggle) {
    if (authenticating) return;
    KeyguardManager kg = getSystemService(KeyguardManager.class);
    if (!kg.isDeviceSecure()) {
      Toast.makeText(this, "Set up Android device security first", Toast.LENGTH_LONG).show();
      if (Actions.locked(this)) finish();
      return;
    }
    changing = toggle;
    authenticating = true;
    if (Build.VERSION.SDK_INT >= 29) {
      new BiometricPrompt.Builder(this)
          .setTitle("Unlock Luma")
          .setDeviceCredentialAllowed(true)
          .build()
          .authenticate(
              new CancellationSignal(),
              getMainExecutor(),
              new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                  authenticated(true);
                }

                @Override
                public void onAuthenticationError(int code, CharSequence message) {
                  authenticated(false);
                }
              });
    } else
      startActivityForResult(
          kg.createConfirmDeviceCredentialIntent("Luma", "Verify your device credentials"), 10);
  }

  void authenticated(boolean ok) {
    authenticating = false;
    if (!ok) {
      if (!authorized) finish();
      return;
    }
    if (changing) {
      Actions.prefs(this).edit().putBoolean("lock", !Actions.locked(this)).apply();
      if (Actions.locked(this)) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
      else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
      Actions.Widget.draw(this);
      Monitor.notifyStatus(this);
      emit("notice", Actions.locked(this) ? "App lock enabled" : "App lock disabled");
    }
    changing = false;
    reveal();
  }

  void emit(String kind, String text) {
    try {
      events.add(new JSONObject().put("kind", kind).put("text", text));
    } catch (JSONException ignored) {
    }
    flush();
  }

  void flush() {
    if (!authorized || !active || view == null) return;
    for (Iterator<JSONObject> it = events.iterator(); it.hasNext(); ) {
      JSONObject event = it.next();
      // Onboarding needs the connection test before pending shares and shortcuts may run.
      if (!ready && !"provider".equals(event.optString("kind"))) continue;
      view.evaluateJavascript("window.lumaDevice(" + event.toString() + ")", null);
      it.remove();
    }
  }

  void drain() {
    flush();
    if (!authorized || !ready || !active) return;
    if (!Actions.pending.isEmpty()) {
      String command = Actions.pending;
      Actions.pending = "";
      emit(command, "");
    }
    String trigger = Actions.prefs(this).getString("trigger", "");
    if (!trigger.isEmpty()) {
      Actions.prefs(this).edit().remove("trigger").apply();
      emit(trigger, "");
    }
    if (shared != null) {
      Intent data = shared;
      shared = null;
      new AlertDialog.Builder(this)
          .setTitle("Review this share in Luma?")
          .setMessage("The shared content will be opened locally. Review it before saving.")
          .setPositiveButton("Open", (d, n) -> readShare(data))
          .setNegativeButton("Cancel", null)
          .show();
    }
  }

  void readShare(Intent data) {
    CharSequence text = data.getCharSequenceExtra(Intent.EXTRA_TEXT);
    Uri uri = data.getParcelableExtra(Intent.EXTRA_STREAM);
    if (uri == null) {
      if (text != null) emit("capture", text.toString());
      return;
    }
    if (!"content".equals(uri.getScheme())) return;
    new Thread(
            () -> {
              try {
                String mime = getContentResolver().getType(uri);
                if (mime == null) mime = data.getType();
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                if ("application/pdf".equals(mime)) {
                  try (ParcelFileDescriptor file =
                          getContentResolver().openFileDescriptor(uri, "r");
                      PdfRenderer pdf = new PdfRenderer(file);
                      PdfRenderer.Page page = pdf.openPage(0)) {
                    double ratio = 1800.0 / Math.max(page.getWidth(), page.getHeight());
                    Bitmap bitmap =
                        Bitmap.createBitmap(
                            Math.max(1, (int) (page.getWidth() * ratio)),
                            Math.max(1, (int) (page.getHeight() * ratio)),
                            Bitmap.Config.ARGB_8888);
                    bitmap.eraseColor(Color.WHITE);
                    page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                    bitmap.compress(Bitmap.CompressFormat.JPEG, 92, out);
                    bitmap.recycle();
                  }
                  mime = "image/jpeg";
                } else {
                  try (InputStream in = getContentResolver().openInputStream(uri)) {
                    byte[] buffer = new byte[8192];
                    int n;
                    while ((n = in.read(buffer)) != -1) {
                      if (out.size() + n > 8000000) throw new IOException();
                      out.write(buffer, 0, n);
                    }
                  }
                }
                if (mime.startsWith("image/")) {
                  String value = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                  runOnUiThread(() -> emit("image", value));
                } else if (mime.startsWith("text/")) {
                  String value = out.toString("UTF-8");
                  runOnUiThread(() -> emit("capture", value));
                }
              } catch (Exception problem) {
                runOnUiThread(() -> emit("notice", "Could not read the shared document"));
              }
            })
        .start();
  }

  @Override
  protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
    if (request == 10) authenticated(result == RESULT_OK);
    if (request == 11 && picker != null) {
      picker.onReceiveValue(uri == null ? null : new Uri[] {uri});
      picker = null;
    }
    if (request == 12) {
      if (uri != null && export != null) {
        try (OutputStream out = getContentResolver().openOutputStream(uri)) {
          out.write(export);
          emit("notice", "Encrypted backup saved");
        } catch (Exception problem) {
          emit("notice", "Backup could not be saved");
        }
      }
      export = null;
    }
  }

  void completeRequest(JSONObject input, String scope) {
    String id = input.optString("id");
    new Thread(
            () -> {
              int code = 0;
              String body = "";
              try {
                String key = input.optString("key");
                if (input.optBoolean("saved")) {
                  try {
                    key = credential.read(scope);
                  } catch (Exception problem) {
                    code = -1;
                    throw problem;
                  }
                }
                ProviderHttp.Result response =
                    provider.send(
                        id, input.getString("url"), key, input.getJSONObject("body").toString());
                code = response.status;
                body = response.body;
              } catch (java.net.SocketTimeoutException timeout) {
                code = 408;
              } catch (Exception failure) {
                // Only return a status. Exception text may include connection details.
              }
              try {
                String event =
                    new JSONObject().put("id", id).put("status", code).put("body", body).toString();
                runOnUiThread(
                    () -> {
                      if (view != null && !isDestroyed()) emit("provider", event);
                    });
              } catch (JSONException ignored) {
              }
            },
            "Luma request")
        .start();
  }

  private final class Bridge {
    @JavascriptInterface
    public String call(String action, String json) {
      if (!authorized) return "";
      try {
        JSONObject input = new JSONObject(json);
        String scope = input.optString("provider") + "\n" + input.optString("url");
        if (action.equals("transport")) return "native";
        if (action.equals("hasKey")) return String.valueOf(credential.has(scope));
        if (action.equals("keepKey"))
          return String.valueOf(credential.save(scope, input.getString("key")));
        if (action.equals("complete")) {
          completeRequest(input, scope);
          return "started";
        }
        if (action.equals("cancelRequest")) {
          provider.cancel(input.optString("id"));
          return "";
        }
        if (action.equals("status")) return status().toString();
        if (action.equals("voices")) {
          List<String> names = new ArrayList<>();
          if (voiceReady && voice.getVoices() != null)
            for (Voice v : voice.getVoices()) names.add(v.getName());
          return String.join("|", names);
        }
        runOnUiThread(
            () -> {
              if (!authorized) return;
              try {
                dispatch(action, input);
              } catch (RuntimeException problem) {
                emit("notice", "Unable to complete this device action. Check permissions.");
              }
            });
      } catch (Exception error) {
        return "{}";
      }
      return "";
    }
  }

  JSONObject status() throws JSONException {
    JSONObject options = Actions.phone(this);
    JSONObject state =
        new JSONObject()
            .put("running", Monitor.running)
            .put("locked", Actions.locked(this))
            .put(
                "access",
                "Usage access "
                    + (Monitor.access(this) ? "on" : "off")
                    + " · Overlays "
                    + (Settings.canDrawOverlays(this) ? "on" : "off"))
            .put("summary", Actions.prefs(this).getString("summary", ""))
            .put("screen", Monitor.usage(this, options));
    JSONArray devices = new JSONArray();
    if (options.optBoolean("bluetooth"))
      try {
        BluetoothAdapter adapter = getSystemService(BluetoothManager.class).getAdapter();
        if (adapter != null)
          for (BluetoothDevice device : adapter.getBondedDevices()) devices.put(device.getName());
      } catch (RuntimeException ignored) {
      }
    JSONArray apps = new JSONArray();
    if (options.optBoolean("track")
        || options.optBoolean("overlay")
        || options.optBoolean("intent")) {
      Intent query = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
      for (ResolveInfo item : getPackageManager().queryIntentActivities(query, 0))
        apps.put(item.activityInfo.packageName);
    }
    return state.put("apps", apps).put("list", devices);
  }

  void dispatch(String action, JSONObject data) {
    switch (action) {
      case "ready":
        ready = true;
        drain();
        break;
      case "sync":
        JSONObject previous = Actions.phone(this);
        Actions.prefs(this).edit().putString("state", data.toString()).apply();
        if (!Actions.phone(this).optBoolean("notifications"))
          Actions.prefs(this).edit().remove("summary").remove("summaryDate").apply();
        if (Monitor.running && !previous.toString().equals(Actions.phone(this).toString()))
          stopService(new Intent(this, Monitor.class));
        Actions.Widget.draw(this);
        Monitor.notifyStatus(this);
        break;
      case "lock":
        authenticate(true);
        break;
      case "start":
        startForegroundService(new Intent(this, Monitor.class));
        break;
      case "stop":
        stopService(new Intent(this, Monitor.class));
        break;
      case "Permissions":
        ArrayList<String> permissions = new ArrayList<>();
        JSONObject p = Actions.phone(this);
        if (Build.VERSION.SDK_INT >= 33) permissions.add(Manifest.permission.POST_NOTIFICATIONS);
        if (Build.VERSION.SDK_INT >= 31 && p.optBoolean("bluetooth"))
          permissions.add(Manifest.permission.BLUETOOTH_CONNECT);
        if (p.optBoolean("location")) {
          permissions.add(Manifest.permission.ACCESS_COARSE_LOCATION);
          permissions.add(Manifest.permission.ACCESS_FINE_LOCATION);
        }
        if (!permissions.isEmpty()) requestPermissions(permissions.toArray(new String[0]), 7);
        break;
      case "Usage access":
        startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
        break;
      case "Overlay access":
        startActivity(
            new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + getPackageName())));
        break;
      case "Notification access":
        startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
        break;
      case "export":
        export = Base64.decode(data.optString("data"), Base64.DEFAULT);
        startActivityForResult(
            new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/octet-stream")
                .putExtra(Intent.EXTRA_TITLE, data.optString("name")),
            12);
        break;
      case "listen":
        listen();
        break;
      case "cancelListen":
        if (mic != null) mic.cancel();
        break;
      case "stopVoice":
        utterance = null;
        if (voice != null) voice.stop();
        break;
      case "speak":
        if (!voiceReady) {
          emit("voiceError", "Speech engine unavailable");
          break;
        }
        for (Voice v : voice.getVoices())
          if (v.getName().equals(data.optString("voice"))) voice.setVoice(v);
        voice.setSpeechRate((float) data.optDouble("rate", 1));
        utterance = UUID.randomUUID().toString();
        if (voice.speak(data.optString("text"), TextToSpeech.QUEUE_FLUSH, null, utterance)
            == TextToSpeech.ERROR) emit("voiceError", "Speech playback failed");
        break;
    }
  }

  @Override
  public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
    super.onRequestPermissionsResult(code, permissions, results);
    if (code == 8) {
      if (results.length > 0 && results[0] == 0) listen();
      else emit("voiceError", "Microphone permission denied");
    }
  }

  void listen() {
    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != 0) {
      requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, 8);
      return;
    }
    if (!SpeechRecognizer.isRecognitionAvailable(this)) {
      emit("voiceError", "No speech recognition service");
      return;
    }
    if (mic != null) mic.destroy();
    mic = SpeechRecognizer.createSpeechRecognizer(this);
    mic.setRecognitionListener(
        new RecognitionListener() {
          public void onReadyForSpeech(Bundle b) {}

          public void onBeginningOfSpeech() {}

          public void onEndOfSpeech() {}

          public void onRmsChanged(float rms) {}

          public void onBufferReceived(byte[] buffer) {}

          public void onPartialResults(Bundle b) {}

          public void onEvent(int e, Bundle b) {}

          public void onError(int code) {
            emit("voiceError", "Recognition stopped · " + code);
          }

          public void onResults(Bundle b) {
            ArrayList<String> result = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (result != null && !result.isEmpty()) emit("heard", result.get(0));
            else emit("voiceError", "No speech detected");
          }
        });
    mic.startListening(
        new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true));
  }

  @Override
  public boolean onKeyDown(int code, KeyEvent event) {
    if (authorized
        && code == KeyEvent.KEYCODE_VOLUME_DOWN
        && event.getRepeatCount() == 0
        && Actions.phone(this).optBoolean("hardware")) {
      if (event.getEventTime() - pressed < 480) {
        emit("voice", "");
        pressed = 0;
        return true;
      }
      pressed = event.getEventTime();
    }
    return super.onKeyDown(code, event);
  }

  @Override
  public void onBackPressed() {
    if (!authorized) {
      finish();
      return;
    }
    view.evaluateJavascript(
        "window.lumaBack?.() === true",
        handled -> {
          if (!"true".equals(handled)) moveTaskToBack(true);
        });
  }

  @Override
  protected void onDestroy() {
    authorized = false;
    provider.close();
    if (mic != null) mic.destroy();
    if (voice != null) voice.shutdown();
    if (view != null) view.destroy();
    super.onDestroy();
  }
}

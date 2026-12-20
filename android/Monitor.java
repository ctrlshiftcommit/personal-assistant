package dev.luma.companion.preview;

import android.Manifest;
import android.app.*;
import android.app.usage.*;
import android.bluetooth.BluetoothDevice;
import android.content.*;
import android.content.pm.*;
import android.graphics.*;
import android.location.*;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.*;
import java.time.*;
import java.util.*;
import org.json.*;

public final class Monitor extends Service implements LocationListener {
  static boolean running;
  private final Handler handler = new Handler(Looper.getMainLooper());
  private String foreground = "";
  private long since, next, lastPoll;
  private View overlay;
  private boolean inside, registered;
  private JSONObject options;
  private static final String CHANNEL = "luma_monitor", ALERT = "luma_routine";
  private final BroadcastReceiver receiver =
      new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
          if (Intent.ACTION_POWER_CONNECTED.equals(i.getAction())
              && options.optBoolean("charging")
              && LocalTime.now().getHour() >= 18)
            routine("Charging", "Charging · review today and prepare for sleep", "review");
          if (BluetoothDevice.ACTION_ACL_CONNECTED.equals(i.getAction())
              && options.optBoolean("bluetooth")) {
            BluetoothDevice d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
            try {
              if (d != null && options.optString("device").equals(d.getName()))
                routine("Bluetooth", "Paired device connected · start focus?", "focus");
            } catch (SecurityException ignored) {
            }
          }
        }
      };

  static boolean access(Context c) {
    return c.getSystemService(AppOpsManager.class)
            .checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), c.getPackageName())
        == AppOpsManager.MODE_ALLOWED;
  }

  static String[] policy(JSONObject p, String pkg) {
    for (String line : p.optString("apps").split("\n")) {
      String[] fields = line.split("\\s*\\|\\s*", 3);
      if (fields.length > 1 && fields[0].trim().equals(pkg)) return fields;
    }
    return new String[] {pkg, "neutral"};
  }

  static JSONArray usage(Context c, JSONObject p) throws JSONException {
    JSONArray result = new JSONArray();
    if (!p.optBoolean("track") || !access(c)) return result;
    long now = System.currentTimeMillis(),
        start = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
    UsageEvents events = c.getSystemService(UsageStatsManager.class).queryEvents(start, now);
    Map<String, Long> times = new HashMap<>();
    String current = "";
    long startTime = start;
    UsageEvents.Event e = new UsageEvents.Event();
    while (events != null && events.hasNextEvent()) {
      events.getNextEvent(e);
      int code = e.getEventType();
      if (code != 1 && !(code == 2 && e.getPackageName().equals(current)) && code != 15) continue;
      if (!current.isEmpty())
        times.put(
            current, times.getOrDefault(current, 0L) + Math.max(0, e.getTimeStamp() - startTime));
      current = code == 1 ? e.getPackageName() : "";
      startTime = e.getTimeStamp();
    }
    if (!current.isEmpty()) times.put(current, times.getOrDefault(current, 0L) + now - startTime);
    for (String name : times.keySet()) {
      long min = times.get(name) / 60000;
      if (min > 0)
        result.put(
            new JSONObject()
                .put("name", name)
                .put("group", policy(p, name)[1])
                .put("minutes", min));
    }
    return result;
  }

  static void notifyStatus(Context c) {
    NotificationManager manager = c.getSystemService(NotificationManager.class);
    if (!running && !Actions.phone(c).optBoolean("ongoing")) manager.cancel(42);
    else manager.notify(42, notification(c));
  }

  static Notification notification(Context c) {
    NotificationManager manager = c.getSystemService(NotificationManager.class);
    manager.createNotificationChannel(
        new NotificationChannel(CHANNEL, "Luma focus", NotificationManager.IMPORTANCE_LOW));
    manager.createNotificationChannel(
        new NotificationChannel(
            ALERT, "Routine reminders", NotificationManager.IMPORTANCE_DEFAULT));
    boolean details = Actions.phone(c).optBoolean("ongoing");
    long end = Actions.state(c).optLong("end");
    Notification.Builder b =
        new Notification.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.luma)
            .setContentTitle(details ? Actions.title(c) : "Luma monitor active")
            .setContentText(details ? Actions.progress(c) : "Tap to review device controls")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(Actions.intent(c, "home"));
    if (details && end > System.currentTimeMillis() && !Actions.locked(c))
      b.setWhen(end).setUsesChronometer(true).setChronometerCountDown(true);
    if (running)
      b.addAction(
          new Notification.Action.Builder(
                  null,
                  "Stop monitor",
                  PendingIntent.getService(
                      c,
                      43,
                      new Intent(c, Monitor.class).setAction("stop"),
                      PendingIntent.FLAG_IMMUTABLE))
              .build());
    return b.build();
  }

  void routine(String trigger, String text, String action) {
    if (!Actions.state(this).optBoolean("proactive")) return;
    Actions.prefs(this).edit().putString("trigger", trigger).apply();
    Notification notification =
        new Notification.Builder(this, ALERT)
            .setSmallIcon(R.drawable.luma)
            .setContentTitle("Luma")
            .setContentText(Actions.locked(this) ? "Routine reminder" : text)
            .setAutoCancel(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(Actions.intent(this, action))
            .build();
    getSystemService(NotificationManager.class).notify(trigger.hashCode(), notification);
  }

  @Override
  public int onStartCommand(Intent i, int flags, int id) {
    if (i == null || "stop".equals(i.getAction())) {
      stopSelf();
      return START_NOT_STICKY;
    }
    if (running) return START_NOT_STICKY;
    options = Actions.phone(this);
    boolean location =
        options.optBoolean("location")
            && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == 0;
    running = true;
    try {
      int type = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0;
      if (location) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION;
      if (Build.VERSION.SDK_INT >= 29) startForeground(42, notification(this), type);
      else startForeground(42, notification(this));
      IntentFilter filter = new IntentFilter(Intent.ACTION_POWER_CONNECTED);
      filter.addAction(BluetoothDevice.ACTION_ACL_CONNECTED);
      if (Build.VERSION.SDK_INT >= 33)
        registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED);
      else registerReceiver(receiver, filter);
      registered = true;
      if (location) {
        LocationManager lm = getSystemService(LocationManager.class);
        for (String provider : lm.getProviders(true))
          if (!provider.equals("passive")) lm.requestLocationUpdates(provider, 60000, 20, this);
      }
      if (options.optBoolean("intent") || options.optBoolean("overlay")) handler.post(poll);
    } catch (RuntimeException problem) {
      Toast.makeText(this, "Check device permissions and retry", Toast.LENGTH_LONG).show();
      stopSelf();
    }
    return START_NOT_STICKY;
  }

  @Override
  public void onLocationChanged(Location l) {
    try {
      float[] distance = new float[1];
      Location.distanceBetween(
          l.getLatitude(),
          l.getLongitude(),
          Double.parseDouble(options.optString("latitude")),
          Double.parseDouble(options.optString("longitude")),
          distance);
      float radius = options.optInt("radius", 200);
      if (!inside && distance[0] <= radius) {
        inside = true;
        routine("Arrival", "You arrived · " + options.optString("place"), "home");
      }
      if (distance[0] > radius + 100) inside = false;
    } catch (IllegalArgumentException ignored) {
    }
  }

  @Override
  public void onProviderEnabled(String p) {}

  @Override
  public void onProviderDisabled(String p) {}

  @Override
  public void onStatusChanged(String p, int s, Bundle b) {}

  private final Runnable poll =
      new Runnable() {
        @Override
        public void run() {
          handler.postDelayed(this, 3000);
          try {
            checkUsage();
          } catch (RuntimeException denied) {
            clear();
          }
        }
      };

  void checkUsage() {
    long now = System.currentTimeMillis();
    if (!access(this)
        || !Settings.canDrawOverlays(this)
        || !Actions.state(this).optBoolean("proactive")
        || getSystemService(KeyguardManager.class).isKeyguardLocked()
        || !getSystemService(PowerManager.class).isInteractive()) {
      clear();
      lastPoll = now;
      foreground = "";
      return;
    }
    UsageEvents events =
        getSystemService(UsageStatsManager.class)
            .queryEvents(lastPoll == 0 ? now - 4000 : lastPoll, now);
    lastPoll = now;
    String name = foreground;
    UsageEvents.Event e = new UsageEvents.Event();
    while (events != null && events.hasNextEvent()) {
      events.getNextEvent(e);
      if (e.getEventType() == 1) name = e.getPackageName();
      if (e.getEventType() == 2 && name.equals(e.getPackageName())) name = "";
    }
    boolean changed = !name.equals(foreground);
    if (changed) {
      clear();
      foreground = name;
      since = now;
      next = since + options.optInt("limit", 15) * 60000L;
    }
    String[] rule = policy(options, name);
    if (!"distracting".equalsIgnoreCase(rule[1].trim())
        || overlay != null
        || name.equals(getPackageName())) return;
    String needed = rule.length == 3 ? rule[2].trim() : "";
    JSONArray done = Actions.state(this).optJSONArray("done");
    for (int n = 0; done != null && n < done.length(); n++)
      if (needed.equalsIgnoreCase(done.optString(n))) needed = "";
    if (changed
        && (options.optBoolean("intent") || options.optBoolean("overlay") && !needed.isEmpty()))
      prompt(needed, true);
    else if (options.optBoolean("overlay") && now >= next) prompt(needed, false);
  }

  void clear() {
    if (overlay != null) {
      getSystemService(WindowManager.class).removeView(overlay);
      overlay = null;
    }
  }

  void prompt(String needed, boolean opening) {
    LinearLayout box = new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL);
    box.setBackgroundColor(0xff252238);
    box.setPadding(36, 28, 36, 24);
    TextView title = new TextView(this);
    title.setTextColor(Color.WHITE);
    title.setTextSize(17);
    title.setText(
        "Luma · "
            + (opening ? "What’s your intention?" : "Time for a check-in")
            + "\n"
            + (!needed.isEmpty() && !Actions.locked(this)
                ? "Agreement · finish " + needed + " first"
                : Actions.title(this)));
    box.addView(title);
    EditText why = new EditText(this);
    why.setHint("Reason for opening · optional");
    why.setTextColor(Color.WHITE);
    why.setHintTextColor(Color.LTGRAY);
    why.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
    if (opening) box.addView(why);
    EditText mins = new EditText(this);
    mins.setInputType(2);
    mins.setText(String.valueOf(options.optInt("limit", 15)));
    mins.setTextColor(Color.WHITE);
    box.addView(mins);
    Button allow = new Button(this);
    allow.setText("Continue for these minutes");
    allow.setOnClickListener(
        v -> {
          int m = 15;
          try {
            m = Integer.parseInt(mins.getText().toString());
          } catch (NumberFormatException ignored) {
          }
          next = System.currentTimeMillis() + Math.max(1, Math.min(m, 240)) * 60000L;
          clear();
        });
    Button dismiss = new Button(this);
    dismiss.setText("Dismiss");
    dismiss.setOnClickListener(
        v -> {
          int count = Actions.prefs(this).getInt("dismiss", 0) + 1;
          Actions.prefs(this).edit().putInt("dismiss", count).apply();
          next =
              System.currentTimeMillis()
                  + (options.optInt("limit", 15)
                          + (options.optBoolean("adaptive") ? Math.min(30, count * 3) : 0))
                      * 60000L;
          clear();
        });
    box.addView(allow);
    box.addView(dismiss);
    WindowManager.LayoutParams params =
        new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                | WindowManager.LayoutParams.FLAG_SECURE,
            PixelFormat.TRANSLUCENT);
    params.gravity = Gravity.TOP;
    getSystemService(WindowManager.class).addView(box, params);
    overlay = box;
  }

  @Override
  public IBinder onBind(Intent i) {
    return null;
  }

  @Override
  public void onDestroy() {
    running = false;
    handler.removeCallbacksAndMessages(null);
    clear();
    if (registered) unregisterReceiver(receiver);
    getSystemService(LocationManager.class).removeUpdates(this);
    stopForeground(STOP_FOREGROUND_REMOVE);
    notifyStatus(this);
    super.onDestroy();
  }
}

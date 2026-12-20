package dev.luma.companion.preview;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.os.*;
import android.service.notification.*;
import android.service.quicksettings.TileService;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.util.*;
import org.json.*;

public final class Actions {
  static SharedPreferences prefs(Context c) {
    return c.getSharedPreferences("luma", Context.MODE_PRIVATE);
  }

  static JSONObject state(Context c) {
    try {
      return new JSONObject(prefs(c).getString("state", "{}"));
    } catch (JSONException bad) {
      return new JSONObject();
    }
  }

  static JSONObject phone(Context c) {
    JSONObject p = state(c).optJSONObject("phone");
    return p == null ? new JSONObject() : p;
  }

  static boolean locked(Context c) {
    return prefs(c).getBoolean("lock", false);
  }

  static String title(Context c) {
    JSONObject s = state(c);
    if (locked(c)) return "Unlock Luma to view your plan";
    if (!LocalDate.now().toString().equals(s.optString("day"))) return "Open Luma to refresh today";
    return s.optString("title", "Open Luma");
  }

  static int done(JSONObject s) {
    JSONArray list = s.optJSONArray("done");
    return list == null ? 0 : list.length();
  }

  static String progress(Context c) {
    JSONObject s = state(c);
    return locked(c) ? "Luma" : done(s) + " / " + s.optInt("total") + " tasks complete";
  }

  static PendingIntent intent(Context c, String action) {
    return PendingIntent.getActivity(
        c,
        action.hashCode(),
        new Intent(c, Quick.class).setAction(action),
        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  // Only app-created pending intents can launch this non-exported trampoline.
  static String pending = "";

  public static class Quick extends Activity {
    @Override
    public void onCreate(Bundle b) {
      super.onCreate(b);
      pending = getIntent().getAction();
      startActivity(
          new Intent(this, MainActivity.class)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP));
      finish();
    }
  }

  public static class Widget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
      draw(c);
    }

    static void draw(Context c) {
      JSONObject s = state(c);
      RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
      v.setTextViewText(R.id.brief, progress(c));
      v.setTextViewText(R.id.task, title(c));
      v.setProgressBar(R.id.bar, Math.max(1, s.optInt("total")), locked(c) ? 0 : done(s), false);
      v.setOnClickPendingIntent(R.id.brief, intent(c, "home"));
      v.setOnClickPendingIntent(R.id.task, intent(c, "focus"));
      v.setOnClickPendingIntent(R.id.capture, intent(c, "capture"));
      AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c, Widget.class), v);
    }
  }

  public abstract static class Tile extends TileService {
    abstract String command();

    @Override
    public void onClick() {
      String name = command();
      if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(intent(this, name));
      else
        startActivityAndCollapse(
            new Intent(this, Quick.class).setAction(name).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
  }

  public static final class Focus extends Tile {
    String command() {
      return "focus";
    }
  }

  public static final class Capture extends Tile {
    String command() {
      return "capture";
    }
  }

  public static final class Pause extends Tile {
    String command() {
      return "pause";
    }
  }

  public static final class Voice extends Tile {
    String command() {
      return "voice";
    }
  }

  public static class Listener extends NotificationListenerService {
    // No notification bodies or sender names are retained.
    @Override
    public void onNotificationPosted(StatusBarNotification item) {
      if (item.getPackageName().equals(getPackageName())
          || !phone(this).optBoolean("notifications")) return;
      Notification n = item.getNotification();
      if (item.isOngoing() || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
      String category = n.category == null ? "other" : n.category;
      String content =
          String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT))
              .toLowerCase(Locale.ROOT);
      boolean priority =
          category.equals("call")
              || category.equals("alarm")
              || category.equals("event")
              || content.contains("urgent")
              || content.contains("deadline")
              || content.contains("emergency");
      SharedPreferences p = prefs(this);
      String today = LocalDate.now().toString();
      boolean same = today.equals(p.getString("summaryDate", ""));
      int count = (same ? p.getInt("count", 0) : 0) + 1;
      int flagged = (same ? p.getInt("flagged", 0) : 0) + (priority ? 1 : 0);
      p.edit()
          .putString("summaryDate", today)
          .putInt("count", count)
          .putInt("flagged", flagged)
          .putString(
              "summary",
              today
                  + " · "
                  + count
                  + " notifications · "
                  + flagged
                  + " potentially important. Latest category · "
                  + category
                  + (priority ? " · Priority" : ""))
          .apply();
    }
  }
}

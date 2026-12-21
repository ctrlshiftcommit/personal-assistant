package dev.luma.companion.preview;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentHashMap;

// Keep credentials on the original destination and keep network work off the UI thread.
final class ProviderHttp {
  private final ConcurrentHashMap<String, HttpURLConnection> live = new ConcurrentHashMap<>();

  static final class Result {
    final int status;
    final String body;

    Result(int status, String body) {
      this.status = status;
      this.body = body;
    }
  }

  static URL endpoint(String value) throws IOException {
    URL url = new URL(value);
    boolean loopback = url.getHost().equals("127.0.0.1") || url.getHost().equals("localhost");
    if (url.getHost().isEmpty()
        || url.getUserInfo() != null
        || url.getRef() != null
        || url.getQuery() != null
        || value.contains("\\")
        || !(url.getProtocol().equals("https") || (loopback && url.getProtocol().equals("http"))))
      throw new IOException("Invalid endpoint");
    return url;
  }

  Result send(String id, String destination, String token, String body) throws IOException {
    HttpURLConnection http = (HttpURLConnection) endpoint(destination).openConnection();
    live.put(id, http);
    try {
      http.setConnectTimeout(12000);
      http.setReadTimeout(35000);
      http.setInstanceFollowRedirects(false);
      http.setUseCaches(false);
      http.setRequestMethod("POST");
      http.setDoOutput(true);
      http.setRequestProperty("Content-Type", "application/json");
      http.setRequestProperty("Accept", "application/json");
      if (!token.isEmpty()) http.setRequestProperty("Authorization", "Bearer " + token);
      byte[] payload = body.getBytes(StandardCharsets.UTF_8);
      http.setFixedLengthStreamingMode(payload.length);
      try (OutputStream out = http.getOutputStream()) {
        out.write(payload);
      }
      int status = http.getResponseCode();
      if (status < 200 || status >= 300) return new Result(status, "");
      try (InputStream in = http.getInputStream();
          ByteArrayOutputStream out = new ByteArrayOutputStream()) {
        byte[] buffer = new byte[8192];
        int n;
        while ((n = in.read(buffer)) != -1) {
          if (out.size() + n > 2000000) throw new IOException("Response too large");
          out.write(buffer, 0, n);
        }
        return new Result(status, out.toString("UTF-8"));
      }
    } finally {
      live.remove(id);
      http.disconnect();
    }
  }

  void cancel(String id) {
    HttpURLConnection http = live.remove(id);
    if (http != null) http.disconnect();
  }

  void close() {
    for (String id : live.keySet()) cancel(id);
  }
}

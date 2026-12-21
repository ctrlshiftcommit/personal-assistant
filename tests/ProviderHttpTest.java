package dev.luma.companion.preview;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.*;
import java.util.concurrent.atomic.AtomicInteger;

public final class ProviderHttpTest {
  public static void main(String[] args) throws Exception {
    ProviderHttp client = new ProviderHttp();
    HttpServer stub = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    String url = "http://127.0.0.1:" + stub.getAddress().getPort();
    AtomicInteger calls = new AtomicInteger();
    stub.createContext(
        "/chat",
        request -> {
          calls.incrementAndGet();
          byte[] body = request.getRequestBody().readAllBytes();
          String token = request.getRequestHeaders().getFirst("Authorization");
          if (!"POST".equals(request.getRequestMethod()) || !"Bearer test-token".equals(token)) {
            request.sendResponseHeaders(401, -1);
          } else {
            request.sendResponseHeaders(200, body.length);
            request.getResponseBody().write(body);
          }
          request.close();
        });
    stub.createContext(
        "/moved",
        request -> {
          request.getResponseHeaders().set("Location", url + "/chat");
          request.sendResponseHeaders(307, -1);
          request.close();
        });
    stub.start();
    try {
      String body = "{\"prompt\":\"Hello 🌙\"}";
      ProviderHttp.Result ok = client.send("1", url + "/chat", "test-token", body);
      if (ok.status != 200 || !ok.body.equals(body)) throw new AssertionError("encoding");
      if (client.send("2", url + "/chat", "", "{}").status != 401)
        throw new AssertionError("missing status");
      if (client.send("3", url + "/moved", "test-token", body).status != 307 || calls.get() != 2)
        throw new AssertionError("redirect followed");
      for (String unsafe :
          new String[] {
            "http://example.org/v1", "https://user@example.org", "https://example.org/?key=123"
          }) {
        try {
          ProviderHttp.endpoint(unsafe);
          throw new AssertionError("invalid URL accepted");
        } catch (IOException expected) {
        }
      }
      System.out.println("Native provider HTTP tests passed");
    } finally {
      stub.stop(0);
      client.close();
    }
  }
}

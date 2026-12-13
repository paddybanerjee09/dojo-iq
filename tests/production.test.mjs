import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";

test("signed-out users cannot enter the workspace or onboarding, including RSC and legacy preview URLs", async (t) => {
  process.env.NODE_ENV = "production";
  const { default: next } = await import("next");
  const app = next({ dev: false, hostname: "127.0.0.1" });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  t.after(async () => {
    server.close();
    await app.close();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  for (const page of ["/", "/login", "/signup"]) {
    const response = await fetch(origin + page);
    assert.equal(response.status, 200, page);
    const html = await response.text();
    if (page === "/") assert.match(html, /href="\/app"/);
  }
  for (const method of ["POST", "GET", "DELETE"]) {
    const denied = await fetch(origin + "/api/analysis/prepare", { method });
    assert.equal(denied.status, 404, method);
  }
  const failedCallback = await fetch(origin + "/auth/callback?next=https://example.org", { redirect: "manual" });
  assert.equal(failedCallback.status, 307);
  assert.equal(new URL(failedCallback.headers.get("location"), origin).pathname, "/login");
  for (const page of ["/app", "/app/directory", "/app/settings", "/app/timeline", "/app/profile", "/app/analysis", "/onboarding"]) {
    for (const headers of [{}, { RSC: "1" }]) {
      // Flight requests carry Next's cache key and encode the redirect in
      // the stream. Plain document requests use an HTTP Location header.
      const suffix = headers.RSC ? "&_rsc" : "";
      const response = await fetch(origin + page + "?preview=1&section=development" + suffix, {
        headers, redirect: "manual",
      });
      const body = await response.text();
      if (headers.RSC) {
        assert.equal(response.status, 200, page);
        assert.match(body, /NEXT_REDIRECT;replace;\/login;307;/, page);
      } else {
        assert.equal(response.status, 307, page);
        assert.equal(response.headers.get("location"), "/login", page);
      }
      assert.doesNotMatch(body, /Reset sample data|Exit preview|preview-athlete|Training log streak|Open my workspace/);
    }
  }
});

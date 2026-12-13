import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";

test("production denies the workspace regardless of the preview URL or request type", async (t) => {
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
    await response.text();
  }
  for (const page of ["/app", "/app/directory", "/app/settings", "/app/timeline", "/app/profile"]) {
    for (const headers of [{}, { RSC: "1" }]) {
      const response = await fetch(origin + page + "?preview=1&section=development", { headers });
      assert.equal(response.status, 404, page);
      assert.doesNotMatch(await response.text(), /Reset sample data|Exit preview|preview-athlete/);
    }
  }
});

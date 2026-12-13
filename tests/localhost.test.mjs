import assert from "node:assert/strict";
import { once } from "node:events";
import { connect, createServer } from "node:net";
import test from "node:test";
import { createLocalhostServer } from "../scripts/localhost.mjs";

test("localhost upgrades confirmation links without serving account data over HTTP", async (t) => {
  const received = [];
  const next = createServer((socket) => {
    socket.once("data", (data) => {
      received.push(data);
      socket.end(data);
    });
  });
  next.listen(0, "localhost");
  await once(next, "listening");
  const front = createLocalhostServer(next.address().port);
  front.listen(0, "localhost");
  await once(front, "listening");
  t.after(() => { front.close(); next.close(); });

  const port = front.address().port;
  const http = "http://localhost:" + port;
  const https = "https://localhost:" + port;
  const request = (path, method = "GET") => fetch(http + path, { method, redirect: "manual" });

  for (const path of ["/", "/auth/callback"]) {
    const response = await request(path + "?code=test%2Bcode&next=https://example.org&extra=drop");
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("location"), https + "/auth/callback?code=test%2Bcode");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(await response.text(), "");
  }
  assert.equal((await request("/?error=expired")).headers.get("location"), https + "/login?error=callback");
  assert.equal((await request("//example.org/?code=test")).headers.get("location"), https + "/");
  assert.equal((await request("/login")).headers.get("location"), https + "/login");
  assert.equal((await request("/signup", "POST")).status, 400);
  assert.equal(received.length, 0);

  const socket = connect(port, "localhost");
  t.after(() => socket.destroy());
  const bytes = Buffer.from([0x16, 0x03, 0x01, 0x00, 0x01, 0x01]);
  socket.write(bytes);
  const [reply] = await once(socket, "data");
  assert.deepEqual(reply, bytes);
  assert.deepEqual(received, [bytes]);
});

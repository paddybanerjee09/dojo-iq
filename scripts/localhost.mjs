import { createServer as createHttpServer } from "node:http";
import { connect, createServer } from "node:net";

// Supabase can fall back to http://localhost:3000/?code=... before the
// project's redirect allowlist is set. Never serve the application over HTTP.
export function createLocalhostServer(nextPort) {
  const redirect = createHttpServer((request, response) => {
    const host = "localhost:" + request.socket.localPort;
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Connection", "close");
    if (request.headers.host !== host || request.method !== "GET" || !request.url.startsWith("/")) {
      return response.writeHead(400).end();
    }

    const origin = "https://" + host;
    const { pathname, searchParams } = new URL(origin + request.url);
    const target = new URL(origin);
    if (pathname === "/" || pathname === "/auth/callback") {
      const code = searchParams.get("code");
      if (code) {
        target.pathname = "/auth/callback";
        target.searchParams.set("code", code);
      } else if (searchParams.has("error") || pathname === "/auth/callback") {
        target.pathname = "/login";
        target.searchParams.set("error", "callback");
      }
    } else if (["/login", "/signup", "/app"].includes(pathname)) {
      target.pathname = pathname;
    }
    response.writeHead(302, { Location: target.href }).end();
  });

  return createServer((socket) => {
    socket.setTimeout(10000, () => socket.destroy());
    socket.on("error", () => socket.destroy());
    socket.once("data", (first) => {
      socket.setTimeout(0);
      socket.pause();
      socket.unshift(first);
      // A TLS handshake starts with record type 0x16. Next terminates TLS
      // itself, including secure WebSocket connections for hot reload.
      if (first[0] === 0x16) {
        const upstream = connect(nextPort, "localhost");
        upstream.on("error", () => socket.destroy());
        socket.on("close", () => upstream.destroy());
        upstream.on("close", () => socket.destroy());
        socket.pipe(upstream).pipe(socket);
      } else {
        redirect.emit("connection", socket);
        socket.resume();
      }
    });
  });
}

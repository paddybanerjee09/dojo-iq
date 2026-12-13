import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { resolve } from "node:path";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const python = resolve("worker/.venv/Scripts/python.exe");
if (!existsSync(python)) throw Error("Run powershell -File worker/setup.ps1 before starting analysis.");
const args = process.argv.slice(2);
const port = args[args.indexOf("--port") + 1] || process.env.PORT || "3000";
if (!/^\d+$/.test(port)) throw Error("Use --port followed by a local port number.");
const env = {
  ...process.env, DOJO_WORKER_TOKEN: randomBytes(32).toString("hex"),
  DOJO_WORKER_PORT: process.env.DOJO_WORKER_PORT || "8765",
  DOJO_ANALYSIS_ORIGIN: "https://localhost:" + port, DOJO_HTTPS_PREVIEW: "1",
};
if (!/^\d+$/.test(env.DOJO_WORKER_PORT)) throw Error("Invalid worker port.");
const worker = spawn(python, ["worker/server.py"], { stdio: ["pipe", "inherit", "inherit"], env });
let started = false;
let closing = false;
function close() {
  if (closing) return;
  closing = true;
  worker.stdin.end();
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, close);
worker.once("exit", (code) => {
  if (!closing) {
    console.error("Analysis worker stopped. Check the port, dependencies and model files.");
    process.exitCode = code || 1;
    if (started) process.emit("SIGTERM");
  }
  close();
});
console.log("Checking local models. The first launch can take a few minutes.");
for (let i = 0; i < 480 && !closing; i++) {
  const check = await fetch("http://127.0.0.1:" + env.DOJO_WORKER_PORT + "/health", {
    headers: { authorization: "Bearer " + env.DOJO_WORKER_TOKEN },
    redirect: "error", signal: AbortSignal.timeout(90000),
  }).then((r) => r.ok ? r.json() : null).catch(() => null);
  if (check?.ready && !closing) {
    console.log("Local vision ready on", check.models.backend);
    Object.assign(process.env, env);
    delete process.env.OPENAI_API_KEY;
    started = true;
    await import("./dev.mjs");
    break;
  }
  if (check) break;
  await delay(500);
}
if (!started && !closing) {
  console.error("Vision health check failed. Run worker/setup.ps1 and verify the worker port is free.");
  process.exitCode = 1;
  close();
}

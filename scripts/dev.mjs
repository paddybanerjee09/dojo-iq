import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createLocalhostServer } from "./localhost.mjs";

const args = process.argv.slice(2);
const customPort = process.env.PORT || args.some((arg) => /^(-p|--port)(=|\d|$)/.test(arg));
const next = fileURLToPath(import.meta.resolve("next/dist/bin/next"));
const nextPort = 3443;

function start(portArgs = []) {
  const child = spawn(process.execPath, [
    next, "dev", "--hostname", "localhost", "--experimental-https", ...portArgs, ...args,
  ], { stdio: "inherit" });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => child.kill(signal));
  }
  child.once("exit", (code) => process.exit(code ?? 1));
}

if (customPort) {
  start();
} else {
  createLocalhostServer(nextPort).listen(3000, "localhost", () => {
    console.log("Dojo IQ  https://localhost:3000  (Next.js on internal port 3443)");
    start(["--port", String(nextPort)]);
  });
}

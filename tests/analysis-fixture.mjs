// Isolated Supabase protocol double for exercising the real dev UI and worker.
// Only binds loopback. Credentials are synthetic and no application auth code is bypassed.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

const uid = "8208c892-292a-432d-856d-dbc69a5b006f";
const profile = {
  id: uid, display_name: "Demo Athlete", username: "demo", avatar: null, bio: "",
  martial_art: "Boxing", additional_arts: [], experience: "", years: null, gym: "",
  stance: "Unknown", created_at: "2026-01-01", preferences: {timezone: "America/Toronto"},
};
const videos = [], folders = [];
const mock = createServer(async (req,res) => {
  const {pathname,searchParams} = new URL(req.url,"http://localhost");
  res.setHeader("access-control-allow-origin","https://localhost:3067");
  res.setHeader("access-control-allow-headers","*");
  res.setHeader("access-control-allow-methods","GET,POST,DELETE,PATCH,PUT,OPTIONS");
  res.setHeader("access-control-expose-headers","Content-Range");
  res.setHeader("content-type","application/json");
  if (req.method === "OPTIONS") return res.end("{}");
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const send = (data) => res.end(JSON.stringify(data));
  if (pathname === "/auth/v1/user") return send({id:uid,app_metadata:{provider:"email"},is_anonymous:false,email:"demo@example.invalid"});
  if (pathname.startsWith("/storage/v1/")) return send({Key:"test"});
  if (pathname === "/rest/v1/profiles") return send(profile);
  if (pathname === "/rest/v1/videos" || pathname === "/rest/v1/folders") {
    const records = pathname.endsWith("videos") ? videos : folders;
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : null;
    const id = searchParams.get("id");
    if (req.method === "POST") {
      if (records.some(r => r.id === body.id)) return res.writeHead(409).end("{}");
      records.push({...body,submitted_at:new Date().toISOString()});
    }
    const items = records.filter(r=>!id||id.includes(r.id));
    if (req.method === "PATCH") for (const item of items) Object.assign(item,body);
    if (req.method === "DELETE") for (const item of items) records.splice(records.indexOf(item),1);
    res.setHeader("content-range","0-0/"+items.length);
    return send(req.headers.accept?.includes("object") ? items[0] ?? null : items);
  }
  res.writeHead(404).end("{}");
});
mock.listen(3068,"127.0.0.1");
await once(mock, "listening");
const env = {...process.env, NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:3068",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"test-publishable", NEXT_PUBLIC_SITE_URL:"https://localhost:3067",
  DOJO_ANALYSIS_HOME:mkdtempSync(join(tmpdir(),"dojo-isolated-")), DOJO_WORKER_PORT:"8767", OPENAI_API_KEY:""};
const child = spawn(process.execPath,["scripts/analysis-dev.mjs","--port","3067"],{env,stdio:"inherit"});
child.once("exit",()=>mock.close());
process.once("SIGINT",()=>child.kill("SIGINT"));

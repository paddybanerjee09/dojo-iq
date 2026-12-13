import { z } from "zod";
import { getUser } from "@/lib/supabase/user";
import { createClient } from "@/lib/supabase/server";
import { config, correct, media, mode, optIn, reprocess, submitBody } from "@/features/workspace/analysis/contract";
import { bucket, objectKey } from "@/features/workspace/persist";
import { videoFields } from "@/features/workspace/records";
import { validateDetails } from "@/features/workspace/directory/operations";

type Context = { params: Promise<{ path: string[] }> };
const actions: Record<string, string[]> = {
  GET: ["state", "detect", "playback", "frames", "step"],
  POST: ["prepare", "preview", "submit", "retry", "cancel", "correct", "interpret"],
  DELETE: ["discard", "delete"],
};
const headers = { "Cache-Control": "private, no-store", "Cross-Origin-Resource-Policy": "same-origin" };
const saving = new Set<string>();
const problem = (detail: string, status = 400) => Response.json({ detail }, { headers, status });
const fields = new Map<string, z.ZodType>([
  ["preview", config], ["submit", submitBody], ["correct", correct], ["interpret", optIn],
  ["retry", z.union([z.strictObject({}), reprocess])], ["cancel", z.strictObject({})],
]);
const trainingTypes = { shadowboxing: "Shadowboxing", bagwork: "Bagwork", padwork: "Padwork", sparring: "Sparring / Fighting" };

function relay(response: Response) {
  const output = new Headers(headers);
  for (const key of ["content-type", "content-length", "accept-ranges", "content-range"]) {
    const value = response.headers.get(key);
    if (value) output.set(key, value);
  }
  return new Response(response.body, { headers: output, status: response.status });
}

async function handler(request: Request, { params }: Context) {
  const token = process.env.DOJO_WORKER_TOKEN;
  const port = process.env.DOJO_WORKER_PORT;
  const origin = process.env.DOJO_ANALYSIS_ORIGIN;
  if (process.env.NODE_ENV !== "development" || !origin || !/^https:\/\/localhost:\d+$/.test(origin) ||
      origin !== "https://" + request.headers.get("host") ||
      ((request.method !== "GET" || request.headers.has("origin")) && request.headers.get("origin") !== origin) ||
      (request.headers.has("sec-fetch-site") && request.headers.get("sec-fetch-site") !== "same-origin")) {
    return problem("Local analysis unavailable.", 404);
  }
  if (!token || !port || !/^\d+$/.test(port)) return problem("Start pnpm analysis:dev and retry.", 503);
  const { path } = await params;
  const action = path.at(-1)!;
  const id = path[0];
  if (!actions[request.method]?.includes(action) ||
      (action === "prepare" ? path.length !== 1 : path.length !== 2 || !z.uuid().safeParse(id).success)) {
    return problem("Unknown request.", 404);
  }
  const user = await getUser();
  if (!user) return problem("Sign in to analyze a recording.", 401);
  const owner = user.id;
  const client = await createClient();
  const search = new URL(request.url).searchParams;
  const internal = new Headers({ authorization: "Bearer " + token, "x-owner": owner });
  const worker = (endpoint: string, verb = "GET", body?: unknown) => {
    const h = new Headers(internal);
    const raw = action === "prepare";
    if (body) h.set("Content-Type", raw ? "application/octet-stream" : "application/json");
    return fetch("http://127.0.0.1:" + port + "/" + endpoint, {
      method: verb, headers: h, cache: "no-store", redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(raw ? 370000 : 120000)]),
      ...(body ? raw ? { body: request.body, duplex: "half" } : { body: JSON.stringify(body) } : {}),
    });
  };
  const size = Number(request.headers.get("content-length"));
  if (action === "prepare") {
    const selected = mode.parse(search.get("mode"));
    if (!request.body || !Number.isSafeInteger(size) || size <= 0 || size > 2**30) {
      return problem("Choose a recording up to 1 GiB.", 413);
    }
    internal.set("content-length", String(size));
    return relay(await worker("prepare?mode=" + selected, "POST", true));
  }

  const { data, error } = await client.from("videos").select("id").eq("owner_id", owner).eq("id", id).maybeSingle();
  if (error) return problem("Couldn’t verify your library. Retry when connected.", 503);
  if (data) internal.set("x-library", "verified");
  else if (!["state", "detect", "playback", "discard", "preview", "submit"].includes(action)) {
    return problem("Recording not found.", 404);
  }
  const end = id + "/" + action;
  if (request.method === "GET") {
    if (action === "playback") {
      const range = request.headers.get("range");
      if (range && !/^bytes=\d*-\d*$/.test(range)) return problem("Invalid playback range.", 416);
      if (range) internal.set("range", range);
    }
    const key = action === "detect" || action === "step" ? "time" : action === "frames" ? "start" : null;
    const query = key ? "?" + key + "=" + z.coerce.number().min(0).max(601).parse(search.get(key)) : "";
    return relay(await worker(end + query));
  }
  if (request.method === "DELETE") return relay(await worker(end, "DELETE"));
  if (!(size > 0 && size < 32768)) return problem("Invalid request size.", 413);
  const payload = fields.get(action)!.parse(await request.json());
  if (action !== "submit") return relay(await worker(end, "POST", payload));

  const submission = submitBody.parse(payload);
  const validated = await worker(id + "/validate", "POST", submission.config);
  if (!validated.ok) return relay(validated);
  const info = media.parse(await validated.json());
  if (!data) {
    const { details, config } = submission;
    let fields;
    try {
      fields = validateDetails({
        ...details, trainingType: trainingTypes[config.mode], martialArt: config.discipline || "Unknown",
        notes: "", tags: [],
      }, new Date(Date.now() + 14 * 3600000).toISOString().slice(0, 10));
    } catch { return problem("Check the name, training date and time."); }
    const playback = await worker(id + "/playback");
    if (!playback.ok) return relay(playback);
    const path = objectKey(owner, id);
    const storage = client.storage.from(bucket);
    const result = await storage.upload(path, await playback.blob(), {
      contentType: "video/mp4", cacheControl: "0", upsert: false,
    });
    // Upload/insert responses may be lost. Recover by the generated owner + ID
    // without ever overwriting another submission or deleting a committed object.
    if (result.error && !(await storage.exists(path)).data) return problem("Private upload failed. Retry to resume.", 502);
    const saved = await client.from("videos").insert({
      id, owner_id: owner, duration: Math.max(1, Math.round(info.duration)),
      ...videoFields({ ...fields, folderId: details.folderId }),
    });
    if (saved.error) {
      const check = await client.from("videos").select("id").eq("owner_id", owner).eq("id", id).maybeSingle();
      if (check.error) return problem("Couldn’t confirm the save. Retry to resume.", 502);
      if (!check.data) {
        if (!result.error) await storage.remove([path]);
        return problem("Couldn’t save the recording. Check the folder and retry.", 409);
      }
    }
    internal.set("x-library", "verified");
  }
  return relay(await worker(id + "/start", "POST", submission.config));
}

async function route(request: Request, context: Context) {
  const { path } = await context.params;
  const key = path[1] === "submit" ? path[0] : null;
  if (key && saving.has(key)) return problem("Already submitting this recording. Wait and retry.", 409);
  if (key) saving.add(key);
  try {
    return await handler(request, context);
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) return problem("Invalid analysis fields.", 422);
    return problem("Couldn’t reach analysis. Start pnpm analysis:dev, then retry.", 503);
  } finally {
    if (key) saving.delete(key);
  }
}

export { route as GET, route as POST, route as DELETE };

import { z } from "zod";
import { box, frame, job, type Mode, type Config, type Edit, type Job, type submitBody } from "./contract";

const root = "/api/analysis/";
const ok = z.object({ ok: z.literal(true) });

async function request<T>(path: string, validator: z.ZodType<T>, options: RequestInit = {}) {
  const result = await fetch(root + path, { ...options, cache: "no-store" });
  const value = await result.json().catch(() => null);
  if (!result.ok) throw new Error(value?.detail ?? "Analysis service unavailable. Check the local worker.");
  const parsed = validator.safeParse(value);
  if (!parsed.success) throw new Error("Unexpected analysis format. Restart the local service and retry.");
  return parsed.data;
}

function post<T>(path: string, validator: z.ZodType<T>, data: unknown) {
  return request(path, validator, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
}

export const streamUrl = (id: string) => root + id + "/playback";
export const status = (id: string) => request(id + "/state", job);
export const discard = (id: string) => request(id + "/discard", ok, { method: "DELETE" }).then(() => undefined);
export const detect = (id: string, time: number) => request(id + "/detect?time=" + time, z.array(box));
export const preview = (id: string, config: Config) => post(id + "/preview", z.array(frame), config);
export const segment = (id: string, start: number, signal: AbortSignal) =>
  request(id + "/frames?start=" + start, z.array(frame), { signal });
export const retry = (id: string, config?: Config, revision?: number) =>
  post(id + "/retry", ok, config ? { config, revision } : {});
export const cancel = (id: string) => post(id + "/cancel", job, {});
export const correct = (id: string, revision: number, edit: Edit) => post(id + "/correct", job, { revision, edit });
export const interpret = (id: string, revision: number, images: boolean) =>
  post(id + "/interpret", ok, { revision, images, consent: true });

export async function prepare(file: File, mode: Mode, signal: AbortSignal) {
  const { id } = await request("prepare?mode=" + mode, z.object({ id: z.uuid() }), {
    method: "POST", body: file, signal, headers: { "Content-Type": "application/octet-stream" },
  });
  try {
    for (;;) {
      signal.throwIfAborted();
      const state: Job = await request(id + "/state", job, { signal });
      if (state.media && state.stage === "draft") return { id, media: state.media };
      if (state.stage !== "preparing") throw new Error(state.message || "Preparation interrupted.");
      await new Promise((resolve) => setTimeout(resolve, 1400));
    }
  } catch (error) {
    void discard(id).catch(() => undefined);
    throw error;
  }
}

export async function submit(id: string, config: Config, details: z.infer<typeof submitBody>["details"]) {
  await post(id + "/submit", ok, { config, details });
  // Remount WorkspaceProvider with fresh library data and the immutable database submission time.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/app/analysis/" + id);
}

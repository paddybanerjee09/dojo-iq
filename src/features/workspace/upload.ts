import type { SupabaseClient } from "@supabase/supabase-js";
import type { VideoRecord } from "./model";
import type { Metadata } from "./directory/operations";
import { bucket, objectKey, SaveError } from "./persist.ts";
import { video, videoFields, type VideoRow } from "./records.ts";

export const formats = ["video/mp4", "video/webm", "video/quicktime"];
export type Recording = Metadata & { folderId: string | null; duration: number };

export function fileIssue(file: Pick<File, "type" | "size">) {
  if (!formats.includes(file.type)) return "Choose an MP4, WebM or MOV video.";
  if (!file.size) return "This file is empty. Choose a different video.";
  if (file.size > 50 * 1024 * 1024) return "Choose a video no larger than 50 MiB.";
  return "";
}

export async function uploadRecording(
  client: SupabaseClient, owner: string, file: File, details: Recording,
): Promise<VideoRecord> {
  const issue = fileIssue(file);
  if (issue) throw new SaveError(issue);
  const id = crypto.randomUUID();
  const key = objectKey(owner, id);
  const storage = client.storage.from(bucket);
  const uploaded = await storage.upload(key, file, {
    contentType: file.type, cacheControl: "0", upsert: false,
  });
  if (uploaded.error) throw new SaveError("Upload failed. Check your connection and try again.");

  const { data, error, status } = await client.from("videos").insert({
    owner_id: owner, id, duration: details.duration, ...videoFields(details),
  }).select("*").single<VideoRow>();
  if (!error) return video(data);

  // A lost response can mean a committed insert. Never delete footage until
  // the database has confirmed the row is absent.
  if (!status || status >= 500) {
    const check = await client.from("videos").select("*").eq("owner_id", owner)
      .eq("id", id).maybeSingle<VideoRow>();
    if (check.error) throw new SaveError("Upload status is unknown. Reload before trying again.");
    if (check.data) return video(check.data);
  }
  const cleanup = await storage.remove([key]);
  if (cleanup.error) throw new SaveError("Couldn’t save details or remove the private upload. Check your connection.");
  throw new SaveError("Couldn’t save the video details. Check the folder and try again.");
}

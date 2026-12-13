import type { SupabaseClient } from "@supabase/supabase-js";
import { athlete, folder, video, type FolderRow, type ProfileRow, type VideoRow } from "./records";
import type { WorkspaceData } from "./model";

// Page by primary key so a server row cap doesn't silently truncate totals or
// leave folders without ancestors. Never fetch file contents on page load.
async function libraryRows<T extends { id: string }>(
  client: SupabaseClient, table: "folders" | "videos", owner: string,
) {
  const rows: T[] = [];
  for (;;) {
    const query = client.from(table).select("*", { count: "exact" })
      .eq("owner_id", owner).order("id").limit(500);
    if (rows.length) query.gt("id", rows[rows.length - 1].id);
    const { data, error, count } = await query.overrideTypes<T[], { merge: false }>();
    if (error) throw new Error("Could not load the training library.");
    rows.push(...data);
    if (!data.length || count === data.length) return rows;
  }
}

export async function loadWorkspace(client: SupabaseClient, owner: string): Promise<WorkspaceData | null> {
  const { data, error } = await client.from("profiles").select("*").eq("id", owner)
    .maybeSingle<ProfileRow>();
  if (error) throw new Error("Could not load the athlete profile.");
  if (!data) return null;
  const [folders, videos] = await Promise.all([
    libraryRows<FolderRow>(client, "folders", owner),
    libraryRows<VideoRow>(client, "videos", owner),
  ]);
  return { ...athlete(data), folders: folders.map(folder), videos: videos.map(video) };
}

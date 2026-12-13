import type { SupabaseClient } from "@supabase/supabase-js";
import type { WorkspaceData } from "./model";
import { profileFields, videoFields } from "./records.ts";

export const bucket = "training-videos";
export const objectKey = (owner: string, id: string) => owner + "/" + id;

function changes<T extends { id: string }>(previous: T[], next: T[]) {
  const old = new Map(previous.map((item) => [item.id, item]));
  const ids = new Set(next.map((item) => item.id));
  return {
    removed: previous.filter((item) => !ids.has(item.id)),
    inserted: next.filter((item) => !old.has(item.id)),
    changed: next.filter((item) => old.has(item.id) && item !== old.get(item.id)),
  };
}

export class SaveError extends Error {}

function check(result: { data: unknown[] | null; error: { code?: string } | null }, count = 1) {
  if (result.error?.code === "23505") throw new SaveError("A folder with this name already exists here.");
  if (result.error || result.data?.length !== count) {
    throw new SaveError("Couldn’t save all changes. Reload to check your library and try again.");
  }
}

export async function persist(client: SupabaseClient, data: WorkspaceData, patch: Partial<WorkspaceData>) {
  const owner = data.profile.id;
  if (patch.profile || patch.preferences) {
    const result = await client.from("profiles").update({
      ...patch.profile && profileFields(patch.profile),
      ...patch.preferences && { preferences: patch.preferences },
    }).eq("id", owner).select("id");
    if (result.error?.code === "23505") throw new SaveError("That username is taken.");
    check(result);
  }

  if (patch.videos) {
    const { changed, removed, inserted } = changes(data.videos, patch.videos);
    if (inserted.length) throw new SaveError("Use Upload Video to add a recording.");
    // Keep request URLs bounded for large selections. RLS prevents deleting
    // metadata until the Storage API has removed the corresponding object.
    for (let i = 0; i < removed.length; i += 75) {
      const batch = removed.slice(i, i + 75);
      for (const item of batch) {
        if (!item.localAnalysis) continue;
        const response = await fetch("/api/analysis/" + item.id + "/delete", { method: "DELETE" });
        if (!response.ok) throw new SaveError("Close playback and run pnpm analysis:dev to remove local analysis first.");
      }
      const ids = batch.map((item) => item.id);
      const { error } = await client.storage.from(bucket).remove(ids.map((id) => objectKey(owner, id)));
      if (error) throw new SaveError("Couldn’t remove all files. Check your connection and retry.");
      check(await client.from("videos").delete().eq("owner_id", owner).in("id", ids).select("id"), ids.length);
    }
    if (changed.length === 1) {
      check(await client.from("videos").update(videoFields(changed[0]))
        .eq("owner_id", owner).eq("id", changed[0].id).select("id"));
    } else if (changed.length) {
      // Only moves modify multiple videos. Undo may restore several destinations.
      for (const group of Map.groupBy(changed, (item) => item.folderId).values()) {
        for (let i = 0; i < group.length; i += 75) {
          const ids = group.slice(i, i + 75).map((item) => item.id);
          check(await client.from("videos").update({ folder_id: group[0].folderId })
            .eq("owner_id", owner).in("id", ids).select("id"), ids.length);
        }
      }
    }
  }

  if (patch.folders) {
    const { inserted, changed, removed } = changes(data.folders, patch.folders);
    for (const item of inserted) {
      check(await client.from("folders").insert({
        owner_id: owner, id: item.id, name: item.name, parent_id: item.parentId,
      }).select("id"));
    }
    for (const item of changed) {
      check(await client.from("folders").update({ name: item.name, parent_id: item.parentId })
        .eq("owner_id", owner).eq("id", item.id).select("id"));
    }
    // One folder deletion cascades to its descendants.
    const ids = new Set(removed.map((item) => item.id));
    for (const item of removed) {
      if (!item.parentId || !ids.has(item.parentId)) {
        check(await client.from("folders").delete().eq("owner_id", owner).eq("id", item.id).select("id"));
      }
    }
  }
}

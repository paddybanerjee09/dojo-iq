import { validDate } from "./dates.ts";
import { folderPath, type WorkspaceData } from "./model.ts";
import { sampleWorkspace } from "./sample.ts";

const key = "dojo-iq:development:athlete:v1";
type LocalStore = Pick<Storage, "getItem" | "setItem">;

function validSnapshot(data: WorkspaceData) {
  const { profile, preferences, videos, folders } = data;
  const strings = (...fields: unknown[]) => fields.every((field) => typeof field === "string");
  const unique = (items: { id: string }[]) => new Set(items.map((item) => item.id)).size === items.length;
  // An invalid zone throws. Invalid parent references and cycles also reject the snapshot.
  new Intl.DateTimeFormat("en", { timeZone: preferences.timezone });
  return profile.id === "preview-athlete" && strings(profile.username, profile.displayName, profile.bio,
    profile.martialArt, profile.experience, profile.gym, profile.stance) &&
    validDate(profile.memberSince) && Array.isArray(profile.additionalArts) && strings(...profile.additionalArts) &&
    [null, "/assets/preview-gi.svg", "/assets/preview-glove.svg"].includes(profile.avatar) &&
    strings(preferences.timezone, preferences.martialArt, preferences.trainingType) &&
    [0, 1].includes(preferences.weekStart) && ["list", "grid"].includes(preferences.directoryView) &&
    ["7d", "30d", "90d", "1y", "all"].includes(preferences.timelineRange) &&
    unique(folders) && unique(videos) &&
    folders.every((f) => strings(f.id, f.name) && folderPath(folders, f.id)) &&
    videos.every((v) => strings(v.id, v.name, v.trainingTime, v.notes, v.martialArt, v.trainingType) &&
      validDate(v.trainingDate) && Number.isFinite(Date.parse(v.submittedAt)) &&
      Number.isFinite(v.duration) && v.duration > 0 && Array.isArray(v.tags) && strings(...v.tags) &&
      folderPath(folders, v.folderId) && v.thumbnail === null && v.analysis === "unavailable");
}

export function previewStore(storage: () => LocalStore) {
  return {
    load(now: Date) {
      const raw = storage().getItem(key);
      if (raw === null) return sampleWorkspace(now);
      const data: WorkspaceData = JSON.parse(raw);
      if (!validSnapshot(data)) throw new Error("Invalid sample data");
      return data;
    },
    save(data: WorkspaceData) {
      storage().setItem(key, JSON.stringify(data));
    },
  };
}

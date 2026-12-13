import type { Folder, VideoRecord, WorkspaceData } from "../model";

export type Library = Pick<WorkspaceData, "folders" | "videos">;
export type Item = Folder | VideoRecord;
export type Parent = Folder["parentId"];

export function isFolder(item: Item): item is Folder {
  return "parentId" in item;
}

// Include the folder itself, so one set works for counts, moves and deletions.
export function subtree(folders: Folder[], id: string) {
  const ids = new Set([id]);
  for (const parent of ids) {
    for (const folder of folders) {
      if (folder.parentId === parent) ids.add(folder.id);
    }
  }
  return ids;
}

export function contents({ folders, videos }: Library, id: string) {
  const ids = subtree(folders, id);
  return {
    ids,
    videos: videos.filter((video) => video.folderId !== null && ids.has(video.folderId)),
  };
}

export const columns = {
  name: "Name",
  trainingDate: "Training date",
  duration: "Duration",
  martialArt: "Martial art",
  trainingType: "Training type",
  submittedAt: "Date submitted",
};
export type SortKey = keyof typeof columns;
export type Order = { key: SortKey; descending: boolean };

export const durations = {
  "Under 3 min": [0, 180],
  "3 to <10 min": [180, 600],
  "10 to <30 min": [600, 1800],
  "30 min or more": [1800, Infinity],
} as const;

export type Filters = {
  martialArt: string;
  trainingType: string;
  from: string;
  to: string;
  duration: keyof typeof durations | "";
};

export const emptyFilters: Filters = {
  martialArt: "", trainingType: "", from: "", to: "", duration: "",
};

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function browse(
  { videos, folders }: Library, parent: Parent, search: string, filters: Filters,
  { key, descending }: Order,
) {
  const query = search.trim().toLowerCase();
  const filtering = Object.values(filters).some(Boolean);
  const global = Boolean(query || filtering);
  const [min, max] = filters.duration ? durations[filters.duration] : [0, Infinity];
  const direction = descending ? -1 : 1;

  const matchingFolders = filtering ? [] : folders
    .filter((item) => global ? item.name.toLowerCase().includes(query) : item.parentId === parent)
    .sort((a, b) => collator.compare(a.name, b.name) * (key === "name" ? direction : 1));

  const matchingVideos = videos.filter((video) =>
    (global || video.folderId === parent)
    && (!query || [video.name, ...video.tags, video.notes].some((part) => part.toLowerCase().includes(query)))
    && (!filters.martialArt || video.martialArt === filters.martialArt)
    && (!filters.trainingType || video.trainingType === filters.trainingType)
    && (!filters.from || video.trainingDate >= filters.from)
    && (!filters.to || video.trainingDate <= filters.to)
    && video.duration >= min && video.duration < max,
  ).sort((a, b) => {
    if (key === "duration") return direction * (a.duration - b.duration);
    if (key === "trainingDate" && a.trainingDate === b.trainingDate) {
      return direction * a.trainingTime.localeCompare(b.trainingTime);
    }
    return direction * collator.compare(a[key], b[key]);
  });

  return { global, folders: matchingFolders, videos: matchingVideos };
}

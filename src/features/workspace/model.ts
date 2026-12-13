export type Range = "7d" | "30d" | "90d" | "1y" | "all";

export interface UserProfile {
  id: string;
  displayName: string;
  username: string;
  avatar: string | null;
  bio: string;
  martialArt: string;
  additionalArts: string[];
  experience: string;
  years: number | null;
  gym: string;
  stance: string;
  memberSince: string;
}

export interface UserPreferences {
  directoryView: "grid" | "list";
  density: "comfortable" | "compact";
  reducedMotion: boolean;
  weekStart: 0 | 1;
  timezone: string;
  dateFormat: "short" | "iso" | "day-first";
  timeFormat: "12" | "24";
  martialArt: string;
  trainingType: string;
  measurement: "metric" | "imperial";
  timelineRange: Range;
}

export interface VideoRecord {
  readonly id: string;
  name: string;
  trainingDate: string;
  trainingTime: string;
  readonly submittedAt: string;
  readonly duration: number;
  martialArt: string;
  trainingType: string;
  notes: string;
  tags: string[];
  folderId: string | null;
  readonly thumbnail: string | null;
  readonly analysis: "unavailable";
}

export interface Folder {
  readonly id: string;
  name: string;
  parentId: string | null;
}

export interface WorkspaceData {
  profile: UserProfile;
  preferences: UserPreferences;
  videos: VideoRecord[];
  folders: Folder[];
}

export function ancestors(folders: Folder[], id: string | null): Folder[] {
  const parts: Folder[] = [];
  while (id !== null) {
    const folder = folders.find((item) => item.id === id);
    if (!folder || parts.length >= folders.length) throw new Error("Invalid folder hierarchy");
    parts.unshift(folder);
    id = folder.parentId;
  }
  return parts;
}

export function folderPath(folders: Folder[], id: string | null): string {
  return "/" + ancestors(folders, id).map((folder) => folder.name).join("/");
}

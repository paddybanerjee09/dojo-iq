import type { Folder, UserPreferences, UserProfile, VideoRecord } from "./model";

export function defaultPreferences(timezone: string, martialArt: string): UserPreferences {
  return {
    directoryView: "grid", density: "comfortable", reducedMotion: false,
    weekStart: 1, timezone, dateFormat: "short", timeFormat: "12",
    martialArt, trainingType: "", measurement: "metric", timelineRange: "30d",
  };
}

// Preferences are private JSON. Accept partial records from older clients without
// passing arbitrary formats, ranges or invalid time zones into renderers.
function preferences(value: Partial<UserPreferences>, martialArt: string): UserPreferences {
  const defaults = defaultPreferences("UTC", martialArt);
  let timezone = defaults.timezone;
  if (typeof value.timezone === "string") {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value.timezone });
      timezone = value.timezone;
    } catch { /* Keep a valid fallback if a zone is unknown to this runtime. */ }
  }
  return {
    directoryView: value.directoryView === "list" ? "list" : "grid",
    density: value.density === "compact" ? "compact" : "comfortable",
    reducedMotion: value.reducedMotion === true,
    weekStart: value.weekStart === 0 ? 0 : 1,
    timezone,
    dateFormat: value.dateFormat === "day-first" || value.dateFormat === "iso" ? value.dateFormat : "short",
    timeFormat: value.timeFormat === "24" ? "24" : "12",
    martialArt: typeof value.martialArt === "string" ? value.martialArt : martialArt,
    trainingType: typeof value.trainingType === "string" ? value.trainingType : "",
    measurement: value.measurement === "imperial" ? "imperial" : "metric",
    timelineRange: value.timelineRange && ["7d", "30d", "90d", "1y", "all"].includes(value.timelineRange)
      ? value.timelineRange : defaults.timelineRange,
  };
}

export function profileFields(profile: UserProfile) {
  return {
    display_name: profile.displayName, username: profile.username, avatar: profile.avatar,
    bio: profile.bio, martial_art: profile.martialArt, additional_arts: profile.additionalArts,
    experience: profile.experience, years: profile.years, gym: profile.gym, stance: profile.stance,
  };
}

export function profileRow(profile: UserProfile, preferences: UserPreferences) {
  return { id: profile.id, ...profileFields(profile), preferences };
}

export type ProfileRow = ReturnType<typeof profileRow> & { created_at: string };

export function athlete(row: ProfileRow): { profile: UserProfile; preferences: UserPreferences } {
  return {
    profile: {
      id: row.id, displayName: row.display_name, username: row.username, avatar: row.avatar,
      bio: row.bio, martialArt: row.martial_art, additionalArts: row.additional_arts,
      experience: row.experience, years: row.years, gym: row.gym, stance: row.stance,
      memberSince: row.created_at.slice(0, 10),
    },
    preferences: preferences(row.preferences, row.martial_art),
  };
}

export type FolderRow = { id: string; name: string; parent_id: string | null };

export function folder(row: FolderRow): Folder {
  return { id: row.id, name: row.name, parentId: row.parent_id };
}

export function videoFields(video: Omit<VideoRecord, "id" | "submittedAt" | "duration" | "thumbnail" | "analysis">) {
  return {
    name: video.name, training_date: video.trainingDate, training_time: video.trainingTime,
    martial_art: video.martialArt, training_type: video.trainingType,
    notes: video.notes, tags: video.tags, folder_id: video.folderId,
  };
}

export type VideoRow = ReturnType<typeof videoFields> & { id: string; submitted_at: string; duration: number };

export function video(row: VideoRow): VideoRecord {
  return {
    id: row.id, name: row.name, trainingDate: row.training_date, trainingTime: row.training_time.slice(0, 5),
    submittedAt: new Date(row.submitted_at).toISOString(), duration: row.duration, martialArt: row.martial_art,
    trainingType: row.training_type, notes: row.notes, tags: row.tags, folderId: row.folder_id,
    thumbnail: null, analysis: "unavailable",
  };
}

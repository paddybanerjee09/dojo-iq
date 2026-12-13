import { addDays, localDate } from "./dates.ts";
import type { Folder, VideoRecord, WorkspaceData } from "./model.ts";

const folders: Folder[] = [
  { id: "thai", name: "Muay Thai", parentId: null },
  { id: "boxing", name: "Boxing", parentId: null },
  { id: "camp", name: "Competition", parentId: null },
  { id: "bag", name: "Heavy Bag", parentId: "thai" },
  { id: "kicks", name: "Kick combinations", parentId: "bag" },
  { id: "pads", name: "Pad Work", parentId: "thai" },
  { id: "technical", name: "Technical Drills", parentId: "thai" },
  { id: "clinch", name: "Clinch", parentId: "technical" },
  { id: "footwork", name: "Footwork", parentId: "boxing" },
  { id: "shadow", name: "Shadowboxing", parentId: "boxing" },
  { id: "spar", name: "Sparring", parentId: "boxing" },
  { id: "prep", name: "Preparation", parentId: "camp" },
  { id: "bouts", name: "Competition Footage", parentId: "camp" },
];

const sessions = [
  ["pads", "Southpaw Pad Work", "Pad work", "Keep the rear hand up after the cross."],
  ["spar", "Technical Sparring", "Sparring", "Light rounds with a new partner."],
  ["kicks", "Roundhouse Kick Practice", "Heavy bag", "Switch sides every minute."],
  ["shadow", "Shadowboxing — Footwork", "Shadowboxing", "Pivot out after the jab."],
  ["bag", "Heavy Bag", "Heavy bag", "Finish each combination with a low kick."],
  ["footwork", "Ladder and Angle Drills", "Footwork", "Stay balanced on the exit."],
  ["clinch", "Clinch Entries", "Partner drills", "Hand fighting from the inside."],
  ["prep", "Competition Preparation", "Conditioning", "Three-minute intervals."],
  ["technical", "Teep and Return", "Technical drills", "Work from both stances."],
  ["bouts", "Interclub Exhibition", "Competition", "Review distance in the second round."],
];

export function sampleWorkspace(now: Date): WorkspaceData {
  const timezone = "America/Toronto";
  const today = localDate(now.toISOString(), timezone);
  const videos: VideoRecord[] = [];
  let seed = 371;
  function random(max: number) {
    seed = (seed * 16807) % 2147483647;
    return seed % max;
  }

  // Keep the most recent log yesterday so even a midnight reset has no future records.
  for (let ago = 1; ago <= 338; ago++) {
    if ((ago > 46 && ago < 68) || (ago > 198 && ago < 226)) continue;
    const camp = ago <= 5 || (ago >= 90 && ago <= 98) || (ago >= 252 && ago <= 258);
    if (!camp && (ago === 6 || random(100) >= 21)) continue;
    const date = addDays(today, -ago);
    const count = ago === 1 ? 3 : random(10) < 3 ? 2 + random(3) : 1;
    const first = random(sessions.length);
    const hour = random(5) === 0 ? 8 : 16 + random(3);
    for (let round = 0; round < count; round++) {
      const [folder, title, type, notes] = sessions[(first + round) % sessions.length];
      const isBoxing = ["footwork", "shadow", "spar"].includes(folder);
      const number = String(round + 1).padStart(2, "0");
      videos.push({
        id: `session-${ago}-${round}`,
        name: `${title} — Round ${number}`,
        folderId: videos.length % 17 === 0 ? null : folder,
        trainingDate: (ago === 1 && round === 0) || random(12) === 0 ? addDays(date, -1) : date,
        trainingTime: `${String(hour).padStart(2, "0")}:${round * 15 + 10}`,
        submittedAt: new Date(Date.parse(date + "T00:00:00Z") + ((hour + 6) * 60 + 4 * round) * 60000).toISOString(),
        duration: type === "Competition" ? 740 + random(320) : 45 + random(330),
        martialArt: isBoxing ? "Boxing" : "Muay Thai",
        trainingType: type,
        tags: round === 0 ? [type.toLowerCase(), isBoxing ? "hands" : "technique"] : [],
        notes: round === 0 ? notes : "",
        thumbnail: null,
        analysis: "unavailable",
      });
    }
  }
  return {
    profile: {
      id: "preview-athlete", username: "alexmorgan", displayName: "Alex Morgan",
      avatar: null, bio: "Training southpaw. Working on distance, timing and cleaner exits.",
      martialArt: "Muay Thai", additionalArts: ["Boxing"], experience: "Intermediate",
      years: 4, gym: "Eastside Fight Club", stance: "Southpaw", memberSince: addDays(today, -411),
    },
    preferences: {
      directoryView: "grid", density: "comfortable", reducedMotion: false, weekStart: 1,
      timezone, dateFormat: "short", timeFormat: "24", martialArt: "Muay Thai",
      trainingType: "Pad work", measurement: "metric", timelineRange: "30d",
    },
    folders: folders.map((folder) => ({ ...folder })),
    videos,
  };
}

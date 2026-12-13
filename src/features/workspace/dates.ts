import type { UserPreferences, VideoRecord } from "./model.ts";

// Calendar arithmetic operates on civil dates, never on elapsed local milliseconds.
export function validDate(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith("0000")) return false;
  const date = new Date(iso);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === iso;
}

export function addDays(iso: string, count: number) {
  const date = new Date(iso);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().split("T")[0];
}

export function weekday(iso: string) {
  return new Date(iso).getUTCDay();
}

export function startOfWeek(iso: string, first: 0 | 1) {
  return addDays(iso, -(weekday(iso) - first + 7) % 7);
}

// One formatter per selected timezone avoids rebuilding ICU data for every marker.
const clocks = new Map<string, Intl.DateTimeFormat>();
function clock(timestamp: string, timezone: string) {
  let formatter = clocks.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("sv-SE", {
      timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
      hourCycle: "h23", hour: "2-digit", minute: "2-digit",
    });
    clocks.set(timezone, formatter);
  }
  return formatter.format(new Date(timestamp));
}

export function localDate(timestamp: string, timezone: string) {
  return clock(timestamp, timezone).slice(0, 10);
}

export function localTime(timestamp: string, timezone: string) {
  return clock(timestamp, timezone).slice(-5);
}

const shortDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

export function fullDate(iso: string) {
  return longDate.format(new Date(iso));
}

export function formatDate(iso: string, prefs: Pick<UserPreferences, "dateFormat">) {
  if (prefs.dateFormat === "iso") return iso;
  if (prefs.dateFormat === "day-first") return iso.split("-").reverse().join("/");
  return shortDate.format(new Date(iso));
}

export function formatTime(hhmm: string, prefs: Pick<UserPreferences, "timeFormat">) {
  if (prefs.timeFormat === "24" || !hhmm) return hhmm;
  const hour = Number(hhmm.slice(0, 2));
  return `${hour % 12 || 12}:${hhmm.slice(3, 5)} ${hour < 12 ? "AM" : "PM"}`;
}

export function duration(seconds: number) {
  const total = Math.round(seconds);
  const parts = [Math.floor(total / 60) % 60, total % 60];
  if (total >= 3600) parts.unshift(Math.floor(total / 3600));
  return parts.map((part) => String(part).padStart(2, "0")).join(":");
}

export function groupVideos(videos: VideoRecord[], basis: "training" | "submission", timezone: string) {
  const groups = new Map<string, VideoRecord[]>();
  for (const video of videos) {
    const date = basis === "training" ? video.trainingDate : localDate(video.submittedAt, timezone);
    const group = groups.get(date);
    if (group) group.push(video);
    else groups.set(date, [video]);
  }
  for (const group of groups.values()) {
    const key = basis === "training" ? "trainingTime" : "submittedAt";
    group.sort((a, b) => a[key].localeCompare(b[key]));
  }
  return groups;
}

export function streaks(days: Iterable<string>, today: string) {
  const active = [...new Set(days)].filter((day) => day <= today).sort();
  let run = 0;
  let longest = 0;
  let previous = "";
  for (const day of active) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    longest = Math.max(run, longest);
    previous = day;
  }
  return { current: previous >= addDays(today, -1) ? run : 0, longest, last: previous };
}

// Inclusive through today. Clamp leap day to the prior year's February end.
export function yearStart(today: string) {
  const prior = String(Number(today.slice(0, 4)) - 1) + today.slice(4);
  return addDays(validDate(prior) ? prior : prior.slice(0, 8) + "28", 1);
}

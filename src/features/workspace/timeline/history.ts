import { addDays, formatDate, formatTime, localTime } from "../dates";
import type { UserPreferences, VideoRecord } from "../model";

export type Basis = "training" | "submission";

export type Selection = {
  date: string;
  today: string;
  last: string;
  basis: Basis;
  byDate: Map<string, VideoRecord[]>;
  videoId?: string;
  select: (date: string) => void;
  inspect: (video: VideoRecord) => void;
};

// Use UTC only for arithmetic on dates without a time or offset.
export function distance(first: string, last: string) {
  return (Date.parse(last) - Date.parse(first)) / 86_400_000;
}

export function shiftMonth(date: string, offset: number) {
  const start = new Date(date.slice(0, 7) + "-01");
  start.setUTCMonth(start.getUTCMonth() + offset);
  const last = new Date(start);
  last.setUTCMonth(start.getUTCMonth() + 1, 0);
  start.setUTCDate(Math.min(Number(date.slice(-2)), last.getUTCDate()));
  return start.toISOString().slice(0, 10);
}

export function datesFrom(start: string, length: number) {
  return Array.from({ length }, (_, i) => addDays(start, i));
}

export function timeFor(video: VideoRecord, basis: Basis, preferences: UserPreferences) {
  const time = basis === "submission"
    ? localTime(video.submittedAt, preferences.timezone)
    : video.trainingTime;
  return time ? formatTime(time, preferences) : "Time unknown";
}

const weekdayName = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });

export function dayLabel(date: string, preferences: UserPreferences) {
  return weekdayName.format(new Date(date)) + ", " + formatDate(date, preferences);
}

export const monthLabel = new Intl.DateTimeFormat("en-US", {
  month: "long", year: "numeric", timeZone: "UTC",
});

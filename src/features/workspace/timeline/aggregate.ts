import { addDays, groupVideos, startOfWeek, weekday, yearStart } from "../dates.ts";
import type { Range, UserPreferences, VideoRecord } from "../model.ts";

export type Bucket = {
  first: string;
  last: string;
  count: number;
  seconds: number;
  average: number;
};

export function aggregate(
  videos: VideoRecord[],
  today: string,
  range: Range,
  preferences: Pick<UserPreferences, "timezone" | "weekStart">,
) {
  const byDate = groupVideos(videos, "submission", preferences.timezone);
  const first = {
    "7d": addDays(today, -6),
    "30d": addDays(today, -29),
    "90d": addDays(today, -89),
    "1y": yearStart(today),
    all: [today, ...byDate.keys()].sort()[0],
  }[range];
  const interval = range === "90d" ? "week"
    : range === "1y" || range === "all" ? "month" : "day";
  const buckets: Bucket[] = [];
  const weekdays = Array<number>(7).fill(0);
  let activeDays = 0;
  let seconds = 0;
  let count = 0;

  // Clip both end buckets to the requested dates. Include every empty interval.
  for (let day = first; day <= today; day = addDays(day, 1)) {
    if (day === first || interval === "day" ||
      (interval === "week" && day === startOfWeek(day, preferences.weekStart)) ||
      (interval === "month" && day.endsWith("-01"))) {
      buckets.push({ first: day, last: day, count: 0, seconds: 0, average: 0 });
    }
    const bucket = buckets[buckets.length - 1];
    bucket.last = day;
    const items = byDate.get(day);
    if (!items) continue;
    const total = items.reduce((sum, item) => sum + item.duration, 0);
    bucket.count += items.length;
    bucket.seconds += total;
    bucket.average = bucket.seconds / bucket.count;
    weekdays[weekday(day)] += items.length;
    activeDays++;
    count += items.length;
    seconds += total;
  }

  const peak = Math.max(...weekdays);
  return {
    first, interval, buckets, seconds, count,
    perDay: activeDays ? count / activeDays : 0,
    average: count ? seconds / count : 0,
    busiest: peak ? weekdays.flatMap((value, i) => value === peak ? [i] : []) : [],
  };
}

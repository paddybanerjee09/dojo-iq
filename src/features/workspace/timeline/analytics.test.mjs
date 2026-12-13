import assert from "node:assert/strict";
import test from "node:test";
import { aggregate } from "./aggregate.ts";

const preferences = { weekStart: 1, timezone: "America/Toronto" };
function video(submittedAt, duration) {
  return { submittedAt, duration, trainingDate: "2010-10-10" };
}

test("daily analytics use local submission dates, zero periods and weighted averages", () => {
  const stats = aggregate([
    video("2026-12-07T04:59:00Z", 600),
    video("2026-12-07T05:00:00Z", 60),
    video("2026-12-08T01:00:00Z", 180),
    video("2026-12-13T19:00:00Z", 30),
    video("2026-12-14T06:00:00Z", 600),
  ], "2026-12-13", "7d", preferences);
  assert.deepEqual(stats.buckets.map((b) => b.count), [2, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(stats.buckets.map((b) => b.average), [120, 0, 0, 0, 0, 0, 30]);
  assert.deepEqual(stats.busiest, [1]);
  assert.equal(stats.perDay, 1.5);
  assert.equal(stats.seconds, 270);
  assert.equal(stats.average, 90);
});

test("weekly slices respect week start across calendar boundaries and clip partial weeks", () => {
  const videos = [video("2027-01-03T12:00:00Z", 34), video("2027-01-04T12:00:00Z", 52)];
  const monday = aggregate(videos, "2027-01-05", "90d", preferences);
  const sunday = aggregate(videos, "2027-01-05", "90d", { ...preferences, weekStart: 0 });
  assert.equal(monday.first, "2026-10-08");
  assert.equal(monday.buckets[0].last, "2026-10-11");
  assert.equal(monday.buckets.at(-1).count, 1);
  assert.equal(sunday.buckets.at(-1).count, 2);
  assert.equal(sunday.buckets.at(-1).last, "2027-01-05");
  assert.deepEqual(monday.busiest, [0, 1]);
});

test("monthly counts include leap day, zero months and both partial endpoints", () => {
  const videos = [
    video("2024-02-29T23:00:00Z", 90),
    video("2024-03-01T07:00:00Z", 60),
    video("2024-05-31T23:00:00Z", 120),
  ];
  const all = aggregate(videos, "2024-06-03", "all", preferences);
  assert.deepEqual(all.buckets.map((b) => b.count), [1, 1, 0, 1, 0]);
  assert.equal(all.buckets[0].first, "2024-02-29");
  assert.equal(all.buckets.at(-1).last, "2024-06-03");
  const year = aggregate(videos, "2025-02-28", "1y", preferences);
  assert.equal(year.first, "2024-02-29");
  assert.equal(year.buckets.length, 13);
  assert.equal(year.count, 3);
  assert.equal(year.seconds, 270);
});

test("empty ranges have finite statistics and no fabricated busiest weekday", () => {
  const stats = aggregate([], "2026-12-13", "30d", preferences);
  assert.equal(stats.buckets.length, 30);
  assert.equal(stats.average, 0);
  assert.equal(stats.perDay, 0);
  assert.deepEqual(stats.busiest, []);
});

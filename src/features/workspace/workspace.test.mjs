import test from "node:test";
import assert from "node:assert/strict";
import { addDays, formatDate, formatTime, groupVideos, localDate, localTime, startOfWeek, streaks, validDate, yearStart } from "./dates.ts";
import { previewStore } from "./preview.ts";
import { sampleWorkspace } from "./sample.ts";
import { folderPath } from "./model.ts";

const now = new Date("2026-12-13T06:00:00Z");

test("a streak survives yesterday, ignores duplicates and resets after a missed day", () => {
  const days = ["2026-12-10", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-13"];
  assert.deepEqual(streaks(days, "2026-12-12"), { current: 3, longest: 3, last: "2026-12-11" });
  assert.equal(streaks(days, "2026-12-14").current, 1);
  assert.equal(streaks(days, "2026-12-15").current, 0);
  assert.equal(streaks(days, "2026-12-15").longest, 3);
  assert.deepEqual(streaks([], "2026-12-15"), { current: 0, longest: 0, last: "" });
});

test("civil days cross leap years, week starts and year boundaries", () => {
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(yearStart("2024-02-29"), "2023-03-01");
  assert.equal(yearStart("2025-02-28"), "2024-02-29");
  assert.equal(startOfWeek("2026-01-01", 1), "2025-12-29");
  assert.equal(startOfWeek("2026-01-01", 0), "2025-12-28");
  assert.equal(validDate("2026-02-29"), false);
  assert.equal(validDate("2026-4-5"), false);
  assert.equal(validDate("2026-12-31"), true);
});

test("submission grouping honors midnight and daylight saving in the selected timezone", () => {
  const instant = "2026-03-08T04:45:00Z";
  assert.equal(localDate(instant, "America/Toronto"), "2026-03-07");
  assert.equal(localDate(instant, "Asia/Tokyo"), "2026-03-08");
  assert.equal(localTime("2026-03-08T07:05:00Z", "America/Toronto"), "03:05");
  assert.equal(formatTime("00:05", { timeFormat: "12" }), "12:05 AM");
  assert.equal(formatDate("2026-03-07", { dateFormat: "day-first" }), "07/03/2026");
  const records = [instant, "2026-03-08T07:05:00Z"].map((submittedAt) => ({ submittedAt }));
  assert.equal(groupVideos(records, "submission", "America/Toronto").size, 2);
  assert.equal(groupVideos(records, "submission", "UTC").size, 1);
});

test("sample is repeatable with stable IDs, nested folders and no future uploads", () => {
  const data = sampleWorkspace(now);
  assert.deepEqual(data, sampleWorkspace(now));
  assert.ok(data.videos.length >= 100 && data.videos.length <= 150);
  assert.equal(new Set(data.videos.map((item) => item.id)).size, data.videos.length);
  assert.ok(data.videos.every((v) => Date.parse(v.submittedAt) <= now.valueOf()));
  assert.equal(folderPath(data.folders, "kicks"), "/Muay Thai/Heavy Bag/Kick combinations");
  assert.equal(streaks(groupVideos(data.videos, "submission", data.preferences.timezone).keys(), "2026-12-13").current, 5);
});

test("persistence preserves edits, empty states and immutable submission grouping across reloads", () => {
  const memory = new Map();
  const store = previewStore(() => ({
    getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value),
  }));
  const data = store.load(now);
  data.profile.displayName = "Test athlete";
  data.videos[0].trainingDate = "2026-01-01";
  data.videos[0].folderId = "pads";
  data.preferences.dateFormat = "iso";
  store.save(data);
  const reloaded = store.load(new Date("2027-01-01"));
  assert.deepEqual(reloaded, data);
  assert.equal(groupVideos([reloaded.videos[0]], "training", "UTC").has("2026-01-01"), true);
  assert.equal(groupVideos([reloaded.videos[0]], "submission", "UTC").has("2026-12-12"), true);
  store.save({ ...data, videos: [], folders: [] });
  assert.deepEqual(store.load(now).videos, []);
});

test("unavailable storage and corrupted records fail explicitly", () => {
  assert.throws(() => previewStore(() => { throw new Error("blocked"); }).load(now), /blocked/);
  const data = sampleWorkspace(now);
  data.folders[0].parentId = "kicks";
  const store = previewStore(() => ({ getItem: () => JSON.stringify(data) }));
  assert.throws(() => store.load(now), /hierarchy/);
});

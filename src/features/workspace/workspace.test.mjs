import test from "node:test";
import assert from "node:assert/strict";
import { addDays, formatDate, formatTime, groupVideos, localDate, localTime, startOfWeek, streaks, validDate, yearStart } from "./dates.ts";
import { athlete, video, videoFields } from "./records.ts";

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

test("database timestamps and civil training times stay distinct and immutable on edits", () => {
  const record = video({
    id: "one", submitted_at: "2026-12-13T00:00:00+00:00", training_date: "2026-12-11",
    training_time: "08:14:00", duration: 7, tags: [], folder_id: null, name: "Practice",
    martial_art: "Karate", training_type: "Drills", notes: "",
  });
  assert.equal(record.trainingTime, "08:14");
  assert.equal(record.submittedAt, "2026-12-13T00:00:00.000Z");
  assert.equal(groupVideos([record], "submission", "America/Toronto").has("2026-12-12"), true);
  assert.equal(groupVideos([record], "training", "America/Toronto").has("2026-12-11"), true);
  assert.deepEqual(Object.keys(videoFields(record)).sort(),
    ["folder_id", "martial_art", "name", "notes", "tags", "training_date", "training_time", "training_type"]);
});

test("older or malformed private preferences fall back to usable values", () => {
  const { profile, preferences } = athlete({
    created_at: "2026-12-13T00:00:00Z", martial_art: "Karate",
    preferences: { timezone: "Missing", reducedMotion: true, timelineRange: "bad" },
  });
  assert.equal(profile.memberSince, "2026-12-13");
  assert.equal(preferences.timezone, "UTC");
  assert.equal(preferences.martialArt, "Karate");
  assert.equal(preferences.reducedMotion, true);
  assert.equal(preferences.timelineRange, "30d");
});

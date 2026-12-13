import assert from "node:assert/strict";
import test from "node:test";
import { ancestors } from "../model.ts";
import { browse, contents, emptyFilters } from "./library.ts";

const folders = [
  { id: "pads", name: "Pads", parentId: "muay" },
  { id: "muay", name: "Muay Thai", parentId: null },
  { id: "boxing", name: "Boxing", parentId: null },
];
const record = {
  name: "Round 2", folderId: "pads", tags: ["jab"], notes: "Head movement",
  trainingDate: "2026-12-02", trainingTime: "17:00", martialArt: "Muay Thai",
  trainingType: "Pads", duration: 180, submittedAt: "2026-12-08T18:32:01Z",
};
const library = {
  folders,
  videos: [
    record,
    { ...record, name: "Round 10", duration: 120, trainingTime: "16:30", tags: [], notes: "" },
    { ...record, name: "Sparring", duration: 600, folderId: "boxing", martialArt: "Boxing", trainingType: "Sparring" },
  ],
};
const byName = { key: "name", descending: false };

test("breadcrumbs and counts include descendants even when folders arrive out of order", () => {
  assert.deepEqual(ancestors(folders, "pads").map((f) => f.name), ["Muay Thai", "Pads"]);
  assert.equal(contents(library, "muay").videos.length, 2);
  assert.throws(() => ancestors(folders, "missing"));
  assert.throws(() => ancestors([{ id: "a", parentId: "a" }], "a"));
});

test("ordinary browsing shows children, search matches all paths, notes, names and tags", () => {
  const search = (value) => browse(library, null, value, emptyFilters, byName);
  assert.equal(search("").folders.length, 2);
  assert.equal(search("").videos.length, 0);
  assert.equal(search(" pads ").folders[0].id, "pads");
  assert.equal(search("JAB").videos.length, 2);
  assert.equal(search("movement").videos.length, 2);
  assert.equal(search("Round").videos[0].name, "Round 2");
  assert.equal(search("No match").videos.length, 0);
});

test("sorting and inclusive training-date filters compose across folders", () => {
  const query = (overrides, key = "duration") => browse(library, "boxing", "", {
    ...emptyFilters, from: "2026-12-02", to: "2026-12-02", ...overrides,
  }, { key, descending: true }).videos;
  assert.equal(query({})[0].name, "Sparring");
  assert.equal(query({ martialArt: "Muay Thai" }, "trainingDate")[0].name, "Round 2");
  assert.equal(query({ trainingType: "Pads", duration: "3 to <10 min" }).length, 1);
  assert.equal(query({ from: "2026-12-03" }).length, 0);
});

import assert from "node:assert/strict";
import test from "node:test";
import { folderPath } from "../model.ts";
import { createFolder, editVideo, move, remove, rename } from "./operations.ts";

const root = { id: "muay", name: "Muay Thai", parentId: null };
const bag = { id: "bag", name: "Heavy bag", parentId: "muay" };
const sets = { id: "sets", name: "Sets", parentId: "bag" };
const other = { id: "boxing", name: "Boxing", parentId: null };
const first = {
  id: "a", name: "Round 1", folderId: "sets", trainingDate: "2026-12-01", trainingTime: "11:00",
  submittedAt: "2026-12-10T14:20:23Z", duration: 270, notes: "First", tags: [],
  martialArt: "Muay Thai", trainingType: "Bag",
};
const second = { ...first, id: "b", folderId: "bag" };
const third = { ...first, id: "c", folderId: null };
const library = { folders: [root, bag, sets, other], videos: [first, second, third] };

test("nested folder paths follow renames and moves without changing video references", () => {
  const created = createFolder(library, { id: "new", name: "Winter", parentId: sets.id });
  const renamed = rename({ ...library, ...created }, bag, "  Rounds  ");
  assert.equal(folderPath(renamed.folders, "new"), "/Muay Thai/Rounds/Sets/Winter");
  const moved = move({ ...library, ...renamed }, bag, other.id);
  assert.equal(folderPath(moved.folders, first.folderId), "/Boxing/Rounds/Sets");
  assert.equal(folderPath(library.folders, first.folderId), "/Muay Thai/Heavy bag/Sets");
});

test("moves reject cycles, missing parents and ambiguous sibling names", () => {
  assert.throws(() => move(library, root, root.id));
  assert.throws(() => move(library, root, sets.id));
  assert.throws(() => move(library, [first], "missing"));
  assert.throws(() => move(library, root, "missing"));
  assert.throws(() => rename(library, root, "boxing"));
  assert.throws(() => createFolder(library, { id: "new", name: "heavy BAG", parentId: root.id }));
  for (const name of ["", "   ", ".", "..", "a/b", "a\\b", "a\nb"]) {
    assert.throws(() => rename(library, root, name));
  }
});

test("recursive deletion leaves no orphans, bulk operations affect selected videos only", () => {
  assert.deepEqual(remove(library, root), { videos: [third], folders: [other] });
  const moved = move(library, [first, second], other.id);
  assert.deepEqual(moved.videos.map((v) => v.folderId), [other.id, other.id, null]);
  assert.deepEqual(remove(library, [first, third]).videos, [second]);
});

test("metadata changes move training history and preserve immutable submission data", () => {
  const edit = (changes) => editVideo(library, first.id, { ...first, ...changes }, "2026-12-12");
  const result = edit({
    id: "fake", name: " Rounds ", tags: ["pad", " pad ", "", "sets"], trainingDate: "2026-12-02",
    trainingTime: "14:20", duration: 12, submittedAt: "fake", folderId: null, notes: "",
  });
  assert.deepEqual(result.videos[0], {
    ...first, name: "Rounds", trainingDate: "2026-12-02", trainingTime: "14:20",
    tags: ["pad", "sets"], notes: "",
  });
  assert.throws(() => edit({ name: "" }));
  assert.throws(() => edit({ martialArt: " " }));
  assert.throws(() => edit({ trainingDate: "2026-02-30" }));
  assert.throws(() => edit({ trainingDate: "0001-01-01" }));
  assert.throws(() => edit({ trainingDate: "2026-12-13" }));
  assert.throws(() => edit({ trainingTime: "24:00" }));
});

test("a timezone change does not invalidate an unchanged training day", () => {
  const today = "2026-11-30";
  const edited = editVideo(library, first.id, { ...first, notes: "Updated" }, today);
  assert.equal(edited.videos[0].notes, "Updated");
  assert.equal(edited.videos[0].trainingDate, first.trainingDate);
  assert.throws(() => editVideo(library, first.id, { ...first, trainingDate: "2026-12-02" }, today));
});

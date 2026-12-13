import test from "node:test";
import assert from "node:assert/strict";
import { fileIssue, uploadRecording } from "./upload.ts";

const file = new File(["test"], "private-name.mp4", { type: "video/mp4" });
const details = {
  name: "Training", trainingDate: "2026-07-25", trainingTime: "09:45",
  martialArt: "Judo", trainingType: "Practice", folderId: null, duration: 6,
  notes: "", tags: [],
};

test("upload accepts only bounded video files", () => {
  assert.equal(fileIssue(file), "");
  assert.match(fileIssue({ ...file, type: "text/plain", size: 12 }), /Choose/);
  assert.match(fileIssue({ type: "video/webm", size: 0 }), /empty/);
  assert.equal(fileIssue({ type: "video/quicktime", size: 52428800 }), "");
  assert.match(fileIssue({ type: "video/mp4", size: 52428801 }), /50 MiB/);
});

function clientFixture(status) {
  const events = [];
  let row;
  let path;
  const storage = {
    from(bucket) {
      assert.equal(bucket, "training-videos");
      return {
        upload(key, blob, options) {
          assert.match(key, /^owner\/[a-f0-9-]{36}$/);
          assert.equal(blob, file);
          assert.equal(options.upsert, false);
          events.push("upload");
          path = key;
          return {};
        },
        remove(keys) {
          assert.deepEqual(keys, [path]);
          events.push("remove");
          return {};
        },
      };
    },
  };
  const client = {
    storage,
    from(table) {
      assert.equal(table, "videos");
      return this;
    },
    insert(value) {
      events.push("insert");
      assert.equal("submitted_at" in value, false);
      assert.equal(path, "owner/" + value.id);
      row = { ...value, submitted_at: "2026-08-01T00:00:00Z" };
      return this;
    },
    eq() { return this; },
    select() { return this; },
    single() { return status === 201 ? { data: row } : { error: {}, status }; },
    maybeSingle() { events.push("verify"); return { data: row }; },
  };
  return { client, events };
}

test("upload keeps object names private and uses the database submission instant", async () => {
  const { client, events } = clientFixture(201);
  const video = await uploadRecording(client, "owner", file, details);
  assert.equal(video.submittedAt, "2026-08-01T00:00:00.000Z");
  assert.deepEqual(events, ["upload", "insert"]);
});

test("rejected metadata removes the orphan, a lost response preserves committed footage", async () => {
  const rejected = clientFixture(400);
  await assert.rejects(uploadRecording(rejected.client, "owner", file, details), /details/);
  assert.deepEqual(rejected.events, ["upload", "insert", "remove"]);
  const lost = clientFixture(0);
  const video = await uploadRecording(lost.client, "owner", file, details);
  assert.equal(video.duration, 6);
  assert.deepEqual(lost.events, ["upload", "insert", "verify"]);
});

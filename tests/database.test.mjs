import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

// Only emulate the managed Supabase interfaces. PostgreSQL enforces the real migration,
// policies, constraints, triggers and grants under each client's database role.
const migration = new URL("../supabase/migrations/20261213095919_athlete_workspace.sql", import.meta.url);
const athlete = "10000000-0000-4000-8000-000000000001";
const other = "10000000-0000-4000-8000-000000000002";
const root = "20000000-0000-4000-8000-000000000001";
const child = "20000000-0000-4000-8000-000000000002";
const video = "30000000-0000-4000-8000-000000000001";

const setup = `
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  insert into auth.users values ('${athlete}'), ('${other}');
  create function auth.jwt() returns jsonb language sql stable as $$
    select current_setting('request.jwt.claims', true)::jsonb
  $$;
  create function auth.uid() returns uuid language sql stable as $$
    select (auth.jwt()->>'sub')::uuid
  $$;
  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    bucket_id text references storage.buckets, owner_id text, name text, primary key (bucket_id, name)
  );
  alter table storage.objects enable row level security;
  grant usage on schema storage, auth, public to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  -- Older Supabase projects began with permissive table privileges.
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;
test("private athlete workspace", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(setup);
  await db.exec(await readFile(migration, "utf8"));

  const query = (sql, args) => db.query(sql, args);
  const rows = async (sql, args) => (await query(sql, args)).rows;
  const denied = (sql, args, code = "42501") => assert.rejects(query(sql, args), { code });
  async function signIn(sub, anonymous = false) {
    await db.exec(sub ? "set role authenticated" : "set role anon");
    await query("select set_config('request.jwt.claims', $1, false)", [
      JSON.stringify({ sub, is_anonymous: anonymous }),
    ]);
  }

  const insertProfile = "insert into profiles(id, display_name, username) values ($1, 'Athlete', $2)";
  const upload = "insert into storage.objects(bucket_id, owner_id, name) values ('training-videos', $1, $2)";
  const insertVideo = `insert into videos(id, name, training_date, training_time, duration, martial_art,
    training_type, folder_id) values ($1, 'Practice', '2026-01-01', '09:00', 60, 'Judo', 'Drills', $2)`;
  const objectPath = athlete + "/" + video;

  await t.test("bucket is private and restricts size and media types", async () => {
    assert.deepEqual(await rows(`select public, file_size_limit::int, allowed_mime_types
      from storage.buckets where id = 'training-videos'`), [{
      public: false, file_size_limit: 50 * 1024 * 1024,
      allowed_mime_types: ["video/mp4", "video/quicktime", "video/webm"],
    }]);
  });

  await t.test("no guest access or account impersonation during onboarding", async () => {
    await signIn();
    for (const table of ["profiles", "videos", "folders"]) await denied("select * from " + table);
    await denied(insertProfile, [athlete, "athlete"]);
    await denied(upload, [athlete, objectPath]);
    await signIn(athlete, true);
    await denied(insertProfile, [athlete, "athlete"]);
    await signIn(athlete);
    await denied(insertProfile, [other, "athlete"]);
    await denied(upload, [athlete, objectPath]);
    await denied(insertProfile, [athlete, "UPPER"], "23514");
    await query(insertProfile, [athlete, "athlete"]);
    await denied("update profiles set id = $1", [other]);
    await denied("delete from profiles");
    await query(`update profiles set preferences = '{"timezone":"UTC"}', years = 5`);
    assert.deepEqual(await rows("select preferences, years from profiles"), [{ preferences: { timezone: "UTC" }, years: 5 }]);
  });

  await t.test("folders reject case-insensitive duplicate siblings, cycles and owner changes", async () => {
    await query("insert into folders(id, name) values ($1, 'Practice')", [root]);
    await query("insert into folders(id, name, parent_id) values ($1, 'Practice', $2)", [child, root]);
    await denied("insert into folders(name) values ('pRactice')", [], "23505");
    await denied("update folders set parent_id = $1 where id = $2", [child, root], "23514");
    await denied("update folders set owner_id = $1", [other]);
    await query("update folders set name = 'New folder' where id = $1", [child]);
    await denied("update folders set parent_id = id", [], "23514");
    await denied("insert into folders(name) values ('one/two')", [], "23514");
    await denied(`insert into folders(id, name, parent_id) values ($1, 'A', $2), ($2, 'B', $1)`,
      [video, other], "23514");
  });

  await t.test("only canonical, private uploads can back a new video", async () => {
    await denied(insertVideo, [video, child]);
    await denied(upload, [athlete, other + "/" + video]);
    await denied(upload, [other, other + "/" + video]);
    await denied(upload, [athlete, objectPath + "/extra"]);
    await denied(upload, [athlete, athlete + "/notes.txt"]);
    await query(upload, [athlete, objectPath]);
    await query(insertVideo, [video, child]);
    assert.deepEqual(await rows("select owner_id, name from storage.objects"), [{ owner_id: athlete, name: objectPath }]);
    assert.deepEqual(await rows("update storage.objects set name = 'changed' returning name"), []);
    await denied("update videos set submitted_at = now()");
    await denied("update videos set owner_id = $1", [other]);
    await denied("update videos set duration = 99");
    await denied("update videos set id = $1", [child]);
    await denied("update videos set tags = array[null]::text[]", [], "23514");
    await query("update videos set name = 'Throws', training_date = '2026-01-02'");
    assert.deepEqual(await rows("delete from videos returning id"), []);
    await denied("delete from folders where id = $1", [root], "23503");
  });

  await t.test("another athlete cannot view, modify, steal or delete data", async () => {
    await signIn(other);
    await denied(insertProfile, [other, "athlete"], "23505");
    await query(insertProfile, [other, "another"]);
    assert.deepEqual(await rows("select id from profiles"), [{ id: other }]);
    assert.deepEqual(await rows("update profiles set gym = 'X' where id = $1 returning id", [athlete]), []);
    for (const table of ["folders", "videos", "storage.objects"]) {
      assert.deepEqual(await rows("select name from " + table), []);
      assert.deepEqual(await rows("update " + table + " set name = 'X' returning name"), []);
      assert.deepEqual(await rows("delete from " + table + " returning name"), []);
    }
    await denied("truncate videos");
    await denied("insert into folders(name, parent_id) values ('Other', $1)", [root], "23503");
    await denied(upload, [other, objectPath]);
    await denied(insertVideo, [video, null]);
    await query(upload, [other, other + "/" + video]);
    await denied(insertVideo, [video, child], "23503");
    await query(insertVideo, [video, null]);
    await denied("update videos set folder_id = $1", [root], "23503");
  });

  await t.test("anonymous sessions cannot see stored footage or metadata", async () => {
    await signIn();
    assert.deepEqual(await rows("select * from storage.objects"), []);
    await signIn(athlete, true);
    for (const table of ["profiles", "folders", "videos", "storage.objects"]) {
      assert.deepEqual(await rows("select * from " + table), []);
    }
  });

  await t.test("permissive policies elsewhere cannot open the footage bucket", async () => {
    await db.exec(`
      reset role;
      insert into storage.buckets (id) values ('unrelated');
      create policy legacy on storage.objects for all using (true) with check (true);
    `);
    await signIn();
    await denied(upload, [other, other + "/" + child]);
    assert.deepEqual(await rows("select * from storage.objects"), []);
    await query("insert into storage.objects(bucket_id, name) values ('unrelated', 'example')");
    assert.deepEqual(await rows("delete from storage.objects returning name"), [{ name: "example" }]);
    await signIn(other);
    await denied(upload, [other, athlete + "/" + child]);
    assert.deepEqual(await rows("select name from storage.objects"), [{ name: other + "/" + video }]);
    assert.deepEqual(await rows("update storage.objects set name = 'changed' returning name"), []);
  });

  await t.test("only the owner removes footage first, then metadata and the folder tree", async () => {
    await signIn(athlete);
    assert.deepEqual(await rows("select name from videos"), [{ name: "Throws" }]);
    assert.deepEqual(await rows("delete from storage.objects returning name"), [{ name: objectPath }]);
    assert.deepEqual(await rows("delete from videos returning id"), [{ id: video }]);
    await query("delete from folders where id = $1", [root]);
    assert.deepEqual(await rows("select id from folders"), []);
    await signIn(other);
    assert.deepEqual(await rows("select id from videos"), [{ id: video }]);
    assert.deepEqual(await rows("select name from storage.objects"), [{ name: other + "/" + video }]);
  });
});

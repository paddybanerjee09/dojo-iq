-- Each account creates its profile on first sign-in. No automatic profile or demo data.
create table public.profiles (
  id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 60),
  username text not null unique check (username ~ '^[a-z0-9_]{2,30}$'),
  avatar text check (avatar in ('/assets/preview-glove.svg', '/assets/preview-gi.svg')),
  bio text not null default '' check (length(bio) <= 280),
  martial_art text not null default '' check (length(martial_art) <= 60),
  additional_arts text[] not null default '{}' check (
    array_ndims(additional_arts) <= 1 and array_position(additional_arts, null) is null
    and length(array_to_string(additional_arts, ',')) <= 160
  ),
  experience text not null default '' check (experience in ('', 'Beginner', 'Intermediate', 'Advanced', 'Professional')),
  years smallint check (years between 0 and 100),
  gym text not null default '' check (length(gym) <= 80),
  stance text not null default '' check (length(stance) <= 50),
  preferences jsonb not null default '{}' check (jsonb_typeof(preferences) = 'object'),
  created_at timestamptz not null default now()
);

-- Including owner_id in each key also prevents cross-account references through foreign keys.
create table public.folders (
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  parent_id uuid,
  name text not null check (name = btrim(name) and length(name) between 1 and 100
    and name !~ '[\\/:*?"<>|[:cntrl:]]|[.]$'),
  primary key (owner_id, id),
  foreign key (owner_id, parent_id) references public.folders(owner_id, id) on delete cascade
);

create unique index folders_sibling_name on public.folders (owner_id, parent_id, lower(name)) nulls not distinct;

create table public.videos (
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  id uuid not null,
  name text not null check (name = btrim(name) and length(name) between 1 and 100
    and name !~ '[\\/:*?"<>|[:cntrl:]]|[.]$'),
  training_date date not null check (training_date between date '1900-01-01' and date '9999-12-31'),
  training_time time not null check (training_time < time '24:00' and extract(second from training_time) = 0),
  submitted_at timestamptz not null default now(),
  duration integer not null check (duration > 0),
  martial_art text not null check (length(btrim(martial_art)) between 1 and 80),
  training_type text not null check (length(btrim(training_type)) between 1 and 80),
  notes text not null default '' check (length(notes) <= 2000),
  tags text[] not null default '{}' check (
    array_ndims(tags) <= 1 and array_position(tags, null) is null
    and length(array_to_string(tags, ',')) <= 500
  ),
  folder_id uuid,
  primary key (owner_id, id),
  -- Prevent deleting a folder while any of its videos still need Storage cleanup.
  foreign key (owner_id, folder_id) references public.folders(owner_id, id)
);

create index videos_folder on public.videos (owner_id, folder_id);

create schema if not exists private;

-- AFTER sees the final tree even on a multi-row insert or move. Serialize moves per owner.
create function private.check_folder_ancestry() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.profiles where id = new.owner_id for no key update;
  if exists (
    with recursive ancestors(id) as (
      select new.parent_id
      union
      select f.parent_id from public.folders f
      join ancestors a on f.id = a.id
      where f.owner_id = new.owner_id and f.parent_id is not null
    )
    select 1 from ancestors where id = new.id
  ) then
    raise exception 'A folder cannot contain itself' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function private.check_folder_ancestry() from public, anon, authenticated;
create trigger check_folder_ancestry after insert or update of parent_id on public.folders
  for each row when (new.parent_id is not null) execute function private.check_folder_ancestry();

-- Supabase anonymous sign-ins also use the authenticated role. Exclude those sessions.
create function private.athlete_id() returns uuid
language sql stable security invoker set search_path = '' as $$
  select case when auth.jwt() ->> 'is_anonymous' = 'false' then auth.uid() end
$$;

revoke execute on function private.athlete_id() from public, anon;
grant execute on function private.athlete_id() to authenticated;

alter table public.profiles enable row level security;
alter table public.folders enable row level security;
alter table public.videos enable row level security;

-- Remove project-dependent default privileges, including TRUNCATE. Ownership, submission
-- instants and duration cannot be edited. Only the database writes creation timestamps.
revoke all on public.profiles, public.folders, public.videos from public, anon, authenticated;
grant select, insert (id, display_name, username, avatar, bio, martial_art, additional_arts,
    experience, years, gym, stance, preferences),
  update (display_name, username, avatar, bio, martial_art, additional_arts,
    experience, years, gym, stance, preferences) on public.profiles to authenticated;
grant select, insert, update (name, parent_id), delete on public.folders to authenticated;
grant select, insert (owner_id, id, name, training_date, training_time, duration, martial_art,
    training_type, notes, tags, folder_id),
  update (name, training_date, training_time, martial_art, training_type, notes, tags, folder_id),
  delete on public.videos to authenticated;

create policy "Manage own profile" on public.profiles for all to authenticated
  using (id = (select private.athlete_id()))
  with check (id = (select private.athlete_id()));

create policy "Manage own folders" on public.folders for all to authenticated
  using (owner_id = (select private.athlete_id()))
  with check (owner_id = (select private.athlete_id()));

-- Object paths are <account UUID>/<video UUID>, independent of editable names and folders.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('training-videos', 'training-videos', false, 52428800,
        array['video/mp4', 'video/quicktime', 'video/webm']);

-- Policies on storage.objects span every bucket. Restrictive policies keep older,
-- permissive grants from opening this bucket. FOR ALL applies USING to new rows too.
create policy "Block guest footage access" on storage.objects as restrictive for all to anon
  using (bucket_id <> 'training-videos');

create policy "Isolate athlete footage" on storage.objects as restrictive for all to authenticated
  using (
    bucket_id <> 'training-videos' or (
      owner_id = (select private.athlete_id()::text)
      and name ~ ('^' || owner_id || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$')
      and exists (select 1 from public.profiles where id = (select private.athlete_id()))
    )
  );

create policy "Prevent footage overwrites and path changes" on storage.objects
  as restrictive for update to authenticated
  using (bucket_id <> 'training-videos') with check (bucket_id <> 'training-videos');

create policy "Upload private training footage" on storage.objects for insert to authenticated
  with check (bucket_id = 'training-videos');

create policy "Read own training footage" on storage.objects for select to authenticated
  using (bucket_id = 'training-videos');

create policy "Remove own training footage" on storage.objects for delete to authenticated
  using (bucket_id = 'training-videos');

create policy "Read own videos" on public.videos for select to authenticated
  using (owner_id = (select private.athlete_id()));

create policy "Register own uploaded videos" on public.videos for insert to authenticated
  with check (
    owner_id = (select private.athlete_id())
    and exists (
      select 1 from storage.objects o where o.bucket_id = 'training-videos'
        and o.owner_id = videos.owner_id::text and o.name = videos.owner_id::text || '/' || videos.id::text
    )
  );

create policy "Edit own videos" on public.videos for update to authenticated
  using (owner_id = (select private.athlete_id()))
  with check (owner_id = (select private.athlete_id()));

-- Storage must remove the bytes first. Never delete rows directly from storage.objects.
create policy "Remove own videos after file deletion" on public.videos for delete to authenticated
  using (
    owner_id = (select private.athlete_id())
    and not exists (
      select 1 from storage.objects o where o.bucket_id = 'training-videos'
        and o.owner_id = videos.owner_id::text and o.name = videos.owner_id::text || '/' || videos.id::text
    )
  );

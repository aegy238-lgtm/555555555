-- =============================================================================
-- Supabase Schema for Project: rujxqwdeedpktdtqkapn
-- Run this script in your Supabase Dashboard -> SQL Editor.
-- Covers ALL app data: gifts, store, rooms, messages, live events, users,
-- inventories, transactions, agencies, agents, emotes, moments (social_posts),
-- CP Center (cp_bonds + cpConfig), staff, app settings, server state,
-- AND the public Storage bucket (app-media) for avatars & media files.
-- =============================================================================

create table if not exists public.gifts (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.store_items (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.room_backgrounds (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.room_emotes (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.room_messages (
  id text primary key,
  room_id text not null,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists idx_room_messages_room_created
  on public.room_messages (room_id, created_at_ms desc);

create table if not exists public.room_live_events (
  id text primary key,
  room_id text not null,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists idx_room_live_events_room_created
  on public.room_live_events (room_id, created_at_ms desc);

create table if not exists public.users (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_inventories (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id text primary key,
  user_id text not null default '',
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists idx_transactions_created
  on public.transactions (created_at_ms desc);
create index if not exists idx_transactions_user
  on public.transactions (user_id);

create table if not exists public.agencies (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.agents (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.social_posts (
  id text primary key,
  author_id text not null default '',
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists idx_social_posts_created
  on public.social_posts (created_at_ms desc);

create table if not exists public.cp_bonds (
  id text primary key,
  points bigint not null default 0,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists idx_cp_bonds_points
  on public.cp_bonds (points desc);

create table if not exists public.staff_members (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.server_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS) on all tables
alter table public.gifts enable row level security;
alter table public.store_items enable row level security;
alter table public.room_backgrounds enable row level security;
alter table public.room_emotes enable row level security;
alter table public.rooms enable row level security;
alter table public.room_messages enable row level security;
alter table public.room_live_events enable row level security;
alter table public.users enable row level security;
alter table public.user_inventories enable row level security;
alter table public.transactions enable row level security;
alter table public.agencies enable row level security;
alter table public.agents enable row level security;
alter table public.social_posts enable row level security;
alter table public.cp_bonds enable row level security;
alter table public.staff_members enable row level security;
alter table public.app_settings enable row level security;
alter table public.server_state enable row level security;

-- Helper: check if the current authenticated JWT email is in the app admin allowlist
-- (Express backend also writes safely using SUPABASE_SERVICE_ROLE_KEY which bypasses RLS)
create or replace function public.is_app_admin()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in (
    'aegy238@gmail.com',
    'hhsiggidfhkgogfc@gmail.com',
    'dbehswvxdsbsn@gmail.com'
  );
$$;

-- Public read access for catalogs, rooms, moments, CP leaderboard, and public settings
-- (server_state & user_inventories stay restricted)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'gifts', 'store_items', 'room_backgrounds', 'room_emotes',
    'rooms', 'room_messages', 'room_live_events',
    'users', 'agencies', 'agents', 'social_posts', 'cp_bonds',
    'staff_members', 'app_settings'
  ] loop
    execute format('drop policy if exists "public_read_%s" on public.%I;', tbl, tbl);
    execute format(
      'create policy "public_read_%s" on public.%I for select using (true);',
      tbl, tbl
    );
  end loop;
end $$;

-- Admin write policies for catalog & configuration tables (server_state is service-role only)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'gifts', 'store_items', 'room_backgrounds', 'room_emotes',
    'agencies', 'agents', 'staff_members', 'app_settings'
  ] loop
    execute format('drop policy if exists "admin_write_%s" on public.%I;', tbl, tbl);
    execute format(
      'create policy "admin_write_%s" on public.%I for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());',
      tbl, tbl
    );
  end loop;
end $$;

-- Authenticated user policies
drop policy if exists "auth_write_rooms" on public.rooms;
create policy "auth_write_rooms" on public.rooms
  for all to authenticated using (true) with check (true);

drop policy if exists "auth_write_room_messages" on public.room_messages;
create policy "auth_write_room_messages" on public.room_messages
  for insert to authenticated with check (true);

drop policy if exists "auth_write_room_live_events" on public.room_live_events;
create policy "auth_write_room_live_events" on public.room_live_events
  for insert to authenticated with check (true);

drop policy if exists "auth_write_social_posts" on public.social_posts;
create policy "auth_write_social_posts" on public.social_posts
  for insert to authenticated with check (true);

drop policy if exists "auth_update_social_posts" on public.social_posts;
create policy "auth_update_social_posts" on public.social_posts
  for update to authenticated using (true) with check (true);

drop policy if exists "own_delete_social_posts" on public.social_posts;
create policy "own_delete_social_posts" on public.social_posts
  for delete to authenticated using (auth.uid()::text = author_id or public.is_app_admin());

drop policy if exists "auth_write_cp_bonds" on public.cp_bonds;
create policy "auth_write_cp_bonds" on public.cp_bonds
  for all to authenticated using (true) with check (true);

drop policy if exists "own_write_users" on public.users;
create policy "own_write_users" on public.users
  for all to authenticated
  using (auth.uid()::text = id or public.is_app_admin())
  with check (auth.uid()::text = id or public.is_app_admin());

drop policy if exists "own_read_write_inventory" on public.user_inventories;
create policy "own_read_write_inventory" on public.user_inventories
  for all to authenticated
  using (auth.uid()::text = id or public.is_app_admin())
  with check (auth.uid()::text = id or public.is_app_admin());

drop policy if exists "auth_read_own_transactions" on public.transactions;
create policy "auth_read_own_transactions" on public.transactions
  for select to authenticated using (auth.uid()::text = user_id or public.is_app_admin());

drop policy if exists "auth_insert_own_transactions" on public.transactions;
create policy "auth_insert_own_transactions" on public.transactions
  for insert to authenticated with check (auth.uid()::text = user_id or public.is_app_admin());

-- =============================================================================
-- Supabase Storage Bucket: app-media (avatars, moments images, gifts, emotes)
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'app-media',
  'app-media',
  true,
  15728640,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'image/avif',
    'video/mp4', 'video/webm', 'video/quicktime',
    'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac',
    'application/octet-stream', 'application/x-svga'
  ]
)
on conflict (id) do update set
  public = true,
  file_size_limit = 15728640;

drop policy if exists "public_read_app_media" on storage.objects;
create policy "public_read_app_media" on storage.objects
  for select using (bucket_id = 'app-media');

drop policy if exists "auth_upload_app_media" on storage.objects;
create policy "auth_upload_app_media" on storage.objects
  for insert to authenticated with check (bucket_id = 'app-media');

drop policy if exists "auth_update_app_media" on storage.objects;
create policy "auth_update_app_media" on storage.objects
  for update to authenticated using (bucket_id = 'app-media');

drop policy if exists "admin_delete_app_media" on storage.objects;
create policy "admin_delete_app_media" on storage.objects
  for delete to authenticated using (bucket_id = 'app-media' and public.is_app_admin());

-- Enable Supabase Realtime replication
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'gifts', 'store_items', 'room_backgrounds', 'room_emotes',
    'rooms', 'room_messages', 'room_live_events',
    'users', 'user_inventories', 'transactions',
    'agencies', 'agents', 'social_posts', 'cp_bonds',
    'staff_members', 'app_settings'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I;', tbl);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

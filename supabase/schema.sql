-- =============================================================================
-- Supabase Schema for Project: rujxqwdeedpktdtqkapn
-- Run this script in your Supabase Dashboard -> SQL Editor.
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

create table if not exists public.app_settings (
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
alter table public.app_settings enable row level security;

-- Public read access for catalogs, rooms, and public settings
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'gifts', 'store_items', 'room_backgrounds', 'room_emotes',
    'rooms', 'room_messages', 'room_live_events',
    'users', 'agencies', 'agents', 'app_settings'
  ] loop
    execute format('drop policy if exists "public_read_%s" on public.%I;', tbl, tbl);
    execute format(
      'create policy "public_read_%s" on public.%I for select using (true);',
      tbl, tbl
    );
  end loop;
end $$;

-- Authenticated user policies (tighten admin-only tables with your admin UID/role claims as needed)
drop policy if exists "auth_write_rooms" on public.rooms;
create policy "auth_write_rooms" on public.rooms
  for all to authenticated using (true) with check (true);

drop policy if exists "auth_write_room_messages" on public.room_messages;
create policy "auth_write_room_messages" on public.room_messages
  for insert to authenticated with check (true);

drop policy if exists "auth_write_room_live_events" on public.room_live_events;
create policy "auth_write_room_live_events" on public.room_live_events
  for insert to authenticated with check (true);

drop policy if exists "own_write_users" on public.users;
create policy "own_write_users" on public.users
  for all to authenticated
  using (auth.uid()::text = id)
  with check (auth.uid()::text = id);

drop policy if exists "own_read_write_inventory" on public.user_inventories;
create policy "own_read_write_inventory" on public.user_inventories
  for all to authenticated
  using (auth.uid()::text = id)
  with check (auth.uid()::text = id);

drop policy if exists "auth_read_own_transactions" on public.transactions;
create policy "auth_read_own_transactions" on public.transactions
  for select to authenticated using (auth.uid()::text = user_id);

drop policy if exists "auth_insert_own_transactions" on public.transactions;
create policy "auth_insert_own_transactions" on public.transactions
  for insert to authenticated with check (auth.uid()::text = user_id);

-- Admin writes to catalogs/settings are performed via the Express backend using SUPABASE_SERVICE_ROLE_KEY
-- (which bypasses RLS safely on the server side only) OR by authenticated Supabase admins if you add a role policy.

-- Enable Supabase Realtime replication
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'gifts', 'store_items', 'room_backgrounds', 'room_emotes',
    'rooms', 'room_messages', 'room_live_events',
    'users', 'user_inventories', 'transactions',
    'agencies', 'agents', 'app_settings'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I;', tbl);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

-- Forge optional cloud sync.
-- One row per record; the record itself is stored as JSON so the client schema
-- (validated with Zod on every pull) can evolve without database migrations.
-- Progress photos are never synced.

create table if not exists public.forge_records (
  user_id     uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  table_name  text   not null check (table_name in (
                'settings', 'exercises', 'favouriteLists', 'routines', 'programs', 'sessions', 'setLogs',
                'bodyMetrics', 'hyroxSims', 'achievements', 'chatThreads', 'chatMessages')),
  id          text   not null,
  data        jsonb  not null,
  updated_at  bigint not null,
  deleted_at  bigint,
  primary key (user_id, table_name, id)
);

create index if not exists forge_records_pull_idx on public.forge_records (user_id, updated_at);

-- Row Level Security: every user can only ever see and change their own rows.
alter table public.forge_records enable row level security;

drop policy if exists "Own rows: select" on public.forge_records;
create policy "Own rows: select" on public.forge_records
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Own rows: insert" on public.forge_records;
create policy "Own rows: insert" on public.forge_records
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "Own rows: update" on public.forge_records;
create policy "Own rows: update" on public.forge_records
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Own rows: delete" on public.forge_records;
create policy "Own rows: delete" on public.forge_records
  for delete to authenticated using (user_id = (select auth.uid()));

-- Anonymous visitors get nothing.
revoke all on public.forge_records from anon;
grant select, insert, update, delete on public.forge_records to authenticated;

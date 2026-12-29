-- Run once in the Supabase SQL editor. Only the backend can change state.
create table if not exists public.workspaces (
    owner uuid primary key references auth.users(id) on delete cascade,
    version bigint not null check (version >= 1),
    body jsonb not null
);
alter table public.workspaces enable row level security;
revoke all on public.workspaces from public, anon, authenticated;
grant select, insert, update on public.workspaces to service_role;

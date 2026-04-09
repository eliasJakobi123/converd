create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  page_url text,
  message_count int not null default 0,
  started_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create index if not exists idx_conversations_owner on public.conversations (owner_id);
create index if not exists idx_conversations_owner_started on public.conversations (owner_id, started_at desc);
create unique index if not exists idx_conversations_session on public.conversations (owner_id, session_id);

alter table public.conversations enable row level security;

drop policy if exists "Owner can read own conversations" on public.conversations;
create policy "Owner can read own conversations"
on public.conversations
for select
to authenticated
using (auth.uid() = owner_id);

drop policy if exists "Service role can insert conversations" on public.conversations;
create policy "Service role can insert conversations"
on public.conversations
for insert
to service_role
with check (true);

drop policy if exists "Service role can update conversations" on public.conversations;
create policy "Service role can update conversations"
on public.conversations
for update
to service_role
using (true)
with check (true);

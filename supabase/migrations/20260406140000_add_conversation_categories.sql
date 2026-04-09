alter table public.conversations
  add column if not exists question_categories jsonb not null default '[]'::jsonb,
  add column if not exists objection_categories jsonb not null default '[]'::jsonb;

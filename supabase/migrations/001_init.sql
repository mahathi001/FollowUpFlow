-- FollowUpFlow schema. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: uses IF NOT EXISTS / OR REPLACE / DROP ... IF EXISTS.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- followups: one row per "contact this customer about X at time Y"
-- ---------------------------------------------------------------------------
create table if not exists public.followups (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  customer_name text not null check (char_length(customer_name) between 1 and 120),
  company       text check (char_length(company) <= 120),
  contact_email text check (char_length(contact_email) <= 254),
  contact_phone text check (char_length(contact_phone) <= 40),
  title         text not null check (char_length(title) between 1 and 200),
  notes         text check (char_length(notes) <= 5000),
  channel       text not null default 'other'   check (channel  in ('call', 'email', 'meeting', 'whatsapp', 'other')),
  priority      text not null default 'medium'  check (priority in ('low', 'medium', 'high')),
  status        text not null default 'pending' check (status   in ('pending', 'completed', 'cancelled')),
  due_at        timestamptz not null,
  completed_at  timestamptz,
  source        text not null default 'web'     check (source   in ('web', 'claude')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Every dashboard query filters by user, usually by status, and sorts by due date.
create index if not exists followups_user_status_due_idx
  on public.followups (user_id, status, due_at);

-- Keep updated_at and completed_at correct no matter who writes the row.
create or replace function public.followups_before_write()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if new.status = 'completed' then
    if tg_op = 'INSERT' or old.status is distinct from 'completed' then
      new.completed_at := now();
    end if;
  else
    new.completed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists followups_before_write on public.followups;
create trigger followups_before_write
  before insert or update on public.followups
  for each row execute function public.followups_before_write();

-- Row Level Security: defence in depth. The API server already scopes every
-- query by user_id; these policies also protect direct access with a user JWT.
alter table public.followups enable row level security;

drop policy if exists "own followups" on public.followups;
create policy "own followups" on public.followups
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- api_keys: one personal key per user, used by Claude over MCP.
-- Only the SHA-256 hash is stored; the raw key is shown to the user once.
-- ---------------------------------------------------------------------------
create table if not exists public.api_keys (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  key_hash     text not null unique,
  key_prefix   text not null,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);

-- RLS on with no policies: only the server (secret key) can touch this table.
alter table public.api_keys enable row level security;

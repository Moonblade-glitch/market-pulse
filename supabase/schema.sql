-- Market Pulse 5.0 – Supabase user accounts and private workspaces.
-- Run once in Supabase SQL Editor for a new Market Pulse project.
-- Never expose the Supabase service_role key in the browser.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_market_pulse_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'display_name', ''), 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_market_pulse_auth_user_created on auth.users;
create trigger on_market_pulse_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_market_pulse_user();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

drop policy if exists "Users can update their own display name" on public.profiles;
create policy "Users can update their own display name"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create table if not exists public.user_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  portfolio jsonb not null default '[]'::jsonb check (jsonb_typeof(portfolio) = 'array'),
  strategy_trades jsonb not null default '[]'::jsonb check (jsonb_typeof(strategy_trades) = 'array'),
  strategy_wiki jsonb not null default '[]'::jsonb check (jsonb_typeof(strategy_wiki) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_workspaces enable row level security;
revoke all on public.user_workspaces from anon, authenticated;
grant select, insert, update, delete on public.user_workspaces to authenticated;

drop policy if exists "Users can read their own workspace" on public.user_workspaces;
create policy "Users can read their own workspace"
on public.user_workspaces for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Users can create their own workspace" on public.user_workspaces;
create policy "Users can create their own workspace"
on public.user_workspaces for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "Users can update their own workspace" on public.user_workspaces;
create policy "Users can update their own workspace"
on public.user_workspaces for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users can delete their own workspace" on public.user_workspaces;
create policy "Users can delete their own workspace"
on public.user_workspaces for delete to authenticated
using (user_id = (select auth.uid()));

-- Optional: after creating and confirming your own account, promote it to admin.
-- Replace the email and run this manually in the Supabase SQL Editor:
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where lower(email) = lower('DEINE-EMAIL@BEISPIEL.DE'));

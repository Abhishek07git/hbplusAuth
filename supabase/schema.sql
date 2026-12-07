
-- 1. Profiles table (one row per user, holds the role) -----------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null unique,
  full_name     text,
  avatar_url    text,
  role          text not null default 'user' check (role in ('admin', 'user')),
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

alter table public.profiles enable row level security;

-- Helper used by policies (security definer avoids recursive RLS checks)
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Users can read their own row; admins can read and update everyone.
-- There is NO update policy for normal users, so nobody can promote themselves.
create policy "Read own profile"   on public.profiles for select using (auth.uid() = id);
create policy "Admins read all"    on public.profiles for select using (public.is_admin());
create policy "Admins update all"  on public.profiles for update using (public.is_admin()) with check (public.is_admin());

-- 2. Server-side domain enforcement ------------------------------------------
-- This is the real gate: a non-hbplus.fit account can never be created,
-- even if someone bypasses the React code.
create or replace function public.enforce_allowed_domain()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(split_part(coalesce(new.email, ''), '@', 2)) <> 'hbplus.fit' then
    raise exception 'Access restricted. Please login using your official domain email.';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_allowed_domain on auth.users;
create trigger enforce_allowed_domain
  before insert on auth.users
  for each row execute function public.enforce_allowed_domain();

-- 3. Auto-create a profile for every new user --------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Last-login stamp (users can't update the table directly, so use an RPC) --
create or replace function public.touch_last_login()
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles set last_login_at = now() where id = auth.uid();
$$;

-- 5. Backfill users that signed in before this script (allowed domain only) --
insert into public.profiles (id, email, full_name, avatar_url)
select id, email,
       coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name'),
       raw_user_meta_data ->> 'avatar_url'
from auth.users
where lower(split_part(email, '@', 2)) = 'hbplus.fit'
on conflict (id) do nothing;


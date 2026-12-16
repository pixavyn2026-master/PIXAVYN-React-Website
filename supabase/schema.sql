-- PIXAVYN Studio backend. Run this whole file in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'client' check (role in ('client','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create table if not exists public.project_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.profiles(id) on delete set null,
  name text not null,
  email text not null,
  phone text not null,
  type text not null,
  preferred_date date,
  details text not null default '',
  status text not null default 'Pending' check (status in ('Pending','Accepted','Rejected','In Progress','Completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_requests_client_id_idx on public.project_requests(client_id);
create index if not exists project_requests_created_at_idx on public.project_requests(created_at desc);

create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Photography',
  kind text not null check (kind in ('photo','video')),
  description text not null default '',
  status text not null default 'Published',
  media_path text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  photo_url text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.studio_settings (
  id integer primary key check (id = 1),
  phone text not null default '',
  email text not null default '',
  instagram text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.studio_settings(id, phone, email, instagram)
values (1, '+91 XXXXX XXXXX', 'hello@pixavyn.com', 'https://instagram.com/')
on conflict (id) do nothing;

create table if not exists public.site_metrics (
  id integer primary key check (id = 1),
  visitor_count bigint not null default 0
);
insert into public.site_metrics(id, visitor_count) values (1,0) on conflict (id) do nothing;
create or replace function public.increment_visitor_count()
returns bigint language plpgsql security definer set search_path = '' as $$
declare total bigint;
begin
  update public.site_metrics set visitor_count = visitor_count + 1 where id = 1 returning visitor_count into total;
  return total;
end;
$$;
revoke all on function public.increment_visitor_count() from public;
grant execute on function public.increment_visitor_count() to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.project_requests enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.team_members enable row level security;
alter table public.studio_settings enable row level security;
alter table public.site_metrics enable row level security;

-- Profiles: users can read/update their own non-role fields; only admins can read all.
drop policy if exists "profile read own or admin" on public.profiles;
create policy "profile read own or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profile update own name" on public.profiles;
create policy "profile update own name" on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- Requests: visitors may submit enquiries; clients see only their own; admins manage all.
drop policy if exists "public can submit request" on public.project_requests;
create policy "public can submit request" on public.project_requests for insert to anon, authenticated with check ((client_id is null or client_id = auth.uid()) and status = 'Pending');
drop policy if exists "client read own or admin" on public.project_requests;
create policy "client read own or admin" on public.project_requests for select to authenticated using (client_id = auth.uid() or (client_id is null and lower(email) = lower(auth.jwt() ->> 'email')) or public.is_admin());
drop policy if exists "admin update requests" on public.project_requests;
create policy "admin update requests" on public.project_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin delete requests" on public.project_requests;
create policy "admin delete requests" on public.project_requests for delete to authenticated using (public.is_admin());

-- Portfolio is public read; writes are admin-only.
drop policy if exists "published portfolio public read" on public.portfolio_projects;
create policy "published portfolio public read" on public.portfolio_projects for select to anon, authenticated using (status = 'Published' or public.is_admin());
drop policy if exists "admin insert portfolio" on public.portfolio_projects;
create policy "admin insert portfolio" on public.portfolio_projects for insert to authenticated with check (public.is_admin());
drop policy if exists "admin update portfolio" on public.portfolio_projects;
create policy "admin update portfolio" on public.portfolio_projects for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin delete portfolio" on public.portfolio_projects;
create policy "admin delete portfolio" on public.portfolio_projects for delete to authenticated using (public.is_admin());

-- Team and studio contact details are public read, admin write.
drop policy if exists "team public read" on public.team_members;
create policy "team public read" on public.team_members for select to anon, authenticated using (true);
drop policy if exists "team admin insert" on public.team_members;
create policy "team admin insert" on public.team_members for insert to authenticated with check (public.is_admin());
drop policy if exists "team admin update" on public.team_members;
create policy "team admin update" on public.team_members for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "team admin delete" on public.team_members;
create policy "team admin delete" on public.team_members for delete to authenticated using (public.is_admin());
drop policy if exists "settings public read" on public.studio_settings;
create policy "settings public read" on public.studio_settings for select to anon, authenticated using (true);
drop policy if exists "settings admin write" on public.studio_settings;
create policy "settings admin write" on public.studio_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Metrics are read through the increment RPC only; direct table access is denied.
revoke all on public.site_metrics from anon, authenticated;

-- Supabase Storage bucket. Files are public for portfolio playback; only admins can upload/delete.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-media','portfolio-media',true,524288000,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/x-m4v'])
on conflict (id) do update set public = true, file_size_limit = 524288000;
drop policy if exists "portfolio media public read" on storage.objects;
create policy "portfolio media public read" on storage.objects for select to anon, authenticated using (bucket_id = 'portfolio-media');
drop policy if exists "admin upload portfolio media" on storage.objects;
create policy "admin upload portfolio media" on storage.objects for insert to authenticated with check (bucket_id = 'portfolio-media' and public.is_admin());
drop policy if exists "admin delete portfolio media" on storage.objects;
create policy "admin delete portfolio media" on storage.objects for delete to authenticated using (bucket_id = 'portfolio-media' and public.is_admin());
drop policy if exists "admin update portfolio media" on storage.objects;
create policy "admin update portfolio media" on storage.objects for update to authenticated using (bucket_id = 'portfolio-media' and public.is_admin()) with check (bucket_id = 'portfolio-media' and public.is_admin());

-- Enable realtime change notifications for request status and portfolio updates.
do $$ begin
  alter publication supabase_realtime add table public.project_requests;
exception when duplicate_object then null; when others then
  if sqlerrm not like '%already member%' then raise; end if;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.portfolio_projects;
exception when duplicate_object then null; when others then
  if sqlerrm not like '%already member%' then raise; end if;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.team_members;
exception when duplicate_object then null; when others then
  if sqlerrm not like '%already member%' then raise; end if;
end $$;

-- IMPORTANT: after creating your account, promote your account to admin manually:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL');

-- Prevent users from changing their own role through the Data API.
revoke update on public.profiles from authenticated;
grant update (full_name, updated_at) on public.profiles to authenticated;

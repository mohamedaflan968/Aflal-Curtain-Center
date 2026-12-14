-- Aflal Curtain Center: project gallery schema and policies.
-- Run in the Supabase SQL Editor. This script is safe to re-run.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'Other',
  image_url text not null,
  image_path text not null,
  completed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_published boolean not null default false
);

alter table public.projects add column if not exists image_path text not null default '';
alter table public.projects add column if not exists completed_at date;
alter table public.projects add column if not exists updated_at timestamptz not null default now();
alter table public.projects add column if not exists is_published boolean not null default false;

create or replace function public.set_project_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_updated_at on public.projects;
create trigger projects_updated_at
before update on public.projects
for each row execute function public.set_project_updated_at();

alter table public.projects enable row level security;
alter table public.admin_users enable row level security;

drop policy if exists "Admins can read their own access row" on public.admin_users;
create policy "Admins can read their own access row"
on public.admin_users for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Visitors can read published projects and admins can read all" on public.projects;
create policy "Visitors can read published projects and admins can read all"
on public.projects for select to anon, authenticated
using (
  is_published = true or exists (
    select 1 from public.admin_users a where a.user_id = (select auth.uid())
  )
);

drop policy if exists "Admins can add projects" on public.projects;
create policy "Admins can add projects"
on public.projects for insert to authenticated
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

drop policy if exists "Admins can update projects" on public.projects;
create policy "Admins can update projects"
on public.projects for update to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

drop policy if exists "Admins can delete projects" on public.projects;
create policy "Admins can delete projects"
on public.projects for delete to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

grant usage on schema public to anon, authenticated;
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;
-- The projects RLS policy checks admin_users even for anonymous visitors.
-- This SQL grant enables that check; RLS still returns no admin rows to anon.
grant select on public.admin_users to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-images',
  'project-images',
  true,
  10485760,
  array['image/jpeg','image/png','image/webp','image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view project images" on storage.objects;
create policy "Public can view project images"
on storage.objects for select to anon, authenticated
using (bucket_id = 'project-images');

drop policy if exists "Admins can upload project images" on storage.objects;
create policy "Admins can upload project images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'project-images' and exists (
    select 1 from public.admin_users a where a.user_id = (select auth.uid())
  )
);

drop policy if exists "Admins can update project images" on storage.objects;
create policy "Admins can update project images"
on storage.objects for update to authenticated
using (
  bucket_id = 'project-images' and exists (
    select 1 from public.admin_users a where a.user_id = (select auth.uid())
  )
)
with check (
  bucket_id = 'project-images' and exists (
    select 1 from public.admin_users a where a.user_id = (select auth.uid())
  )
);

drop policy if exists "Admins can delete project images" on storage.objects;
create policy "Admins can delete project images"
on storage.objects for delete to authenticated
using (
  bucket_id = 'project-images' and exists (
    select 1 from public.admin_users a where a.user_id = (select auth.uid())
  )
);

-- Create the initial admin user in Supabase Auth, then grant access using the
-- auth.users id. Run this separately after replacing the email:
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'admin@example.com'
-- on conflict (user_id) do nothing;

-- Minimal Supabase interfaces for testing the migration on disposable PostgreSQL.
create role anon;
create role authenticated;
create schema auth;
create schema storage;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table storage.buckets (
  id text primary key, name text not null, public boolean not null, file_size_limit bigint
);
create table storage.objects (
  bucket_id text references storage.buckets(id),
  name text,
  owner uuid,
  primary key (bucket_id, name)
);
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;
alter table storage.objects enable row level security;
grant usage on schema auth, storage to anon, authenticated;
grant select, insert, delete on storage.objects to authenticated;

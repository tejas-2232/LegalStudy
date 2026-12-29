-- One online library per authenticated account. Storage is private and immutable.
create table public.lawloop_libraries (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  generation integer not null default 1 check (generation > 0),
  source_device uuid,
  verified_device uuid,
  verified_at timestamptz
);

create table public.lawloop_records (
  owner_id uuid not null references public.lawloop_libraries(owner_id) on delete cascade,
  kind text not null check (kind in ('subject', 'document', 'position', 'note', 'card', 'review')),
  record_id text not null check (record_id ~ '^[a-zA-Z0-9_-]{1,100}$'),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 1048576),
  object_path text,
  revision integer not null default 1 check (revision > 0),
  primary key (owner_id, kind, record_id),
  check (payload->'row'->>'id' is not distinct from record_id),
  check (payload->>'kind' is not distinct from kind),
  check (object_path is null or (
    kind in ('document', 'note') and
    object_path ~ ('^' || owner_id::text || '/' || kind || '/' || record_id || '/[0-9a-f]{64}$')
  )),
  check (kind <> 'note' or object_path is not null),
  check (kind <> 'document' or (payload->'row'->>'kind' in ('PDF', 'Text') and object_path is not null) is true)
);

alter table public.lawloop_libraries enable row level security;
alter table public.lawloop_records enable row level security;
revoke all on public.lawloop_libraries, public.lawloop_records from public, anon, authenticated;
grant select on public.lawloop_libraries, public.lawloop_records to authenticated;

create policy "read own library" on public.lawloop_libraries
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "read own study records" on public.lawloop_records
  for select to authenticated using (owner_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit)
values ('lawloop-library', 'lawloop-library', false, 52428800);

create policy "read own study files" on storage.objects
  for select to authenticated using (
    bucket_id = 'lawloop-library' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "upload own study files" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'lawloop-library'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/(document|note)/[a-zA-Z0-9_-]{1,100}/[0-9a-f]{64}$'
  );

create policy "remove own unused study files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'lawloop-library'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1 from public.lawloop_records r
      where r.owner_id = (select auth.uid()) and r.object_path = storage.objects.name
    )
  );

create function public.lawloop_read_library(expected_owner uuid) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'generation', l.generation,
    'sourceDevice', l.source_device,
    'verifiedAt', l.verified_at,
    'records', coalesce((
      select jsonb_agg(jsonb_build_object('entry', r.payload, 'path', r.object_path) order by r.kind, r.record_id)
      from public.lawloop_records r where r.owner_id = l.owner_id
    ), '[]'::jsonb)
  )
  from public.lawloop_libraries l
  where l.owner_id = auth.uid() and l.owner_id = expected_owner;
$$;

-- A generation covers a complete set of edits. Row locks prevent two devices
-- from both committing changes against the same generation.
create function public.lawloop_write_library(
  expected_owner uuid, base_generation integer, changes jsonb, removals jsonb, migration_device uuid default null
) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  owner uuid := auth.uid();
  next_generation integer;
begin
  if owner is null or owner is distinct from expected_owner then
    raise exception 'Account changed' using errcode = '42501';
  end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_typeof(removals) is distinct from 'array'
      or jsonb_array_length(changes) > 10000 or jsonb_array_length(removals) > 10000 then
    raise exception 'Invalid library changes' using errcode = '22023';
  end if;
  if base_generation = 0 then
    insert into public.lawloop_libraries (owner_id, source_device)
    values (owner, migration_device) on conflict do nothing returning generation into next_generation;
  else
    update public.lawloop_libraries l set
      generation = l.generation + 1, source_device = coalesce(l.source_device, migration_device)
    where l.owner_id = owner and l.generation = base_generation
    and (migration_device is null or (
      l.source_device is null and not exists (
        select 1 from public.lawloop_records r where r.owner_id = owner
      )
    ))
    returning generation into next_generation;
  end if;
  if next_generation is null then
    raise exception 'Library changed on another device' using errcode = '40001';
  end if;

  if exists (
    select 1 from jsonb_array_elements(changes) c
    where c->>'path' is not null and not exists (
      select 1 from storage.objects o where o.bucket_id = 'lawloop-library'
      and o.name = c->>'path' and split_part(o.name, '/', 1) = owner::text
    )
  ) then raise exception 'Study file is missing' using errcode = '22023'; end if;

  delete from public.lawloop_records r using jsonb_array_elements(removals) d
    where r.owner_id = owner and r.kind = d->>'kind' and r.record_id = d->>'id';

  insert into public.lawloop_records (owner_id, kind, record_id, payload, object_path)
  select owner, c->'entry'->>'kind', c->'entry'->'row'->>'id', c->'entry', c->>'path'
  from jsonb_array_elements(changes) c
  on conflict (owner_id, kind, record_id) do update set
    payload = excluded.payload, object_path = excluded.object_path,
    revision = lawloop_records.revision + 1;

  return next_generation;
end;
$$;

create function public.lawloop_verify_library(
  expected_owner uuid, expected_generation integer, verifier uuid
) returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare verified timestamptz;
begin
  if auth.uid() is null or auth.uid() is distinct from expected_owner then
    raise exception 'Account changed' using errcode = '42501';
  end if;
  update public.lawloop_libraries l set verified_device = verifier, verified_at = now()
    where l.owner_id = expected_owner and l.generation = expected_generation
    and l.source_device is not null and verifier <> l.source_device
    returning verified_at into verified;
  if verified is null then
    raise exception 'Verify from a different browser on the current library version' using errcode = '22023';
  end if;
  return verified;
end;
$$;

revoke execute on function public.lawloop_read_library(uuid) from public, anon;
revoke execute on function public.lawloop_write_library(uuid, integer, jsonb, jsonb, uuid) from public, anon;
revoke execute on function public.lawloop_verify_library(uuid, integer, uuid) from public, anon;
grant execute on function public.lawloop_read_library(uuid) to authenticated;
grant execute on function public.lawloop_write_library(uuid, integer, jsonb, jsonb, uuid) to authenticated;
grant execute on function public.lawloop_verify_library(uuid, integer, uuid) to authenticated;

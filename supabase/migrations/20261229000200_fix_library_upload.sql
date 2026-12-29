-- Supabase Storage has an owner column. Use a distinct name for the account variable.
create or replace function public.lawloop_write_library(
  expected_owner uuid, base_generation integer, changes jsonb, removals jsonb, migration_device uuid default null
) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  library_owner uuid := auth.uid();
  next_generation integer;
begin
  if library_owner is null or library_owner is distinct from expected_owner then
    raise exception 'Account changed' using errcode = '42501';
  end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_typeof(removals) is distinct from 'array'
      or jsonb_array_length(changes) > 10000 or jsonb_array_length(removals) > 10000 then
    raise exception 'Invalid library changes' using errcode = '22023';
  end if;
  if base_generation = 0 then
    insert into public.lawloop_libraries (owner_id, source_device)
    values (library_owner, migration_device) on conflict do nothing returning generation into next_generation;
  else
    update public.lawloop_libraries l set
      generation = l.generation + 1, source_device = coalesce(l.source_device, migration_device)
    where l.owner_id = library_owner and l.generation = base_generation
    and (migration_device is null or (
      l.source_device is null and not exists (
        select 1 from public.lawloop_records r where r.owner_id = library_owner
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
      and o.name = c->>'path' and split_part(o.name, '/', 1) = library_owner::text
    )
  ) then raise exception 'Study file is missing' using errcode = '22023'; end if;

  delete from public.lawloop_records r using jsonb_array_elements(removals) d
    where r.owner_id = library_owner and r.kind = d->>'kind' and r.record_id = d->>'id';

  insert into public.lawloop_records (owner_id, kind, record_id, payload, object_path)
  select library_owner, c->'entry'->>'kind', c->'entry'->'row'->>'id', c->'entry', c->>'path'
  from jsonb_array_elements(changes) c
  on conflict (owner_id, kind, record_id) do update set
    payload = excluded.payload, object_path = excluded.object_path,
    revision = lawloop_records.revision + 1;

  return next_generation;
end;
$$;

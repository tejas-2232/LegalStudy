-- Synthetic accounts and files only. Run as database owner against a disposable database.
begin;
insert into auth.users (id) values
  ('10000000-0000-0000-0000-000000000001'), ('20000000-0000-0000-0000-000000000002');

set local role anon;
do $$
begin
  perform public.lawloop_read_library('10000000-0000-0000-0000-000000000001');
  raise exception 'Anonymous read was accepted';
exception when insufficient_privilege then null;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
do $$
declare
  owner uuid := auth.uid();
  phone uuid := '30000000-0000-0000-0000-000000000003';
  laptop uuid := '40000000-0000-0000-0000-000000000004';
  path text := owner::text || '/document/reading/' || repeat('a', 64);
  changes jsonb := jsonb_build_array(jsonb_build_object(
    'entry', '{"kind":"document","row":{"id":"reading","kind":"PDF"}}'::jsonb, 'path', path
  ));
begin
  if public.lawloop_write_library(owner, 0, '[]', '[]') <> 1 then
    raise exception 'Expected empty library creation';
  end if;
  begin
    perform public.lawloop_write_library(owner, 1, changes, '[]', phone);
    raise exception 'Missing upload was accepted';
  exception when invalid_parameter_value then null;
  end;
  insert into storage.objects (bucket_id, name) values ('lawloop-library', path);
  if public.lawloop_write_library(owner, 1, changes, '[]', phone) <> 2 then
    raise exception 'Expected transfer into empty library';
  end if;
  begin
    perform public.lawloop_write_library(owner, 2, changes, '[]', phone);
    raise exception 'Duplicate transfer was accepted';
  exception when serialization_failure then null;
  end;
  begin
    perform public.lawloop_write_library(owner, 1, '[]', '[]');
    raise exception 'Stale write was accepted';
  exception when serialization_failure then null;
  end;
  begin
    perform public.lawloop_verify_library(owner, 2, phone);
    raise exception 'Source browser was allowed to verify the transfer';
  exception when invalid_parameter_value then null;
  end;
  perform public.lawloop_verify_library(owner, 2, laptop);
  if (public.lawloop_read_library(owner)->>'verifiedAt') is null then
    raise exception 'Verification was not recorded';
  end if;
  delete from storage.objects where name = path;
  if found then raise exception 'Referenced file was deleted'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000002', true);
do $$
declare
  other uuid := '10000000-0000-0000-0000-000000000001';
begin
  if public.lawloop_read_library(other) is not null
     or exists (select from public.lawloop_records)
     or exists (select from storage.objects)
  then raise exception 'Study data leaked across accounts'; end if;
  begin
    perform public.lawloop_write_library(other, 2, '[]', '[]');
    raise exception 'Cross-account mutation was accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('lawloop-library', other::text || '/note/example/' || repeat('b', 64));
    raise exception 'Cross-account upload was accepted';
  exception when insufficient_privilege then null;
  end;
  delete from storage.objects;
  if found then raise exception 'Cross-account delete was accepted'; end if;
  begin
    update public.lawloop_records set revision = 7;
    raise exception 'Direct write bypassed library generation';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
do $$
begin
  perform public.lawloop_write_library(auth.uid(), 2, '[]', '[{"kind":"document","id":"reading"}]');
  delete from storage.objects where bucket_id = 'lawloop-library';
  if not found then raise exception 'Unreferenced file could not be deleted'; end if;
end;
$$;
rollback;

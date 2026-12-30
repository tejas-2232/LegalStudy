-- Run after the production migration on a disposable PostgreSQL database.
begin;

set local role anon;
do $$
begin
  perform * from public.lawloop_search_contract_act('71');
  raise exception 'Anonymous search was accepted';
exception when insufficient_privilege then null;
end;
$$;

set local role authenticated;
do $$
begin
  perform * from public.lawloop_search_contract_act('71');
  raise exception 'Search without an authenticated identity was accepted';
exception when insufficient_privilege then null;
end;
$$;

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
do $$
declare
  v_result record;
  v_query record;
begin
  select * into strict v_result from public.lawloop_search_contract_act(' Section 71 ');
  if v_result.reference <> '71' or v_result.pdf_page <> 29
     or v_result.source_url not like '%/indian-contract-act-1872.pdf#page=29'
     or v_result.excerpt not like '%same responsibility as a bailee%'
  then raise exception 'Exact lookup returned the wrong excerpt or citation'; end if;

  select * into strict v_result from public.lawloop_search_contract_act('sec. 2 (d)');
  if v_result.reference <> '2(d)' or v_result.pdf_page <> 11
  then raise exception 'The subsection did not resolve to its source page'; end if;

  if (select reference from public.lawloop_search_contract_act('§ 73')) is distinct from '73'
  then raise exception 'Section-symbol lookup did not find section 73'; end if;

  if (select count(*) from public.lawloop_search_contract_act('2')) <> 4
  then raise exception 'The exact section did not retrieve its indexed clauses'; end if;

  for v_query in select * from (values
      ('finder of goods', '71'),
      ('found a wallet', '71'),
      ('what is free consent', '14'),
      ('damages for breach', '73'),
      ('minor necessaries', '68'),
      ('agreement without consideration', '25'),
      ('what happens if a contract becomes impossible', '56'),
      ('mutual mistake', '20'),
      ('restraint of trade', '27'),
      ('novation', '62'),
      ('quid pro quo consideration', '2(d)')
  ) as samples(input, expected)
  loop
    if not exists (
      select from (
        select result.reference
        from public.lawloop_search_contract_act(v_query.input) result
        limit 5
      ) ranked where ranked.reference = v_query.expected
    ) then raise exception 'Missing expected result for %', v_query.input; end if;
  end loop;

  if exists (select from public.lawloop_search_contract_act('criminal stalking'))
     or exists (select from public.lawloop_search_contract_act('Section 124'))
     or exists (select from public.lawloop_search_contract_act('...'))
     or exists (select from public.lawloop_search_contract_act('    '))
  then raise exception 'An unsupported search returned a result'; end if;

  begin
    perform * from public.lawloop_search_contract_act(repeat('x', 161));
    raise exception 'Oversized input was accepted';
  exception when invalid_parameter_value then null;
  end;

  begin
    perform * from public.lawloop_contract_passages;
    raise exception 'Direct corpus access was accepted';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.lawloop_contract_passages set heading = 'Changed';
    raise exception 'Learner can change the verified corpus';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;

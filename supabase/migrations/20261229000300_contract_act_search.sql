-- The passages are study excerpts from the pinned India Code PDF documented in docs/contract-act-search.md.
begin;

create table public.lawloop_contract_passages (
  reference text primary key,
  section_number smallint not null check (section_number between 1 and 75),
  heading text not null,
  excerpt text not null,
  pdf_page smallint not null check (pdf_page between 10 and 32),
  keywords text not null,
  search_vector tsvector generated always as (
    setweight(to_tsvector('pg_catalog.english', heading), 'A') ||
    setweight(to_tsvector('pg_catalog.english', keywords), 'B') ||
    setweight(to_tsvector('pg_catalog.english', excerpt), 'C')
  ) stored
);

alter table public.lawloop_contract_passages enable row level security;
revoke all on public.lawloop_contract_passages from public, anon, authenticated;
create index lawloop_contract_passages_search on public.lawloop_contract_passages using gin (search_vector);

insert into public.lawloop_contract_passages
  (reference, section_number, heading, excerpt, pdf_page, keywords)
values
  ('2(a)', 2, 'Proposal or offer',
   'When one person signifies to another his willingness to do or to abstain from doing anything, with a view to obtaining the assent of that other to such act or abstinence, he is said to make a proposal;',
   10, 'offer definition offeror making a proposal willingness assent'),
  ('2(b)', 2, 'Acceptance turns a proposal into a promise',
   'When the person to whom the proposal is made signifies his assent thereto, the proposal is said to be accepted. A proposal, when accepted, becomes a promise;',
   11, 'offer acceptance accept assent promise formation'),
  ('2(d)', 2, 'Consideration for a promise',
   'When, at the desire of the promisor, the promisee or any other person has done or abstained from doing, or does or abstains from doing, or promises to do or to abstain from doing, something, such act or abstinence or promise is called a consideration for the promise;',
   11, 'who can provide supply consideration third party promisor request past present future quid pro quo'),
  ('2(h)', 2, 'Meaning of contract',
   'An agreement enforceable by law is a contract;',
   11, 'definition difference agreement contract enforceability'),
  ('5', 5, 'Revoking an offer or acceptance',
   'A proposal may be revoked at any time before the communication of its acceptance is complete as against the proposer, but not afterwards. An acceptance may be revoked at any time before the communication of the acceptance is complete as against the acceptor, but not afterwards.',
   12, 'revocation withdraw withdrawal cancel offer acceptance proposer postal timing'),
  ('7(1)', 7, 'Acceptance must be absolute',
   'In order to convert a proposal into a promise, the acceptance must— (1) be absolute and unqualified;',
   12, 'conditional acceptance counter offer agree new condition qualified'),
  ('10', 10, 'What agreements are contracts',
   'All agreements are contracts if they are made by the free consent of parties competent to contract, for a lawful consideration and with a lawful object, and are not hereby expressly declared to be void.',
   13, 'valid contract essential requirements formation enforceable agreement'),
  ('11', 11, 'Who can enter into a contract',
   'Every person is competent to contract who is of the age of majority according to the law to which he is subject, and who is of sound mind, and is not disqualified from contracting by any law to which he is subject.',
   13, 'capacity competency competent minor minority age sound mind eligibility'),
  ('12', 12, 'Sound mind when contracting',
   'A person is said to be of sound mind for the purpose of making a contract, if, at the time when he makes it, he is capable of understanding it and of forming a rational judgment as to its effect upon his interests.',
   13, 'mental capacity unsound mind understanding competent time'),
  ('14', 14, 'Free consent',
   'Consent is said to be free when it is not caused by— (1) coercion, as defined in section 15, or (2) undue influence, as defined in section 16, or (3) fraud, as defined in section 17, or (4) misrepresentation, as defined in section 18, or (5) mistake, subject to the provisions of sections 20, 21 and 22.',
   13, 'free consent coercion undue influence fraud misrepresentation mistake'),
  ('16(1)', 16, 'Undue influence',
   'A contract is said to be induced by “undue influence” where the relations subsisting between the parties are such that one of the parties is in a position to dominate the will of the other and uses that position to obtain an unfair advantage over the other.',
   14, 'unfair advantage abuse dominating will stronger party consent'),
  ('19', 19, 'Voidability when consent was not free',
   'When consent to an agreement is caused by coercion, fraud or misrepresentation, the agreement is a contract voidable at the option of the party whose consent was so caused.',
   15, 'voidable contract cancel rescind coercion misrepresentation fraud consent option'),
  ('20', 20, 'Both parties mistaken about an essential fact',
   'Where both the parties to an agreement are under a mistake as to a matter of fact essential to the agreement, the agreement is void.',
   16, 'mutual mistake bilateral mistake essential fact both parties mistaken void'),
  ('23', 23, 'Lawful consideration and object',
   'The consideration or object of an agreement is lawful, unless— it is forbidden by law; or is of such a nature that if permitted, it would defeat the provisions of any law; or is fraudulent; or involves or implies injury to the person or property of another; or the Court regards it as immoral, or opposed to public policy.',
   16, 'illegal unlawful object forbidden public policy fraudulent agreement'),
  ('25', 25, 'Agreements without consideration',
   'An agreement made without consideration is void, unless— (1) it is expressed in writing and registered under the law for the time being in force for the registration of documents, and is made on account of natural love and affection between parties standing in a near relation to each other; […]',
   17, 'without consideration exceptions natural love affection compensation voluntary act time barred debt'),
  ('27', 27, 'Restraint of trade',
   'Every agreement by which any one is restrained from exercising a lawful profession, trade or business of any kind, is to that extent void.',
   18, 'non compete restraint trade profession business restriction goodwill'),
  ('30', 30, 'Wagering agreements',
   'Agreements by way of wager are void; and no suit shall be brought for recovering anything alleged to be won on any wager, or entrusted to any person to abide the result of any game or other uncertain event on which any wager is made.',
   19, 'wager betting wager agreement void'),
  ('31', 31, 'Meaning of a contingent contract',
   'A “contingent contract” is a contract to do or not to do something, if some event, collateral to such contract, does or does not happen.',
   20, 'contingent contract definition collateral uncertain future event'),
  ('32', 32, 'When a contingent contract can be enforced',
   'Contingent contracts to do or not to do anything if an uncertain future event happens cannot be enforced by law unless and until that event has happened. If the event becomes impossible, such contracts become void.',
   20, 'contingent contract performance enforce enforcement uncertain future event'),
  ('39', 39, 'Refusal to perform a promise in full',
   'When a party to a contract has refused to perform, or disabled himself from performing, his promise in its entirety, the promisee may put an end to the contract, unless he has signified, by words or conduct, his acquiescence in its continuance.',
   22, 'refusal repudiation anticipatory breach discharge end contract performance'),
  ('51', 51, 'Reciprocal promises performed together',
   'When a contract consists of reciprocal promises to be simultaneously performed, no promisor need perform his promise unless the promisee is ready and willing to perform his reciprocal promise.',
   24, 'reciprocal promises simultaneous performance ready willing obligation'),
  ('56', 56, 'Impossibility and frustration',
   'An agreement to do an act impossible in itself is void. […] A contract to do an act which, after the contract is made, becomes impossible, or, by reason of some event which the promisor could not prevent, unlawful, becomes void when the act becomes impossible or unlawful.',
   26, 'frustration discharge supervening impossibility contract becomes impossible change law performance'),
  ('62', 62, 'Novation, rescission and alteration',
   'If the parties to a contract agree to substitute a new contract for it, or to rescind or alter it, the original contract, need not be performed.',
   27, 'replace change substitute contract mutual consent discharge cancel novation'),
  ('68', 68, 'Necessaries supplied to someone unable to contract',
   'If a person, incapable of entering into a contract, or any one whom he is legally bound to support, is supplied by another person with necessaries suited to his condition in life, the person who has furnished such supplies is entitled to be reimbursed from the property of such incapable person.',
   28, 'minor child necessities necessaries reimbursement property capacity supplier quasi contract'),
  ('70', 70, 'Benefit of a non-gratuitous act',
   'Where a person lawfully does anything for another person, or delivers anything to him, not intending to do so gratuitously, and such other person enjoys the benefit thereof, the latter is bound to make compensation to the former in respect of, or to restore, the thing so done or delivered.',
   29, 'quasi contract unjust enrichment non gratuitous benefit compensation paid service'),
  ('71', 71, 'Responsibility of a finder of goods',
   'A person who finds goods belonging to another, and takes them into his custody, is subject to the same responsibility as a bailee.',
   29, 'find found lost wallet bag finder goods custody bailee duties quasi contract'),
  ('72', 72, 'Money or goods received by mistake',
   'A person to whom money has been paid, or anything delivered, by mistake or under coercion, must repay or return it.',
   29, 'mistaken payment refund repay return money coercion restitution quasi contract'),
  ('73', 73, 'Damages for breach of contract',
   'When a contract has been broken, the party who suffers by such breach is entitled to receive, from the party who has broken the contract, compensation for any loss or damage caused to him thereby, which naturally arose in the usual course of things from such breach, or which the parties knew, when they made the contract, to be likely to result from the breach of it. Such compensation is not to be given for any remote and indirect loss or damage sustained by reason of the breach.',
   29, 'damages breach compensation remedies remoteness foreseeable loss indirect loss'),
  ('74', 74, 'Compensation where the contract stipulates a penalty',
   'When a contract has been broken, if a sum is named in the contract as the amount to be paid in case of such breach, or if the contract contains any other stipulation by way of penalty, the party complaining of the breach is entitled, whether or not actual damage or loss is proved to have been caused thereby, to receive from the party who has broken the contract reasonable compensation not exceeding the amount so named or, as the case may be, the penalty stipulated for.',
   31, 'penalty liquidated damages stipulated sum reasonable compensation'),
  ('75', 75, 'Compensation after rightful rescission',
   'A person who rightfully rescinds a contract is entitled to compensation for any damage which he has sustained through the non-fulfilment of the contract.',
   32, 'rightfully rescind rescission compensation damage non performance');

create function public.lawloop_search_contract_act(search_text text)
returns table (reference text, heading text, excerpt text, pdf_page smallint, source_url text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_input text;
  v_match text[];
  v_reference text;
  v_terms tsquery;
  v_source constant text := 'https://cdn.jsdelivr.net/gh/Hero0p/CourtClerk@3b280be33d03b4ee49c6ed1f01c1cddb3ddf70e2/docs/civil/indian-contract-act-1872.pdf';
begin
  if auth.uid() is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if search_text is null or char_length(search_text) > 160 then
    raise exception 'Search must be at most 160 characters' using errcode = '22023';
  end if;

  v_input := btrim(regexp_replace(lower(search_text), '[[:space:]]+', ' ', 'g'));
  v_match := regexp_match(v_input, '^(?:(?:§|s(?:ec(?:tion)?)?\.?) *)?([0-9]{1,3}(?: *\([a-z0-9]{1,3}\))*)[.?!]?$');
  if v_match is not null then
    v_reference := replace(v_match[1], ' ', '');
  else
    -- English search already removes common stop words. Drop common question fillers
    -- before matching, so “what happens if a contract becomes impossible” can match.
    v_terms := plainto_tsquery('pg_catalog.english',
      regexp_replace(v_input, '\m(happens?|means?|meant|explain|please)\M', ' ', 'g'));
    if numnode(v_terms) = 0 then
      return;
    end if;
  end if;

  return query
    select p.reference, p.heading, p.excerpt, p.pdf_page, v_source || '#page=' || p.pdf_page::text
    from public.lawloop_contract_passages p
    where case
      when v_reference is null then p.search_vector @@ v_terms
      when v_reference ~ '^[0-9]+$' then p.section_number = v_reference::smallint
      else p.reference = v_reference
    end
    order by ts_rank_cd(p.search_vector, v_terms) desc nulls last, p.section_number, p.reference
    limit 8;
end;
$$;

revoke execute on function public.lawloop_search_contract_act(text) from public, anon;
grant execute on function public.lawloop_search_contract_act(text) to authenticated;

commit;

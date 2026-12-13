-- Finished-read tracking (design doc, Feature 4 test): how often a story is read to the end,
-- split by where the reader clicked it from (a collection, search, a topic, New stories ...).
-- Rows are written only through the two functions below; nobody can read the table through the API.

create table public.story_reads (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  reader_id uuid references auth.users(id) on delete set null,   -- null when signed out
  visitor text check (char_length(visitor) <= 64),                -- random id kept in the browser, for distinct readers
  source text not null default 'other'
    check (source in ('collection','passage','search','topic','new','talking','related','writer','profile','direct','outside','other')),
  opened_at timestamptz not null default now(),
  finished_at timestamptz,
  seconds integer                                                  -- time on the page when it was finished
);
create index story_reads_story on public.story_reads (story_id);
create index story_reads_source on public.story_reads (source, opened_at);
alter table public.story_reads enable row level security;          -- no policies: closed to the API

-- A reader opened a published story. Writers opening their own story are not counted.
create or replace function public.log_read_open(p_story uuid, p_source text, p_visitor text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not exists (
    select 1 from stories where id = p_story and status = 'published'
      and (author_id is null or author_id is distinct from auth.uid())
  ) then return null; end if;
  insert into story_reads (story_id, reader_id, visitor, source)
  values (p_story, auth.uid(), left(p_visitor, 64),
          case when p_source in ('collection','passage','search','topic','new','talking','related','writer','profile','direct','outside') then p_source else 'other' end)
  returning id into v_id;
  return v_id;
end $$;

-- The same page view reached the end of the story after a reasonable reading time. Counted once.
create or replace function public.log_read_finish(p_read uuid, p_seconds integer)
returns void language sql security definer set search_path = public as $$
  update story_reads set finished_at = now(), seconds = greatest(0, least(p_seconds, 86400))
  where id = p_read and finished_at is null and opened_at > now() - interval '1 day';
$$;

revoke all on function public.log_read_open(uuid, text, text) from public;
revoke all on function public.log_read_finish(uuid, integer) from public;
grant execute on function public.log_read_open(uuid, text, text) to anon, authenticated;
grant execute on function public.log_read_finish(uuid, integer) to anon, authenticated;

-- For the team, in the SQL editor: read-to-end rate by where readers came from.
create view public.read_finish_rates as
  select source,
         count(*) as opened,
         count(finished_at) as finished,
         round(100.0 * count(finished_at) / nullif(count(*), 0), 1) as finish_pct,
         count(distinct coalesce(reader_id::text, visitor)) as readers
  from public.story_reads group by source;
revoke all on public.read_finish_rates from anon, authenticated;

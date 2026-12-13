-- Career stories: curated collections (design doc, Feature 4). Safe to run more than once. ASCII only.
-- * A collection is a named, ordered set of published stories with a curator's note and a one-line
--   "why it's here" for each story. Seasonal collections carry the dates they are in season.
-- * Only curators can make collections. A founder adds a curator with supabase/add_curator.sql.
-- * Writers can opt out of being featured (profiles.feature_opt_out). An opted-out writer's stories
--   cannot be added, and drop out of collections and the passage anthology at once if they opt out later.
-- * The passage anthology (top_passages) counts highlighted ranges across all stories. Counts only, never who.

alter table public.profiles add column if not exists feature_opt_out boolean not null default false;

create table if not exists public.curators (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.curators enable row level security;
drop policy if exists "curators: see own row" on public.curators;
create policy "curators: see own row" on public.curators for select to authenticated using (user_id = auth.uid());
revoke all on public.curators from anon;

create or replace function public.is_curator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.curators where user_id = auth.uid())
$$;

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  note text not null default '' check (char_length(note) <= 1200),
  curator_id uuid references public.profiles(id) on delete set null,
  curator_label text not null default 'The founders' check (char_length(curator_label) between 1 and 80),
  season_start date,
  season_end date,
  published boolean not null default false,
  is_seed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint collections_season_ok check (season_start is null or season_end is null or season_end >= season_start)
);

create table if not exists public.collection_items (
  collection_id uuid not null references public.collections(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  position int not null default 0,
  why text not null default '' check (char_length(why) <= 280),
  primary key (collection_id, story_id)
);

alter table public.collections enable row level security;
alter table public.collection_items enable row level security;
revoke all on public.collections from anon;
revoke all on public.collection_items from anon;

drop policy if exists "collections: read published or own" on public.collections;
create policy "collections: read published or own" on public.collections for select to authenticated
  using (published or curator_id = auth.uid());
drop policy if exists "collections: curators create" on public.collections;
create policy "collections: curators create" on public.collections for insert to authenticated
  with check (public.is_curator() and curator_id = auth.uid() and not is_seed);
drop policy if exists "collections: curators edit own" on public.collections;
create policy "collections: curators edit own" on public.collections for update to authenticated
  using (public.is_curator() and curator_id = auth.uid())
  with check (public.is_curator() and curator_id = auth.uid() and not is_seed);
drop policy if exists "collections: curators delete own" on public.collections;
create policy "collections: curators delete own" on public.collections for delete to authenticated
  using (public.is_curator() and curator_id = auth.uid());

drop policy if exists "collection_items: read with collection" on public.collection_items;
create policy "collection_items: read with collection" on public.collection_items for select to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and (c.published or c.curator_id = auth.uid())));
drop policy if exists "collection_items: curators edit own" on public.collection_items;
create policy "collection_items: curators edit own" on public.collection_items for all to authenticated
  using (public.is_curator() and exists (select 1 from public.collections c where c.id = collection_id and c.curator_id = auth.uid()))
  with check (public.is_curator() and exists (select 1 from public.collections c where c.id = collection_id and c.curator_id = auth.uid()));

-- Only published stories, and never a story whose writer opted out.
create or replace function public.collection_item_ok() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.stories s where s.id = new.story_id and s.status = 'published') then
    raise exception 'Only published stories can go in a collection.';
  end if;
  if exists (select 1 from public.stories s join public.profiles p on p.id = s.author_id
             where s.id = new.story_id and p.feature_opt_out) then
    raise exception 'This writer has asked not to be featured in collections.';
  end if;
  return new;
end $$;
drop trigger if exists collection_item_ok on public.collection_items;
create trigger collection_item_ok before insert or update on public.collection_items
  for each row execute function public.collection_item_ok();

-- For the curator tool: stories whose writers opted out, so the picker can show them as unavailable.
create or replace function public.unfeaturable_stories() returns setof uuid
language sql stable security definer set search_path = public as $$
  select s.id from public.stories s join public.profiles p on p.id = s.author_id
  where p.feature_opt_out and public.is_curator()
$$;
revoke all on function public.unfeaturable_stories() from anon;

-- What readers see: entries of visible collections, minus unpublished stories and opted-out writers.
create or replace view public.collection_entries as
select i.collection_id, i.story_id, i.position, i.why
from public.collection_items i
join public.collections c on c.id = i.collection_id
join public.stories s on s.id = i.story_id and s.status = 'published'
left join public.profiles p on p.id = s.author_id
where (c.published or c.curator_id = auth.uid()) and not coalesce(p.feature_opt_out, false);
revoke all on public.collection_entries from anon;
grant select on public.collection_entries to authenticated;

-- The passage anthology: highlight counts per range across stories, minus opted-out writers.
create or replace view public.top_passages as
select h.story_id, h.chapter, h.paragraph, h.start_offset, h.end_offset, count(*)::int as n
from public.highlights h
join public.stories s on s.id = h.story_id and s.status = 'published'
left join public.profiles p on p.id = s.author_id
where not coalesce(p.feature_opt_out, false)
group by h.story_id, h.chapter, h.paragraph, h.start_offset, h.end_offset;
revoke all on public.top_passages from anon;
grant select on public.top_passages to authenticated;

-- Three example collections from the fictional Example stories (labeled Example in the app).
-- Each insert is skipped when the example stories are not in the database.
insert into public.collections (id, title, note, curator_label, season_start, season_end, published, is_seed)
select v.id::uuid, v.title, v.note, 'The founders', v.s0::date, v.s1::date, true, true
from (values
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e01', 'What I wish I knew in first semester',
   'Nobody hands you the unwritten rules when you arrive. These writers figured them out the slow way and wrote them down, so you can skip a semester of guessing.', null, null),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e02', 'Hot takes',
   'Each of these argues with advice you have probably been given. A story earns a place here by showing what it cost to disagree, not by being loud about it.', null, null),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e03', 'Recruiting season',
   'For the weeks when every conversation is about applications. Read these before the next career fair, especially if you are not sure what you want yet.', '2026-12-01', '2027-02-28')
) as v(id, title, note, s0, s1)
where exists (select 1 from public.stories where id = '10b4af09-cce8-4724-a8d9-85e8ed0b04cb' and is_seed)
on conflict (id) do nothing;

insert into public.collection_items (collection_id, story_id, position, why)
select v.c::uuid, v.s::uuid, v.pos, v.why
from (values
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e01', '10b4af09-cce8-4724-a8d9-85e8ed0b04cb', 0, 'For anyone who thinks switching majors means the first year was wasted.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e01', '871203b4-b3aa-4618-a06b-a7f83f0112f3', 1, 'The cold email you keep not sending. This one turned into a research position.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e01', 'b49ca1e0-41fc-429a-a5ea-ab4ac2fd0464', 2, 'The unwritten rules of recruiting, written down by someone who had to learn them alone.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e01', '0cba165f-7c01-4363-aff8-85cf9d40faff', 3, 'Read this before your first internship offer, not after. One form nearly cost this writer theirs.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e01', 'd9c753b2-b1bb-4e91-a83a-486973fd1daa', 4, 'What it looks like when someone takes your resume seriously, line by line.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e02', '9497c6e4-bf28-4047-aae6-d7c345d7fa91', 0, 'Against the idea that the most researched application is the one that lands.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e02', '353b4a40-3050-4032-a330-66473fd8e61e', 1, 'Saying no to the biggest customer cost a quarter. The case here is that it saved a year.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e02', '64fe754e-87a5-4ee3-a6c5-6ba6813b5156', 2, 'A design portfolio with no screenshots, and why it worked.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e02', 'bfbf9bde-20e4-4996-a9ad-effa626d558d', 3, 'A promotion turned down the year a daughter was born, and why it is the no least regretted.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e02', 'cbd09920-80c4-4e4d-a6c7-2839e3bb4ca6', 4, 'Forty practice cases later: the case interview was never about the math.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e03', '398b6815-9b6b-46fc-afc5-81d83cc164d9', 0, 'Forty applications in, one question from a mentor changed what to apply for.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e03', 'cfc22383-f238-46d5-a119-1183c1b0d224', 1, 'Walking out of info sessions turned out to be the most useful thing all year.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e03', 'ffed0fb4-7607-48a1-a140-fc45e16a92e7', 2, 'A yes said before dinner, and the year it took to ask why. Ask sooner.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e03', 'b265ee16-a634-46af-a962-ab3461fe09b6', 3, 'For when the hardest interview is explaining the internship at home.'),
  ('5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e03', 'c20deae2-1b7b-42ad-a919-3ff3f00ef794', 4, 'A reminder that not taking an offer is also a choice you can make on purpose.')
) as v(c, s, pos, why)
where exists (select 1 from public.collections where id = v.c::uuid)
  and exists (select 1 from public.stories where id = v.s::uuid)
on conflict (collection_id, story_id) do nothing;

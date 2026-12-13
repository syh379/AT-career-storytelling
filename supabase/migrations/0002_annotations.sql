-- Career stories: paragraph-level annotations. Safe to run more than once.
-- * Comments and private notes can attach to any paragraph (chapter + paragraph, 0-based).
--   Older rows have no anchor; the app shows them on the writer's highlighted passage.
-- * Readers can highlight paragraphs. Who highlighted what stays private: everyone else sees
--   only counts, through the highlight_counts view. There are no likes.
-- * Seeded example readers (no account) can own highlights and notes through seed_author.

alter table public.comments add column if not exists chapter int;
alter table public.comments add column if not exists paragraph int;

alter table public.notes add column if not exists chapter int;
alter table public.notes add column if not exists paragraph int;
alter table public.notes add column if not exists seed_author jsonb;
alter table public.notes alter column sender_id drop not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'notes_sender_or_seed') then
    alter table public.notes add constraint notes_sender_or_seed check (sender_id is not null or seed_author is not null);
  end if;
end $$;

create table if not exists public.highlights (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  chapter int not null check (chapter >= 0),
  paragraph int not null check (paragraph >= 0),
  user_id uuid references public.profiles(id) on delete cascade,
  seed_author jsonb,
  created_at timestamptz not null default now(),
  constraint highlight_owner check ((user_id is null) <> (seed_author is null))
);
create unique index if not exists highlights_once_per_user on public.highlights (story_id, chapter, paragraph, user_id) where user_id is not null;
create index if not exists highlights_story on public.highlights (story_id);
create index if not exists comments_anchor on public.comments (story_id, chapter, paragraph);

alter table public.highlights enable row level security;
drop policy if exists "highlights own read" on public.highlights;
drop policy if exists "highlights own insert" on public.highlights;
drop policy if exists "highlights own delete" on public.highlights;
create policy "highlights own read" on public.highlights for select to authenticated using (user_id = auth.uid());
create policy "highlights own insert" on public.highlights for insert to authenticated with check (user_id = auth.uid() and seed_author is null);
create policy "highlights own delete" on public.highlights for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.highlights to authenticated;

-- Counts per paragraph, plus whether the person asking highlighted it. Runs with the owner's rights,
-- so it can count everyone's highlights without exposing who made them.
create or replace view public.highlight_counts as
select h.story_id, h.chapter, h.paragraph,
       count(*)::int as n,
       coalesce(bool_or(h.user_id = auth.uid()), false) as mine
from public.highlights h
join public.stories s on s.id = h.story_id and s.status = 'published'
group by h.story_id, h.chapter, h.paragraph;
revoke all on public.highlight_counts from anon;
grant select on public.highlight_counts to authenticated;

-- Per-story totals for list pages.
create or replace view public.story_activity as
select s.id as story_id,
       (select count(*) from public.comments c where c.story_id = s.id)::int as comments,
       (select count(*) from public.highlights h where h.story_id = s.id)::int as highlights
from public.stories s
where s.status = 'published';
revoke all on public.story_activity from anon;
grant select on public.story_activity to authenticated;

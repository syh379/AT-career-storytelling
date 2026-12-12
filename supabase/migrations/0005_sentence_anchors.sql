-- Career stories: sentence-level anchors and comment types. Safe to run more than once. ASCII only.
-- * Highlights and comments can cover part of a paragraph: start_offset and end_offset are character
--   positions in the paragraph text (end exclusive). Rows without offsets cover the whole paragraph.
-- * A top-level comment can say what kind of response it is: same (same here), question, different
--   (a different view). Counts of these show overlap between readers without any AI.

alter table public.highlights add column if not exists start_offset int;
alter table public.highlights add column if not exists end_offset int;
alter table public.comments add column if not exists start_offset int;
alter table public.comments add column if not exists end_offset int;
alter table public.comments add column if not exists kind text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'highlights_range_ok') then
    alter table public.highlights add constraint highlights_range_ok check (
      (start_offset is null and end_offset is null) or (start_offset >= 0 and end_offset > start_offset));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'comments_range_ok') then
    alter table public.comments add constraint comments_range_ok check (
      (start_offset is null and end_offset is null) or (start_offset >= 0 and end_offset > start_offset));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'comments_kind_ok') then
    alter table public.comments add constraint comments_kind_ok check (kind is null or kind in ('same', 'question', 'different'));
  end if;
end $$;

-- A person may highlight several sentences in one paragraph, but each range only once.
drop index if exists public.highlights_once_per_user;
create unique index if not exists highlights_once_per_range on public.highlights
  (story_id, chapter, paragraph, coalesce(start_offset, -1), coalesce(end_offset, -1), user_id) where user_id is not null;

-- Counts per highlighted range (whole-paragraph rows have null offsets). Still counts only, never who.
create or replace view public.highlight_counts as
select h.story_id, h.chapter, h.paragraph,
       count(*)::int as n,
       coalesce(bool_or(h.user_id = auth.uid()), false) as mine,
       h.start_offset, h.end_offset
from public.highlights h
join public.stories s on s.id = h.story_id and s.status = 'published'
group by h.story_id, h.chapter, h.paragraph, h.start_offset, h.end_offset;
revoke all on public.highlight_counts from anon;
grant select on public.highlight_counts to authenticated;

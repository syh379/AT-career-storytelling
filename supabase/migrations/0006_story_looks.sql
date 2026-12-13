-- Career stories: the look a teller picks for their story (Tell flow, "Looks like you"). Safe to run more than once.
-- ASCII only. Adds two columns with defaults, so existing stories read as the classic look in gold.

alter table public.stories add column if not exists look text not null default 'classic';
alter table public.stories add column if not exists accent text not null default 'gold';
alter table public.stories drop constraint if exists stories_look_check;
alter table public.stories add constraint stories_look_check check (look in ('classic','journal','spotlight','timeline'));
alter table public.stories drop constraint if exists stories_accent_check;
alter table public.stories add constraint stories_accent_check check (accent in ('gold','sage','sky','rose'));

-- story_feed as in 0003, with look and accent added at the end (create or replace view can only append columns).
create or replace view public.story_feed as
select
  s.id, s.title, s.dek, s.tags, s.chapters, s.highlight, s.visibility, s.moment,
  s.linked_story_id, s.is_seed, s.created_at,
  case when s.visibility = 'named' then s.author_id else null end as author_id,
  case when s.visibility = 'anonymous' then 'Anonymous writer'
       else coalesce(p.description, s.seed_author->>'description') end as author_description,
  case when s.visibility = 'anonymous' then null
       else coalesce(p.affiliation, s.seed_author->>'affiliation') end as author_affiliation,
  case when s.visibility = 'anonymous' then null
       else coalesce(p.bio, s.seed_author->>'bio') end as author_bio,
  case when s.visibility = 'named' then p.display_name else null end as author_name,
  case when s.visibility = 'anonymous' then null else s.seed_author->>'key' end as seed_author_key,
  case when s.visibility = 'description' and s.author_id is not null
       then md5((select value from public.app_private where name = 'alias_salt') || ':' || s.author_id::text)::uuid
       else null end as author_alias,
  s.look, s.accent
from public.stories s
left join public.profiles p on p.id = s.author_id
where s.status = 'published';

revoke all on public.story_feed from anon;
grant select on public.story_feed to authenticated;

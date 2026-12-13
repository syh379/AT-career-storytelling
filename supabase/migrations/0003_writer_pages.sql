-- Career stories: keep a writer's named stories and description-only stories apart. Safe to run more than once.
-- Before this, story_feed carried the same author_id on both kinds, so a reader who saw a writer's name on
-- one story could find that writer's description-only stories and attach the name to them.
-- Now:
--   * author_id is set only on named stories (the /writer/<id> page lists named stories only).
--   * description-only stories carry author_alias instead: a stable id derived from the author with a
--     secret salt that no client can read, so it cannot be matched to author_id
--     (the /writer/d/<alias> page lists description-only stories only).
--   * anonymous stories carry neither.

create table if not exists public.app_private (
  name text primary key,
  value text not null
);
alter table public.app_private enable row level security; -- no policies: clients cannot read it
revoke all on public.app_private from anon, authenticated;
insert into public.app_private (name, value)
values ('alias_salt', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (name) do nothing;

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
       else null end as author_alias
from public.stories s
left join public.profiles p on p.id = s.author_id
where s.status = 'published';

revoke all on public.story_feed from anon;
grant select on public.story_feed to authenticated;

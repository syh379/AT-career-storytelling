-- Career stories: the formatted body a teller writes in the Tell editor (headings, bold, color, quotes, lists, lines).
-- ASCII only. Safe to run more than once. The plain chapters stay the source for reader highlights and comments;
-- doc only adds how the text looks. Null for stories written before this.

alter table public.stories add column if not exists doc jsonb;
alter table public.stories drop constraint if exists stories_doc_size_check;
alter table public.stories add constraint stories_doc_size_check check (doc is null or octet_length(doc::text) <= 300000);

-- story_feed as in 0006, with doc added at the end (create or replace view can only append columns).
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
  s.look, s.accent, s.doc
from public.stories s
left join public.profiles p on p.id = s.author_id
where s.status = 'published';

revoke all on public.story_feed from anon;
grant select on public.story_feed to authenticated;

-- Career stories: core schema with row-level security.
-- Privacy model:
--   * Readers never query the stories table directly; they read story_feed, which hides the
--     author of anonymous stories and the name of anyone who did not choose "named".
--   * Private notes are readable only by the sender and the story's author.
--   * Saves are readable only by the person who saved.
--   * Seeded example stories have no account behind them (author_id is null).

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,                       -- shown only on stories marked "named"
  description text not null check (char_length(description) between 2 and 80),
  affiliation text check (char_length(affiliation) <= 80),
  bio text check (char_length(bio) <= 400),
  created_at timestamptz not null default now()
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete cascade,
  seed_author jsonb,                       -- {description, affiliation, bio, key} for seeded stories only
  title text not null check (char_length(title) between 1 and 160),
  dek text not null default '' check (char_length(dek) <= 300),
  tags text[] not null default '{}',
  chapters jsonb not null,                 -- [{title, paragraphs: [text]}]
  highlight jsonb,                         -- {chapter, paragraph}: the passage readers respond to
  visibility text not null default 'description' check (visibility in ('named','description','anonymous')),
  moment text,                             -- shared-moment key that groups related passages
  linked_story_id uuid references public.stories(id) on delete set null,
  status text not null default 'published' check (status in ('draft','published')),
  is_seed boolean not null default false,
  created_at timestamptz not null default now(),
  constraint seed_or_author check ((is_seed and author_id is null) or (not is_seed and author_id is not null))
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  passage text not null default 'main',
  author_id uuid references public.profiles(id) on delete cascade,
  seed_author jsonb,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text check (char_length(body) <= 2000),
  question text check (char_length(question) <= 500),
  created_at timestamptz not null default now()
);

create table public.saves (
  user_id uuid not null references public.profiles(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, story_id)
);

alter table public.profiles enable row level security;
alter table public.stories  enable row level security;
alter table public.comments enable row level security;
alter table public.notes    enable row level security;
alter table public.saves    enable row level security;

-- profiles: signed-in people can read descriptions; each person writes only their own row
create policy "profiles readable" on public.profiles for select to authenticated using (true);
create policy "profiles own insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles own update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- stories: direct access only to your own rows; everyone else reads through story_feed
create policy "stories own read" on public.stories for select to authenticated using (author_id = auth.uid());
create policy "stories own insert" on public.stories for insert to authenticated with check (author_id = auth.uid() and not is_seed);
create policy "stories own update" on public.stories for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid() and not is_seed);
create policy "stories own delete" on public.stories for delete to authenticated using (author_id = auth.uid());

-- comments: public to signed-in readers; written and removed by their author
create policy "comments readable" on public.comments for select to authenticated using (true);
create policy "comments own insert" on public.comments for insert to authenticated with check (author_id = auth.uid());
create policy "comments own delete" on public.comments for delete to authenticated using (author_id = auth.uid());

-- notes: only the sender and the story's author can read
create policy "notes sender or author read" on public.notes for select to authenticated using (
  sender_id = auth.uid()
  or exists (select 1 from public.stories s where s.id = story_id and s.author_id = auth.uid())
);
create policy "notes own insert" on public.notes for insert to authenticated with check (sender_id = auth.uid());

-- saves: private to the person
create policy "saves own" on public.saves for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- The reader-facing view. It runs with the owner's rights (so it can see every published story),
-- and strips identity according to each story's visibility.
create view public.story_feed as
select
  s.id, s.title, s.dek, s.tags, s.chapters, s.highlight, s.visibility, s.moment,
  s.linked_story_id, s.is_seed, s.created_at,
  case when s.visibility = 'anonymous' then null else s.author_id end as author_id,
  case when s.visibility = 'anonymous' then 'Anonymous writer'
       else coalesce(p.description, s.seed_author->>'description') end as author_description,
  case when s.visibility = 'anonymous' then null
       else coalesce(p.affiliation, s.seed_author->>'affiliation') end as author_affiliation,
  case when s.visibility = 'anonymous' then null
       else coalesce(p.bio, s.seed_author->>'bio') end as author_bio,
  case when s.visibility = 'named' then p.display_name else null end as author_name,
  case when s.visibility = 'anonymous' then null else s.seed_author->>'key' end as seed_author_key
from public.stories s
left join public.profiles p on p.id = s.author_id
where s.status = 'published';

revoke all on public.story_feed from anon;
grant select on public.story_feed to authenticated;

create index on public.stories (created_at desc);
create index on public.stories (moment);
create index on public.comments (story_id, passage);
create index on public.notes (story_id);

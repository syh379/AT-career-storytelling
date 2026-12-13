-- Career stories: anyone can make collections. Safe to run more than once. ASCII only.
-- * Every signed-in person can create, fill, edit and delete their own collections. A new collection is
--   private (published = false) until its owner makes it public.
-- * You can put any published story in a collection, and your own stories too.
-- * A writer who opted out (profiles.feature_opt_out) can still be saved privately, but their stories
--   never show to other people in someone else's collection, or in the passage anthology.
-- * The founders' collections stay as they are (is_seed, no owner). curators / is_curator() are kept but unused.

drop policy if exists "collections: curators create" on public.collections;
drop policy if exists "collections: anyone creates own" on public.collections;
create policy "collections: anyone creates own" on public.collections for insert to authenticated
  with check (curator_id = auth.uid() and not is_seed);
drop policy if exists "collections: curators edit own" on public.collections;
drop policy if exists "collections: owners edit" on public.collections;
create policy "collections: owners edit" on public.collections for update to authenticated
  using (curator_id = auth.uid())
  with check (curator_id = auth.uid() and not is_seed);
drop policy if exists "collections: curators delete own" on public.collections;
drop policy if exists "collections: owners delete" on public.collections;
create policy "collections: owners delete" on public.collections for delete to authenticated
  using (curator_id = auth.uid());

drop policy if exists "collection_items: curators edit own" on public.collection_items;
drop policy if exists "collection_items: owners edit" on public.collection_items;
create policy "collection_items: owners edit" on public.collection_items for all to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.curator_id = auth.uid()))
  with check (exists (select 1 from public.collections c where c.id = collection_id and c.curator_id = auth.uid()));

-- Published stories, or the collection owner's own stories. Opt-outs are handled where people read.
create or replace function public.collection_item_ok() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.stories s join public.collections c on c.id = new.collection_id
    where s.id = new.story_id and (s.status = 'published' or s.author_id = c.curator_id)
  ) then
    raise exception 'Only published stories can go in a collection.';
  end if;
  return new;
end $$;

-- Stories whose writers opted out, so the picker can say they stay private.
create or replace function public.unfeaturable_stories() returns setof uuid
language sql stable security definer set search_path = public as $$
  select s.id from public.stories s join public.profiles p on p.id = s.author_id
  where p.feature_opt_out and s.author_id <> auth.uid()
$$;
revoke all on function public.unfeaturable_stories() from anon;

-- What people see: the owner sees everything they put in; everyone else sees published stories,
-- minus writers who opted out (unless the writer is the one who made the collection).
create or replace view public.collection_entries as
select i.collection_id, i.story_id, i.position, i.why
from public.collection_items i
join public.collections c on c.id = i.collection_id
join public.stories s on s.id = i.story_id
left join public.profiles p on p.id = s.author_id
where c.curator_id = auth.uid()
   or (c.published and s.status = 'published' and (s.author_id = c.curator_id or not coalesce(p.feature_opt_out, false)));
revoke all on public.collection_entries from anon;
grant select on public.collection_entries to authenticated;

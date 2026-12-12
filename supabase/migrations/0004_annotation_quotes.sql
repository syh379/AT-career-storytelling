-- Career stories: a comment or highlight can quote the exact words a reader selected inside a paragraph.
-- Safe to run more than once. Older rows have no quote and cover the whole paragraph.
alter table public.comments add column if not exists quote text;
alter table public.highlights add column if not exists quote text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'comments_quote_len') then
    alter table public.comments add constraint comments_quote_len check (quote is null or char_length(quote) between 1 and 600);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'highlights_quote_len') then
    alter table public.highlights add constraint highlights_quote_len check (quote is null or char_length(quote) between 1 and 600);
  end if;
end $$;

-- Optional. Makes the founder's three seeded stories belong to the founder's own account, so they show up
-- under Published, and the impact page shows the highlights and the (fictional, Example) private notes on them.
-- 1. Sign in to the app once with your email and finish the welcome step, so your profile exists.
-- 2. Put your email in place of the placeholder in the last part, then run this in the Supabase SQL editor.
with me as (
  select p.id from auth.users u join public.profiles p on p.id = u.id where lower(u.email) = lower('YOUR_EMAIL_HERE')
)
update public.stories s
set author_id = (select id from me), is_seed = false
where s.is_seed and s.seed_author->>'key' = 'teller' and exists (select 1 from me);

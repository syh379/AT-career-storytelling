-- One-off fix: the seed's "·" (middle dot) was stored as "¬∑" (UTF-8 read as Mac Roman).
-- Written with chr() so pasting this file can't garble it again.
update public.stories
set seed_author = jsonb_set(
  seed_author, '{affiliation}',
  to_jsonb(replace(seed_author->>'affiliation', chr(172) || chr(8721), chr(183)))
)
where seed_author->>'affiliation' like '%' || chr(172) || chr(8721) || '%';

update public.profiles
set affiliation = replace(affiliation, chr(172) || chr(8721), chr(183))
where affiliation like '%' || chr(172) || chr(8721) || '%';

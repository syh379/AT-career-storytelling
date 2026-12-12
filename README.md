# Career stories

A place to find a story for the decision you're facing, respond to the passage that hit home, and tell your own.
This is a functional prototype, not a production system. It has not been security-reviewed or load-tested.

## Stack
- Next.js 15 (App Router) for the web app
- Supabase for email sign-in (one-time magic links, so the app stores no passwords) and Postgres
- Row-level security in Postgres decides who can read what (see `supabase/migrations/0001_init.sql`)

## Run it locally
1. Create a free Supabase project.
2. In the Supabase SQL editor, run `supabase/migrations/0001_init.sql`, then `supabase/seed.sql`.
3. In Authentication > URL Configuration, add `http://localhost:3000/auth/confirm` as a redirect URL.
4. `cp .env.example .env.local` and fill in the project URL and anon key.
5. `npm install && npm run dev`, then open http://localhost:3000.

## Privacy model
| Data | Who can read it |
|---|---|
| Published stories | Signed-in users, through the `story_feed` view |
| Author of an anonymous story | Nobody but the author (the view strips it) |
| Name on a story | Only when the writer marks it "named" |
| Comments | Signed-in users |
| Private notes to a writer | The sender and that story's author |
| Saved stories | Only the person who saved them |

## Seed data rules
- `supabase/seed.sql` holds the founder's own stories plus clearly fictional examples, labeled "Example" in the app.
- Do not add an interviewee's story, or a real person's comment, until that person has agreed to it being shown.
- Seed stories carry no account (`author_id` is null).

## Status
| Feature | State |
|---|---|
| Email sign-in and profile description | Built |
| Story database with privacy rules and seed data | Built, rules tested against local Postgres |
| Explore: search and theme tags | Built (keyword search on title and subtitle) |
| Read a story in chapters with its highlighted passage | Built |
| Comments on a passage, related stories, private notes, saving | Next |
| Tell your own story (prompts, voice, AI draft, approve, publish) | Next |
| Writer profile and impact view | Next |

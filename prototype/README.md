# Perspectives: frontend-only prototype

A static copy of the app's main flow for fast design work. It has no sign-in, no Supabase and no server, and it uses the same seed data the database gets.

## Open it
```
python3 -m http.server 4321 --directory prototype
```
Then open http://localhost:4321. Opening `index.html` directly from disk also works. The fonts load from Google Fonts.

In the Claude desktop app, the `prototype` entry in `.claude/launch.json` starts the same server.

## What's in it
| Screen | Route | Notes |
|---|---|---|
| Explore | `#/`, `#/?tag=…`, `#/?q=…` | Shelves, topics, search, all stories; a story with a banner uses it as its card cover |
| Story reader | `#/story/<id>` | A highlighter: click a sentence to highlight it in the color shown on the dock, click your highlight to take that sentence out, or drag across exact words. The dock (right edge on wide screens, bottom on narrow) holds the current color (click it to switch, rename or add colors), Comment (then click a sentence to open a thread on it) and Undo (also Cmd/Ctrl+Z). An orange waveform just right of the text shows where other readers gravitate (their highlights, plus every comment and reply, each conversation sitting on its sentence: a comment on a whole paragraph sits on that paragraph's most-highlighted sentence): it swells beside busy lines and narrows to a hairline between them, scaled to the story's busiest stretch. On wide screens every big swell gets a pill beside it with its highlight count, and its comment count where there is a conversation; the most interacted moments (highlights plus comments counted double, within 60% of the busiest, at most three) get a "Community highlight" badge above their pill. Back-to-back moments in a paragraph merge into one passage with one pill (🔥 its busiest sentence, 💬 all its comments). A pill counts its own passage (readers who highlighted it, and the comments and replies in its conversation) and opens exactly that conversation; a comment on a whole paragraph belongs to that paragraph's most-highlighted sentence. A small dot rides the rail at the reading position, with the hairline above it darkened to show how far you've read. The waveform itself is otherwise a picture only; a pill opens that passage's conversation, hanging in the margin right under the pill as a flat thread (narrower screens: a side card, or a bottom sheet on phones): just the comments and replies, with one box at the bottom (Reply on a comment points that box at it; Enter posts); `?section=N` opens the story at a section, and each section heading has a copy-link button. Threads open beside the text (wide) or in a bottom sheet (narrow) Connections: a few hand-picked topics, passages of other stories and conversations on them (scripts/data/prototype_connections.json, at most one per section) sit in the margin beside the sentence they relate to. Clicking one first opens a preview under it (the passage in context with its writer, the conversation, or a topic's eight most active stories as small cards to swipe through sideways, with arrows on mouse screens; outside click or Escape closes it; cmd/ctrl-click goes straight there), and its link goes onward: a passage opens its story at that sentence (`?at=c:p:start`, which glows briefly), a conversation opens with that comment first (`?thread=<id>`). A story with a `banner` shows it above the title. Topic pills sit above the title. Under the title and subtitle, a row of interactions: total highlights and comments (counts only; the comment icon is the same bubble as the dock and margin), a share button, and how long ago it went up ("2d"; a date after a week). No reading time on the story; cards keep it (Copy link; Send as message, the device share sheet where there is one, else email; Share to LinkedIn, Facebook, Bluesky, X), and the contents under that, at every width. Right column (1180px and up), level with the top of the story: the writer's card (photo, name with a school pill when there is one, e.g. Alex's "Cal '22" from `seed_author.school`, role, bio, link to their stories; replaces the byline under the title) and search (sentences in this story, which jump and glow; then the writer's other stories, opened at the match). It scrolls away with the page; once it and the title's contents are gone, a bar pinned at the top of the margin shows the current section and drops down search and the contents. Margin pills and connections start below the column. Narrower screens keep the byline and contents under the title. No left contents column at any width. Below 1180px (no margin): each paragraph with moments or connections gets a row of chips under it (🔥 and 💬 counts with the Community highlight badge, then its connections); a chip opens the same conversation or preview in the side card, or the bottom sheet when there is no room. |
| Write | `#/write`, `#/write?from=<id>`, `#/write?edit=<id>` | Talk (browser speech, where available) or type, shape, edit with live preview in each look and accent, publish with themes and visibility Banner: pick an image (scaled to 1600px wide, kept in this browser); it heads the story and becomes its card cover. |
| Profile | `#/me?tab=published\|collections\|saved\|highlights` | Published stories, collections, saved stories, highlights and comments; edit profile |
| Collections | `#/collections`, `#/collections/<id>`, `#/collections/passages` | Index, a collection, the most-highlighted lines |
| Writer | `#/writer/<key>` | A seed writer's stories |

What you do in the prototype is kept in this browser's `localStorage` (key `perspectives-proto:v1`). Use **Reset** (top right) to clear it.

## How it differs from the app
- **No AI.** "Turn into a story" and "Polish" use simple local rules: they take out filler, group sentences into paragraphs, and suggest sections and a title. The app uses Claude.
- **Plain-text editor.** A blank line starts a paragraph, and a line starting with `## ` starts a section. The app uses a rich text editor.
- **Left out:** the names check after shaping, the owner panel with readers' private notes, curated "why" notes when you add a story to a collection, and read tracking.

## Files
- `index.html`: the page shell.
- `app.js`: every screen. It's vanilla JS with no build step, and its markup and class names follow `src/components`.
- `css/`: the app's stylesheets, copied from `src/`, plus `proto.css` for the prototype's own additions. Edit these freely on this branch. They don't sync back to the app.
- `data.js`: generated. Rebuild it after any seed file changes:
  ```
  node scripts/build-prototype-data.js
  ```
  The script reads `supabase/seed.sql`, `seed_examples.sql` and `seed_activity.sql` (plus the dev collections fixture), the same files `supabase db push --include-seed` runs.
  It then adds the stories in `scripts/data/prototype_stories.json`, which exist only in the prototype and never in Supabase.

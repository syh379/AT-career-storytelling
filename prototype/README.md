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
| Explore | `#/`, `#/?tag=…`, `#/?q=…` | Shelves, topics, search, all stories |
| Story reader | `#/story/<id>` | Click sentences to pick them (click again to unpick; drag for exact words), then act on all picks at once from the annotation panel: highlight, comment, or send a private note. The panel is centered in the right margin on wide screens and a bottom dock on narrow ones. Highlights start with one color, yellow "Important"; the + circle adds a named color of your own (saved in this browser), meant to become a category such as interview prep or role models. Threads open in the side panel (wide) or a bottom sheet (narrow); Save menu with collections |
| Write | `#/write`, `#/write?from=<id>`, `#/write?edit=<id>` | Talk (browser speech, where available) or type, shape, edit with live preview in each look and accent, publish with themes and visibility |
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

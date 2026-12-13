import fixture from "./fixture.json";
import examples from "./examples.json";
import type { FeedStory } from "@/lib/types";
import { anthology, assemble, type CollectionLinks, type CollectionRow, type EntryRow, type PassageRow } from "@/lib/collections";
import type { PickStory } from "@/components/collections/CurateEditor";
import { bylineOf } from "@/lib/story";

// Dev-only data for checking collections without signing in: the fictional Example stories and their seeded
// highlights (from supabase/seed_*.sql), and the same three Example collections migration 0008 seeds.
type Raw = { id: string; title: string; dek: string; tags: string[]; chapters: FeedStory["chapters"]; seed_author_key: string; author_description: string; author_affiliation: string | null };
const stories = new Map<string, FeedStory>((fixture.stories as Raw[]).map((r) => [r.id, {
  ...r, highlight: null, visibility: "description", moment: null, linked_story_id: null, is_seed: true, created_at: "2026-11-01T00:00:00Z",
  author_id: null, author_bio: null, author_name: null, author_alias: null,
}]));

export const DEV_LINKS: CollectionLinks = {
  collection: (id) => `/dev/collections/${id}`, all: "/dev/explore#collections", passages: "/dev/collections/passages", story: () => "/dev/story",
};
export const devCollections = () => assemble(examples.collections as CollectionRow[], examples.items as EntryRow[], stories);
export const devPassages = (limit = 30) => anthology(fixture.highlights as PassageRow[], stories, limit);
// The demo reader "wrote" the first three stories and saved the next five.
export const devPickable = (): PickStory[] => [...stories.values()].map((s, i) => {
  const by = bylineOf(s);
  return { id: s.id, title: s.title, dek: s.dek, tags: s.tags, who: by.primary, whoMore: by.secondary || null, example: true, blocked: s.seed_author_key === "jess", mine: i < 3, saved: i >= 3 && i < 8 };
});
// The demo reader's own collections: one public, one private, one empty.
export const devMyCollections = () => {
  const [a, b] = devCollections();
  return [{ ...a, id: "5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e01", published: true, example: false, curator: "Example second-year grad student" },
    { ...b, title: "Before I pick an advisor", note: "Stories to reread before the spring rotation.", published: false, example: false, curator: "Example second-year grad student" },
    { ...b, id: "dev-empty", title: "Leaving academia, maybe", note: "", count: 0, entries: [], published: false, example: false, curator: "Example second-year grad student" }];
};
export const devStories = () => [...stories.values()];

// Highlights per story from the seeded activity, for the Explore header preview.
export const devActivity = () => {
  const m = new Map<string, { highlights: number; comments: number }>();
  for (const h of fixture.highlights as PassageRow[]) { const a = m.get(h.story_id) || { highlights: 0, comments: 0 }; a.highlights += h.n; m.set(h.story_id, a); }
  return m;
};

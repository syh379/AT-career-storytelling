import type { Chapter, FeedStory } from "./types";
import { bylineOf } from "./story";

// Curated collections (design doc, Feature 4). Shared by the real pages and the dev previews.
export type CollectionCard = {
  id: string; title: string; note: string; curator: string; example: boolean;
  seasonStart: string | null; seasonEnd: string | null; published: boolean; count: number;
  covers: string[]; // the first few story titles, for the card
};
export type CollectionEntry = {
  id: string; title: string; dek: string; why: string; tags: string[];
  who: string; whoMore: string | null; example: boolean;
};
export type Collection = CollectionCard & { entries: CollectionEntry[] };
export type Passage = { storyId: string; chapter: number; paragraph: number; text: string; n: number; title: string; who: string; example: boolean };
export type CollectionLinks = { collection: (id: string) => string; all: string; passages: string; story: (id: string) => string };
export const REAL_LINKS: CollectionLinks = {
  collection: (id) => `/collections/${id}`, all: "/#collections", passages: "/collections/passages", story: (id) => `/story/${id}`,
};

export type CollectionRow = {
  id: string; title: string; note: string; curator_label: string; is_seed: boolean;
  season_start: string | null; season_end: string | null; published: boolean;
};
export type EntryRow = { collection_id: string; story_id: string; position: number; why: string };

export function entryOf(s: FeedStory, why: string): CollectionEntry {
  const by = bylineOf(s);
  return { id: s.id, title: s.title, dek: s.dek, why, tags: s.tags, who: by.primary, whoMore: by.secondary || null, example: by.example };
}

export function assemble(rows: CollectionRow[], entries: EntryRow[], stories: Map<string, FeedStory>): Collection[] {
  return rows.map((c) => {
    const mine = entries.filter((e) => e.collection_id === c.id && stories.has(e.story_id)).sort((a, b) => a.position - b.position);
    const list = mine.map((e) => entryOf(stories.get(e.story_id)!, e.why));
    return {
      id: c.id, title: c.title, note: c.note, curator: c.curator_label, example: c.is_seed,
      seasonStart: c.season_start, seasonEnd: c.season_end, published: c.published,
      count: list.length, covers: list.slice(0, 3).map((e) => e.title), entries: list,
    };
  });
}

// Each collection gets a soft paper color so collections read as stacks, distinct from single stories.
const TINTS = ["sage", "gold", "sky", "rose"] as const;
export function tintOf(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `tint-${TINTS[h % TINTS.length]}`;
}

// Seasonal collections are "in season" between their dates; evergreen ones always are.
export function inSeason(c: Pick<CollectionCard, "seasonStart" | "seasonEnd">, today = new Date().toISOString().slice(0, 10)) {
  return (!c.seasonStart || c.seasonStart <= today) && (!c.seasonEnd || today <= c.seasonEnd);
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
export function seasonLabel(c: Pick<CollectionCard, "seasonStart" | "seasonEnd">): string | null {
  if (!c.seasonStart && !c.seasonEnd) return null;
  if (!inSeason(c)) return c.seasonStart && c.seasonStart > new Date().toISOString().slice(0, 10) ? `Back ${day(c.seasonStart)}` : "Out of season";
  return c.seasonEnd ? `In season through ${day(c.seasonEnd)}` : "In season";
}
// Explore shows evergreen and in-season collections, in-season ones first.
export function forExplore<T extends CollectionCard>(list: T[]): T[] {
  return list.filter((c) => c.published && c.count > 0 && inSeason(c)).sort((a, b) => Number(!!b.seasonEnd) - Number(!!a.seasonEnd));
}

// The whole sentences a highlighted range falls in (an anthology quotes sentences, not fragments),
// or a whole paragraph cut to a readable length.
export function passageText(chapters: Chapter[], c: number, p: number, s0: number | null, s1: number | null): string | null {
  const para = chapters[c]?.paragraphs[p];
  if (!para) return null;
  let t = para;
  if (s0 != null && s1 != null) {
    const spans = [...para.matchAll(/[^.!?]+(?:[.!?]+["\u201d\u2019)]*|$)\s*/g)].map((m) => [m.index!, m.index! + m[0].length] as const);
    const hit = spans.filter(([a, b]) => a < s1 && b > s0);
    if (hit.length) t = para.slice(hit[0][0], hit[hit.length - 1][1]);
  }
  t = t.trim();
  if (t.length < 12) return null;
  return t.length > 320 ? t.slice(0, 317).replace(/\s+\S*$/, "") + "\u2026" : t;
}

export type PassageRow = { story_id: string; chapter: number; paragraph: number; start_offset: number | null; end_offset: number | null; n: number };
// Ranges in the same sentence are counted together. Most highlighted first, at most two passages from any
// one story so the anthology spans many writers.
export function anthology(rows: PassageRow[], stories: Map<string, FeedStory>, limit = 24): Passage[] {
  const byText = new Map<string, Passage>();
  for (const r of rows) {
    const s = stories.get(r.story_id);
    const text = s && passageText(s.chapters, r.chapter, r.paragraph, r.start_offset, r.end_offset);
    if (!s || !text) continue;
    const key = `${s.id}|${text}`;
    const had = byText.get(key);
    if (had) { had.n += r.n; continue; }
    const by = bylineOf(s);
    byText.set(key, { storyId: s.id, chapter: r.chapter, paragraph: r.paragraph, text, n: r.n, title: s.title, who: by.primary, example: by.example });
  }
  const per = new Map<string, number>();
  const out: Passage[] = [];
  for (const x of [...byText.values()].sort((a, b) => b.n - a.n)) {
    if (x.n < 2 || (per.get(x.storyId) || 0) >= 2) continue;
    per.set(x.storyId, (per.get(x.storyId) || 0) + 1);
    out.push(x);
    if (out.length >= limit) break;
  }
  return out;
}

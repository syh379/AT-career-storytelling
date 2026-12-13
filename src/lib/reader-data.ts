import type { FeedStory } from "./types";
import { ago } from "./story";
import { hueOf, initialsOf, keyOf, type HighlightRange, type Kind, type ReaderComment, type ReaderData, type ReaderRelated } from "./reader";

export type CommentDb = {
  id: string; parent_id: string | null; body: string; created_at: string; author_id: string | null;
  chapter: number | null; paragraph: number | null; start_offset: number | null; end_offset: number | null;
  quote: string | null; kind: Kind | null;
  seed_author: { description?: string; example?: boolean } | null;
  profiles: { description: string } | { description: string }[] | null;
};
export type HighlightDb = { chapter: number; paragraph: number; start_offset: number | null; end_offset: number | null; n: number; mine: boolean };

// Turn database rows into what the reader shows. Pure, so the dev preview can feed it fixture rows.
export function buildReaderData(s: FeedStory, rows: CommentDb[], hc: HighlightDb[], related: ReaderRelated[], uid: string, canNote: boolean): ReaderData {
  const has = (c: number | null, p: number | null) => c != null && p != null && s.chapters[c]?.paragraphs[p] != null;
  // Comments from before paragraph anchors existed belong to the writer's line (or the first paragraph).
  const main = s.highlight && has(s.highlight.chapter, s.highlight.paragraph) ? s.highlight : null;
  const fallback = main ? [main.chapter, main.paragraph] : [0, 0];
  const anchor = (r: CommentDb) => (has(r.chapter, r.paragraph) ? [r.chapter!, r.paragraph!] : fallback);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const comments: ReaderComment[] = rows.map((r) => {
    const parent = r.parent_id ? byId.get(r.parent_id) : null;
    const [c, p] = anchor(parent || r); // replies stay with their parent
    const desc = Array.isArray(r.profiles) ? r.profiles[0]?.description : r.profiles?.description;
    const who = desc || r.seed_author?.description || "A reader";
    return {
      id: r.id, parent_id: r.parent_id, c, p, body: r.body, when: ago(r.created_at),
      who, initials: initialsOf(who), hue: hueOf(who), mine: r.author_id === uid, example: !!r.seed_author?.example,
      kind: r.parent_id ? null : r.kind, quote: r.quote, start: r.start_offset, end: r.end_offset,
    };
  });
  const highlights: HighlightRange[] = hc.filter((h) => has(h.chapter, h.paragraph)).map((h) => ({ c: h.chapter, p: h.paragraph, start: h.start_offset, end: h.end_offset, n: h.n, mine: h.mine }));
  return { storyId: s.id, chapters: s.chapters, mainKey: main ? keyOf(main.chapter, main.paragraph) : null, highlights, comments, related, canNote, doc: s.doc ?? null };
}

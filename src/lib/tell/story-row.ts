import { isAccent, isLook } from "../looks";
import { sanitizeDoc, type RichDoc } from "../richdoc";

// What gets saved when a story is published, built the same way for the real publish and for the
// dev preview of the published page, so what the editor shows is exactly what readers get.
export type RowDraft = { title: string; dek: string; tags: string[]; highlight: string; chapters: { title: string; paragraphs: string[] }[]; doc?: unknown };

export function storyRow(draft: RowDraft, style?: { look: string; accent: string }) {
  const chapters = draft.chapters
    .map((c) => ({ title: c.title.trim().slice(0, 120), paragraphs: c.paragraphs.map((p) => p.trim()).filter(Boolean) }))
    .filter((c) => c.paragraphs.length);
  // place the highlight: split it out of the paragraph that contains it, or append it to the first chapter
  const hl = draft.highlight.trim();
  let highlight: { chapter: number; paragraph: number } | null = null;
  if (hl && chapters.length) {
    outer: for (let ci = 0; ci < chapters.length; ci++) {
      for (let pi = 0; pi < chapters[ci].paragraphs.length; pi++) {
        const p = chapters[ci].paragraphs[pi];
        const at = p.indexOf(hl);
        if (at < 0) continue;
        const before = p.slice(0, at).trim(), after = p.slice(at + hl.length).trim();
        chapters[ci].paragraphs.splice(pi, 1, ...[before, hl, after].filter(Boolean));
        highlight = { chapter: ci, paragraph: pi + (before ? 1 : 0) };
        break outer;
      }
    }
    if (!highlight) { chapters[0].paragraphs.push(hl); highlight = { chapter: 0, paragraph: chapters[0].paragraphs.length - 1 }; }
  }
  const row = {
    title: draft.title.trim().slice(0, 160),
    dek: draft.dek.trim().slice(0, 300),
    tags: [...new Set(draft.tags.map((t) => t.replace(/\s+/g, " ").trim().slice(0, 24)).filter(Boolean))].slice(0, 3),
    chapters, highlight,
  };
  const look = style && isLook(style.look) ? { look: style.look, accent: isAccent(style.accent) ? style.accent : "gold" } : {};
  const doc: RichDoc | null = sanitizeDoc(draft.doc);
  return { row, extra: { ...look, ...(doc ? { doc } : {}) } };
}

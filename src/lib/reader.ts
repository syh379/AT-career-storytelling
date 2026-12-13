// Shared, client-safe shapes and helpers for the story reader.
import type { Chapter } from "./types";

export type Kind = "same" | "question" | "different";
export const KIND_LABEL: Record<Kind, [string, string]> = { same: ["same here", "same here"], question: ["question", "questions"], different: ["different view", "different views"] };

export type HighlightRange = { c: number; p: number; start: number | null; end: number | null; n: number; mine: boolean };
export type ReaderComment = {
  id: string; parent_id: string | null; c: number; p: number; body: string; when: string;
  who: string; initials: string; hue: number; mine: boolean; example: boolean;
  kind: Kind | null; quote: string | null; start: number | null; end: number | null;
};
export type ReaderRelated = { id: string; title: string; who: string; quote: string };
export type ReaderData = {
  storyId: string;
  chapters: Chapter[];
  mainKey: string | null; // "c:p" of the writer's line
  highlights: HighlightRange[];
  comments: ReaderComment[];
  related: ReaderRelated[];
  canNote: boolean;
  doc?: import("./richdoc").RichDoc | null; // formatting from the Tell editor; text always matches chapters
};

export const keyOf = (c: number, p: number) => `${c}:${p}`;

// Sentences of a paragraph as [start, end) ranges. Must match scripts/gen-activity.js.
export function sentences(t: string): [number, number][] {
  const out: [number, number][] = [];
  const re = /[^.!?]+(?:[.!?]+["')]*|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) && m[0]) {
    const lead = m[0].length - m[0].trimStart().length, body = m[0].trim();
    if (body.length > 1) out.push([m.index + lead, m.index + lead + body.length]);
    if (re.lastIndex >= t.length) break;
  }
  return out.length ? out : [[0, t.length]];
}

export function initialsOf(who: string) {
  const words = who.replace(/[^A-Za-z ]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !/^(of|and|the|in|at|a|an|to|for)$/i.test(w));
  return ((words[0]?.[0] || "R") + (words[1]?.[0] || "")).toUpperCase();
}
export function hueOf(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

// --- highlights -----------------------------------------------------------------------------------
// A highlight row covers exactly what the reader selected (snapped to whole words) inside one paragraph; older rows
// with start = null cover the whole paragraph. Popularity is counted per sentence: a reader's highlight counts toward
// every sentence it covers at least half of.
export type Range = { start: number; end: number };
export type SentenceStat = { c: number; p: number; start: number; end: number; n: number; mine: boolean };
export const POPULAR_MIN = 3; // readers
export const POPULAR_TOP = 3; // sentences per story

const lo = (h: HighlightRange) => h.start ?? 0;
const hi = (h: HighlightRange, len: number) => h.end ?? len;
export const overlaps = (h: HighlightRange, a: number, b: number) => h.start == null || (h.start < b && h.end! > a);
const coversHalf = (h: HighlightRange, a: number, b: number, len: number) =>
  Math.min(hi(h, len), b) - Math.max(lo(h), a) >= (b - a) / 2;

export function sentenceStats(chapters: Chapter[], hl: HighlightRange[]): SentenceStat[] {
  const byPara = new Map<string, HighlightRange[]>();
  hl.forEach((h) => { const k = keyOf(h.c, h.p); byPara.set(k, [...(byPara.get(k) || []), h]); });
  const out: SentenceStat[] = [];
  byPara.forEach((list, k) => {
    const [c, p] = k.split(":").map(Number);
    const text = chapters[c]?.paragraphs[p];
    if (text == null) return;
    for (const [a, b] of sentences(text)) {
      const on = list.filter((h) => coversHalf(h, a, b, text.length));
      const n = on.reduce((x, h) => x + h.n, 0);
      if (n > 0) out.push({ c, p, start: a, end: b, n, mine: on.some((h) => h.mine) });
    }
  });
  return out;
}

// The few sentences many readers marked. Only these get the dotted mark, so the page stays mostly clean.
export function popularOf(stats: SentenceStat[]): SentenceStat[] {
  return stats.filter((s) => s.n >= POPULAR_MIN).sort((a, b) => b.n - a.n || a.c - b.c || a.p - b.p || a.start - b.start).slice(0, POPULAR_TOP);
}

export function countLine(n: number, mine: boolean) {
  if (mine) return n <= 1 ? "You highlighted this" : `You and ${n - 1} ${n - 1 === 1 ? "other" : "others"} highlighted this`;
  return n === 0 ? "No one has highlighted this yet" : `${n} ${n === 1 ? "reader" : "readers"} highlighted this`;
}

// Count for a range: the sentence it covers most, plus you if your highlight touches the range.
export function rangeCount(text: string, stats: SentenceStat[], hl: HighlightRange[], c: number, p: number, r: Range) {
  const mine = hl.some((h) => h.c === c && h.p === p && h.mine && overlaps(h, r.start, r.end));
  let best: SentenceStat | undefined, most = 0;
  for (const st of stats) {
    if (st.c !== c || st.p !== p) continue;
    const ov = Math.min(st.end, r.end) - Math.max(st.start, r.start);
    if (ov > most) { most = ov; best = st; }
  }
  const n = (best?.n || 0) + (mine && !best?.mine ? 1 : 0);
  return { n, mine };
}

// Your own highlights in a paragraph, merged into runs.
export function myRuns(hl: HighlightRange[], c: number, p: number, len: number): Range[] {
  return mergeRuns(hl.filter((h) => h.c === c && h.p === p && h.mine).map((h) => ({ start: lo(h), end: hi(h, len) })), "");
}

// Merge ranges that overlap, touch, or are separated only by whitespace in text (pass "" to skip that check).
export function mergeRuns(rs: Range[], text: string): Range[] {
  const sorted = [...rs].sort((a, b) => a.start - b.start), out: Range[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && (r.start <= last.end || (text && !text.slice(last.end, r.start).trim()))) last.end = Math.max(last.end, r.end);
    else out.push({ ...r });
  }
  return out;
}

// Optimistic update. on: your highlight becomes the union of r and any of your highlights it touches.
export function applyHighlight(hl: HighlightRange[], c: number, p: number, r: Range, on: boolean, len: number): { list: HighlightRange[]; run: Range } {
  const touches = (h: HighlightRange) => h.c === c && h.p === p && h.mine && (h.start == null || (h.start <= r.end && h.end! >= r.start));
  const hits = hl.filter(touches);
  const run = on ? hits.reduce((u, h) => ({ start: Math.min(u.start, lo(h)), end: Math.max(u.end, hi(h, len)) }), r) : r;
  let list = hl.map((h) => (on ? touches(h) : touches(h) && overlaps(h, r.start, r.end)) ? { ...h, n: h.n - 1, mine: false } : h).filter((h) => h.n > 0);
  if (on) {
    const same = list.find((h) => h.c === c && h.p === p && h.start === run.start && h.end === run.end);
    list = same ? list.map((h) => (h === same ? { ...h, n: h.n + 1, mine: true } : h)) : [...list, { c, p, start: run.start, end: run.end, n: 1, mine: true }];
  }
  return { list, run };
}

// Grow a selection to whole words and trim surrounding spaces and punctuation-free edges.
export function snapWords(text: string, s: number, e: number): Range {
  const w = /[\p{L}\p{N}'\u2019-]/u;
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  while (s > 0 && w.test(text[s - 1]) && w.test(text[s])) s--;
  while (e < text.length && w.test(text[e]) && w.test(text[e - 1])) e++;
  // take trailing sentence punctuation and closing quotes with the last word
  while (e < text.length && /[.!?,;:"')\u201d]/.test(text[e]) && e > 0 && !/\s/.test(text[e - 1])) e++;
  return { start: s, end: e };
}

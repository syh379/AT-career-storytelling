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

// --- highlights, counted per sentence -------------------------------------------------------------
// A highlight row covers a sentence (or, for older rows, a whole paragraph: start = null). Every count the reader
// sees is per sentence: the readers whose highlights overlap it.
export type SentenceStat = { c: number; p: number; start: number; end: number; n: number; mine: boolean };
export const POPULAR_MIN = 3; // readers
export const POPULAR_TOP = 3; // sentences per story

const overlaps = (h: HighlightRange, a: number, b: number) => h.start == null || (h.start < b && h.end! > a);

export function sentenceStats(chapters: Chapter[], hl: HighlightRange[]): SentenceStat[] {
  const byPara = new Map<string, HighlightRange[]>();
  hl.forEach((h) => { const k = keyOf(h.c, h.p); byPara.set(k, [...(byPara.get(k) || []), h]); });
  const out: SentenceStat[] = [];
  byPara.forEach((list, k) => {
    const [c, p] = k.split(":").map(Number);
    const text = chapters[c]?.paragraphs[p];
    if (text == null) return;
    for (const [a, b] of sentences(text)) {
      const on = list.filter((h) => overlaps(h, a, b));
      const n = on.reduce((x, h) => x + h.n, 0);
      if (n > 0) out.push({ c, p, start: a, end: b, n, mine: on.some((h) => h.mine) });
    }
  });
  return out;
}

// The few sentences many readers marked. Only these get a mark in the text, so the page stays mostly clean.
export function popularOf(stats: SentenceStat[]): SentenceStat[] {
  return stats.filter((s) => s.n >= POPULAR_MIN).sort((a, b) => b.n - a.n || a.c - b.c || a.p - b.p || a.start - b.start).slice(0, POPULAR_TOP);
}

export function countLine(n: number, mine: boolean) {
  if (mine) return n <= 1 ? "You highlighted this" : `You and ${n - 1} ${n - 1 === 1 ? "other" : "others"} highlighted this`;
  return n === 0 ? "No one has highlighted this yet" : `${n} ${n === 1 ? "reader" : "readers"} highlighted this`;
}

// Optimistic update: add or remove the reader's own highlight on these sentences.
export function applyHighlight(hl: HighlightRange[], c: number, p: number, spans: { start: number; end: number }[], on: boolean): HighlightRange[] {
  let list = hl;
  for (const sp of spans) {
    if (on) {
      const same = list.find((h) => h.c === c && h.p === p && h.start === sp.start && h.end === sp.end);
      if (same?.mine) continue;
      list = same ? list.map((h) => (h === same ? { ...h, n: h.n + 1, mine: true } : h)) : [...list, { c, p, start: sp.start, end: sp.end, n: 1, mine: true }];
    } else {
      list = list.map((h) => (h.c === c && h.p === p && h.mine && overlaps(h, sp.start, sp.end) ? { ...h, n: h.n - 1, mine: false } : h)).filter((h) => h.n > 0);
    }
  }
  return list;
}

// Sentences touched by a selection [s, e).
export function sentencesIn(text: string, s: number, e: number): { start: number; end: number }[] {
  const all = sentences(text).filter(([a, b]) => a < e && b > s);
  return (all.length ? all : sentences(text).filter(([a, b]) => s >= a && s <= b)).map(([start, end]) => ({ start, end }));
}

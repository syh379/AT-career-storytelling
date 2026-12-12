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

// 3 steps of highlight strength (no counts are shown in the text itself)
export const heatStep = (n: number) => (n <= 0 ? 0 : n <= 2 ? 1 : n <= 6 ? 2 : 3);

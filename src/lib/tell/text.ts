import type { RichDoc } from "@/lib/richdoc";
// Talk or type to tell: shared types and the rule-based parts of the pipeline (splitting, cleanup without AI, and the
// verify step). Pure functions, used on the server when shaping and in the browser while the teller edits.

export type TakeKind = "spoken" | "typed";
export type Take = { id: string; kind: TakeKind; text: string };

// A unit is one sentence-sized piece of what the teller said or wrote, numbered so every draft sentence can cite it.
export type Unit = { n: number; take: number; kind: TakeKind; text: string };

// A draft sentence keeps the units it came from. `edited` marks a sentence the teller rewrote: it is theirs as written.
export type TellSentence = { id: string; text: string; sources: number[]; edited?: boolean };
export type TellChapter = { title: string; paragraphs: TellSentence[][] };
export type TellDraft = { title: string; dek: string; tags: string[]; chapters: TellChapter[]; highlightId: string | null; doc?: RichDoc };

// A quick this-or-that question for the teller after shaping: swap `phrase` for `replacement` in one sentence.
//   detail:  a name, place, school, course or one-of-a-kind event that could identify someone; replacement is softer.
//   wording: a spot where cleanup made a call about their voice; replacement is closer to how they said it.
export type Choice = { id: string; kind: "detail" | "wording"; sentenceId: string; phrase: string; replacement: string; note: string };

// Apply a choice: the sentence becomes the teller's own pick. A detail is softened everywhere it appears, including
// the title, subtitle and chapter titles.
export function applyChoice(d: TellDraft, c: Choice): TellDraft {
  const swap = (t: string) => t.split(c.phrase).join(c.replacement);
  const all = c.kind === "detail";
  return {
    ...d,
    title: all ? swap(d.title) : d.title,
    dek: all ? swap(d.dek) : d.dek,
    chapters: d.chapters.map((ch) => ({
      title: all ? swap(ch.title) : ch.title,
      paragraphs: ch.paragraphs.map((p) => p.map((s) => (s.id === c.sentenceId || (all && s.text.includes(c.phrase)) ? { ...s, text: swap(s.text), edited: true } : s))),
    })),
  };
}

export const STARTER = "Something that shaped your path.";
export const MAX_WORDS = 9000; // about an hour of talking

export const wordCount = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

// Sentences by end punctuation. Browser dictation often leaves long runs without any, so those are cut at about 15
// words to keep every unit small enough to trace.
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n\s*\n/)) {
    const parts = para.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || [];
    for (const raw of parts) {
      const words = raw.trim().split(" ").filter(Boolean);
      if (!words.length) continue;
      if (words.length <= 25) { out.push(words.join(" ")); continue; }
      const pieces = Math.ceil(words.length / 15);
      const size = Math.ceil(words.length / pieces);
      for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(" "));
    }
  }
  return out;
}

export function toUnits(takes: Take[]): Unit[] {
  const units: Unit[] = [];
  takes.forEach((t, ti) => splitSentences(t.text).forEach((text) => units.push({ n: units.length + 1, take: ti, kind: t.kind, text })));
  return units;
}

// Without AI: take out the obvious filler and stutters, and nothing else.
const FILLER = /(^|[\s,])(?:u+m+|u+h+|erm|hmm+|you know|i mean|sort of like|kind of like)(?=[\s,.!?]|$),?/gi;
export function tidySpoken(s: string): string {
  let t = ` ${s} `.replace(FILLER, "$1").replace(/\b(\w+)(\s+\1\b)+/gi, "$1").replace(/\s+,/g, ",").replace(/,{2,}/g, ",");
  t = t.replace(/\s+/g, " ").trim().replace(/^[,\s]+/, "");
  if (!t) return "";
  t = t[0].toUpperCase() + t.slice(1);
  return /[.!?]["')\]]*$/.test(t) ? t : `${t}.`;
}

// ---------- Verify ----------

const NUM: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  eleven: "11", twelve: "12", thirteen: "13", fourteen: "14", fifteen: "15", sixteen: "16", seventeen: "17", eighteen: "18",
  nineteen: "19", twenty: "20", thirty: "30", forty: "40", fifty: "50", sixty: "60", seventy: "70", eighty: "80", ninety: "90",
  hundred: "100", thousand: "1000", first: "1st", second: "2nd", third: "3rd",
};
const norm = (w: string) => {
  const x = w.toLowerCase().replace(/[’‘]/g, "'").replace(/'s$/, "").replace(/[^a-z0-9']/g, "");
  if (NUM[x]) return NUM[x];
  return x.length > 3 && x.endsWith("s") && !x.endsWith("ss") ? x.slice(0, -1) : x;
};
export const words = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu) || []).map(norm).filter(Boolean);
const PRONOUN_I = /^I('|’)?(m|d|ve|ll)?$/;

export type SentenceCheck = {
  noSource: boolean;       // cites nothing the teller said
  names: string[];         // capitalized names that appear nowhere in what they said
  numbers: string[];       // numbers that appear nowhere in what they said
  kept: number;            // share of this sentence's words found in its sources (0 to 1)
  reworded: boolean;       // most of the wording is new
};
export type DraftCheck = { bySentence: Record<string, SentenceCheck>; keptPct: number; flagged: string[]; leftOut: Unit[]; lines: string[] };

export function sentenceFlags(c: SentenceCheck | undefined) {
  if (!c) return [];
  const f: string[] = [];
  if (c.noSource) f.push("Nothing you said matches this sentence.");
  if (c.names.length) f.push(`${c.names.join(", ")} ${c.names.length > 1 ? "don't" : "doesn't"} appear in what you said.`);
  if (c.numbers.length) f.push(`The number${c.numbers.length > 1 ? "s" : ""} ${c.numbers.join(", ")} ${c.numbers.length > 1 ? "don't" : "doesn't"} appear in what you said.`);
  if (!c.noSource && c.reworded) f.push("Most of this wording is new. Check it still sounds like you.");
  return f;
}

// Capitalized words and numbers that appear nowhere in what the teller said. A sentence's first word counts too: the
// draft should start sentences with the teller's own words, so a new one there is worth a look.
function newNames(text: string, all: Set<string>) {
  const tokens = text.split(/\s+/).map((t) => t.replace(/^[^\p{L}]+|[^\p{L}'’]+$/gu, ""));
  return [...new Set(tokens.filter((t) => /^\p{Lu}/u.test(t) && !PRONOUN_I.test(t) && !all.has(norm(t))))];
}
function newNumbers(text: string, all: Set<string>) {
  return [...new Set((text.match(/\d[\d,.]*/g) || []).map((d) => d.replace(/[,.]$/, "")).filter((d) => !all.has(norm(d.replace(/,/g, "")))))];
}

export function checkDraft(draft: TellDraft, units: Unit[]): DraftCheck {
  const byN = new Map(units.map((u) => [u.n, u]));
  const all = new Set(units.flatMap((u) => words(u.text)));
  const bySentence: Record<string, SentenceCheck> = {};
  const flagged: string[] = [];
  const used = new Set<number>();
  let total = 0, kept = 0;
  for (const ch of draft.chapters) for (const para of ch.paragraphs) for (const s of para) {
    s.sources.forEach((n) => used.add(n));
    const w = words(s.text);
    total += w.length;
    if (s.edited) { kept += w.length; continue; }
    const src = s.sources.map((n) => byN.get(n)).filter((u): u is Unit => !!u);
    const srcWords = new Set(src.flatMap((u) => words(u.text)));
    const k = w.length ? w.filter((x) => srcWords.has(x)).length / w.length : 1;
    kept += k * w.length;
    const c: SentenceCheck = { noSource: !src.length, names: newNames(s.text, all), numbers: newNumbers(s.text, all), kept: k, reworded: w.length >= 6 && k < 0.6 };
    bySentence[s.id] = c;
    if (sentenceFlags(c).length) flagged.push(s.id);
  }
  // What the draft leaves out: anything with more than a few words that no sentence cites.
  const leftOut = units.filter((u) => !used.has(u.n) && wordCount(tidySpoken(u.text)) > 3);
  // The title and subtitle are written for the teller, so check them for names and numbers they never said.
  const lines: string[] = [];
  for (const [label, text] of [["title", draft.title], ["subtitle", draft.dek]] as const) {
    const n = [...newNames(text, all), ...newNumbers(text, all)];
    if (n.length) lines.push(`The ${label} mentions ${n.join(", ")}, which ${n.length > 1 ? "don't" : "doesn't"} appear in what you said.`);
  }
  return { bySentence, keptPct: total ? Math.round((kept / total) * 100) : 100, flagged, leftOut, lines };
}

// The draft as plain chapters for publishing: sentences joined into paragraphs, the chosen line as the highlight.
export function toPublishable(d: TellDraft) {
  // Readers choose what resonates; the teller doesn't pick a line for them.
  return {
    title: d.title, dek: d.dek, tags: d.tags, highlight: "", doc: d.doc ?? null,
    chapters: d.chapters.map((c) => ({ title: c.title, paragraphs: c.paragraphs.map((p) => p.map((s) => s.text.trim()).filter(Boolean).join(" ")).filter(Boolean) })),
  };
}

let seq = 0;
export const sid = () => `s${Date.now().toString(36)}${(seq++).toString(36)}`;

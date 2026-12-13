import type { JSONContent } from "@tiptap/core";

// A formatted story body, as the editor keeps it (Tiptap JSON). The plain `chapters` are always derived from it too,
// so search, reader highlights and comments keep working on plain text.
export type RichDoc = JSONContent;

// Choices the editor offers. The renderer only draws these values, so a stored document can't inject other styles.
export const FONTS = [
  { key: "", name: "Default font", css: "" },
  { key: "serif", name: "Newsreader", css: "var(--serif), Georgia, serif" },
  { key: "book", name: "Lora", css: "var(--f-book), Georgia, serif" },
  { key: "display", name: "Playfair", css: "var(--f-display), Georgia, serif" },
  { key: "sans", name: "DM Sans", css: "var(--sans), system-ui, sans-serif" },
  { key: "modern", name: "Space Grotesk", css: "var(--f-modern), system-ui, sans-serif" },
  { key: "round", name: "Nunito", css: "var(--f-round), system-ui, sans-serif" },
  { key: "tall", name: "Oswald", css: "var(--f-tall), Impact, sans-serif" },
  { key: "hand", name: "Handwritten", css: "var(--f-hand), cursive" },
  { key: "type", name: "Typewriter", css: "var(--f-type), Courier, monospace" },
  { key: "mono", name: "Monospace", css: "ui-monospace, Menlo, monospace" },
];
export const SIZES = [
  { css: "16px", name: "Small" },
  { css: "", name: "Normal" },
  { css: "24px", name: "Large" },
  { css: "32px", name: "Huge" },
];
// Text colors, chosen to stay readable on the light page. Grouped in rows of warm, cool and quiet tones.
export const COLORS = [
  { css: "", name: "Default" },
  { css: "#b8901c", name: "Gold" },
  { css: "#c2621f", name: "Orange" },
  { css: "#b5483a", name: "Terracotta" },
  { css: "#b02a37", name: "Crimson" },
  { css: "#b4536a", name: "Rose" },
  { css: "#a33d7a", name: "Berry" },
  { css: "#6b4fa0", name: "Plum" },
  { css: "#5b5fc7", name: "Indigo" },
  { css: "#3b6fa8", name: "Sky" },
  { css: "#1f3f6b", name: "Navy" },
  { css: "#1f7a7a", name: "Teal" },
  { css: "#4f8052", name: "Sage" },
  { css: "#2f5d3a", name: "Forest" },
  { css: "#6f7a2a", name: "Olive" },
  { css: "#7a5233", name: "Brown" },
  { css: "#4a5568", name: "Slate" },
  { css: "#6b6b7b", name: "Gray" },
];
export const ALIGNS = ["left", "center", "right"] as const;

const okFont = (v: unknown) => FONTS.some((f) => f.css && f.css === v);
const okSize = (v: unknown) => SIZES.some((s) => s.css && s.css === v);
const okColor = (v: unknown) => COLORS.some((c) => c.css && c.css === v);
export const okAlign = (v: unknown): v is (typeof ALIGNS)[number] => ALIGNS.includes(v as (typeof ALIGNS)[number]) && v !== "left";

// The inline style a text node's textStyle mark may carry, keeping only allowed values.
export function markStyle(attrs: Record<string, unknown> | undefined) {
  const s: Record<string, string> = {};
  if (!attrs) return s;
  if (okFont(attrs.fontFamily)) s.fontFamily = attrs.fontFamily as string;
  if (okSize(attrs.fontSize)) s.fontSize = attrs.fontSize as string;
  if (okColor(attrs.color)) s.color = attrs.color as string;
  return s;
}

// The formatting of one stretch of a paragraph's text, for the story page.
export type Fmt = { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; style?: Record<string, string>; href?: string };
export type Run = { start: number; end: number; fmt: Fmt };
export type LayoutPara = { text: string; kind: "p" | "h3" | "quote" | "li" | "oli"; align?: string; ruleBefore?: boolean; runs: Run[] };
export type LayoutChapter = { title: string; align?: string; runs?: Run[]; paragraphs: LayoutPara[] };

function fmtOf(marks: JSONContent["marks"]): Fmt {
  const f: Fmt = {};
  for (const m of marks || []) {
    if (m.type === "bold") f.bold = true;
    else if (m.type === "italic") f.italic = true;
    else if (m.type === "underline") f.underline = true;
    else if (m.type === "strike") f.strike = true;
    else if (m.type === "textStyle") { const st = markStyle(m.attrs); if (Object.keys(st).length) f.style = st; }
    else if (m.type === "link" && typeof m.attrs?.href === "string" && /^https?:\/\//.test(m.attrs.href)) f.href = m.attrs.href;
  }
  return f;
}
const plainFmt = (f: Fmt) => !f.bold && !f.italic && !f.underline && !f.strike && !f.style && !f.href;

// One block's text with whitespace collapsed and trimmed (same as clean(textOf(n))), and where each format applies.
function flatten(n: JSONContent): { text: string; runs: Run[] } {
  const segs: { text: string; fmt: Fmt }[] = [];
  const walk = (x: JSONContent) => {
    if (x.type === "text") segs.push({ text: x.text || "", fmt: fmtOf(x.marks) });
    else if (x.type === "hardBreak") segs.push({ text: " ", fmt: {} });
    else (x.content || []).forEach(walk);
  };
  walk(n);
  let out = "";
  const runs: Run[] = [];
  for (const sg of segs) {
    const start = out.length;
    for (const ch of sg.text) {
      if (/\s/.test(ch)) { if (out && !out.endsWith(" ")) out += " "; }
      else out += ch;
    }
    if (out.length > start && !plainFmt(sg.fmt)) runs.push({ start, end: out.length, fmt: sg.fmt });
  }
  const text = out.trimEnd();
  return { text, runs: runs.map((r) => ({ ...r, end: Math.min(r.end, text.length) })).filter((r) => r.end > r.start) };
}

// Sections of formatted paragraphs: a top-level heading (level 1 or 2) starts a section.
export function docLayout(doc: RichDoc): LayoutChapter[] {
  const out: LayoutChapter[] = [];
  let rule = false;
  const alignOf = (n: JSONContent) => (okAlign(n.attrs?.textAlign) ? (n.attrs!.textAlign as string) : undefined);
  const push = (n: JSONContent, kind: LayoutPara["kind"], align = alignOf(n)) => {
    const { text, runs } = flatten(n);
    if (!text) return;
    if (!out.length) out.push({ title: "", paragraphs: [] });
    out.at(-1)!.paragraphs.push({ text, kind, align, runs, ...(rule ? { ruleBefore: true } : {}) });
    rule = false;
  };
  for (const n of doc.content || []) {
    if (n.type === "heading" && (n.attrs?.level ?? 2) <= 2) { const f = flatten(n); out.push({ title: f.text, align: alignOf(n), runs: f.runs, paragraphs: [] }); rule = false; continue; }
    if (n.type === "horizontalRule") { rule = true; continue; }
    if (n.type === "bulletList" || n.type === "orderedList") { (n.content || []).forEach((c) => push(c, n.type === "bulletList" ? "li" : "oli", alignOf(c.content?.[0] || {}))); continue; }
    if (n.type === "blockquote") { (n.content || []).forEach((c) => push(c, "quote")); continue; }
    push(n, n.type === "heading" ? "h3" : "p");
  }
  return out.filter((c) => c.paragraphs.length); // matches publishStory, which drops empty sections
}

// Plain sections from a formatted body, for search, highlights and comments.
export function docToChapters(doc: RichDoc): { title: string; paragraphs: string[] }[] {
  return docLayout(doc).map((c) => ({ title: c.title, paragraphs: c.paragraphs.map((p) => p.text) }));
}

// A formatted body from plain sections (the shaped draft), to start the editor.
export function chaptersToDoc(chapters: { title: string; paragraphs: string[] }[]): RichDoc {
  const content: JSONContent[] = [];
  chapters.forEach((c, i) => {
    if (c.title || (chapters.length > 1 && i > 0)) content.push({ type: "heading", attrs: { level: 2 }, content: c.title ? [{ type: "text", text: c.title }] : [] });
    c.paragraphs.forEach((p) => content.push({ type: "paragraph", content: p ? [{ type: "text", text: p }] : [] }));
  });
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

// Keep stored documents small and of the expected shape.
export function sanitizeDoc(doc: unknown): RichDoc | null {
  if (!doc || typeof doc !== "object" || (doc as RichDoc).type !== "doc") return null;
  const json = JSON.stringify(doc);
  return json.length <= 300_000 ? (JSON.parse(json) as RichDoc) : null;
}

// How a story looks to readers, chosen by the teller. Stored on stories.look and stories.accent (migration 0006).
export const LOOKS = [
  { key: "classic", name: "Classic", blurb: "Numbered chapters, like a book." },
  { key: "journal", name: "Journal", blurb: "Loose and personal, like notes to yourself." },
  { key: "spotlight", name: "Spotlight", blurb: "Your opening lines in large type." },
  { key: "timeline", name: "Timeline", blurb: "Each chapter a step along a line." },
] as const;
export const ACCENTS = [
  { key: "gold", name: "Gold", color: "#c9a227" },
  { key: "sage", name: "Sage", color: "#4f8052" },
  { key: "sky", name: "Sky", color: "#3b6fa8" },
  { key: "rose", name: "Rose", color: "#b4536a" },
] as const;
export type Look = (typeof LOOKS)[number]["key"];
export type Accent = (typeof ACCENTS)[number]["key"];
export const isLook = (x: unknown): x is Look => LOOKS.some((l) => l.key === x);
export const isAccent = (x: unknown): x is Accent => ACCENTS.some((a) => a.key === x);
export const accentColor = (a: string | null | undefined) => ACCENTS.find((x) => x.key === a)?.color ?? ACCENTS[0].color;
export const lookClass = (look: string | null | undefined, accent: string | null | undefined) => `look-${isLook(look) ? look : "classic"} accent-${isAccent(accent) ? accent : "gold"}`;

"use server";
import { requireProfile } from "../profile";
import { paragraphStarts, shape, type ShapeMode, type ShapeResult } from "./pipeline";
import { MAX_WORDS, toUnits, wordCount, type Take, type Unit } from "./text";

// Turn what the teller said and typed into an editable draft. Nothing is saved or published here, and no audio ever
// reaches the server: browser dictation sends only the words.
export async function shapeTelling(takes: Take[], mode: ShapeMode, starter: string | null, fromStoryId: string | null): Promise<ShapeResult & { units: Unit[] }> {
  const { supabase } = await requireProfile();
  const clean = takes
    .filter((t) => (t.kind === "spoken" || t.kind === "typed") && typeof t.text === "string" && t.text.trim())
    .slice(0, 200)
    .map((t) => ({ id: String(t.id), kind: t.kind, text: t.text }));
  const total = clean.reduce((n, t) => n + wordCount(t.text), 0);
  if (total > MAX_WORDS) throw new Error(`That's about ${total.toLocaleString()} words, more than can be shaped in one go (about ${MAX_WORDS.toLocaleString()}). Trim it or split it into two stories.`);
  if (mode !== "shape" && clean.some((t) => t.kind === "spoken")) mode = "shape";
  const units = toUnits(clean);
  if (!units.length) throw new Error("Say or type a little first.");

  let prompt: string | null = null;
  if (fromStoryId) {
    const { data } = await supabase.from("story_feed").select("chapters, highlight").eq("id", fromStoryId).maybeSingle();
    if (data?.highlight) prompt = data.chapters[data.highlight.chapter]?.paragraphs[data.highlight.paragraph] ?? null;
  }
  const r = await shape(units, mode, { prompt, starter: starter?.slice(0, 200) || null, starts: paragraphStarts(clean) });
  return { ...r, units };
}

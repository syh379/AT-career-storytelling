"use server";
import { requireProfile } from "./profile";
import { draftFromTranscript } from "./draft";

// Turn a dictated (or pasted) free-form account into an editable draft. Nothing is saved here.
export async function makeDictatedDraft(transcript: string, fromStoryId: string | null) {
  const { supabase } = await requireProfile();
  let prompt: string | null = null;
  if (fromStoryId) {
    const { data } = await supabase.from("story_feed").select("chapters, highlight").eq("id", fromStoryId).maybeSingle();
    if (data?.highlight) prompt = data.chapters[data.highlight.chapter]?.paragraphs[data.highlight.paragraph] ?? null;
  }
  return draftFromTranscript(transcript.slice(0, 12000), prompt);
}

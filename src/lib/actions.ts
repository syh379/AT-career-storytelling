"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { draftFromAnswers, type Draft } from "./draft";
import { THEMES } from "./types";

async function me() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, uid: user.id };
}

type Anchor = { chapter: number; paragraph: number };
type Span = { start: number; end: number; quote: string } | null;
const anchorOf = (a: Anchor) => ({ chapter: Math.max(0, Math.floor(a.chapter)), paragraph: Math.max(0, Math.floor(a.paragraph)) });
const spanOf = (s: Span) =>
  s && s.end > s.start && s.start >= 0
    ? { start_offset: Math.floor(s.start), end_offset: Math.floor(s.end), quote: s.quote.trim().slice(0, 600) || null }
    : { start_offset: null, end_offset: null };
const KINDS = ["same", "question", "different"];

export async function postComment(storyId: string, body: string, parentId: string | null, at: Anchor, span: Span = null, kind: string | null = null) {
  const { supabase, uid } = await me();
  const text = body.trim().slice(0, 2000);
  if (!text) return;
  const { error } = await supabase.from("comments").insert({
    story_id: storyId, author_id: uid, body: text, parent_id: parentId, ...anchorOf(at),
    ...(parentId ? {} : spanOf(span)), kind: !parentId && kind && KINDS.includes(kind) ? kind : null,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/story/${storyId}`);
}

export async function sendNote(storyId: string, body: string, question: string, at: Anchor) {
  const { supabase, uid } = await me();
  const { error } = await supabase.from("notes").insert({ story_id: storyId, sender_id: uid, body: body.trim().slice(0, 2000) || null, question: question.trim().slice(0, 500) || null, ...anchorOf(at) });
  if (error) throw new Error(error.message);
}

// One highlight = one sentence. on: save these sentences as yours. off: remove every highlight of yours that overlaps
// them (including an older whole-paragraph highlight), so a sentence is never half yours.
export async function setHighlight(storyId: string, at: Anchor, on: boolean, spans: { start: number; end: number; quote: string }[]) {
  const { supabase, uid } = await me();
  const a = anchorOf(at);
  const rs = spans.map(spanOf).filter((r) => r.start_offset != null).slice(0, 20);
  if (!rs.length) return;
  if (on) {
    const { error } = await supabase.from("highlights").insert(rs.map((r) => ({ story_id: storyId, user_id: uid, ...a, ...r })));
    if (error && error.code === "23505") { // some already saved: insert one by one, skipping duplicates
      for (const r of rs) {
        const { error: e } = await supabase.from("highlights").insert({ story_id: storyId, user_id: uid, ...a, ...r });
        if (e && e.code !== "23505") throw new Error(e.message);
      }
    } else if (error) throw new Error(error.message);
  } else {
    const ov = rs.map((r) => `and(start_offset.lt.${r.end_offset},end_offset.gt.${r.start_offset})`).join(",");
    const { error } = await supabase.from("highlights").delete().eq("story_id", storyId).eq("user_id", uid)
      .eq("chapter", a.chapter).eq("paragraph", a.paragraph).or(`start_offset.is.null,${ov}`);
    if (error) throw new Error(error.message);
  }
  revalidatePath(`/story/${storyId}`);
  revalidatePath("/me");
}

export async function toggleSave(storyId: string, saved: boolean) {
  const { supabase, uid } = await me();
  if (saved) await supabase.from("saves").delete().eq("user_id", uid).eq("story_id", storyId);
  else await supabase.from("saves").insert({ user_id: uid, story_id: storyId });
  revalidatePath(`/story/${storyId}`);
  revalidatePath("/saved");
}

export async function makeDraft(answers: string[], fromStoryId: string | null) {
  await me();
  let prompt: string | null = null;
  if (fromStoryId) {
    const { supabase } = await me();
    const { data } = await supabase.from("story_feed").select("chapters, highlight").eq("id", fromStoryId).maybeSingle();
    if (data?.highlight) prompt = data.chapters[data.highlight.chapter]?.paragraphs[data.highlight.paragraph] ?? null;
  }
  return draftFromAnswers(answers.map((a) => a.slice(0, 4000)), prompt);
}

export async function publishStory(draft: Draft, visibility: "named" | "description" | "anonymous", linkedStoryId: string | null) {
  const { supabase, uid } = await me();
  const chapters = draft.chapters
    .map((c) => ({ title: c.title.trim().slice(0, 120), paragraphs: c.paragraphs.map((p) => p.trim()).filter(Boolean) }))
    .filter((c) => c.paragraphs.length);
  if (!draft.title.trim() || !chapters.length) throw new Error("A story needs a title and some text.");
  // place the highlight: split it out of the paragraph that contains it, or append it to the first chapter
  const hl = draft.highlight.trim();
  let highlight: { chapter: number; paragraph: number } | null = null;
  if (hl) {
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
  let moment: string | null = null;
  if (linkedStoryId) {
    const { data } = await supabase.from("story_feed").select("moment").eq("id", linkedStoryId).maybeSingle();
    moment = data?.moment ?? null;
  }
  const { data, error } = await supabase.from("stories").insert({
    author_id: uid,
    title: draft.title.trim().slice(0, 160),
    dek: draft.dek.trim().slice(0, 300),
    tags: draft.tags.filter((t) => THEMES.includes(t)).slice(0, 3),
    chapters, highlight, visibility, moment, linked_story_id: linkedStoryId,
  }).select("id").single();
  if (error) throw new Error(error.message);
  revalidatePath("/");
  redirect(`/story/${data.id}`);
}

export async function setVisibility(storyId: string, visibility: "named" | "description" | "anonymous") {
  const { supabase } = await me();
  await supabase.from("stories").update({ visibility }).eq("id", storyId);
  revalidatePath("/me");
  revalidatePath(`/story/${storyId}`);
}

export async function unpublish(storyId: string) {
  const { supabase } = await me();
  await supabase.from("stories").delete().eq("id", storyId);
  revalidatePath("/me");
  redirect("/me");
}

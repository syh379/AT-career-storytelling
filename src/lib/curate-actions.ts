"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "./supabase/server";

export type CollectionInput = {
  id: string | null; title: string; note: string; curator: string;
  seasonStart: string | null; seasonEnd: string | null; items: { storyId: string; why: string }[];
};

// Anyone signed in can make collections; the database only lets you change your own.
async function curator() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in again to save.");
  return { supabase, user };
}
// Shown as "Picked by" on a public collection: the profile description, never the private name.
async function myLabel(supabase: Awaited<ReturnType<typeof createClient>>, uid: string) {
  const { data } = await supabase.from("profiles").select("description").eq("id", uid).maybeSingle();
  return String(data?.description || "A reader").slice(0, 80);
}
const day = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
function refresh(id?: string) {
  revalidatePath("/");
  revalidatePath("/me");
  if (id) revalidatePath(`/collections/${id}`);
}

// Saves the whole collection: its details, then its stories in order. Returns the collection's id.
export async function saveCollection(input: CollectionInput): Promise<string> {
  const { supabase, user } = await curator();
  const title = input.title.trim().slice(0, 120);
  if (!title) throw new Error("Give the collection a title.");
  const s0 = day(input.seasonStart), s1 = day(input.seasonEnd);
  if (s0 && s1 && s1 < s0) throw new Error("The season ends before it starts.");
  const row = {
    title, note: input.note.trim().slice(0, 1200), curator_label: input.curator.trim().slice(0, 80) || await myLabel(supabase, user.id),
    season_start: s0, season_end: s1, updated_at: new Date().toISOString(),
  };
  let id = input.id;
  if (id) {
    const { error } = await supabase.from("collections").update(row).eq("id", id);
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await supabase.from("collections").insert({ ...row, curator_id: user.id }).select("id").single();
    if (error) throw new Error(error.message);
    id = data.id as string;
  }
  const seen = new Set<string>();
  const items = input.items.filter((i) => !seen.has(i.storyId) && seen.add(i.storyId)).slice(0, 40)
    .map((i, n) => ({ collection_id: id, story_id: i.storyId, position: n, why: i.why.trim().slice(0, 280) }));
  const { error: delErr } = await supabase.from("collection_items").delete().eq("collection_id", id);
  if (delErr) throw new Error(delErr.message);
  if (items.length) {
    const { error } = await supabase.from("collection_items").insert(items);
    if (error) throw new Error(error.message);
  }
  refresh(id);
  return id;
}

export async function setCollectionPublished(id: string, published: boolean) {
  const { supabase } = await curator();
  if (published) {
    const { data } = await supabase.from("collection_items").select("story_id").eq("collection_id", id).limit(1);
    if (!data?.length) throw new Error("Add at least one story before making it public.");
  }
  const { error } = await supabase.from("collections").update({ published, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh(id);
}

export async function deleteCollection(id: string) {
  const { supabase } = await curator();
  const { error } = await supabase.from("collections").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

// From the Save menu on a story: put the story in one of your collections, or take it out.
export async function setInCollection(collectionId: string, storyId: string, on: boolean) {
  const { supabase } = await curator();
  if (on) {
    const { count } = await supabase.from("collection_items").select("story_id", { count: "exact", head: true }).eq("collection_id", collectionId);
    const { error } = await supabase.from("collection_items").upsert({ collection_id: collectionId, story_id: storyId, position: count ?? 0 }, { onConflict: "collection_id,story_id", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("collection_items").delete().eq("collection_id", collectionId).eq("story_id", storyId);
    if (error) throw new Error(error.message);
  }
  await supabase.from("collections").update({ updated_at: new Date().toISOString() }).eq("id", collectionId);
  refresh(collectionId);
  revalidatePath(`/story/${storyId}`);
}

// From the Save menu: a new private collection with this story in it.
export async function newCollectionWith(title: string, storyId: string): Promise<{ id: string; title: string }> {
  const { supabase, user } = await curator();
  const t = title.trim().slice(0, 120);
  if (!t) throw new Error("Give the collection a name.");
  const { data, error } = await supabase.from("collections").insert({ title: t, curator_id: user.id, curator_label: await myLabel(supabase, user.id) }).select("id").single();
  if (error) throw new Error(error.message);
  const { error: e2 } = await supabase.from("collection_items").insert({ collection_id: data.id, story_id: storyId, position: 0 });
  if (e2) throw new Error(e2.message);
  refresh(data.id);
  return { id: data.id as string, title: t };
}

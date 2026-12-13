import "server-only";
import type { createClient } from "./supabase/server";
import type { FeedStory } from "./types";
import { anthology, assemble, type Collection, type CollectionRow, type EntryRow, type Passage, type PassageRow } from "./collections";

type DB = Awaited<ReturnType<typeof createClient>>;
const COLS = "id, title, note, curator_label, is_seed, season_start, season_end, published";

// Every read tolerates the collections tables not existing yet (before migration 0008), so Explore keeps working.
async function storiesById(supabase: DB, ids: string[]) {
  if (!ids.length) return new Map<string, FeedStory>();
  const { data } = await supabase.from("story_feed").select("*").in("id", [...new Set(ids)]);
  return new Map(((data || []) as FeedStory[]).map((s) => [s.id, s]));
}

async function build(supabase: DB, rows: CollectionRow[]): Promise<Collection[]> {
  if (!rows.length) return [];
  const { data: ent } = await supabase.from("collection_entries").select("collection_id, story_id, position, why").in("collection_id", rows.map((r) => r.id));
  const entries = (ent || []) as EntryRow[];
  return assemble(rows, entries, await storiesById(supabase, entries.map((e) => e.story_id)));
}

export async function publishedCollections(supabase: DB): Promise<Collection[]> {
  const { data, error } = await supabase.from("collections").select(COLS).eq("published", true).order("created_at", { ascending: false });
  return error ? [] : build(supabase, (data || []) as CollectionRow[]);
}

export async function oneCollection(supabase: DB, id: string): Promise<Collection | null> {
  const { data } = await supabase.from("collections").select(COLS).eq("id", id).maybeSingle();
  return data ? (await build(supabase, [data as CollectionRow]))[0] : null;
}

export async function myCollections(supabase: DB, uid: string): Promise<Collection[]> {
  const { data, error } = await supabase.from("collections").select(COLS).eq("curator_id", uid).order("updated_at", { ascending: false });
  return error ? [] : build(supabase, (data || []) as CollectionRow[]);
}

// Published collections a story appears in, for the "In the collection" line on the story page.
export async function collectionsWith(supabase: DB, storyId: string): Promise<{ id: string; title: string }[]> {
  const { data: ent, error } = await supabase.from("collection_entries").select("collection_id").eq("story_id", storyId);
  if (error || !ent?.length) return [];
  const { data } = await supabase.from("collections").select("id, title").eq("published", true).in("id", ent.map((e) => e.collection_id));
  return (data || []) as { id: string; title: string }[];
}

export async function topPassages(supabase: DB, limit = 24): Promise<Passage[]> {
  const { data, error } = await supabase.from("top_passages").select("*").gte("n", 2).order("n", { ascending: false }).limit(200);
  if (error) return [];
  const rows = (data || []) as PassageRow[];
  return anthology(rows, await storiesById(supabase, rows.map((r) => r.story_id)), limit);
}

// Your collections, each marked with whether this story is already in it, for the Save menu.
export type MyPick = { id: string; title: string; published: boolean; has: boolean };
export async function myCollectionsFor(supabase: DB, uid: string, storyId: string): Promise<MyPick[]> {
  const { data, error } = await supabase.from("collections").select("id, title, published").eq("curator_id", uid).order("updated_at", { ascending: false });
  if (error || !data?.length) return [];
  const { data: has } = await supabase.from("collection_items").select("collection_id").eq("story_id", storyId).in("collection_id", data.map((c) => c.id));
  const inIt = new Set((has || []).map((h) => h.collection_id as string));
  return data.map((c) => ({ id: c.id as string, title: c.title as string, published: !!c.published, has: inIt.has(c.id as string) }));
}

export async function isCurator(supabase: DB): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_curator");
  return !error && data === true;
}

import "server-only";
import type { createClient } from "./supabase/server";
import type { FeedStory } from "./types";
import { bylineOf } from "./story";
import type { PickStory } from "@/components/collections/CurateEditor";

type DB = Awaited<ReturnType<typeof createClient>>;

// Every published story you can put in a collection, marking your own, the ones you saved, and writers who
// opted out (those stay visible only to you).
export async function pickable(supabase: DB, uid: string): Promise<PickStory[]> {
  const [{ data }, { data: blocked }, { data: own }, { data: saves }] = await Promise.all([
    supabase.from("story_feed").select("id, title, dek, tags, is_seed, seed_author_key, author_name, author_description, author_affiliation").order("created_at", { ascending: false }).limit(500),
    supabase.rpc("unfeaturable_stories"),
    supabase.from("stories").select("id").eq("author_id", uid),
    supabase.from("saves").select("story_id").eq("user_id", uid),
  ]);
  const mine = new Set((own || []).map((r) => r.id as string)), kept = new Set((saves || []).map((r) => r.story_id as string));
  const no = new Set(((blocked || []) as unknown[]).map(String));
  return ((data || []) as FeedStory[]).sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id))).map((s) => {
    const by = bylineOf(s);
    return { id: s.id, title: s.title, dek: s.dek, tags: s.tags, who: by.primary, whoMore: by.secondary || null, example: by.example, blocked: no.has(s.id), mine: mine.has(s.id), saved: kept.has(s.id) };
  });
}

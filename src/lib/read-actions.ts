"use server";
import { createClient } from "./supabase/server";

// Finished-read tracking. Both calls are best effort: a failure never interrupts reading.
export async function logReadOpen(storyId: string, source: string, visitor: string): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("log_read_open", { p_story: storyId, p_source: source, p_visitor: visitor });
    return typeof data === "string" ? data : null;
  } catch { return null; }
}

export async function logReadFinish(readId: string, seconds: number) {
  try {
    const supabase = await createClient();
    await supabase.rpc("log_read_finish", { p_read: readId, p_seconds: Math.round(seconds) });
  } catch { /* ignore */ }
}

"use server";
import { createClient } from "./supabase/server";

// Who is signed in, for the account menu in the header. Null when signed out.
export async function myAccount(): Promise<{ name: string | null; description: string | null; curator: boolean } | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("display_name, description").eq("id", user.id).maybeSingle();
  const { data: cur } = await supabase.rpc("is_curator");
  return { name: data?.display_name ?? null, description: data?.description ?? null, curator: cur === true };
}

import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

// Every signed-in page needs a profile row (comments, notes, saves and stories reference it).
// Send anyone who has not finished the welcome step there first.
export async function requireProfile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (!profile) redirect("/welcome");
  return { supabase, user };
}

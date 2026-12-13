import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FeedStory } from "@/lib/types";
import WriterPage from "@/components/WriterPage";

// Description-only stories by one writer, found by an alias that cannot be matched to their account or name.
export default async function DescriptionWriter({ params }: { params: Promise<{ alias: string }> }) {
  const { alias } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(alias)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("story_feed").select("*").eq("author_alias", alias).order("created_at", { ascending: false });
  const stories = (data || []) as FeedStory[];
  if (!stories.length) notFound();
  return <WriterPage stories={stories} named={false} />;
}

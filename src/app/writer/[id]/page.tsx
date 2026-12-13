import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FeedStory } from "@/lib/types";
import WriterPage from "@/components/WriterPage";

// Named stories only: story_feed sets author_id on named stories and nowhere else.
export default async function Writer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("story_feed").select("*").eq("author_id", id).order("created_at", { ascending: false });
  const stories = (data || []) as FeedStory[];
  if (!stories.length) notFound();
  return <WriterPage stories={stories} named />;
}

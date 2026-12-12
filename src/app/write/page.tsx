import { createClient } from "@/lib/supabase/server";
import { highlightText } from "@/lib/story";
import type { FeedStory } from "@/lib/types";
import Nav from "@/components/Nav";
import WriteFlow from "./WriteFlow";

export default async function Write({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  let quote: string | null = null, title: string | null = null;
  if (from) {
    const supabase = await createClient();
    const { data } = await supabase.from("story_feed").select("*").eq("id", from).maybeSingle();
    if (data) { quote = highlightText(data as FeedStory); title = (data as FeedStory).title; }
  }
  return (
    <main>
      <h1 className="ask">Every story here started as a moment.</h1>
      <p className="dek">Answer three short questions, by voice or by typing. You get a draft in chapters to edit, and nothing is published until you approve it.</p>
      <WriteFlow fromId={title ? from! : null} fromQuote={quote} fromTitle={title} />
      <Nav active="write" />
    </main>
  );
}

import { requireProfile } from "@/lib/profile";
import { highlightText } from "@/lib/story";
import type { FeedStory } from "@/lib/types";
import Nav from "@/components/Nav";
import WriteFlow from "./WriteFlow";

export default async function Write({ searchParams }: { searchParams: Promise<{ from?: string; mode?: string }> }) {
  const { from, mode } = await searchParams;
  const { supabase } = await requireProfile();
  let quote: string | null = null, title: string | null = null;
  if (from) {
    const { data } = await supabase.from("story_feed").select("*").eq("id", from).maybeSingle();
    if (data) { quote = highlightText(data as FeedStory); title = (data as FeedStory).title; }
  }
  return (
    <main>
      <h1 className="ask">Every story here started as a moment.</h1>
      <p className="dek">Talk it through or answer three short questions. You get a draft in chapters to edit, and nothing is published until you approve it.</p>
      <WriteFlow fromId={title ? from! : null} fromQuote={quote} fromTitle={title} initialMode={mode === "dictate" ? "dictate" : "questions"} />
      <Nav active="write" />
    </main>
  );
}

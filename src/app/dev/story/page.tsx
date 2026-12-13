import { notFound } from "next/navigation";
import type { FeedStory } from "@/lib/types";
import { bylineOf, highlightText } from "@/lib/story";
import { buildReaderData, type CommentDb, type HighlightDb } from "@/lib/reader-data";
import StoryPage from "@/components/reader/StoryPage";
import fixture from "./fixture.json";

// Dev-only preview of the story reader with fixture data (one fictional example story), so the layout can be
// checked without signing in. Returns 404 outside `next dev`; the middleware only lets /dev through in development.
export default async function DevStory({ searchParams }: { searchParams: Promise<{ panel?: string; open?: string; save?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { panel, open, save } = await searchParams;
  const s = fixture.story as unknown as FeedStory;
  const related = (fixture.related as unknown as FeedStory[]).filter((r) => highlightText(r)).map((r) => ({ id: r.id, title: r.title, who: bylineOf(r).primary, quote: highlightText(r)! }));
  const reader = buildReaderData(s, fixture.comments as unknown as CommentDb[], fixture.highlights as unknown as HighlightDb[], related, "dev-preview", true);
  return <StoryPage s={s} reader={reader} inline={panel === "inline"} open={open} saved={!!save} mine={false} fromTitle={null} more={[]} preview={!save}
    picks={save ? [{ id: "a", title: "Before I pick an advisor", published: false, has: true }, { id: "b", title: "What I wish I knew in first semester", published: true, has: false }] : []} />;
}

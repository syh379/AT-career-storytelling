"use client";
import { useEffect, useState } from "react";
import type { FeedStory } from "@/lib/types";
import { buildReaderData } from "@/lib/reader-data";
import { storyRow, type RowDraft } from "@/lib/tell/story-row";
import StoryPage from "@/components/reader/StoryPage";

const PUBLISHED_PREVIEW_KEY = "tell:published-preview";

// Dev-only: the story from the Tell dev preview, built exactly as publishing would save it and drawn by the real
// story page. Nothing is saved. (The dev preview's Publish button opens this.)
export default function DevPublished() {
  const [story, setStory] = useState<FeedStory | null | undefined>(undefined);
  useEffect(() => {
    const raw = sessionStorage.getItem(PUBLISHED_PREVIEW_KEY);
    if (!raw) return setStory(null);
    const { draft, vis, look, accent } = JSON.parse(raw) as { draft: RowDraft; vis: FeedStory["visibility"]; look: string; accent: string };
    const { row, extra } = storyRow(draft, { look, accent });
    setStory({
      id: "dev-published", ...row, ...extra, visibility: vis, moment: null, linked_story_id: null, is_seed: false, created_at: new Date().toISOString(),
      author_id: null, author_description: vis === "anonymous" ? "Anonymous writer" : "Your description", author_affiliation: null, author_bio: null,
      author_name: vis === "named" ? "Your name" : null, seed_author_key: null, author_alias: null,
    } as FeedStory);
  }, []);
  if (process.env.NODE_ENV !== "development") return null;
  if (story === undefined) return null;
  if (story === null) return <main className="wide"><p>Nothing to show. Use Publish in the Tell dev preview first.</p></main>;
  const reader = buildReaderData(story, [], [], [], "dev-preview", false);
  return <StoryPage s={story} reader={reader} inline={false} saved={false} mine={false} fromTitle={null} more={[]} preview />;
}

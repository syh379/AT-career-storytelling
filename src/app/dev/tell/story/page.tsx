import { notFound } from "next/navigation";
import type { FeedStory } from "@/lib/types";
import { buildReaderData, type CommentDb, type HighlightDb } from "@/lib/reader-data";
import { chaptersToDoc, type RichDoc } from "@/lib/richdoc";
import StoryPage from "@/components/reader/StoryPage";
import type { OwnerData } from "@/components/reader/OwnerPanel";
import fixture from "../../story/fixture.json";

// Dev-only: the fictional fixture story with formatting from the Tell editor applied, to check that the story page
// draws it and that reader highlights and comments still line up. 404 outside `next dev`.
export default async function DevRichStory({ searchParams }: { searchParams: Promise<{ owner?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const s = fixture.story as unknown as FeedStory;
  const doc = chaptersToDoc(s.chapters) as RichDoc;
  const blocks = doc.content!;
  const firstPara = blocks.findIndex((b) => b.type === "paragraph");
  const p0 = blocks[firstPara].content![0];
  const words = (p0.text || "").split(" ");
  // bold rose opening words, a quote, a centered heading, and a divider line
  blocks[firstPara].content = [
    { type: "text", text: words.slice(0, 4).join(" "), marks: [{ type: "bold" }, { type: "textStyle", attrs: { color: "#b4536a" } }] },
    { type: "text", text: " " + words.slice(4).join(" ") },
  ];
  const q = blocks.findIndex((b, i) => i > firstPara && b.type === "paragraph");
  blocks[q] = { type: "blockquote", content: [{ ...blocks[q], content: blocks[q].content!.map((t) => ({ ...t, marks: [{ type: "italic" }] })) }] };
  const h = blocks.findIndex((b) => b.type === "heading");
  if (h >= 0) blocks[h] = { ...blocks[h], attrs: { ...blocks[h].attrs, textAlign: "center" } };
  blocks.splice(q + 1, 0, { type: "horizontalRule" });
  const story = { ...s, doc, look: "classic", accent: "rose" } as FeedStory;
  const reader = buildReaderData(story, fixture.comments as unknown as CommentDb[], fixture.highlights as unknown as HighlightDb[], [], "dev-preview", true);
  // ?owner=1 shows the writer's panel, with the fixture's highlights and comments counted.
  const hl = fixture.highlights as unknown as { chapter: number; paragraph: number; n: number }[];
  const owner: OwnerData | undefined = (await searchParams).owner ? {
    id: "dev", createdAt: s.created_at, visibility: s.visibility, look: "classic", accent: "rose", tags: s.tags,
    words: s.chapters.reduce((n, c) => n + c.paragraphs.join(" ").split(/\s+/).length, 0),
    comments: fixture.comments.length, highlights: hl.reduce((n, h) => n + h.n, 0),
    top: [...hl].sort((a, b) => b.n - a.n).slice(0, 3).map((h) => ({ ...h, text: s.chapters[h.chapter]?.paragraphs[h.paragraph] || "" })),
    notes: [{ id: "n1", who: "Second-year PhD student", example: true, when: "2d", on: s.chapters[0].paragraphs[0], body: "I made the same list. Reading yours made me cross half of mine out.", question: null }],
  } : undefined;
  return <StoryPage s={story} reader={reader} inline={false} saved={false} mine={!!owner} fromTitle={null} more={[]} preview owner={owner} />;
}

import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/profile";
import type { FeedStory } from "@/lib/types";
import { bylineOf, highlightText } from "@/lib/story";
import StoryPage from "@/components/reader/StoryPage";
import { buildReaderData, type CommentDb, type HighlightDb } from "@/lib/reader-data";


export default async function Story({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; panel?: string; open?: string }> }) {
  const { id } = await params;
  const { from, panel, open } = await searchParams;
  const { supabase, user } = await requireProfile();
  const { data } = await supabase.from("story_feed").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const s = data as FeedStory;
  const { data: own } = await supabase.from("stories").select("id").eq("id", id).maybeSingle();
  const mine = !!own;

  const [{ data: cm }, { data: saved }, { data: fromStory }, { data: hc }] = await Promise.all([
    supabase.from("comments").select("id, parent_id, body, created_at, author_id, seed_author, chapter, paragraph, start_offset, end_offset, quote, kind, profiles(description)").eq("story_id", id).order("created_at", { ascending: true }),
    supabase.from("saves").select("story_id").eq("story_id", id).maybeSingle(),
    from ? supabase.from("story_feed").select("id, title").eq("id", from).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("highlight_counts").select("chapter, paragraph, start_offset, end_offset, n, mine").eq("story_id", id),
  ]);

  // related: same shared moment, or linked to/from this story
  const ors = [`linked_story_id.eq.${id}`];
  if (s.moment) ors.push(`moment.eq.${s.moment}`);
  if (s.linked_story_id) ors.push(`id.eq.${s.linked_story_id}`);
  const { data: rel } = await supabase.from("story_feed").select("*").or(ors.join(",")).neq("id", id).limit(12);
  const related = ((rel || []) as FeedStory[]).filter((r) => highlightText(r)).map((r) => ({ id: r.id, title: r.title, who: bylineOf(r).primary, quote: highlightText(r)! }));

  // more from the same writer, on the same kind of page: named, description-only, or seeded
  const sameWriter = s.author_id ? ["author_id", s.author_id] : s.author_alias ? ["author_alias", s.author_alias] : s.seed_author_key ? ["seed_author_key", s.seed_author_key] : null;
  const { data: more } = sameWriter
    ? await supabase.from("story_feed").select("id,title,dek").eq(sameWriter[0], sameWriter[1]).neq("id", id).limit(3)
    : { data: [] };

  const reader = buildReaderData(s, (cm || []) as unknown as CommentDb[], (hc || []) as HighlightDb[], related, user.id, !mine && !s.is_seed);
  return (
    <StoryPage s={s} reader={reader} inline={panel === "inline"} open={open} saved={!!saved} mine={mine}
      fromTitle={(fromStory as { title: string } | null)?.title ?? null} more={(more || []) as { id: string; title: string; dek: string }[]} />
  );
}


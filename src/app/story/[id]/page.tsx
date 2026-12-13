import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/profile";
import type { FeedStory } from "@/lib/types";
import { ago, bylineOf, highlightText } from "@/lib/story";
import type { OwnerData } from "@/components/reader/OwnerPanel";
import StoryPage from "@/components/reader/StoryPage";
import { collectionsWith, myCollectionsFor } from "@/lib/collections-data";
import { buildReaderData, type CommentDb, type HighlightDb } from "@/lib/reader-data";


export default async function Story({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; panel?: string; open?: string; as?: string }> }) {
  const { id } = await params;
  const { from, panel, open, as } = await searchParams;
  const { supabase, user } = await requireProfile();
  const { data } = await supabase.from("story_feed").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const s = data as FeedStory;
  const { data: own } = await supabase.from("stories").select("id").eq("id", id).maybeSingle();
  const mine = !!own;
  // Your own story opens as readers see it, unless you came from Your stories to work on it (?as=writer).
  const writing = mine && as === "writer";

  const [{ data: cm }, { data: saved }, { data: fromStory }, { data: hc }, inColls, picks] = await Promise.all([
    supabase.from("comments").select("id, parent_id, body, created_at, author_id, seed_author, chapter, paragraph, start_offset, end_offset, quote, kind, profiles(description)").eq("story_id", id).order("created_at", { ascending: true }),
    supabase.from("saves").select("story_id").eq("story_id", id).maybeSingle(),
    from ? supabase.from("story_feed").select("id, title").eq("id", from).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("highlight_counts").select("chapter, paragraph, start_offset, end_offset, n, mine").eq("story_id", id),
    collectionsWith(supabase, id),
    myCollectionsFor(supabase, user.id, id),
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

  // The writer's own panel beside the story: notes (RLS: only sender or author), counts, top highlights.
  let owner: OwnerData | undefined;
  if (writing) {
    const [{ data: notes }, { data: row }] = await Promise.all([
      supabase.from("notes").select("id, body, question, created_at, chapter, paragraph, seed_author, profiles(description)").eq("story_id", id).order("created_at", { ascending: false }),
      supabase.from("stories").select("created_at, visibility, look, accent, tags").eq("id", id).maybeSingle(),
    ]);
    const para = (c: number | null, p: number | null) => (c == null || p == null ? null : s.chapters[c]?.paragraphs[p] ?? null);
    const hcs = (hc || []) as { chapter: number; paragraph: number; n: number }[];
    const byPara = new Map<string, { chapter: number; paragraph: number; n: number }>();
    for (const h of hcs) { const k = `${h.chapter}:${h.paragraph}`; const e = byPara.get(k); if (e) e.n += h.n; else byPara.set(k, { chapter: h.chapter, paragraph: h.paragraph, n: h.n }); }
    type NoteRow = { id: string; body: string | null; question: string | null; created_at: string; chapter: number | null; paragraph: number | null; seed_author: { description?: string; example?: boolean } | null; profiles: { description: string } | { description: string }[] | null };
    owner = {
      id, createdAt: row?.created_at ?? s.created_at, visibility: (row?.visibility ?? s.visibility) as OwnerData["visibility"],
      look: row?.look ?? s.look ?? null, accent: row?.accent ?? s.accent ?? null, tags: row?.tags ?? s.tags,
      words: s.chapters.reduce((n, c) => n + c.paragraphs.join(" ").split(/\s+/).filter(Boolean).length, 0),
      comments: (cm || []).length,
      highlights: hcs.reduce((n, h) => n + h.n, 0),
      top: [...byPara.values()].sort((a, b) => b.n - a.n).slice(0, 3).map((h) => ({ ...h, text: para(h.chapter, h.paragraph) || "" })).filter((h) => h.text),
      notes: ((notes || []) as unknown as NoteRow[]).map((x) => ({
        id: x.id, who: (Array.isArray(x.profiles) ? x.profiles[0]?.description : x.profiles?.description) || x.seed_author?.description || "A reader",
        example: !!x.seed_author?.example, when: ago(x.created_at), on: para(x.chapter, x.paragraph), body: x.body, question: x.question,
      })),
    };
  }

  const reader = buildReaderData(s, (cm || []) as unknown as CommentDb[], (hc || []) as HighlightDb[], related, user.id, !mine && !s.is_seed);
  return (
    <StoryPage s={s} reader={reader} owner={owner} collections={inColls} picks={picks} inline={panel === "inline"} open={open} saved={!!saved} mine={writing}
      fromTitle={(fromStory as { title: string } | null)?.title ?? null} more={(more || []) as { id: string; title: string; dek: string }[]} />
  );
}


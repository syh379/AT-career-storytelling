import { requireProfile } from "@/lib/profile";
import type { FeedStory } from "@/lib/types";
import ProfileView, { type Mine, type MyComment } from "./ProfileView";
import { myCollections } from "@/lib/collections-data";
import { setCollectionPublished } from "@/lib/curate-actions";


// One line per highlight; a highlight that runs across a paragraph break is stored as one row per paragraph, so join them.
type HlRow = { chapter: number; paragraph: number; start_offset: number | null; end_offset: number | null; quote: string | null };
function joinAcrossParagraphs(story: FeedStory, rows: HlRow[]) {
  const order = story.chapters.flatMap((ch, c) => ch.paragraphs.map((_, p) => `${c}:${p}`));
  const items = rows.map((h) => {
    const para = story.chapters[h.chapter]?.paragraphs[h.paragraph] ?? "";
    const s = h.start_offset ?? 0, e = h.end_offset ?? para.length;
    return { c: h.chapter, p: h.paragraph, i: order.indexOf(`${h.chapter}:${h.paragraph}`), s, e, len: para.length, text: para.slice(s, e) };
  }).filter((x) => x.text && x.i >= 0).sort((a, b) => a.i - b.i || a.s - b.s);
  const out: { text: string; c: number; p: number }[] = [];
  let prev: (typeof items)[number] | null = null;
  for (const x of items) {
    if (prev && prev.e >= prev.len && x.s === 0 && x.i === prev.i + 1) out[out.length - 1].text += "\n\n" + x.text;
    else out.push({ text: x.text, c: x.c, p: x.p });
    prev = x;
  }
  return out;
}


// A personal masthead (who you are, at a glance) over an index of your stories you can search and filter by theme.
export default async function Profile({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; tag?: string }> }) {
  const { tab: tabParam, q: qParam, tag } = await searchParams;
  const tab = tabParam === "saved" ? "saved" : tabParam === "highlights" ? "highlights" : tabParam === "collections" ? "collections" : "published";
  const q = (qParam || "").trim().toLowerCase();
  const { supabase, user } = await requireProfile();

  const [{ data: profile }, { data: mine }, { data: saves }, { data: hls }, colls, { data: myCms }] = await Promise.all([
    supabase.from("profiles").select("display_name, description, affiliation, bio").eq("id", user.id).maybeSingle(),
    supabase.from("stories").select("id, title, dek, visibility, created_at, tags, chapters, look, accent").eq("author_id", user.id).order("created_at", { ascending: false }),
    supabase.from("saves").select("story_id, created_at").order("created_at", { ascending: false }),
    supabase.from("highlights").select("story_id, chapter, paragraph, start_offset, end_offset, quote, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
    myCollections(supabase, user.id),
    supabase.from("comments").select("story_id, chapter, paragraph, start_offset, end_offset, body, kind, parent_id, created_at").eq("author_id", user.id).order("created_at", { ascending: false }).limit(200),
  ]);
  const published = (mine || []) as Mine[];
  const ids = published.map((s) => s.id);
  const [{ data: cms }, { data: hcs }] = ids.length
    ? await Promise.all([
        supabase.from("comments").select("story_id").in("story_id", ids),
        supabase.from("highlight_counts").select("story_id, n").in("story_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const tally = (rows: { story_id: string; n?: number }[] | null) => (rows || []).reduce<Record<string, number>>((m, r) => ({ ...m, [r.story_id]: (m[r.story_id] || 0) + (r.n ?? 1) }), {});
  const commentsBy = tally(cms as { story_id: string }[]), highlightsBy = tally(hcs as { story_id: string; n: number }[]);

  const savedIds = (saves || []).map((s) => s.story_id);
  let saved: FeedStory[] = [];
  if (tab === "saved" && savedIds.length) {
    const { data } = await supabase.from("story_feed").select("*").in("id", savedIds);
    const byId = new Map(((data || []) as FeedStory[]).map((s) => [s.id, s]));
    saved = savedIds.map((id) => byId.get(id)).filter((s): s is FeedStory => !!s);
  }

  // your highlights, newest first, grouped by story
  type Hl = { story_id: string; chapter: number; paragraph: number; start_offset: number | null; end_offset: number | null; quote: string | null };
  const myHl = (hls || []) as Hl[];
  let hlGroups: { story: FeedStory; lines: { text: string; c: number; p: number }[]; comments: MyComment[] }[] = [];
  type Cm = { story_id: string; chapter: number | null; paragraph: number | null; start_offset: number | null; end_offset: number | null; body: string; kind: string | null; parent_id: string | null; created_at: string };
  const myCm = (myCms || []) as Cm[];
  if (tab === "highlights" && (myHl.length || myCm.length)) {
    // stories ordered by your latest highlight or comment on them
    const latest = new Map<string, string>();
    for (const r of [...(hls || []) as { story_id: string; created_at: string }[], ...myCm]) if ((latest.get(r.story_id) || "") < r.created_at) latest.set(r.story_id, r.created_at);
    const hids = [...latest.keys()].sort((a, b) => (latest.get(b) || "").localeCompare(latest.get(a) || ""));
    const { data } = await supabase.from("story_feed").select("*").in("id", hids);
    const byId = new Map(((data || []) as FeedStory[]).map((s) => [s.id, s]));
    hlGroups = hids.map((id) => byId.get(id)).filter((s): s is FeedStory => !!s).map((story) => ({
      story,
      lines: joinAcrossParagraphs(story, myHl.filter((h) => h.story_id === story.id)),
      comments: myCm.filter((m) => m.story_id === story.id).map((m): MyComment => {
        const para = m.chapter == null || m.paragraph == null ? "" : story.chapters[m.chapter]?.paragraphs[m.paragraph] ?? "";
        const bit = para.slice(m.start_offset ?? 0, m.end_offset ?? para.length);
        return { body: m.body, kind: m.kind, reply: !!m.parent_id, quote: bit.length > 180 ? bit.slice(0, 177).trimEnd() + "…" : bit, c: m.chapter, p: m.paragraph, at: m.created_at };
      }),
    }));
  }

  // search and theme filter apply to whichever list is showing
  const hit = (title: string, dek: string, tags: string[] | null, body = "") =>
    (!q || `${title} ${dek} ${(tags || []).join(" ")} ${body}`.toLowerCase().includes(q)) && (!tag || (tags || []).includes(tag));
  const pubShown = published.filter((s) => hit(s.title, s.dek, s.tags, s.chapters.flatMap((c) => c.paragraphs).join(" ")));
  const savedShown = saved.filter((s) => hit(s.title, s.dek, s.tags));
  const hlShown = hlGroups.filter((g) => hit(g.story.title, g.story.dek, g.story.tags, [...g.lines.map((l) => l.text), ...(g.comments || []).map((m) => m.body)].join(" ")));
  const pool = tab === "published" ? published.map((s) => s.tags || []) : tab === "saved" ? saved.map((s) => s.tags) : hlGroups.map((g) => g.story.tags);
  const themes = [...new Set(pool.flat())].sort();

  return <ProfileView {...{ profile, tab, qParam, tag, published, pubShown, saved, savedShown, savedCount: savedIds.length, hlGroups, hlShown, hlCount: myHl.length + myCm.length, themes, commentsBy, highlightsBy, q, colls, publish: setCollectionPublished }} />;
}

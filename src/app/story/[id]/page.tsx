import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/profile";
import type { FeedStory } from "@/lib/types";
import { ago, bylineOf, highlightText } from "@/lib/story";
import Paragraph, { type CommentRow, type RelatedRow } from "@/components/Paragraph";
import SaveButton from "@/components/SaveButton";
import Nav from "@/components/Nav";

const ROM = ["I", "II", "III", "IV", "V", "VI"];

export default async function Story({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const { id } = await params;
  const { from } = await searchParams;
  const { supabase, user } = await requireProfile();
  const { data } = await supabase.from("story_feed").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const s = data as FeedStory;
  const by = bylineOf(s);
  const { data: own } = await supabase.from("stories").select("id").eq("id", id).maybeSingle();
  const mine = !!own;

  const [{ data: cm }, { data: saved }, { data: fromStory }, { data: hc }] = await Promise.all([
    supabase.from("comments").select("id, parent_id, body, created_at, author_id, seed_author, chapter, paragraph, profiles(description)").eq("story_id", id).order("created_at", { ascending: true }),
    supabase.from("saves").select("story_id").eq("story_id", id).maybeSingle(),
    from ? supabase.from("story_feed").select("id, title").eq("id", from).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("highlight_counts").select("chapter, paragraph, n, mine").eq("story_id", id),
  ]);
  type CommentDb = { id: string; parent_id: string | null; body: string; created_at: string; author_id: string | null; chapter: number | null; paragraph: number | null; seed_author: { description?: string; example?: boolean } | null; profiles: { description: string } | { description: string }[] | null };
  const desc = (p: CommentDb["profiles"]) => (Array.isArray(p) ? p[0]?.description : p?.description);
  // Group comments and highlight counts by paragraph. Comments from before paragraph anchors existed
  // belong to the writer's highlighted passage (or the first paragraph when there is none).
  const mainKey = s.highlight ? `${s.highlight.chapter}:${s.highlight.paragraph}` : "0:0";
  const byPara = new Map<string, CommentRow[]>();
  const commentsDb = (cm || []) as unknown as CommentDb[];
  const keyOf = (c: CommentDb) => (c.chapter == null || c.paragraph == null ? mainKey : `${c.chapter}:${c.paragraph}`);
  const parentKey = new Map(commentsDb.map((c) => [c.id, keyOf(c)]));
  for (const c of commentsDb) {
    const k = c.parent_id ? parentKey.get(c.parent_id) || keyOf(c) : keyOf(c); // replies stay with their parent
    const row: CommentRow = {
      id: c.id, parent_id: c.parent_id, body: c.body, when: ago(c.created_at),
      who: desc(c.profiles) || c.seed_author?.description || "A reader",
      mine: c.author_id === user.id, example: !!c.seed_author?.example,
    };
    byPara.set(k, [...(byPara.get(k) || []), row]);
  }
  const hlBy = new Map(((hc || []) as { chapter: number; paragraph: number; n: number; mine: boolean }[]).map((h) => [`${h.chapter}:${h.paragraph}`, h]));
  const totalComments = commentsDb.length;

  // related: same shared moment, or linked to/from this story
  const ors = [`linked_story_id.eq.${id}`];
  if (s.moment) ors.push(`moment.eq.${s.moment}`);
  if (s.linked_story_id) ors.push(`id.eq.${s.linked_story_id}`);
  const { data: rel } = await supabase.from("story_feed").select("*").or(ors.join(",")).neq("id", id).limit(8);
  const related: RelatedRow[] = ((rel || []) as FeedStory[]).filter((r) => highlightText(r)).map((r) => ({ id: r.id, title: r.title, who: bylineOf(r).primary, quote: highlightText(r)! }));

  // more from the same writer, on the same kind of page: named, description-only, or seeded
  const sameWriter = s.author_id ? ["author_id", s.author_id] : s.author_alias ? ["author_alias", s.author_alias] : s.seed_author_key ? ["seed_author_key", s.seed_author_key] : null;
  const { data: more } = sameWriter
    ? await supabase.from("story_feed").select("id,title,dek").eq(sameWriter[0], sameWriter[1]).neq("id", id).limit(3)
    : { data: [] };
  const writerHref = s.author_id ? `/writer/${s.author_id}` : s.author_alias ? `/writer/d/${s.author_alias}` : s.seed_author_key ? `/writer/seed/${s.seed_author_key}` : null;

  return (
    <main>
      <div className="topbar"><Link href="/">← Explore</Link>{mine && <Link href={`/me/${id}`}>See who it reached</Link>}</div>
      {fromStory && <div className="linked">Opened from a shared moment in <b>{fromStory.title}</b>. <a href="#passage">Go to the passage ↓</a></div>}
      <h1 className="st">{s.title}</h1>
      <p className="dek">{s.dek}</p>
      <div className="postmeta">
        {writerHref ? <Link href={writerHref} className="byline"><b>{by.primary}{by.example && <span className="example">Example</span>}</b>{by.secondary}</Link>
          : <div className="byline"><b>{by.primary}{by.example && <span className="example">Example</span>}</b>{by.secondary}</div>}
        <SaveButton storyId={id} saved={!!saved} />
      </div>
      <p className="note hint">Tap any paragraph to highlight it, comment, or see what other readers said.</p>
      <article className="story">
        {s.chapters.map((c, ci) => (
          <section key={ci}>
            {s.chapters.length > 1 && <h2 className="chap"><em>{ROM[ci] || ci + 1}</em>{c.title}</h2>}
            {c.paragraphs.map((p, pi) => {
              const k = `${ci}:${pi}`, isMain = !!s.highlight && k === mainKey, h = hlBy.get(k);
              return <Paragraph key={pi} storyId={id} chapter={ci} paragraph={pi} text={p} main={isMain} comments={byPara.get(k) || []} highlights={h?.n || 0} mine={!!h?.mine} related={isMain ? related : []} canNote={!mine && !s.is_seed} />;
            })}
          </section>
        ))}
      </article>
      <p className="note">{totalComments} {totalComments === 1 ? "comment" : "comments"} on this story.</p>
      <div className="tags">{s.tags.map((t) => <Link key={t} href={`/?tag=${encodeURIComponent(t)}`}>#{t}</Link>)}</div>
      {(more || []).length > 0 && <div className="more"><p className="lbl">More from this writer</p>{(more as { id: string; title: string; dek: string }[]).map((m) => <Link key={m.id} className="entry" href={`/story/${m.id}`}><div className="t">{m.title}</div><p className="d">{m.dek}</p></Link>)}</div>}
      <p style={{ marginTop: 28 }}><Link className="btn line" href={`/write?from=${id}`}>Have your own version of this? Tell it</Link></p>
      <Nav active="explore" />
    </main>
  );
}

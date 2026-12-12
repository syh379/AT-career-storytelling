import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FeedStory } from "@/lib/types";
import { ago, bylineOf, highlightText } from "@/lib/story";
import Passage, { type CommentRow, type RelatedRow } from "@/components/Passage";
import SaveButton from "@/components/SaveButton";
import Nav from "@/components/Nav";

const ROM = ["I", "II", "III", "IV", "V", "VI"];

export default async function Story({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const { id } = await params;
  const { from } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = await supabase.from("story_feed").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const s = data as FeedStory;
  const by = bylineOf(s);
  const { data: own } = await supabase.from("stories").select("id").eq("id", id).maybeSingle();
  const mine = !!own;

  const [{ data: cm }, { data: saved }, { data: fromStory }] = await Promise.all([
    supabase.from("comments").select("id, parent_id, body, created_at, author_id, seed_author, profiles(description)").eq("story_id", id).order("created_at", { ascending: true }),
    supabase.from("saves").select("story_id").eq("story_id", id).maybeSingle(),
    from ? supabase.from("story_feed").select("id, title").eq("id", from).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  type CommentDb = { id: string; parent_id: string | null; body: string; created_at: string; author_id: string | null; seed_author: { description?: string; example?: boolean } | null; profiles: { description: string } | { description: string }[] | null };
  const desc = (p: CommentDb["profiles"]) => (Array.isArray(p) ? p[0]?.description : p?.description);
  const comments: CommentRow[] = ((cm || []) as unknown as CommentDb[]).map((c) => ({
    id: c.id, parent_id: c.parent_id, body: c.body, when: ago(c.created_at),
    who: desc(c.profiles) || c.seed_author?.description || "A reader",
    mine: c.author_id === user?.id, example: !!c.seed_author?.example,
  }));

  // related: same shared moment, or linked to/from this story
  const ors = [`linked_story_id.eq.${id}`];
  if (s.moment) ors.push(`moment.eq.${s.moment}`);
  if (s.linked_story_id) ors.push(`id.eq.${s.linked_story_id}`);
  const { data: rel } = await supabase.from("story_feed").select("*").or(ors.join(",")).neq("id", id).limit(8);
  const related: RelatedRow[] = ((rel || []) as FeedStory[]).filter((r) => highlightText(r)).map((r) => ({ id: r.id, title: r.title, who: bylineOf(r).primary, quote: highlightText(r)! }));

  const { data: more } = s.author_id || s.seed_author_key
    ? await (s.author_id ? supabase.from("story_feed").select("id,title,dek").eq("author_id", s.author_id) : supabase.from("story_feed").select("id,title,dek").eq("seed_author_key", s.seed_author_key!)).neq("id", id).limit(3)
    : { data: [] };

  return (
    <main>
      <div className="topbar"><Link href="/">← Explore</Link>{mine && <Link href={`/me/${id}`}>See who it reached</Link>}</div>
      {fromStory && <div className="linked">Opened from a shared moment in <b>{fromStory.title}</b>. <a href="#passage">Go to the passage ↓</a></div>}
      <h1 className="st">{s.title}</h1>
      <p className="dek">{s.dek}</p>
      <div className="postmeta">
        {s.author_id ? <Link href={`/writer/${s.author_id}`} className="byline"><b>{by.primary}{by.example && <span className="example">Example</span>}</b>{by.secondary}</Link>
          : s.seed_author_key ? <Link href={`/writer/seed/${s.seed_author_key}`} className="byline"><b>{by.primary}{by.example && <span className="example">Example</span>}</b>{by.secondary}</Link>
          : <div className="byline"><b>{by.primary}{by.example && <span className="example">Example</span>}</b>{by.secondary}</div>}
        <SaveButton storyId={id} saved={!!saved} />
      </div>
      <article className="story">
        {s.chapters.map((c, ci) => (
          <section key={ci}>
            {s.chapters.length > 1 && <h2 className="chap"><em>{ROM[ci] || ci + 1}</em>{c.title}</h2>}
            {c.paragraphs.map((p, pi) =>
              s.highlight && s.highlight.chapter === ci && s.highlight.paragraph === pi
                ? <div id="passage" key={pi}><Passage storyId={id} text={p} comments={comments} related={related} canNote={!mine && !s.is_seed} /></div>
                : <p key={pi}>{p}</p>)}
          </section>
        ))}
      </article>
      {!s.highlight && <p className="note">{comments.length} comments.</p>}
      <div className="tags">{s.tags.map((t) => <Link key={t} href={`/?tag=${encodeURIComponent(t)}`}>#{t}</Link>)}</div>
      {(more || []).length > 0 && <div className="more"><p className="lbl">More from this writer</p>{(more as { id: string; title: string; dek: string }[]).map((m) => <Link key={m.id} className="entry" href={`/story/${m.id}`}><div className="t">{m.title}</div><p className="d">{m.dek}</p></Link>)}</div>}
      <p style={{ marginTop: 28 }}><Link className="btn line" href={`/write?from=${id}`}>Have your own version of this? Tell it</Link></p>
      <Nav active="explore" />
    </main>
  );
}

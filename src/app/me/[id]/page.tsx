import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/profile";
import { ago } from "@/lib/story";
import { setVisibility, unpublish } from "@/lib/actions";
import Nav from "@/components/Nav";

// The writer's private view of one story. RLS returns the row only to its author, and notes only to sender or author.
export default async function Impact({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireProfile();
  const { data: s } = await supabase.from("stories").select("*").eq("id", id).maybeSingle();
  if (!s) notFound();
  const [{ data: notes }, { count }, { data: hc }] = await Promise.all([
    supabase.from("notes").select("id, body, question, created_at, chapter, paragraph, seed_author, profiles(description)").eq("story_id", id).order("created_at", { ascending: false }),
    supabase.from("comments").select("id", { count: "exact", head: true }).eq("story_id", id),
    supabase.from("highlight_counts").select("chapter, paragraph, n").eq("story_id", id).order("n", { ascending: false }).limit(3),
  ]);
  const para = (c: number | null, p: number | null) => (c == null || p == null ? null : s.chapters[c]?.paragraphs[p] ?? null);
  const top = ((hc || []) as { chapter: number; paragraph: number; n: number }[]).filter((h) => para(h.chapter, h.paragraph));
  const line = s.highlight ? s.chapters[s.highlight.chapter]?.paragraphs[s.highlight.paragraph] : null;
  const n = (notes || []).length;
  return (
    <main>
      <div className="topbar"><Link href="/me">← Published</Link><Link href={`/story/${id}`}>View story</Link></div>
      <p className="note">Private to you</p>
      <h1 className="st">{n ? `This story shaped ${n === 1 ? "someone's" : `${n} people's`} thinking.` : "No notes yet. Here is where they will land."}</h1>
      <p className="dek">{s.title}. Not views or likes: what readers chose to say.</p>
      {line && <><p className="lbl">The line readers respond to</p><p className="story"><span className="mark">{line}</span> <span className="note">{count ?? 0} comments</span></p></>}
      {top.length > 0 && <>
        <p className="lbl" style={{ marginTop: 24 }}>Most highlighted</p>
        {top.map((h) => <div className="resp" key={`${h.chapter}:${h.paragraph}`}><p className="serif">{para(h.chapter, h.paragraph)}</p><div className="meta">{h.n} {h.n === 1 ? "reader" : "readers"} highlighted this</div></div>)}
      </>}
      <p className="lbl" style={{ marginTop: 24 }}>Private notes</p>
      {n === 0 && <p className="note">When a reader marks “This shaped my thinking”, their note appears here.</p>}
      {((notes || []) as unknown as { id: string; body: string | null; question: string | null; created_at: string; chapter: number | null; paragraph: number | null; seed_author: { description?: string; example?: boolean } | null; profiles: { description: string } | { description: string }[] | null }[]).map((x) => (
        <div className="resp" key={x.id}><div className="meta"><b>{(Array.isArray(x.profiles) ? x.profiles[0]?.description : x.profiles?.description) || x.seed_author?.description || "A reader"}</b>{x.seed_author?.example && <span className="example">Example</span>} · {ago(x.created_at)}</div>{para(x.chapter, x.paragraph) && <p className="q serif">On &ldquo;{para(x.chapter, x.paragraph)}&rdquo;</p>}{x.body ? <p className="serif"><i>{x.body}</i></p> : <p className="note">Marked this as shaping their thinking.</p>}{x.question && <p><b>Question:</b> {x.question}</p>}</div>
      ))}
      <p className="lbl" style={{ marginTop: 24 }}>Who sees it as yours</p>
      <div className="chips">
        {(["description", "named", "anonymous"] as const).map((v) => (
          <form key={v} action={setVisibility.bind(null, id, v)}><button aria-pressed={s.visibility === v}>{v === "description" ? "Description only" : v === "named" ? "Named" : "Anonymous"}</button></form>
        ))}
      </div>
      <form action={unpublish.bind(null, id)} style={{ marginTop: 24 }}><button className="btn line">Unpublish</button></form>
      <Nav active="me" />
    </main>
  );
}

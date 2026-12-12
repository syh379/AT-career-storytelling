import Link from "next/link";
import { requireProfile } from "@/lib/profile";
import { THEMES, type FeedStory } from "@/lib/types";
import Nav from "@/components/Nav";

export default async function Explore({ searchParams }: { searchParams: Promise<{ q?: string; tag?: string }> }) {
  const { q = "", tag = "" } = await searchParams;
  const { supabase } = await requireProfile();

  let query = supabase.from("story_feed").select("*").order("created_at", { ascending: false }).limit(100);
  if (tag) query = query.contains("tags", [tag]);
  if (q.trim()) {
    const term = q.trim().replace(/[%,()]/g, " ");
    query = query.or(`title.ilike.%${term}%,dek.ilike.%${term}%,author_description.ilike.%${term}%,author_affiliation.ilike.%${term}%`);
  }
  const { data: stories, error } = await query;
  const list = (stories || []) as FeedStory[];
  const { data: act } = list.length ? await supabase.from("story_activity").select("story_id, comments, highlights").in("story_id", list.map((s) => s.id)) : { data: [] };
  const activity = new Map(((act || []) as { story_id: string; comments: number; highlights: number }[]).map((a) => [a.story_id, a]));
  const heading = q ? `Stories about “${q}”` : tag ? `Stories tagged ${tag.toLowerCase()}` : "Stories to start with";

  return (
    <main className="wide">
      <h1 className="ask">What are you deciding?</h1>
      <form className="search" action="/">
        <input name="q" defaultValue={q} placeholder="Software engineering, product, or research?" aria-label="Search stories" />
        {tag && <input type="hidden" name="tag" value={tag} />}
      </form>
      <nav className="tagrow" aria-label="Themes">
        {THEMES.map((t) => (
          <Link key={t} href={t === tag ? "/" : `/?tag=${encodeURIComponent(t)}`} aria-current={t === tag}>{t}</Link>
        ))}
      </nav>
      <div className="listhd"><span className="lbl">{heading}{list.length > 0 && <span className="count"> · {list.length}</span>}</span>{(q || tag) && <Link href="/" className="lbl">Clear</Link>}</div>
      {error && <p className="err">Stories could not load: {error.message}</p>}
      {list.length === 0 && !error && <p className="note">Nothing here yet.</p>}
      <div className="grid">
      {list.map((s) => (
        <Link key={s.id} href={`/story/${s.id}`} className="entry">
          <div className="byline"><b>{s.author_name || s.author_description}{s.is_seed && s.seed_author_key !== "teller" && <span className="example">Example</span>}</b>{s.author_name ? s.author_description : s.author_affiliation}</div>
          <div className="t">{s.title}</div>
          <p className="d">{s.dek}</p>
          <div className="tags">{s.tags.map((t) => <span key={t}>#{t}</span>)}</div>
          {(() => { const a = activity.get(s.id); const parts = [a?.highlights && `${a.highlights} highlights`, a?.comments && `${a.comments} comments`].filter(Boolean); return parts.length ? <div className="activity">{parts.join(" · ")}</div> : null; })()}
        </Link>
      ))}
      </div>
      <Nav active="explore" />
    </main>
  );
}

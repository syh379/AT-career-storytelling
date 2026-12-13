import Link from "next/link";
import { requireProfile } from "@/lib/profile";
import { publishedCollections, topPassages } from "@/lib/collections-data";
import { forExplore, seasonLabel, REAL_LINKS } from "@/lib/collections";
import Nav from "@/components/Nav";
import "@/components/collections/collections.css";
import "../feed.css";

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

// The collections index, set like a magazine's contents page: numbered entries, kickers, italic notes,
// and the most highlighted line as a closing pull quote.
export default async function CollectionsPage() {
  const { supabase } = await requireProfile();
  const [all, top] = await Promise.all([publishedCollections(supabase), topPassages(supabase, 1)]);
  const list = forExplore(all);
  const passage = top[0];

  return (
    <main className="feed cindex-ed">
      <header className="feed-intro">
        <p className="kicker dateline">Collections</p>
        <h1 className="ed-h1">Stories, gathered by hand</h1>
        <p className="standfirst">Readers and writers stack stories around a moment: recruiting season, a first job, a hard switch. Make your own from any story&apos;s Save button.</p>
        <div className="ed-actions">
          <Link href="/curate/new" className="btn sm">Start a collection</Link>
          <Link href={REAL_LINKS.passages} className="link">The lines readers keep highlighting</Link>
        </div>
      </header>

      <ol className="ed-index">
        {list.map((c, i) => {
          const season = seasonLabel(c);
          return (
            <li key={c.id}>
              <Link href={REAL_LINKS.collection(c.id)} className="ed-entry">
                <span className="cnum" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <span className="ed-entry-main">
                  <span className="kicker">{season && `${season} · `}{plural(c.count, "story", "stories")}{c.example && <span className="example">Example</span>}</span>
                  <span className="post-t">{c.title}</span>
                  {c.note && <span className="post-d">{c.note}</span>}
                  <span className="post-meta">Picked by {c.curator}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      {list.length === 0 && <p className="note">No collections yet. Start one from any story&apos;s Save button.</p>}

      {passage && (
        <Link href={REAL_LINKS.passages} className="ed-close">
          <span className="kicker">Most highlighted</span>
          <blockquote className="post-q">{passage.text}</blockquote>
          <span className="post-meta">{plural(passage.n, "reader")} highlighted this · {passage.title}</span>
        </Link>
      )}
      <Nav active="explore" />
    </main>
  );
}

import Link from "next/link";
import { requireProfile } from "@/lib/profile";
import { THEMES, type FeedStory } from "@/lib/types";
import Nav from "@/components/Nav";
import { NewIcon } from "@/components/collections/Icons";
import { CollectionsRow } from "@/components/collections/Collections";
import { ExploreHero, TopicStrip } from "@/components/collections/ExploreTop";
import Reveal from "@/components/collections/Reveal";
import LoadMore from "@/components/collections/LoadMore";
import Signature from "@/components/collections/Signature";
import { publishedCollections, topPassages } from "@/lib/collections-data";
import { forExplore, REAL_LINKS } from "@/lib/collections";
import { risingStories, trendingTopics, type Activity } from "@/lib/explore";

const SearchIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;

export default async function Explore({ searchParams }: { searchParams: Promise<{ q?: string; tag?: string }> }) {
  const { q = "", tag = "" } = await searchParams;
  const { supabase } = await requireProfile();

  const { data: stories, error } = await supabase.from("story_feed").select("*").order("created_at", { ascending: false }).limit(300);
  const all = (stories || []) as FeedStory[];
  const { data: act } = all.length ? await supabase.from("story_activity").select("story_id, comments, highlights").in("story_id", all.map((s) => s.id)) : { data: [] };
  const activity = new Map<string, Activity>(((act || []) as ({ story_id: string } & Activity)[]).map((a) => [a.story_id, a]));

  const term = q.trim().toLowerCase();
  const list = all.filter((s) => (!tag || s.tags.includes(tag)) &&
    (!term || [s.title, s.dek, s.author_description, s.author_affiliation].some((f) => (f || "").toLowerCase().includes(term))));
  const browsing = !term && !tag;
  const [colls, top] = browsing ? await Promise.all([publishedCollections(supabase), topPassages(supabase, 1)]) : [[], []];
  const featured = forExplore(colls)[0];
  const heading = q ? `Stories about “${q}”` : tag ? `Stories tagged ${tag.toLowerCase()}` : "New stories";

  return (
    <main className="wide home">
      <Reveal />
      <h1 className="sr-only">Explore stories</h1>
      {browsing && <Signature write="/write" />}
      <form className="xsearch" action="/" role="search">
        <SearchIcon />
        <input name="q" defaultValue={q} placeholder="Search stories, roles, or decisions" aria-label="Search stories" />
        {tag && <input type="hidden" name="tag" value={tag} />}
      </form>
      <TopicStrip topics={trendingTopics(all, activity, THEMES)} tag={tag} base="/" />
      {browsing && <ExploreHero featured={featured} rising={risingStories(all, activity)} passage={top[0]} links={REAL_LINKS} />}
      {browsing && <CollectionsRow list={colls} passage={top[0]} links={REAL_LINKS} exclude={featured?.id} title={featured ? "More collections" : "Collections"} curate="/curate/new" />}
      <div className="listhd" id="new"><span className="xbadge"><NewIcon /></span><span className="lbl">{heading}{list.length > 0 && <span className="count"> · {list.length}</span>}</span>{(q || tag) && <Link href="/" className="lbl">Clear</Link>}</div>
      {error && <p className="err">Stories could not load: {error.message}</p>}
      {list.length === 0 && !error && <p className="note">Nothing here yet.</p>}
      <div data-src={term ? "search" : tag ? "topic" : "new"}>
      <LoadMore className="grid" step={12}>
      {list.slice(0, 100).map((s, i) => (
        <Link key={s.id} href={`/story/${s.id}`} className="entry" data-reveal style={{ "--i": i % 3 } as React.CSSProperties}>
          <div className="byline"><b>{s.author_name || s.author_description}{s.is_seed && s.seed_author_key !== "teller" && <span className="example">Example</span>}</b>{s.author_name ? s.author_description : s.author_affiliation}</div>
          <div className="t">{s.title}</div>
          <p className="d">{s.dek}</p>
          <div className="tags">{s.tags.map((t) => <span key={t}>#{t}</span>)}</div>
          {(() => { const a = activity.get(s.id); const parts = [a?.highlights && `${a.highlights} highlights`, a?.comments && `${a.comments} comments`].filter(Boolean); return parts.length ? <div className="activity">{parts.join(" · ")}</div> : null; })()}
        </Link>
      ))}
      </LoadMore>
      </div>
      <Nav active="explore" />
    </main>
  );
}

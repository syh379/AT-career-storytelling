import Link from "next/link";
import { requireProfile } from "@/lib/profile";
import { THEMES, type FeedStory } from "@/lib/types";
import Nav from "@/components/Nav";
import LoadMore from "@/components/collections/LoadMore";
import TopicRail from "@/components/TopicRail";
import Shelf from "@/components/shelf/Shelf";
import { CollectionCard, PassageCard, StoryCard } from "@/components/shelf/Cards";
import { trendingTopics, type Activity } from "@/lib/explore";
import { publishedCollections, topPassages } from "@/lib/collections-data";
import { forExplore } from "@/lib/collections";
import "./home.css";

// Explore, laid out for browsing: a search box up top, a row of topic chips, then shelves of cards that scroll
// sideways (what readers are talking about, collections, new stories, highlighted lines, and the busiest topics).
// Picking a topic or searching swaps the shelves for a grid of matching stories.

const SearchIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
const SHELF = 12;
const TOPIC_SHELVES = 3;
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export default async function Explore({ searchParams }: { searchParams: Promise<{ q?: string; tag?: string }> }) {
  const { q = "", tag = "" } = await searchParams;
  const { supabase } = await requireProfile();

  const { data: stories, error } = await supabase.from("story_feed").select("*").order("created_at", { ascending: false }).limit(300);
  const all = (stories || []) as FeedStory[];
  const { data: act } = all.length ? await supabase.from("story_activity").select("story_id, comments, highlights").in("story_id", all.map((s) => s.id)) : { data: [] };
  const activity = new Map<string, Activity>(((act || []) as ({ story_id: string } & Activity)[]).map((a) => [a.story_id, a]));

  const term = q.trim().toLowerCase();
  const browsing = !term && !tag;
  const list = all.filter((s) => (!tag || s.tags.includes(tag)) &&
    (!term || [s.title, s.dek, s.author_description, s.author_affiliation].some((f) => (f || "").toLowerCase().includes(term))));

  const topics = trendingTopics(all, activity, THEMES);
  const topicHref = (t: string) => (t ? `/?tag=${encodeURIComponent(t)}` : "/");
  const card = (s: FeedStory) => <StoryCard key={s.id} s={s} stats={activity.get(s.id)} />;

  // Shelves, only while browsing.
  const score = (s: FeedStory) => { const a = activity.get(s.id); return (a?.highlights || 0) + 3 * (a?.comments || 0); };
  const talked = browsing ? all.filter((s) => score(s) > 0).sort((a, b) => score(b) - score(a)).slice(0, SHELF) : [];
  const [colls, passages] = browsing ? await Promise.all([publishedCollections(supabase), topPassages(supabase, SHELF)]) : [[], []];
  const collections = forExplore(colls);
  const byTopic = topics.slice(0, TOPIC_SHELVES).map((t) => ({ t, list: all.filter((s) => s.tags.includes(t.tag)).slice(0, SHELF) })).filter((x) => x.list.length > 1);

  return (
    <main className="explore">
      <header className="x-hero">
        <h1>Stories for the moment you&apos;re in</h1>
        <p>Real people on the decisions that shaped their careers.</p>
        <form className="x-search" action="/" role="search">
          <input name="q" defaultValue={q} placeholder="Search stories, roles or decisions" aria-label="Search stories" />
          {tag && <input type="hidden" name="tag" value={tag} />}
          <button type="submit" className="x-go" aria-label="Search"><SearchIcon /></button>
        </form>
      </header>

      <TopicRail label="Topics" chips>
        <Link href="/" aria-current={!tag ? "page" : undefined}>All</Link>
        {topics.map((t) => <Link key={t.tag} href={topicHref(t.tag)} aria-current={tag === t.tag ? "page" : undefined}>{t.tag}</Link>)}
      </TopicRail>

      {error && <p className="err">Stories could not load: {error.message}</p>}

      {browsing ? (
        <>
          {talked.length > 0 && <Shelf title="Readers are talking about" sub="The stories with the most highlights and comments">{talked.map(card)}</Shelf>}
          {collections.length > 0 && (
            <Shelf title="Collections" sub="Stories gathered around a moment by readers and writers" href="/collections">
              {collections.map((c) => <CollectionCard key={c.id} c={c} />)}
            </Shelf>
          )}
          <Shelf title="New stories" href="#all">{all.slice(0, SHELF).map(card)}</Shelf>
          {passages.length > 0 && (
            <Shelf title="Lines readers keep highlighting" href="/collections/passages">
              {passages.map((p) => <PassageCard key={`${p.storyId}-${p.chapter}-${p.paragraph}`} p={p} />)}
            </Shelf>
          )}
          {byTopic.map(({ t, list }) => <Shelf key={t.tag} title={t.tag} sub={plural(t.stories, "story", "stories")} href={topicHref(t.tag)}>{list.map(card)}</Shelf>)}

          <section className="x-all" id="all" aria-labelledby="x-all-h">
            <header className="shelf-h"><div><h2 id="x-all-h">All stories</h2><p>{plural(all.length, "story", "stories")}, newest first</p></div></header>
            <LoadMore className="card-grid" step={12}>{all.slice(0, 120).map(card)}</LoadMore>
          </section>
        </>
      ) : (
        <section className="x-all" aria-labelledby="x-res-h">
          <header className="shelf-h">
            <div>
              <h2 id="x-res-h">{term ? `Stories about “${q}”` : tag}</h2>
              <p>{plural(list.length, "story", "stories")} · <Link href={term && tag ? topicHref(tag) : "/"} className="link">Clear</Link></p>
            </div>
          </header>
          {list.length === 0 && !error && <p className="note">Nothing here yet.</p>}
          <div data-src={term ? "search" : "topic"}>
            <LoadMore className="card-grid" step={12}>{list.slice(0, 120).map(card)}</LoadMore>
          </div>
        </section>
      )}
      <Nav active="explore" />
    </main>
  );
}

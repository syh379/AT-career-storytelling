import { notFound } from "next/navigation";
import { THEMES } from "@/lib/types";
import { forExplore } from "@/lib/collections";
import { risingStories, trendingTopics } from "@/lib/explore";
import { CollectionsRow } from "@/components/collections/Collections";
import { ExploreHero, TopicStrip } from "@/components/collections/ExploreTop";
import Nav from "@/components/Nav";
import LoadMore from "@/components/collections/LoadMore";
import Signature from "@/components/collections/Signature";
import { NewIcon } from "@/components/collections/Icons";
import { DEV_LINKS, devActivity, devCollections, devPassages, devStories } from "../collections/data";

// Dev-only: the Explore header (trending topics, featured collection, most discussed) from the fictional Example stories.
export default async function DevExplore({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { tag = "" } = await searchParams;
  const all = devStories(), act = devActivity(), colls = devCollections(), featured = forExplore(colls)[0];
  const list = all.filter((s) => !tag || s.tags.includes(tag));
  return (
    <main className="wide home">
      <h1 className="sr-only">Explore stories</h1>
      {!tag && <Signature write="/dev/tell" />}
      <form className="xsearch" role="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg><input placeholder="Search stories, roles, or decisions" aria-label="Search stories" /></form>
      <TopicStrip topics={trendingTopics(all, act, THEMES)} tag={tag} base="/dev/explore" />
      {!tag && <ExploreHero featured={featured} rising={risingStories(all, act)} passage={devPassages(1)[0]} links={DEV_LINKS} />}
      {!tag && <CollectionsRow list={colls} passage={devPassages(1)[0]} links={DEV_LINKS} exclude={featured?.id} title={featured ? "More collections" : "Collections"} curate="/dev/curate" />}
      <div className="listhd" id="new"><span className="xbadge"><NewIcon /></span><span className="lbl">{tag ? `Stories tagged ${tag.toLowerCase()}` : "New stories"}<span className="count"> · {list.length}</span></span></div>
      <LoadMore className="grid" step={12}>
        {list.map((s, i) => (
          <a key={s.id} href="#" className="entry" data-reveal style={{ "--i": i % 3 } as React.CSSProperties}>
            <div className="byline"><b>{s.author_description}<span className="example">Example</span></b>{s.author_affiliation}</div>
            <div className="t">{s.title}</div><p className="d">{s.dek}</p>
          </a>
        ))}
      </LoadMore>
      <Nav active="explore" demo />
    </main>
  );
}

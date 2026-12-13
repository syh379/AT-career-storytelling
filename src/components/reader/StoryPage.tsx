import Link from "next/link";
import type { FeedStory } from "@/lib/types";
import { bylineOf } from "@/lib/story";
import { lookClass } from "@/lib/looks";
import type { ReaderData } from "@/lib/reader";
import StoryReader, { type WriterInfo } from "./StoryReader";
import OwnerPanel, { type OwnerData } from "./OwnerPanel";
import "./owner.css";
import "@/components/collections/collections.css";
import SaveMenu from "@/components/collections/SaveMenu";
import StoryContents from "./StoryContents";
import ReadTracker from "./ReadTracker";
import type { MyPick } from "@/lib/collections-data";
import Nav from "@/components/Nav";
import "./reader.css";
import "@/components/looks/looks.css";

// The page around the reader. Also used by the dev-only preview with fixture data.
export default function StoryPage({ s, reader, inline, open, saved, mine, fromTitle, more, preview, owner, collections = [], picks = [] }: {
  s: FeedStory; reader: ReaderData; inline: boolean; open?: string; saved: boolean; mine: boolean;
  fromTitle: string | null; more: { id: string; title: string; dek: string }[]; preview?: boolean; owner?: OwnerData; collections?: { id: string; title: string }[]; picks?: MyPick[];
}) {
  const by = bylineOf(s);
  const writerHref = s.author_id ? `/writer/${s.author_id}` : s.author_alias ? `/writer/d/${s.author_alias}` : s.seed_author_key ? `/writer/seed/${s.seed_author_key}` : null;
  const writer: WriterInfo = { name: by.primary, desc: by.secondary || null, bio: s.author_bio || null, href: writerHref, example: by.example };
  const byline = <><b>{by.primary}{by.example && <span className="example">Example</span>}</b>{by.secondary}</>;
  return (
    <main className={`storypage ${lookClass(s.look, s.accent)}`}>
      <header className="shead">
        <div className="topbar"><Link href={mine ? "/me" : "/"}>{mine ? "← Your stories" : "← Explore"}</Link></div>
        {fromTitle && <div className="linked">Opened from a shared moment in <b>{fromTitle}</b>.</div>}
        <h1 className="st">{s.title}</h1>
        <p className="dek">{s.dek}</p>
        <div className="postmeta">
          {writerHref ? <Link href={writerHref} className="byline">{byline}</Link> : <div className="byline">{byline}</div>}
          {!preview && <SaveMenu storyId={s.id} saved={saved} picks={picks} editBase="/me?tab=collections" />}
        </div>
        {collections.length > 0 && <p className="incoll">In the {collections.length === 1 ? "collection" : "collections"} {collections.map((c, i) => <span key={c.id}>{i > 0 && ", "}<Link href={`/collections/${c.id}`}>{c.title}</Link></span>)}</p>}
        {s.tags.length > 0 && <div className="stags">{s.tags.map((t) => <Link key={t} href={`/?tag=${encodeURIComponent(t)}`}>{t}</Link>)}</div>}
      </header>
      <ReadTracker storyId={s.id} words={s.chapters.reduce((n, c) => n + c.paragraphs.join(" ").split(/\s+/).filter(Boolean).length, 0)} off={preview || mine} />
      <StoryContents chapters={s.chapters} minutes={Math.max(1, Math.round(s.chapters.reduce((n, c) => n + c.paragraphs.join(" ").split(/\s+/).filter(Boolean).length, 0) / 230))} />
      <StoryReader data={reader} inline={inline} open={open} writer={writer} more={more} />
      {owner && <OwnerPanel d={owner} />}
      <Nav active={mine ? "me" : "explore"} demo={preview} />
    </main>
  );
}

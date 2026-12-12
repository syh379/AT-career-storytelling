import Link from "next/link";
import type { FeedStory } from "@/lib/types";
import { bylineOf } from "@/lib/story";
import type { ReaderData } from "@/lib/reader";
import StoryReader, { type WriterInfo } from "./StoryReader";
import SaveButton from "@/components/SaveButton";
import Nav from "@/components/Nav";
import "./reader.css";

// The page around the reader. Also used by the dev-only preview with fixture data.
export default function StoryPage({ s, reader, inline, open, saved, mine, fromTitle, more, preview }: {
  s: FeedStory; reader: ReaderData; inline: boolean; open?: string; saved: boolean; mine: boolean;
  fromTitle: string | null; more: { id: string; title: string; dek: string }[]; preview?: boolean;
}) {
  const by = bylineOf(s);
  const writerHref = s.author_id ? `/writer/${s.author_id}` : s.author_alias ? `/writer/d/${s.author_alias}` : s.seed_author_key ? `/writer/seed/${s.seed_author_key}` : null;
  const writer: WriterInfo = { name: by.primary, desc: by.secondary || null, bio: s.author_bio || null, href: writerHref, example: by.example };
  const byline = <><b>{by.primary}{by.example && <span className="example">Example</span>}</b>{by.secondary}</>;
  return (
    <main className="storypage">
      <header className="shead">
        <div className="topbar"><Link href="/">← Explore</Link>{mine && <Link href={`/me/${s.id}`}>See who it reached</Link>}</div>
        {fromTitle && <div className="linked">Opened from a shared moment in <b>{fromTitle}</b>.</div>}
        <h1 className="st">{s.title}</h1>
        <p className="dek">{s.dek}</p>
        <div className="postmeta">
          {writerHref ? <Link href={writerHref} className="byline">{byline}</Link> : <div className="byline">{byline}</div>}
          {!preview && <SaveButton storyId={s.id} saved={saved} />}
        </div>
        {s.tags.length > 0 && <div className="stags">{s.tags.map((t) => <Link key={t} href={`/?tag=${encodeURIComponent(t)}`}>{t}</Link>)}</div>}
      </header>
      <StoryReader data={reader} inline={inline} open={open} writer={writer} more={more} />
      <Nav active="explore" />
    </main>
  );
}

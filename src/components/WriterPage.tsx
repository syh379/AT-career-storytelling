import Link from "next/link";
import type { FeedStory } from "@/lib/types";
import Nav from "@/components/Nav";

// A writer's public page. Named and description-only stories never share a page (see migration 0003).
export default function WriterPage({ stories, named }: { stories: FeedStory[]; named: boolean }) {
  const head = stories[0];
  return (
    <main className="wide">
      <div className="topbar"><Link href="/">← Explore</Link></div>
      <div className="profile">
        <div>
          <h1 className="st">{named ? head.author_name || head.author_description : head.author_description}</h1>
          <p className="dek">{named && head.author_name ? head.author_description : head.author_affiliation}</p>
          {head.author_bio && <p>{head.author_bio}</p>}
        </div>
        <div>
          <div className="listhd"><span className="lbl">{stories.length === 1 ? "1 story" : `${stories.length} stories`}</span></div>
          {stories.map((s) => <Link key={s.id} href={`/story/${s.id}`} className="entry"><div className="t">{s.title}</div><p className="d">{s.dek}</p><div className="tags">{s.tags.map((t) => <span key={t}>#{t}</span>)}</div></Link>)}
        </div>
      </div>
      <Nav active="explore" />
    </main>
  );
}

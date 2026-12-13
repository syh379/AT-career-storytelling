import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FeedStory } from "@/lib/types";
import Nav from "@/components/Nav";

// Profile page for a seeded writer. Seeded writers have no account; all except PM's own ("teller") are fictional examples.
export default async function SeedWriter({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("story_feed").select("*").eq("seed_author_key", key).order("created_at", { ascending: false });
  const stories = (data || []) as FeedStory[];
  if (!stories.length) notFound();
  const head = stories[0];
  const example = key !== "teller";
  return (
    <main className="wide">
      <div className="topbar"><Link href="/">← Explore</Link></div>
      <div className="profile">
        <div>
          <h1 className="st">{head.author_name || head.author_description}{example && <span className="example">Example</span>}</h1>
          <p className="dek">{head.author_name ? head.author_description : head.author_affiliation}</p>
          {head.author_bio && <p>{head.author_bio}</p>}
          {example && <p className="note">A fictional writer used to populate the prototype.</p>}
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

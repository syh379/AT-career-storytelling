import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FeedStory } from "@/lib/types";
import Nav from "@/components/Nav";

export default async function Writer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  // story_feed only carries author_id for non-anonymous stories, so anonymous work never shows here
  const { data } = await supabase.from("story_feed").select("*").eq("author_id", id).order("created_at", { ascending: false });
  const stories = (data || []) as FeedStory[];
  if (!stories.length) notFound();
  const named = stories.find((s) => s.author_name);
  const head = stories[0];
  return (
    <main className="wide">
      <div className="topbar"><Link href="/">← Explore</Link></div>
      <div className="profile">
        <div>
          <h1 className="st">{named?.author_name || head.author_description}</h1>
          <p className="dek">{named ? head.author_description : head.author_affiliation}</p>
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

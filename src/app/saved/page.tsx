import Link from "next/link";
import { requireProfile } from "@/lib/profile";
import type { FeedStory } from "@/lib/types";
import { bylineOf } from "@/lib/story";
import Nav from "@/components/Nav";

export default async function Saved() {
  const { supabase } = await requireProfile();
  const { data: saves } = await supabase.from("saves").select("story_id, created_at").order("created_at", { ascending: false });
  const ids = (saves || []).map((s) => s.story_id);
  const { data } = ids.length ? await supabase.from("story_feed").select("*").in("id", ids) : { data: [] };
  const byId = new Map(((data || []) as FeedStory[]).map((s) => [s.id, s]));
  return (
    <main className="wide">
      <h1 className="ask">Saved</h1>
      {ids.length === 0 && <p className="note">Stories you save while reading land here, for the next time the decision comes back.</p>}
      <div className="grid">
      {ids.map((id) => byId.get(id)).filter(Boolean).map((s) => (
        <Link key={s!.id} href={`/story/${s!.id}`} className="entry"><div className="byline"><b>{bylineOf(s!).primary}</b></div><div className="t">{s!.title}</div><p className="d">{s!.dek}</p></Link>
      ))}
      </div>
      <Nav active="saved" />
    </main>
  );
}

import Link from "next/link";
import { requireProfile } from "@/lib/profile";
import type { FeedStory } from "@/lib/types";
import { bylineOf } from "@/lib/story";
import Nav, { MicIcon, PenIcon } from "@/components/Nav";

const VIS_LABEL: Record<string, string> = { anonymous: "Anonymous", named: "Named", description: "Description only" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: tabParam } = await searchParams;
  const tab = tabParam === "saved" ? "saved" : "published";
  const { supabase, user } = await requireProfile();

  const [{ data: profile }, { data: mine }, { data: saves }] = await Promise.all([
    supabase.from("profiles").select("display_name, description, affiliation, bio").eq("id", user.id).maybeSingle(),
    supabase.from("stories").select("id, title, dek, visibility, created_at").eq("author_id", user.id).order("created_at", { ascending: false }),
    supabase.from("saves").select("story_id, created_at").order("created_at", { ascending: false }),
  ]);
  const published = mine || [];
  const savedIds = (saves || []).map((s) => s.story_id);
  let saved: FeedStory[] = [];
  if (tab === "saved" && savedIds.length) {
    const { data } = await supabase.from("story_feed").select("*").in("id", savedIds);
    const byId = new Map(((data || []) as FeedStory[]).map((s) => [s.id, s]));
    saved = savedIds.map((id) => byId.get(id)).filter((s): s is FeedStory => !!s);
  }

  return (
    <main className="wide">
      <div className="topbar"><span className="lbl">Your profile</span><form action="/signout" method="post"><button className="btn line sm">Sign out</button></form></div>
      <div className="profile">
        <div>
          <h1 className="st">{profile?.display_name || profile?.description || "You"}</h1>
          <p className="dek">{profile?.display_name ? profile.description : profile?.affiliation}</p>
          {profile?.display_name && profile?.affiliation && <p className="note">{profile.affiliation}</p>}
          {profile?.bio && <p>{profile.bio}</p>}
          <div className="startbtns">
            <Link href="/write" className="btn"><PenIcon /> Write a story</Link>
            <Link href="/write?mode=dictate" className="btn line"><MicIcon /> Dictate</Link>
          </div>
        </div>
        <div>
          <div className="ptabs" role="tablist">
            <Link href="/me" role="tab" aria-selected={tab === "published"}>Published <span className="count">{published.length}</span></Link>
            <Link href="/me?tab=saved" role="tab" aria-selected={tab === "saved"}>Saved <span className="count">{savedIds.length}</span></Link>
          </div>
          {tab === "published" && (published.length === 0
            ? <p className="note">Nothing yet. <Link href="/write">Write</Link> or <Link href="/write?mode=dictate">dictate</Link> your first story.</p>
            : published.map((s) => (
              <Link key={s.id} href={`/me/${s.id}`} className="entry"><div className="t">{s.title}</div><p className="d">{s.dek}</p><div className="tags"><span>{VIS_LABEL[s.visibility] || s.visibility}</span><span>See who it reached →</span></div></Link>
            )))}
          {tab === "saved" && (saved.length === 0
            ? <p className="note">Stories you save while reading land here, for the next time the decision comes back.</p>
            : saved.map((s) => (
              <Link key={s.id} href={`/story/${s.id}`} className="entry"><div className="byline"><b>{bylineOf(s).primary}</b></div><div className="t">{s.title}</div><p className="d">{s.dek}</p></Link>
            )))}
        </div>
      </div>
      <Nav active="profile" />
    </main>
  );
}

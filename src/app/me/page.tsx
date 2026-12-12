import Link from "next/link";
import { requireProfile } from "@/lib/profile";
import type { FeedStory } from "@/lib/types";
import { bylineOf } from "@/lib/story";
import Nav, { MicIcon, PenIcon } from "@/components/Nav";

const VIS_LABEL: Record<string, string> = { anonymous: "Anonymous", named: "Named", description: "Description only" };

// One line per highlight; a highlight that runs across a paragraph break is stored as one row per paragraph, so join them.
type HlRow = { chapter: number; paragraph: number; start_offset: number | null; end_offset: number | null; quote: string | null };
function joinAcrossParagraphs(story: FeedStory, rows: HlRow[]) {
  const order = story.chapters.flatMap((ch, c) => ch.paragraphs.map((_, p) => `${c}:${p}`));
  const items = rows.map((h) => {
    const para = story.chapters[h.chapter]?.paragraphs[h.paragraph] ?? "";
    const s = h.start_offset ?? 0, e = h.end_offset ?? para.length;
    return { c: h.chapter, p: h.paragraph, i: order.indexOf(`${h.chapter}:${h.paragraph}`), s, e, len: para.length, text: para.slice(s, e) };
  }).filter((x) => x.text && x.i >= 0).sort((a, b) => a.i - b.i || a.s - b.s);
  const out: { text: string; c: number; p: number }[] = [];
  let prev: (typeof items)[number] | null = null;
  for (const x of items) {
    if (prev && prev.e >= prev.len && x.s === 0 && x.i === prev.i + 1) out[out.length - 1].text += "\n\n" + x.text;
    else out.push({ text: x.text, c: x.c, p: x.p });
    prev = x;
  }
  return out;
}

export default async function Profile({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: tabParam } = await searchParams;
  const tab = tabParam === "saved" ? "saved" : tabParam === "highlights" ? "highlights" : "published";
  const { supabase, user } = await requireProfile();

  const [{ data: profile }, { data: mine }, { data: saves }, { data: hls }] = await Promise.all([
    supabase.from("profiles").select("display_name, description, affiliation, bio").eq("id", user.id).maybeSingle(),
    supabase.from("stories").select("id, title, dek, visibility, created_at").eq("author_id", user.id).order("created_at", { ascending: false }),
    supabase.from("saves").select("story_id, created_at").order("created_at", { ascending: false }),
    supabase.from("highlights").select("story_id, chapter, paragraph, start_offset, end_offset, quote, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
  ]);
  const published = mine || [];
  const savedIds = (saves || []).map((s) => s.story_id);
  let saved: FeedStory[] = [];
  if (tab === "saved" && savedIds.length) {
    const { data } = await supabase.from("story_feed").select("*").in("id", savedIds);
    const byId = new Map(((data || []) as FeedStory[]).map((s) => [s.id, s]));
    saved = savedIds.map((id) => byId.get(id)).filter((s): s is FeedStory => !!s);
  }

  // your highlights, newest first, grouped by story
  type Hl = { story_id: string; chapter: number; paragraph: number; start_offset: number | null; end_offset: number | null; quote: string | null };
  const myHl = (hls || []) as Hl[];
  let hlGroups: { story: FeedStory; lines: { text: string; c: number; p: number }[] }[] = [];
  if (tab === "highlights" && myHl.length) {
    const ids = [...new Set(myHl.map((h) => h.story_id))];
    const { data } = await supabase.from("story_feed").select("*").in("id", ids);
    const byId = new Map(((data || []) as FeedStory[]).map((s) => [s.id, s]));
    hlGroups = ids.map((id) => byId.get(id)).filter((s): s is FeedStory => !!s).map((story) => ({
      story,
      lines: joinAcrossParagraphs(story, myHl.filter((h) => h.story_id === story.id)),
    }));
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
            <Link href="/me?tab=highlights" role="tab" aria-selected={tab === "highlights"}>Highlights <span className="count">{myHl.length}</span></Link>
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
          {tab === "highlights" && (hlGroups.length === 0
            ? <p className="note">Sentences you highlight while reading land here. Other readers only ever see a count.</p>
            : hlGroups.map(({ story, lines }) => (
              <div key={story.id} className="entry myhl">
                <Link href={`/story/${story.id}`} className="t">{story.title}</Link>
                <div className="byline">{bylineOf(story).primary}</div>
                {lines.map((l, i) => <Link key={i} href={`/story/${story.id}?open=${l.c}:${l.p}#p-${l.c}-${l.p}`} className="myq">{l.text}</Link>)}
              </div>
            )))}
        </div>
      </div>
      <Nav active="profile" />
    </main>
  );
}

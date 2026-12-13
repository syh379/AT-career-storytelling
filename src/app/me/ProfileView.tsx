import Link from "next/link";
import type { FeedStory } from "@/lib/types";
import { bylineOf } from "@/lib/story";
import Nav, { PenIcon } from "@/components/Nav";
import type { CollectionCard } from "@/lib/collections";
import MyCollections from "@/components/collections/MyCollections";

const VIS_LABEL: Record<string, string> = { anonymous: "Anonymous", named: "Named", description: "Description only" };
export const words = (ch: { paragraphs: string[] }[]) => ch.reduce((n, c) => n + c.paragraphs.join(" ").split(/\s+/).filter(Boolean).length, 0);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const fmtDate = (iso: string, withYear = false) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });

export type Mine = { id: string; title: string; dek: string; visibility: string; created_at: string; tags: string[] | null; chapters: { title: string; paragraphs: string[] }[]; look: string | null; accent: string | null };
export type MyComment = { body: string; kind: string | null; reply: boolean; quote: string; c: number | null; p: number | null; at: string };
const KIND: Record<string, string> = { same: "Same here", question: "Question", different: "A different view" };

export type ProfileProps = {
  profile: { display_name: string | null; description: string | null; affiliation: string | null; bio: string | null } | null;
  tab: "published" | "collections" | "saved" | "highlights"; qParam?: string; tag?: string;
  colls: CollectionCard[]; publish: (id: string, on: boolean) => Promise<void>;
  published: Mine[]; pubShown: Mine[]; saved: FeedStory[]; savedShown: FeedStory[]; savedCount: number;
  hlGroups: { story: FeedStory; lines: { text: string; c: number; p: number }[]; comments?: MyComment[] }[]; hlShown: ProfileProps["hlGroups"]; hlCount: number;
  themes: string[]; commentsBy: Record<string, number>; highlightsBy: Record<string, number>; q: string; demo?: boolean;
};

// A personal masthead (who you are, at a glance) over an index of your stories you can search and filter by theme.
export default function ProfileView({ profile, tab, qParam, tag, published, pubShown, saved, savedShown, savedCount, hlGroups, hlShown, hlCount, themes, commentsBy, highlightsBy, q, demo, colls, publish }: ProfileProps) {
  const base = demo ? "/dev/me" : "/me";
  const name = profile?.display_name || profile?.description || "You";
  const sub = [profile?.display_name ? profile.description : null, profile?.affiliation].filter(Boolean).join(" · ");
  const totalWords = published.reduce((n, s) => n + words(s.chapters), 0);
  const reached = published.reduce((n, s) => n + (highlightsBy[s.id] || 0) + (commentsBy[s.id] || 0), 0);
  const since = published.length ? fmtDate(published[published.length - 1].created_at, true) : null;
  const href = (o: { tab?: string; q?: string; tag?: string }) => {
    const p = new URLSearchParams();
    const t = o.tab ?? tab, qq = o.q ?? qParam ?? "", tg = "tag" in o ? o.tag : tag;
    if (t !== "published") p.set("tab", t);
    if (qq) p.set("q", qq);
    if (tg) p.set("tag", tg);
    const str = p.toString();
    return str ? `${base}?${str}` : base;
  };

  return (
    <main className="wide mepage">
      <header className="masthead">
        <span className="mh-av" aria-hidden="true">{name.trim()[0]?.toUpperCase()}</span>
        <div className="mh-who">
          <p className="kicker mh-kick">Your stories</p>
          <h1>{name}</h1>
          {sub && <p className="mh-sub">{sub}</p>}
          {profile?.bio && <p className="mh-bio">{profile.bio}</p>}
          <p className="mh-stats">
            <span><b>{published.length}</b> {published.length === 1 ? "story" : "stories"}</span>
            <span><b>{totalWords.toLocaleString()}</b> words</span>
            <span><b>{reached}</b> highlights and comments from readers</span>
            {since && <span>Writing since {since}</span>}
          </p>
        </div>
        <div className="mh-act">
          <Link href="/write" className="btn"><PenIcon /> Write a story</Link>
          <Link href="/welcome?edit=1" className="btn line">Edit profile</Link>
        </div>
      </header>

      <div className="idx-bar">
        <nav className="ptabs" aria-label="Your lists">
          <Link href={href({ tab: "published", tag: undefined })} aria-current={tab === "published" ? "page" : undefined}>Your stories <span className="count">{published.length}</span></Link>
          <Link href={href({ tab: "collections", tag: undefined })} aria-current={tab === "collections" ? "page" : undefined}>Collections <span className="count">{colls.length}</span></Link>
          <Link href={href({ tab: "saved", tag: undefined })} aria-current={tab === "saved" ? "page" : undefined}>Saved <span className="count">{savedCount}</span></Link>
          <Link href={href({ tab: "highlights", tag: undefined })} aria-current={tab === "highlights" ? "page" : undefined}>Highlights &amp; comments <span className="count">{hlCount}</span></Link>
        </nav>
        <form className="idx-search" action={base} role="search">
          {tab !== "published" && <input type="hidden" name="tab" value={tab} />}
          {tag && <input type="hidden" name="tag" value={tag} />}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input name="q" defaultValue={qParam || ""} placeholder="Search titles, themes and words" aria-label="Search" />
        </form>
      </div>
      {themes.length > 0 && tab !== "collections" && (
        <div className="idx-tags" aria-label="Filter by theme">
          <Link href={href({ tag: undefined })} aria-current={!tag ? "true" : undefined}>All</Link>
          {themes.map((t) => <Link key={t} href={href({ tag: t })} aria-current={tag === t ? "true" : undefined}>{t}</Link>)}
        </div>
      )}
      {(q || tag) && tab !== "collections" && <p className="idx-note">Showing {tab === "published" ? pubShown.length : tab === "saved" ? savedShown.length : hlShown.length} matching{q && <> “{qParam}”</>}{tag && <> in {tag}</>}. <Link href={href({ q: "", tag: undefined })}>Clear</Link></p>}

      {tab === "published" && (published.length === 0
        ? <p className="note">Nothing yet. <Link href="/write">Write your first story</Link>: talk it through or type it.</p>
        : <ol className="idx">
            {pubShown.map((s) => (
              <li key={s.id}>
                <Link href={`/story/${s.id}?as=writer`} className="idx-row">
                  <span className="idx-date">{fmtDate(s.created_at)}</span>
                  <span className="idx-main">
                    <span className="idx-t">{s.title}</span>
                    {s.dek && <span className="idx-d">{s.dek}</span>}
                    <span className="idx-meta">
                      <span className={`vis vis-${s.visibility}`}>{VIS_LABEL[s.visibility] || s.visibility}</span>
                      {(s.tags || []).map((t) => <span key={t} className="tag">{t}</span>)}
                    </span>
                  </span>
                  <span className="idx-nums">
                    <span>{Math.max(1, Math.round(words(s.chapters) / 230))} min read</span>
                    <span>{plural(highlightsBy[s.id] || 0, "highlight")}</span>
                    <span>{plural(commentsBy[s.id] || 0, "comment")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>)}
      {tab === "collections" && (() => {
        const shown = colls.filter((c) => !q || `${c.title} ${c.note}`.toLowerCase().includes(q));
        return <>
          <p className="idx-note">Organize stories, yours and other people&apos;s, into collections. Save any story into one from its Save button. Private collections are only for you; public ones show on Collections for everyone.</p>
          <MyCollections list={shown} publish={publish}
            view={(id) => (demo ? `/dev/collections/${id}?mine=1` : `/collections/${id}`)} edit={(id) => (demo ? `/dev/curate/${id}` : `/curate/${id}`)} />
        </>;
      })()}
      {tab === "saved" && (saved.length === 0
        ? <p className="note">Stories you save while reading land here, for the next time the decision comes back.</p>
        : <ol className="idx">
            {savedShown.map((s) => (
              <li key={s.id}>
                <Link href={`/story/${s.id}`} className="idx-row">
                  <span className="idx-date">{fmtDate(s.created_at)}</span>
                  <span className="idx-main">
                    <span className="idx-t">{s.title}</span>
                    {s.dek && <span className="idx-d">{s.dek}</span>}
                    <span className="idx-meta"><span className="vis">{bylineOf(s).primary}</span>{s.tags.map((t) => <span key={t} className="tag">{t}</span>)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>)}
      {tab === "highlights" && (hlGroups.length === 0
        ? <p className="note">Sentences you highlight and comments you leave while reading land here. Other readers only ever see a count of your highlights.</p>
        : hlShown.map(({ story, lines, comments = [] }) => (
          <div key={story.id} className="entry myhl">
            <Link href={`/story/${story.id}`} className="t">{story.title}</Link>
            <div className="byline">{bylineOf(story).primary}</div>
            {lines.map((l, i) => <Link key={i} href={`/story/${story.id}?open=${l.c}:${l.p}#p-${l.c}-${l.p}`} className="myq">{l.text}</Link>)}
            {comments.map((m, i) => (
              <Link key={`c${i}`} href={m.c == null ? `/story/${story.id}` : `/story/${story.id}?open=${m.c}:${m.p}#p-${m.c}-${m.p}`} className="mycm">
                {m.quote && <span className="mycm-q">{m.quote}</span>}
                <span className="mycm-b">{m.body}</span>
                <span className="mycm-m"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M5 5h14v10H10l-5 4z" /></svg>{m.reply ? "Your reply" : (m.kind && KIND[m.kind]) || "Your comment"} · {fmtDate(m.at)}</span>
              </Link>
            ))}
          </div>
        )))}
      <Nav active="profile" demo={demo} />
    </main>
  );
}

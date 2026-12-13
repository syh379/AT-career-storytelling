import Link from "next/link";
import { seasonLabel, tintOf, type Collection, type CollectionLinks, type Passage } from "@/lib/collections";
import type { Rising, Topic } from "@/lib/explore";
import Reveal from "./Reveal";
import Ribbon from "./Ribbon";
import { MarkerIcon, StackIcon, TalkIcon, TrendIcon } from "./Icons";
import "./collections.css";

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

// Trending topics as a slow scrolling strip. Pauses on hover or keyboard focus; static and scrollable with reduced
// motion, and while a topic or search is active so the selected one stays in view.
export function TopicStrip({ topics, tag, base }: { topics: Topic[]; tag: string; base: string }) {
  const chip = (t: Topic, i: number, copy = false) => (
    <Link key={`${copy ? "c" : ""}${t.tag}`} href={t.tag === tag ? base : `${base}?tag=${encodeURIComponent(t.tag)}`} aria-current={t.tag === tag}
      tabIndex={copy ? -1 : undefined} className="topic">
      {i < 3 && !tag && <span className="hot" aria-label="Trending"><TrendIcon /></span>}{t.tag}<small>{t.stories}</small>
    </Link>
  );
  const still = !!tag || topics.length < 6;
  return (
    <div className={`topics${still ? " still" : ""}`}>
      <span className="topics-lbl"><TrendIcon />Trending</span>
      <nav className="topics-view" aria-label="Trending topics">
        <div className="topics-track">
          {topics.map((t, i) => chip(t, i))}
          {!still && <span className="topics-copy" aria-hidden>{topics.map((t, i) => chip(t, i, true))}</span>}
        </div>
      </nav>
    </div>
  );
}

// The top of Explore: a featured collection beside the stories readers are responding to and the most highlighted line.
export function ExploreHero({ featured, rising, passage, links }: { featured?: Collection; rising: Rising[]; passage?: Passage; links: CollectionLinks }) {
  if (!featured && !rising.length) return null;
  const score = (r: Rising) => r.highlights + 3 * r.comments;
  const top = Math.max(1, ...rising.map(score));
  return (
    <section className="hero">
      <Reveal />
      {featured && (
        <div className={`feat stack enter ${tintOf(featured.id)}`}>
          <Ribbon />
          <span className="ckick"><StackIcon />Featured collection · {seasonLabel(featured) || plural(featured.count, "story", "stories")}{featured.example && <span className="example">Example</span>}</span>
          <Link href={links.collection(featured.id)} className="feat-t">{featured.title}</Link>
          {featured.note && <p className="feat-n">{featured.note}</p>}
          <ol className="feat-list">
            {featured.entries.slice(0, 3).map((e, i) => (
              <li key={e.id}><span className="cnum">{String(i + 1).padStart(2, "0")}</span>
                <Link href={links.story(e.id)}><b>{e.title}</b>{e.why && <small>{e.why}</small>}</Link></li>
            ))}
          </ol>
          <Link href={links.collection(featured.id)} className="link">See all {plural(featured.count, "story", "stories")} · picked by {featured.curator} →</Link>
        </div>
      )}
      <aside className="side enter" style={{ "--d": "120ms" } as React.CSSProperties}>
        {rising.length > 0 && <>
          <h2 className="xh"><span className="xbadge sm"><TalkIcon /></span>Readers are talking about</h2>
          <ol className="rising">
            {rising.map((r, i) => (
              <li key={r.id}><span className="rn">{i + 1}</span>
                <Link href={links.story(r.id)}><b>{r.title}</b>
                  <span className="abar" aria-hidden style={{ "--w": `${Math.round(100 * score(r) / top)}%`, "--i": i } as React.CSSProperties} />
                  <small>{r.who}{r.example && " · Example"} · {[r.highlights && plural(r.highlights, "highlight"), r.comments && plural(r.comments, "comment")].filter(Boolean).join(" · ")}</small></Link></li>
            ))}
          </ol>
        </>}
        {passage && (
          <Link href={links.passages} className="side-q">
            <span className="ckick"><MarkerIcon />Most highlighted line</span>
            <q><span className="sweep">{passage.text}</span></q>
            <small>{plural(passage.n, "reader")} · {passage.title}</small>
          </Link>
        )}
      </aside>
    </section>
  );
}

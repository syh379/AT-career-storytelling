import Link from "next/link";
import type { FeedStory } from "@/lib/types";
import type { Collection, Passage } from "@/lib/collections";
import { seasonLabel } from "@/lib/collections";
import { bylineOf } from "@/lib/story";

// Cards for the shelves on Explore. Stories have no pictures, so each card has a typographic cover:
// the topic and the title set large on a tone picked from the story's id.

export type Stats = { highlights: number; comments: number };
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const TONES = ["tone-a", "tone-b", "tone-c", "tone-d"];
function toneOf(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

export function readMinutes(s: FeedStory) {
  const words = s.chapters.reduce((n, c) => n + c.paragraphs.reduce((m, p) => m + p.split(/\s+/).filter(Boolean).length, 0), 0);
  return Math.max(1, Math.round(words / 230));
}

export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) {
  const letter = (name.trim()[0] || "?").toUpperCase();
  return <span className={`av av-${size}`} aria-hidden>{letter}</span>;
}

export function StoryCard({ s, stats }: { s: FeedStory; stats?: Stats }) {
  const b = bylineOf(s);
  return (
    <Link href={`/story/${s.id}`} className="card scard">
      <div className={`cover ${toneOf(s.id)}`}>
        <span className="cover-k">{s.tags[0]}{b.example && <span className="cover-ex">Example</span>}</span>
        <span className="cover-t">{s.title}</span>
      </div>
      <div className="card-by">
        <Avatar name={b.primary} />
        <span className="card-who"><b>{b.primary}</b>{b.secondary && <span>{b.secondary}</span>}</span>
      </div>
      {s.dek && <p className="card-d">{s.dek}</p>}
      <div className="card-stats">
        <span title="Reading time">{readMinutes(s)} min</span>
        {!!stats?.highlights && <span>{plural(stats.highlights, "highlight")}</span>}
        {!!stats?.comments && <span>{plural(stats.comments, "comment")}</span>}
      </div>
    </Link>
  );
}

export function CollectionCard({ c }: { c: Collection }) {
  const season = seasonLabel(c);
  return (
    <Link href={`/collections/${c.id}`} className="card ccard2">
      <div className={`cover stack ${toneOf(c.id)}`}>
        <span className="cover-k">{plural(c.count, "story", "stories")}{c.example && <span className="cover-ex">Example</span>}</span>
        <ol>{c.entries.slice(0, 3).map((e) => <li key={e.id}>{e.title}</li>)}</ol>
      </div>
      <div className="card-by">
        <Avatar name={c.curator} />
        <span className="card-who"><span>Picked by</span><b>{c.curator}</b></span>
      </div>
      <h3 className="card-t">{c.title}</h3>
      {c.note && <p className="card-d">{c.note}</p>}
      {season && <div className="card-stats"><span>{season}</span></div>}
    </Link>
  );
}

export function PassageCard({ p }: { p: Passage }) {
  return (
    <Link href={`/story/${p.storyId}`} className="card pcard">
      <blockquote>{p.text}</blockquote>
      <div className="card-by">
        <Avatar name={p.who} />
        <span className="card-who"><b>{p.who}</b><span>{p.title}</span></span>
      </div>
      <div className="card-stats"><span>Highlighted by {plural(p.n, "reader")}</span></div>
    </Link>
  );
}

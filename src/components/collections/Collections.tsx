import Link from "next/link";
import { forExplore, seasonLabel, tintOf, type Collection, type CollectionCard, type CollectionLinks, type Passage } from "@/lib/collections";
import Reveal from "./Reveal";
import PublicToggle from "./PublicToggle";
import Ribbon from "./Ribbon";
import { MarkerIcon, StackIcon } from "./Icons";
import "./collections.css";

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

function Card({ c, links, i = 0 }: { c: CollectionCard; links: CollectionLinks; i?: number }) {
  const season = seasonLabel(c);
  return (
    <Link href={links.collection(c.id)} className={`ccard stack ${tintOf(c.id)}`} data-reveal style={{ "--i": i } as React.CSSProperties}>
      <Ribbon />
      <span className="ck"><StackIcon />{season || "Collection"} · {plural(c.count, "story", "stories")}{c.example && <span className="example">Example</span>}</span>
      <span className="ct">{c.title}</span>
      <span className="cn">{c.note}</span>
      <span className="cby">Picked by {c.curator}</span>
    </Link>
  );
}

function PassageCard({ p, links }: { p: Passage | undefined; links: CollectionLinks }) {
  return (
    <Link href={links.passages} className="ccard stack anth tint-gold" data-reveal>
      <span className="ck"><MarkerIcon />Anthology · most highlighted</span>
      {p ? <q className="cq"><span className="sweep">{p.text}</span></q> : <span className="ct">The lines readers keep highlighting</span>}
      <span className="cby">{p ? `${p.n} readers highlighted this · ${p.who}` : "Sentences from every story, each linked back to its story"}</span>
    </Link>
  );
}

// The strip on Explore: collections in season, then the passage anthology.
// Every collection in season lives on Explore (there is no separate collections page).
export function CollectionsRow({ list, passage, links, exclude, title = "Collections", curate }: { list: CollectionCard[]; passage?: Passage; links: CollectionLinks; exclude?: string; title?: string; curate?: string }) {
  const shown = forExplore(list).filter((c) => c.id !== exclude);
  if (!shown.length && !passage) return null;
  return (
    <section className="crow" id="collections" aria-label="Collections">
      <Reveal />
      <div className="xsec" data-reveal><span className="xbadge"><StackIcon /></span><h2 className="xh">{title}<small>Stacks of stories gathered by readers and writers. Make your own from any story&apos;s Save button.</small></h2>{curate && <Link href={curate} className="link">Start a collection →</Link>}</div>
      <div className="cgrid">
        {shown.map((c, i) => <Card key={c.id} c={c} links={links} i={i} />)}
        {passage && <PassageCard p={passage} links={links} />}
      </div>
    </section>
  );
}

export type OwnerTools = { edit: string; publish: (id: string, on: boolean) => Promise<void> };
export function CollectionView({ c, links, draft, others = [], owner }: { c: Collection; links: CollectionLinks; draft?: string; others?: CollectionCard[]; owner?: OwnerTools }) {
  const season = seasonLabel(c);
  const themes = [...new Set(c.entries.flatMap((e) => e.tags))];
  const more = forExplore(others.filter((o) => o.id !== c.id)).slice(0, 3);
  return (
    <article className={`cview ${tintOf(c.id)}`}>
      <Reveal />
      <Link href={links.all} className="cback">← Explore</Link>
      {owner ? (
        <div className="cowner">
          <span>Your collection. Private means only you can see it; public shows it on Explore.</span>
          <PublicToggle id={c.id} published={c.published} publish={owner.publish} empty={c.count === 0} />
          <Link href={owner.edit} className="btn line sm">Edit</Link>
        </div>
      ) : draft && <p className="cdraft">{draft}</p>}
      <header className="chead enter">
        <Ribbon />
        <span className="ckick">{season || "Collection"} · {plural(c.count, "story", "stories")}{c.example && <span className="example">Example</span>}</span>
        <h1>{c.title}</h1>
        {c.note && <p className="cnote">{c.note}</p>}
        <p className="ccur">Picked by <b>{c.curator}</b></p>
      </header>
      <div className="cbody">
      <ol className="centries">
        {c.entries.map((e, i) => (
          <li key={e.id} data-reveal style={{ "--i": 0 } as React.CSSProperties}>
            <span className="cnum" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
            <div>
              {e.why && <p className="cwhy">{e.why}</p>}
              <Link href={links.story(e.id)} className="cstory">
                <span className="ct">{e.title}</span>
                <span className="cd">{e.dek}</span>
                <span className="byline"><b>{e.who}{e.example && <span className="example">Example</span>}</b>{e.whoMore}</span>
              </Link>
            </div>
          </li>
        ))}
      </ol>
      <aside className="crail">
        {themes.length > 0 && <section><span className="lbl">Themes in here</span><div className="crail-tags">{themes.map((t) => <span key={t}>{t}</span>)}</div></section>}
        {more.length > 0 && <section><span className="lbl">More collections</span>{more.map((o) => <Link key={o.id} href={links.collection(o.id)}>{o.title}<small>{plural(o.count, "story", "stories")}</small></Link>)}</section>}
        <section><Link href={links.passages} className="crail-anth">The lines readers keep highlighting →</Link></section>
      </aside>
      </div>
      {!c.entries.length && <p className="note">No stories in this collection yet.</p>}
    </article>
  );
}

export function PassagesView({ list, links }: { list: Passage[]; links: CollectionLinks }) {
  return (
    <div className="cpass">
      <Reveal />
      <Link href={links.all} className="cback">← Explore</Link>
      <header className="chead">
        <span className="ckick">Anthology</span>
        <h1>The lines readers keep highlighting</h1>
        <p className="dek">The most highlighted sentences across every story. Readers only ever see the counts, never who. Each one opens in its story.</p>
      </header>
      <div className="pgrid">
        {list.map((p) => (
          <Link key={`${p.storyId}-${p.chapter}-${p.paragraph}-${p.text.length}`} href={`${links.story(p.storyId)}?open=${p.chapter}:${p.paragraph}#p-${p.chapter}-${p.paragraph}`} className="pq" data-reveal>
            <q><span className="sweep">{p.text}</span></q>
            <span className="pn">{plural(p.n, "reader")} highlighted this</span>
            <span className="pfrom"><b>{p.title}</b>{p.who}{p.example && <span className="example">Example</span>}</span>
          </Link>
        ))}
      </div>
      {!list.length && <p className="note">Nothing highlighted enough yet.</p>}
    </div>
  );
}

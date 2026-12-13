"use client";
import Link from "next/link";
import { useRef } from "react";
import { Chevron, scrollRow, useScrollEnds } from "../useScrollEnds";

// A titled row of cards that scrolls sideways, with a "See all" link and previous/next buttons in its header.
export default function Shelf({ title, sub, href, more = "See all", children }: { title: string; sub?: string; href?: string; more?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const ends = useScrollEnds(ref);
  const id = `shelf-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section className="shelf" aria-labelledby={id}>
      <header className="shelf-h">
        <div>
          <h2 id={id}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <div className="shelf-nav">
          {href && <Link href={href} className="link">{more}</Link>}
          {!(ends.start && ends.end) && <>
            <button type="button" className="shelf-btn" onClick={() => scrollRow(ref.current, -1)} disabled={ends.start} aria-label={`Previous in ${title}`}><Chevron left /></button>
            <button type="button" className="shelf-btn" onClick={() => scrollRow(ref.current, 1)} disabled={ends.end} aria-label={`Next in ${title}`}><Chevron /></button>
          </>}
        </div>
      </header>
      <div ref={ref} className="shelf-track">{children}</div>
    </section>
  );
}

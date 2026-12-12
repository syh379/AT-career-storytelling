"use client";
import Link from "next/link";
import { useState } from "react";
import type { ReaderRelated } from "@/lib/reader";

// Stories from people who faced the same moment. Lives at the end of the story, not inside a passage.
export default function RelatedStories({ related }: { related: ReaderRelated[] }) {
  const [all, setAll] = useState(false);
  if (!related.length) return null;
  const shown = all ? related : related.slice(0, 3);
  return (
    <section className="related" id="related" aria-labelledby="related-h">
      <h2 id="related-h">Others who faced this moment</h2>
      <div className="relgrid">
        {shown.map((r) => (
          <Link key={r.id} className="relcard" href={`/story/${r.id}#passage`}>
            <span className="who">{r.who}</span>
            <span className="t">{r.title}</span>
            <span className="q">{r.quote.length > 160 ? r.quote.slice(0, 157) + "..." : r.quote}</span>
          </Link>
        ))}
      </div>
      {related.length > 3 && <button className="link" onClick={() => setAll(!all)}>{all ? "Show fewer" : `See all ${related.length}`}</button>}
    </section>
  );
}

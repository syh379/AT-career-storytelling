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
    <section className="endsec related" id="related" aria-labelledby="related-h">
      <h2 id="related-h">Others who faced this moment</h2>
      <ul className="rellist">
        {shown.map((r) => (
          <li key={r.id}>
            <Link href={`/story/${r.id}#passage`}>
              <span className="t">{r.title}</span>
              <span className="who">{r.who}</span>
              <span className="q">{r.quote}</span>
            </Link>
          </li>
        ))}
      </ul>
      {related.length > 3 && <button className="link" onClick={() => setAll(!all)}>{all ? "Show fewer" : `See all ${related.length} stories`}</button>}
    </section>
  );
}

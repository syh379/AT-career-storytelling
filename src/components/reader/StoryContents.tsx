"use client";
import { useEffect, useState } from "react";

// Left column on wide screens: how long the story is, how far you've read, and its chapters to jump between.
export default function StoryContents({ chapters, minutes }: { chapters: { title: string; paragraphs: string[] }[]; minutes: number }) {
  const [pct, setPct] = useState(0);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const text = document.querySelector(".rtext");
      if (!text) return;
      const r = text.getBoundingClientRect();
      const read = Math.min(1, Math.max(0, (window.innerHeight * 0.4 - r.top) / Math.max(1, r.height)));
      setPct(Math.round(read * 100));
      let cur = 0;
      chapters.forEach((_, c) => { const el = document.getElementById(`p-${c}-0`); if (el && el.getBoundingClientRect().top < window.innerHeight * 0.6) cur = c; });
      setAt(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [chapters]);
  const named = chapters.length > 1 && chapters.some((c) => c.title.trim());
  return (
    <aside className="stoc" aria-label="Story contents">
      <div className="stoc-in">
        <p className="stoc-k">{minutes} min read</p>
        <div className="stoc-bar" aria-hidden><i style={{ width: `${pct}%` }} /></div>
        <p className="stoc-p">{pct >= 98 ? "Finished" : pct > 0 ? `${pct}% read` : "Not started"}</p>
        {named && (
          <ol className="stoc-list">
            {chapters.map((ch, c) => (
              <li key={c} aria-current={c === at ? "true" : undefined}>
                <a href={`#p-${c}-0`}><span>{["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][c] || c + 1}</span>{ch.title || `Part ${c + 1}`}</a>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
}

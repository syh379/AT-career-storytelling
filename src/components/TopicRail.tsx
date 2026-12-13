"use client";
import { useEffect, useRef } from "react";
import { Chevron, scrollRow, useScrollEnds } from "./useScrollEnds";

// A row of topic links that scrolls sideways: swipe or trackpad, or the arrow buttons that appear at whichever
// end has more. Each edge fades only while there is more to see past it, and the current topic is scrolled into view.
// `chips` draws each topic as an outlined chip, the current one filled.
export default function TopicRail({ label, chips, children }: { label: string; chips?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const ends = useScrollEnds(ref);

  useEffect(() => {
    const el = ref.current;
    const cur = el?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && cur && cur.offsetLeft + cur.offsetWidth > el.clientWidth) el.scrollLeft = cur.offsetLeft - 48;
  }, []);

  return (
    <div className={`trail${chips ? " chips" : ""}${ends.start ? "" : " more-l"}${ends.end ? "" : " more-r"}`}>
      {!ends.start && <button type="button" className="trail-btn l" onClick={() => scrollRow(ref.current, -1)} aria-label="Scroll topics left" tabIndex={-1}><Chevron left /></button>}
      <nav ref={ref} className="feed-topics" aria-label={label}>{children}</nav>
      {!ends.end && <button type="button" className="trail-btn r" onClick={() => scrollRow(ref.current, 1)} aria-label="Scroll topics right" tabIndex={-1}><Chevron /></button>}
    </div>
  );
}

"use client";
import { useEffect } from "react";

// Remembers where a story link was clicked from (for finished-read tracking), so the story page can say
// "this read came from a collection" or "from search". Kept for the tab only, keyed by story id.
const BY_PLACE: [string, string][] = [
  [".related", "related"], [".wmore", "writer"], [".idx, .myq, .mh", "profile"], [".cpass, .side-q, .anth", "passage"],
  [".centries, .ccard, .feat", "collection"], [".rising", "talking"],
];

export function sourceOf(a: Element): string {
  const tagged = a.closest<HTMLElement>("[data-src]");
  if (tagged?.dataset.src) return tagged.dataset.src;
  for (const [sel, src] of BY_PLACE) if (a.closest(sel)) return src;
  return "other";
}

export default function ReadSource() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!a) return;
      const m = (a.getAttribute("href") || "").match(/^\/story\/([0-9a-f-]{36})(?![0-9a-f-])/i);
      if (!m) return;
      try { sessionStorage.setItem(`read-src:${m[1]}`, sourceOf(a)); } catch { /* private mode */ }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}

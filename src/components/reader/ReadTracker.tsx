"use client";
import { useEffect } from "react";
import { logReadFinish, logReadOpen } from "@/lib/read-actions";

// Records that a story was opened, and, once, that it was read to the end: the bottom of the text came
// into view after at least a third of the expected reading time (20 seconds minimum) spent on the page.
export default function ReadTracker({ storyId, words, off }: { storyId: string; words: number; off?: boolean }) {
  useEffect(() => {
    if (off) return;
    let readId: string | null = null, done = false, active = 0, last = Date.now(), cancelled = false;
    let source = "direct";
    try {
      source = sessionStorage.getItem(`read-src:${storyId}`) || "";
      sessionStorage.removeItem(`read-src:${storyId}`);
    } catch { /* private mode */ }
    if (!source) source = document.referrer && new URL(document.referrer).origin !== location.origin ? "outside" : "direct";
    let visitor = "";
    try { visitor = localStorage.getItem("visitor") || crypto.randomUUID(); localStorage.setItem("visitor", visitor); } catch { /* private mode */ }

    const need = Math.max(20, (words / 230) * 60 / 3);
    const tick = () => { const now = Date.now(); if (!document.hidden) active += Math.min(now - last, 5000) / 1000; last = now; };
    const check = () => {
      tick();
      if (done || !readId) return;
      const text = document.querySelector(".rtext");
      if (!text) return;
      if (text.getBoundingClientRect().bottom <= window.innerHeight + 40 && active >= need) {
        done = true;
        void logReadFinish(readId, active);
      }
    };
    logReadOpen(storyId, source, visitor).then((id) => { if (!cancelled) { readId = id; check(); } });
    const timer = window.setInterval(check, 2000);
    window.addEventListener("scroll", check, { passive: true });
    document.addEventListener("visibilitychange", tick);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("scroll", check);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [storyId, words, off]);
  return null;
}

"use client";
import { useEffect } from "react";

// Fades elements marked data-reveal up into place as they scroll into view. Anything already on screen is shown at
// once (no flash). One watcher per page, which also picks up elements added later (client navigation, new results).
// Nothing is hidden without JavaScript or with reduced motion.
let started = false;
export default function Reveal() {
  useEffect(() => {
    if (started || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    started = true;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    const scan = () => {
      const h = window.innerHeight;
      for (const el of document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-seen])")) {
        el.dataset.seen = "";
        if (el.getBoundingClientRect().top < h * 0.92) el.classList.add("in", "now");
        else io.observe(el);
      }
    };
    scan();
    document.documentElement.classList.add("js-reveal");
    let raf = 0;
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(scan); });
    mo.observe(document.body, { childList: true, subtree: true });
  }, []);
  return null;
}

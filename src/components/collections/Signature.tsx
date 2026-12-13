"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

// The home page's signature line: a bold statement whose last words type themselves out, pause,
// erase and come back as another person's subject, with a blinking underscore for a cursor.
const SUBJECTS = [
  "choosing a PhD",
  "leaving consulting",
  "the offer you turned down",
  "your first manager",
  "starting over at thirty",
  "what you'd tell first-year you",
  "anything you've lived",
];

export default function Signature({ write, read = "#new" }: { write: string; read?: string }) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [erasing, setErasing] = useState(false);
  const [still, setStill] = useState(false);
  const word = SUBJECTS[i];

  useEffect(() => { setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    if (still) return;
    const last = i === SUBJECTS.length - 1;
    let t: number;
    if (!erasing && n < word.length) t = window.setTimeout(() => setN(n + 1), 55 + Math.random() * 50);
    else if (!erasing) t = window.setTimeout(() => setErasing(true), last ? 3600 : 1700);
    else if (n > 0) t = window.setTimeout(() => setN(n - 1), 28);
    else t = window.setTimeout(() => { setErasing(false); setI((i + 1) % SUBJECTS.length); }, 320);
    return () => window.clearTimeout(t);
  }, [n, erasing, i, word, still]);

  const shown = still ? SUBJECTS[SUBJECTS.length - 1] : word.slice(0, n);
  return (
    <section className="sig" aria-label="Anyone can share a perspective on anything they've lived">
      <p className="sig-k"><span>Perspectives</span><span>Career stories, told by the people who lived them</span></p>
      <h2 className="sig-h" aria-hidden="true">
        <span className="sig-a">Anyone can share a perspective on</span>
        <span className="sig-b"><span className="sig-t">{shown}</span><span className={`sig-c${!still && n > 0 && n < word.length ? " typing" : ""}`}>_</span></span>
      </h2>
      <div className="sig-go">
        <Link href={write} className="btn">Share yours</Link>
        <a href={read} className="link">Or start reading</a>
      </div>
    </section>
  );
}

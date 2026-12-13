"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { unpublish } from "@/lib/actions";
import { ACCENTS, LOOKS } from "@/lib/looks";

export type OwnerData = {
  id: string;
  createdAt: string;
  visibility: "named" | "description" | "anonymous";
  look: string | null;
  accent: string | null;
  tags: string[];
  words: number;
  comments: number;
  highlights: number;
  top: { chapter: number; paragraph: number; n: number; text: string }[];
  notes: { id: string; who: string; example: boolean; when: string; on: string | null; body: string | null; question: string | null }[];
};

const VIS = [["description", "Description only"], ["named", "Named"], ["anonymous", "Anonymous"]] as const;

// The writer's own tools, in a panel beside their story: edit or unpublish it, how readers responded, and its
// details. Read-only: every change (words, look, themes, who sees it as theirs) goes through Edit story and a
// save. Only rendered for the story's author.
export default function OwnerPanel({ d }: { d: OwnerData }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  useEffect(() => {
    const saved = localStorage.getItem("owner-panel");
    setOpen(saved ? saved === "open" : window.innerWidth >= 1280);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("owner-open", open);
    return () => document.documentElement.classList.remove("owner-open");
  }, [open]);
  const toggle = (v: boolean) => { setOpen(v); localStorage.setItem("owner-panel", v ? "open" : "closed"); };
  const jump = (c: number, p: number) => document.getElementById(`p-${c}-${p}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  const lookName = LOOKS.find((l) => l.key === d.look)?.name ?? "Classic";
  const accent = ACCENTS.find((a) => a.key === d.accent) ?? ACCENTS[0];
  const date = new Date(d.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

  if (!open) return <button type="button" className="owner-tab" onClick={() => toggle(true)}>Your story</button>;
  return (
    <aside className="owner" aria-label="Your story">
      <div className="owner-hd">
        <div><small>Only you see this</small><b>Your story</b></div>
        <button type="button" className="owner-x" aria-label="Close panel" onClick={() => toggle(false)}>×</button>
      </div>

      <div className="owner-acts">
        <Link href={`/write?edit=${d.id}`} className="btn">Edit story</Link>
        <button type="button" className="btn line owner-del" disabled={pending}
          onClick={() => { if (confirm("Unpublish this story? It will be removed for readers, along with its comments and highlights. This can't be undone.")) start(() => unpublish(d.id)); }}>
          {pending ? "Removing…" : "Unpublish"}
        </button>
      </div>
      <p className="owner-hint">Edits stay private until you save them.</p>

      <div className="owner-stats">
        <span><b>{d.highlights}</b>highlights</span>
        <span><b>{d.comments}</b>comments</span>
        <span><b>{d.notes.length}</b>private notes</span>
      </div>

      {d.top.length > 0 && (
        <section>
          <h3>Most highlighted</h3>
          <ul className="owner-quotes">
            {d.top.map((h) => (
              <li key={`${h.chapter}:${h.paragraph}`}><button type="button" onClick={() => jump(h.chapter, h.paragraph)}>{h.text}</button><small>{h.n} {h.n === 1 ? "reader" : "readers"}</small></li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3>Private notes</h3>
        {d.notes.length === 0
          ? <p className="owner-hint">When a reader marks “This shaped my thinking”, their note shows up here, only for you.</p>
          : <ul className="owner-quotes notes">
              {d.notes.map((n) => (
                <li key={n.id}>
                  {n.body ? <p className="body">{n.body}</p> : <p className="owner-hint">Marked this as shaping their thinking.</p>}
                  {n.question && <p><b>Question:</b> {n.question}</p>}
                  <small><b>{n.who}</b>{n.example && <span className="example">Example</span>} · {n.when}</small>
                </li>
              ))}
            </ul>}
      </section>

      <section>
        <h3>Details</h3>
        <dl className="owner-dl">
          <div><dt>Shown as</dt><dd>{VIS.find(([k]) => k === d.visibility)?.[1]}</dd></div>
          <div><dt>Published</dt><dd>{date}</dd></div>
          <div><dt>Look</dt><dd><i style={{ background: accent.color }} />{lookName}, {accent.name}</dd></div>
          <div><dt>Themes</dt><dd>{d.tags.length ? d.tags.join(", ") : "None"}</dd></div>
          <div><dt>Length</dt><dd>{d.words} words · {Math.max(1, Math.round(d.words / 230))} min</dd></div>
        </dl>
      </section>
    </aside>
  );
}

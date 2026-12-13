"use client";
import type { ReactNode } from "react";
import { applyChoice, type Choice, type TellDraft } from "@/lib/tell/text";

export type Pick = "keep" | "general";

// The draft with the teller's picks applied: every name marked "general" is swapped for its softer wording.
export const withPicks = (draft: TellDraft, details: Choice[], picks: Record<string, Pick>) =>
  details.filter((c) => picks[c.id] === "general").reduce(applyChoice, draft);

// Mark each name (or what replaced it) inside a piece of text; clicking a mark flips it.
function marked(text: string, details: Choice[], picks: Record<string, Pick>, flip: (id: string) => void): ReactNode {
  const hits: { at: number; len: number; c: Choice }[] = [];
  for (const c of details) {
    const w = picks[c.id] === "general" ? c.replacement : c.phrase;
    if (!w) continue;
    for (let at = text.indexOf(w); at >= 0; at = text.indexOf(w, at + w.length)) {
      if (!hits.some((h) => at < h.at + h.len && h.at < at + w.length)) hits.push({ at, len: w.length, c });
    }
  }
  if (!hits.length) return text;
  hits.sort((a, b) => a.at - b.at);
  const out: ReactNode[] = [];
  let pos = 0;
  hits.forEach(({ at, len, c }, k) => {
    out.push(text.slice(pos, at));
    const gen = picks[c.id] === "general";
    out.push(
      <mark key={k} role="button" tabIndex={0} className={`nmark${gen ? " gen" : ""}`} title={gen ? `Was “${c.phrase}”. Click to keep the real name.` : `Click to say “${c.replacement}” instead`}
        onClick={() => flip(c.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(c.id); } }}>
        {text.slice(at, at + len)}
      </mark>,
    );
    pos = at + len;
  });
  out.push(text.slice(pos));
  return out;
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

// Step 1 of the editor: the specific names in the story, all in one place. Keep each one or make it general, then edit.
export function NamesPanel({ draft, details, picks, setPicks, onDone }: {
  draft: TellDraft; details: Choice[]; picks: Record<string, Pick>; setPicks: (p: Record<string, Pick>) => void; onDone: () => void;
}) {
  const shown = withPicks(draft, details, picks);
  const flip = (id: string) => setPicks({ ...picks, [id]: picks[id] === "general" ? "keep" : "general" });
  const all = (p: Pick) => setPicks(Object.fromEntries(details.map((c) => [c.id, p])));
  const mk = (t: string) => marked(t, details, picks, flip);
  return (
    <div className="names">
      <div className="names-box">
        <p className="names-q">Your story names {details.length === 1 ? "one specific thing" : `${details.length} specific things`} that could point to you or someone else. Keep the real names, or make them general.</p>
        <ul className="names-list">
          {details.map((c) => {
            const gen = picks[c.id] === "general";
            return (
              <li key={c.id}>
                <span className="nm">{gen ? <><s>{c.phrase}</s> → {c.replacement}</> : c.phrase}{c.note && <small>{c.note}</small>}</span>
                <span className="seg" role="radiogroup" aria-label={c.phrase}>
                  <button type="button" role="radio" aria-checked={!gen} onClick={() => setPicks({ ...picks, [c.id]: "keep" })}>Keep</button>
                  <button type="button" role="radio" aria-checked={gen} onClick={() => setPicks({ ...picks, [c.id]: "general" })}>Make general</button>
                </span>
              </li>
            );
          })}
        </ul>
        <div className="names-act">
          {details.length > 1 && <><button type="button" className="link" onClick={() => all("keep")}>Keep all</button><button type="button" className="link" onClick={() => all("general")}>Make all general</button></>}
          <button type="button" className="btn" onClick={onDone}>Continue to editing</button>
        </div>
      </div>
      <article className="names-story">
        <h1 className="st">{mk(shown.title)}</h1>
        {shown.dek && <p className="dek">{mk(shown.dek)}</p>}
        {shown.chapters.map((ch, ci) => (
          <section key={ci}>
            {shown.chapters.length > 1 && <h2 className="chap"><em>{ROMAN[ci] || ci + 1}</em>{mk(ch.title)}</h2>}
            {ch.paragraphs.map((para, pi) => <p key={pi}>{mk(para.map((s) => s.text).join(" "))}</p>)}
          </section>
        ))}
      </article>
    </div>
  );
}

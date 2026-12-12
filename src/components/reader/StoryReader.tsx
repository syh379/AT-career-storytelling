"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { postComment, sendNote, setHighlight } from "@/lib/actions";
import { heatStep, keyOf, KIND_LABEL, sentences, type HighlightRange, type Kind, type ReaderComment, type ReaderData } from "@/lib/reader";

const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
type Span = { start: number; end: number } | null;
type Focus = { c: number; p: number; span: Span };
type Pending = { c: number; p: number; start: number; end: number; x: number; y: number; below: boolean };
type Intent = "comment" | "note" | null;

// Reading comes first: the text never moves. Gold means reader highlights and nothing else.
// Threads open in the right margin on wide screens, in a bottom sheet on narrow ones,
// or under the paragraph when the page is opened with ?panel=inline (kept for comparing with testers).
export default function StoryReader({ data, inline, open: openAt }: { data: ReaderData; inline: boolean; open?: string }) {
  const { storyId, chapters, mainKey } = data;
  const [wide, setWide] = useState(false);
  const [showHeat, setShowHeat] = useState(true);
  const [focus, setFocus] = useState<Focus | null>(() => {
    if (!openAt) return null;
    const [c, p] = openAt.split(":").map(Number);
    return Number.isInteger(c) && Number.isInteger(p) && chapters[c]?.paragraphs[p] != null ? { c, p, span: null } : null;
  });
  const [intent, setIntent] = useState<Intent>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [hl, setHl] = useState<HighlightRange[]>(data.highlights);
  const [err, setErr] = useState("");
  const [, start] = useTransition();
  const articleRef = useRef<HTMLDivElement>(null);
  useEffect(() => setHl(data.highlights), [data.highlights]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1100px)");
    const on = () => setWide(mq.matches);
    on(); mq.addEventListener("change", on);
    try { setShowHeat(localStorage.getItem("cs:heat") !== "off"); } catch {}
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setFocus(null); setPending(null); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  // the floating toolbar belongs to a spot in the text; drop it when the page scrolls
  useEffect(() => {
    if (!pending) return;
    const drop = () => setPending(null);
    window.addEventListener("scroll", drop, { passive: true, once: true });
    return () => window.removeEventListener("scroll", drop);
  }, [pending]);

  const byPara = useMemo(() => {
    const m = new Map<string, { hl: HighlightRange[]; comments: ReaderComment[] }>();
    const get = (k: string) => m.get(k) || (m.set(k, { hl: [], comments: [] }), m.get(k)!);
    hl.forEach((h) => get(keyOf(h.c, h.p)).hl.push(h));
    data.comments.forEach((c) => get(keyOf(c.c, c.p)).comments.push(c));
    return m;
  }, [hl, data.comments]);

  const toggleHeat = () => { const v = !showHeat; setShowHeat(v); try { localStorage.setItem("cs:heat", v ? "on" : "off"); } catch {} };

  // --- selection: select text with a mouse, or tap a sentence on a touch screen -----------------
  const offsetIn = (p: HTMLElement, node: Node, off: number) => {
    const r = document.createRange(); r.setStart(p, 0); r.setEnd(node, off); return r.toString().length;
  };
  const paraOf = (n: Node | null) => (n ? ((n.nodeType === 1 ? (n as Element) : n.parentElement)?.closest("[data-k]") as HTMLElement | null) : null);
  const place = (rect: DOMRect) => {
    const below = rect.top < 120;
    return { x: Math.min(Math.max(rect.left + rect.width / 2, 150), window.innerWidth - 150), y: below ? rect.bottom + 10 : rect.top - 10, below };
  };

  const onMouseUp = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const r = sel.getRangeAt(0), pa = paraOf(r.startContainer), pb = paraOf(r.endContainer);
    if (!pa || pa !== pb) return; // one paragraph at a time
    let s = offsetIn(pa, r.startContainer, r.startOffset), e = offsetIn(pa, r.endContainer, r.endOffset);
    const t = pa.textContent || "";
    while (s < e && /\s/.test(t[s])) s++;
    while (e > s && /\s/.test(t[e - 1])) e--;
    if (e - s < 3) return;
    const [c, p] = pa.dataset.k!.split(":").map(Number);
    setPending({ c, p, start: s, end: e, ...place(r.getBoundingClientRect()) });
  }, []);

  function onParaClick(e: React.MouseEvent<HTMLElement>, c: number, p: number, text: string) {
    if (window.getSelection()?.toString()) return; // a drag selection is handled on mouseup
    const target = e.target as HTMLElement;
    const pos = caretOffset(e.clientX, e.clientY, e.currentTarget);
    const touch = (e.nativeEvent as PointerEvent).pointerType === "touch" || window.matchMedia("(hover: none)").matches;
    if (target.closest(".hx")) {
      // tapping a highlighted stretch opens its conversation
      // open on the highlighted stretch that was tapped
      const hit = pos == null ? null : hl.filter((h) => h.c === c && h.p === p && h.start != null && pos >= h.start && pos <= h.end!).sort((a, b) => b.n - a.n)[0];
      openThread(c, p, hit ? { start: hit.start!, end: hit.end! } : null);
      return;
    }
    if (touch && pos != null) {
      const [s, en] = sentenceAt(text, pos);
      const rect = rangeRect(e.currentTarget, s, en);
      if (rect) setPending({ c, p, start: s, end: en, ...place(rect) });
    }
  }

  function openThread(c: number, p: number, span: Span, why: Intent = null) {
    setPending(null);
    window.getSelection()?.removeAllRanges();
    setIntent(why);
    setFocus({ c, p, span });
  }

  function highlight(c: number, p: number, span: Span, on: boolean) {
    setErr("");
    const before = hl;
    setHl((list) => {
      const same = (h: HighlightRange) => h.c === c && h.p === p && h.start === (span?.start ?? null) && h.end === (span?.end ?? null);
      const hit = list.find(same);
      if (on) return hit ? list.map((h) => (same(h) ? { ...h, n: h.n + (h.mine ? 0 : 1), mine: true } : h)) : [...list, { c, p, start: span?.start ?? null, end: span?.end ?? null, n: 1, mine: true }];
      return list.map((h) => (same(h) && h.mine ? { ...h, n: h.n - 1, mine: false } : h)).filter((h) => h.n > 0);
    });
    const text = chapters[c].paragraphs[p];
    start(async () => {
      try { await setHighlight(storyId, { chapter: c, paragraph: p }, on, span ? { ...span, quote: text.slice(span.start, span.end) } : null); }
      catch (x) { setHl(before); setErr((x as Error).message); }
    });
  }

  // --- story-level summary ------------------------------------------------------------------------
  const top = useMemo(() => [...hl].sort((a, b) => b.n - a.n).slice(0, 3), [hl]);
  const kinds = useMemo(() => countKinds(data.comments.filter((c) => !c.parent_id)), [data.comments]);

  const threadFor = (c: number, p: number) => {
    const k = keyOf(c, p), a = byPara.get(k) || { hl: [], comments: [] };
    return (
      <Thread key={`${k}:${focus?.span?.start ?? "p"}`} storyId={storyId} c={c} p={p} chapterTitle={chapters[c].title}
        text={chapters[c].paragraphs[p]} span={focus?.span ?? null} hl={a.hl} comments={a.comments} intent={intent}
        canNote={data.canNote} relatedCount={k === mainKey ? data.related.length : 0}
        onHighlight={(span, on) => highlight(c, p, span, on)} onClose={() => setFocus(null)} />
    );
  };

  const sheet = !inline && !wide && focus;

  return (
    <div className={`reader${inline ? " inline" : ""}${showHeat ? "" : " noheat"}${focus ? " has-focus" : ""}`}>
      <div className="readbar">
        <span>Select a sentence to highlight it or respond.</span>
        <button className="heatbtn" aria-pressed={showHeat} onClick={toggleHeat}><i aria-hidden />Readers&apos; highlights {showHeat ? "on" : "off"}</button>
      </div>
      <div className="rtext" ref={articleRef} onMouseUp={onMouseUp}>
        {chapters.map((ch, c) => (
          <section key={c}>
            {chapters.length > 1 && (
              <div className="row"><h2 className="chap"><em>{ROM[c] || c + 1}</em>{ch.title}</h2><div className="rail" /></div>
            )}
            {ch.paragraphs.map((text, p) => {
              const k = keyOf(c, p), a = byPara.get(k), count = a?.comments.length || 0;
              const isFocus = focus?.c === c && focus?.p === p;
              const pend = pending && pending.c === c && pending.p === p ? pending : null;
              return (
                <div className={`row${isFocus ? " focus" : ""}${k === mainKey ? " pullrow" : ""}`} key={p} id={`p-${c}-${p}`}>
                  <div className="cell">
                    <p data-k={k} className={k === mainKey ? "pull" : undefined} onClick={(e) => onParaClick(e, c, p, text)}>
                      <Marked text={text} ranges={a?.hl || []} pending={pend} focus={isFocus ? focus!.span : null} />
                      {count > 0 && !wide && !inline && <button className="ibub" aria-label={`${count} comments`} onClick={(e) => { e.stopPropagation(); openThread(c, p, null); }}><Bubble /> {count}</button>}
                      {count > 0 && inline && !isFocus && <button className="ibub" aria-label={`${count} comments`} onClick={(e) => { e.stopPropagation(); openThread(c, p, null); }}><Bubble /> {count}</button>}
                    </p>
                    {inline && isFocus && <div className="inthread">{threadFor(c, p)}</div>}
                  </div>
                  {!inline && (
                    <div className="rail">
                      {isFocus && wide ? <div className="card">{threadFor(c, p)}</div>
                        : count > 0 ? <button className="mbub" onClick={() => openThread(c, p, null)} aria-label={`${count} comments on this paragraph`}><Bubble /> {count}</button> : null}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </div>

      {pending && (
        <div className={`seltool${pending.below ? " below" : ""}`} style={{ left: pending.x, top: pending.y }} role="toolbar" aria-label="Respond to this sentence" onMouseDown={(e) => e.preventDefault()}>
          {(() => {
            const span = { start: pending.start, end: pending.end };
            const mine = hl.some((h) => h.c === pending.c && h.p === pending.p && h.mine && h.start === span.start && h.end === span.end);
            return <>
              <button onClick={() => { highlight(pending.c, pending.p, span, !mine); setPending(null); window.getSelection()?.removeAllRanges(); }}><Pen />{mine ? "Remove highlight" : "Highlight"}</button>
              <button onClick={() => openThread(pending.c, pending.p, span, "comment")}><Bubble />Comment</button>
              {data.canNote && <button onClick={() => openThread(pending.c, pending.p, span, "note")}>This shaped my thinking</button>}
            </>;
          })()}
        </div>
      )}

      {sheet && (
        <>
          <div className="scrim" onClick={() => setFocus(null)} />
          <Sheet onClose={() => setFocus(null)}>{threadFor(focus!.c, focus!.p)}</Sheet>
        </>
      )}
      {err && <p className="err">{err}</p>}

      <section className="noticing" aria-labelledby="noticing-h">
        <h2 id="noticing-h">What readers are noticing</h2>
        {top.length === 0 ? <p className="note">No highlights yet. Select a sentence that stays with you.</p> : (
          <ol className="tophl">
            {top.map((h, i) => {
              const t = chapters[h.c]?.paragraphs[h.p] || "";
              const q = h.start != null ? t.slice(h.start, h.end!) : t;
              return (
                <li key={i}>
                  <blockquote>{q.length > 220 ? q.slice(0, 217) + "..." : q}</blockquote>
                  <div className="meta"><span>{h.n} {h.n === 1 ? "reader" : "readers"} highlighted this</span>
                    <button className="link" onClick={() => { document.getElementById(`p-${h.c}-${h.p}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); openThread(h.c, h.p, h.start != null ? { start: h.start, end: h.end! } : null); }}>Go to passage</button></div>
                </li>
              );
            })}
          </ol>
        )}
        {kinds.total > 0 && <p className="kinds">Readers responded with {kindSummary(kinds)}.</p>}
        {/* TODO: cluster comments into themes with AI once there is real reader volume (not built yet on purpose). */}
      </section>
    </div>
  );
}

// --- the text of one paragraph, with reader highlights layered on in three strengths --------------
function Marked({ text, ranges, pending, focus }: { text: string; ranges: HighlightRange[]; pending: { start: number; end: number } | null; focus: Span }) {
  const cuts = new Set([0, text.length]);
  const rs = ranges.map((r) => ({ s: r.start ?? 0, e: r.end ?? text.length, n: r.n, mine: r.mine }));
  rs.forEach((r) => { cuts.add(r.s); cuts.add(r.e); });
  if (pending) { cuts.add(pending.start); cuts.add(pending.end); }
  if (focus) { cuts.add(focus.start); cuts.add(focus.end); }
  const pts = [...cuts].filter((x) => x >= 0 && x <= text.length).sort((a, b) => a - b);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (a === b) continue;
    let n = 0, mine = false;
    rs.forEach((r) => { if (r.s <= a && r.e >= b) { n += r.n; mine = mine || r.mine; } });
    const step = heatStep(n), pend = pending && pending.start <= a && pending.end >= b, foc = focus && focus.start <= a && focus.end >= b;
    const cls = [step ? `hx h${step}` : "", mine ? "mine" : "", pend ? "pend" : "", foc ? "foc" : ""].filter(Boolean).join(" ");
    out.push(cls ? <span key={a} className={cls}>{text.slice(a, b)}</span> : text.slice(a, b));
  }
  return <>{out}</>;
}

// --- one paragraph's conversation -----------------------------------------------------------------
function Thread({ storyId, c, p, chapterTitle, text, span, hl, comments, intent, canNote, relatedCount, onHighlight, onClose }: {
  storyId: string; c: number; p: number; chapterTitle: string; text: string; span: Span; hl: HighlightRange[]; comments: ReaderComment[];
  intent: Intent; canNote: boolean; relatedCount: number; onHighlight: (span: Span, on: boolean) => void; onClose: () => void;
}) {
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<Kind | null>(null);
  const [replyTo, setReplyTo] = useState<ReaderComment | null>(null);
  const [noteOpen, setNoteOpen] = useState(intent === "note");
  const [note, setNote] = useState(""); const [q, setQ] = useState(""); const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (intent === "comment") box.current?.focus({ preventScroll: true }); }, [intent]);

  const quote = span ? text.slice(span.start, span.end) : text;
  const here = hl.filter((h) => (span ? h.start === span.start && h.end === span.end : h.start == null));
  const n = here.reduce((a, h) => a + h.n, 0), mine = here.some((h) => h.mine);
  const paraN = hl.reduce((a, h) => a + h.n, 0);
  const top = comments.filter((x) => !x.parent_id);
  const kids = (id: string) => comments.filter((x) => x.parent_id === id);
  const kinds = countKinds(top);

  function post(e: React.FormEvent) {
    e.preventDefault();
    const v = body; setErr("");
    start(async () => {
      try {
        await postComment(storyId, v, replyTo?.id ?? null, { chapter: c, paragraph: p }, !replyTo && span ? { ...span, quote } : null, replyTo ? null : kind);
        setBody(""); setReplyTo(null); setKind(null);
      } catch (x) { setErr((x as Error).message); }
    });
  }

  const Row = ({ x, depth }: { x: ReaderComment; depth: number }) => (
    <li className={`cm${x.mine ? " mine" : ""}`}>
      <span className="av" style={{ background: `hsl(${x.hue} 32% 86%)`, color: `hsl(${x.hue} 35% 26%)` }} aria-hidden>{x.initials}</span>
      <div className="cmb">
        <div className="cmh"><b>{x.who}</b>{x.example && <span className="example">Example</span>}<span className="when">{x.when}</span></div>
        {x.kind && <span className={`kchip k-${x.kind}`}>{KIND_LABEL[x.kind][0]}</span>}
        {x.quote && x.quote !== quote && <q className="cq">{x.quote}</q>}
        <p>{x.body}</p>
        {depth === 0 && <button className="link sm" onClick={() => { setReplyTo(x); box.current?.focus(); }}>Reply</button>}
        {kids(x.id).length > 0 && <ul className="replies">{kids(x.id).map((k) => <Row key={k.id} x={k} depth={1} />)}</ul>}
      </div>
    </li>
  );

  return (
    <div className="thread" role="region" aria-label="Conversation on this passage">
      <div className="th-head">
        <span className="lbl">{ROM[c] || c + 1}. {chapterTitle}</span>
        <button className="x" onClick={onClose} aria-label="Close">×</button>
      </div>
      <blockquote className="th-quote">{quote.length > 320 ? quote.slice(0, 317) + "..." : quote}</blockquote>
      <div className="th-hl">
        <button className={`hlbtn2${mine ? " on" : ""}`} aria-pressed={mine} onClick={() => onHighlight(span, !mine)}><Pen />{mine ? "Highlighted" : "Highlight"}</button>
        <span className="note">{n > 0 ? `${n} ${n === 1 ? "reader" : "readers"} highlighted ${span ? "this sentence" : "this passage"}` : paraN > 0 ? `${paraN} ${paraN === 1 ? "highlight" : "highlights"} in this passage` : "No highlights yet"}</span>
      </div>
      {kinds.total > 0 && <p className="th-kinds">{kindSummary(kinds)}</p>}
      {top.length === 0 ? <p className="note empty">No one has commented here yet. Start the conversation.</p>
        : <ul className="cms">{top.map((x) => <Row key={x.id} x={x} depth={0} />)}</ul>}
      <form className="reply" onSubmit={post}>
        {replyTo ? <div className="note">Replying to <b>{replyTo.who}</b> <button type="button" className="link sm" onClick={() => setReplyTo(null)}>Cancel</button></div>
          : <div className="kinds-pick" role="group" aria-label="Kind of response (optional)">
              {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>{k === "same" ? "Same here" : k === "question" ? "Question" : "Different view"}</button>)}
            </div>}
        <textarea ref={box} rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder={replyTo ? "Write a reply" : span ? "Respond to this sentence" : "Add to the conversation"} aria-label="Comment" />
        <div className="reply-go"><button className="btn sm" disabled={pending || !body.trim()}>{replyTo ? "Reply" : "Post"}</button></div>
      </form>
      {canNote && (
        <div className="th-note">
          {sent ? <p className="note"><b>Sent.</b> Only the writer can read it.</p> : (
            <>
              <button className="link" aria-expanded={noteOpen} onClick={() => setNoteOpen(!noteOpen)}>This shaped my thinking <span className="note">· private to the writer</span></button>
              {noteOpen && (
                <form onSubmit={(e) => { e.preventDefault(); start(async () => { try { await sendNote(storyId, (span ? `"${quote}"\n\n` : "") + note, q, { chapter: c, paragraph: p }); setSent(true); } catch (x) { setErr((x as Error).message); } }); }}>
                  <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What it changed for you (optional)" aria-label="Private note" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="A question for the writer (optional, no referral requests)" aria-label="Question for the writer" />
                  <button className="btn sm" disabled={pending}>Send privately</button>
                </form>
              )}
            </>
          )}
        </div>
      )}
      {relatedCount > 0 && <a className="link th-rel" href="#related" onClick={onClose}>{relatedCount} related {relatedCount === 1 ? "story" : "stories"} from people who faced this moment ↓</a>}
      {err && <p className="err">{err}</p>}
    </div>
  );
}

// --- bottom sheet for narrow screens: drag the handle down or tap outside to close ----------------
function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const [dy, setDy] = useState(0);
  const y0 = useRef<number | null>(null);
  return (
    <div className="sheet" style={{ transform: dy ? `translateY(${dy}px)` : undefined }} role="dialog" aria-modal="false" aria-label="Conversation">
      <div className="grab" onPointerDown={(e) => { y0.current = e.clientY; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (y0.current != null) setDy(Math.max(0, e.clientY - y0.current)); }}
        onPointerUp={() => { if (dy > 80) onClose(); setDy(0); y0.current = null; }}
        onClick={() => { if (!dy) onClose(); }}><span /></div>
      <div className="sheet-body">{children}</div>
    </div>
  );
}

// --- helpers --------------------------------------------------------------------------------------
function countKinds(list: ReaderComment[]) {
  const k = { same: 0, question: 0, different: 0, total: 0 };
  list.forEach((c) => { if (c.kind) { k[c.kind]++; k.total++; } });
  return k;
}
function kindSummary(k: ReturnType<typeof countKinds>) {
  return (Object.keys(KIND_LABEL) as Kind[]).filter((x) => k[x] > 0).sort((a, b) => k[b] - k[a])
    .map((x) => `${k[x]} ${KIND_LABEL[x][k[x] === 1 ? 0 : 1]}`).join(" · ");
}
function sentenceAt(text: string, pos: number): [number, number] {
  return sentences(text).find(([a, b]) => pos >= a && pos <= b) || [0, text.length];
}
function caretOffset(x: number, y: number, p: HTMLElement): number | null {
  const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
  let node: Node | null = null, off = 0;
  const cp = d.caretPositionFromPoint?.(x, y);
  if (cp) { node = cp.offsetNode; off = cp.offset; }
  else { const r = d.caretRangeFromPoint?.(x, y); if (r) { node = r.startContainer; off = r.startOffset; } }
  if (!node || !p.contains(node)) return null;
  const r = document.createRange(); r.setStart(p, 0); r.setEnd(node, off);
  return r.toString().length;
}
function rangeRect(p: HTMLElement, s: number, e: number): DOMRect | null {
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  let pos = 0, sn: Node | null = null, so = 0, en: Node | null = null, eo = 0;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const len = n.textContent?.length || 0;
    if (!sn && s <= pos + len) { sn = n; so = s - pos; }
    if (!en && e <= pos + len) { en = n; eo = e - pos; break; }
    pos += len;
  }
  if (!sn || !en) return null;
  const r = document.createRange(); r.setStart(sn, so); r.setEnd(en, eo);
  return r.getBoundingClientRect();
}
const Bubble = () => <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>;
const Pen = () => <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><path d="M3 13h4M10.5 2.5l3 3-7 7H3.5v-3z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>;

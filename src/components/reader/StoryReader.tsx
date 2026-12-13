"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { postComment, sendNote, setHighlight } from "@/lib/actions";
import {
  applyHighlight, countLine, initialsOf, hueOf, keyOf, KIND_LABEL, mergeRuns, myRuns, popularOf, rangeCount, sentenceStats, sentences, snapWords,
  type Kind, type Range, type ReaderComment, type ReaderData, type SentenceStat,
} from "@/lib/reader";
import RelatedStories from "./RelatedStories";
import { docLayout, type Fmt, type Run } from "@/lib/richdoc";

const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
type Span = { start: number; end: number };
type Seg = { c: number; p: number; start: number; end: number }; // one paragraph's part of a highlight or selection
type Focus = { c: number; p: number; span: Span | null; segs?: Seg[] };
// a selection waiting for an action ("new"), or one of your own highlights that was just made or clicked ("own")
// segs: the selection or highlight, one piece per paragraph it covers (a highlight can run across paragraph breaks)
type Pending = { segs: Seg[]; x: number; y: number; below: boolean; mode: "new" | "own"; native?: boolean };
type Intent = "comment" | "note" | null;
export type WriterInfo = { name: string; desc: string | null; bio: string | null; href: string | null; example: boolean };

// Reading comes first: the text never moves. Two marks only, each with one meaning:
//   dotted gold underline = a sentence many readers highlighted (top few per story)
//   soft gold band        = your own highlight, exactly the words you selected, drawn as one continuous run
// Counts are per sentence ("readers who highlighted this sentence").
// Threads open in the right margin on wide screens, in a bottom sheet on narrow ones,
// or under the paragraph when the page is opened with ?panel=inline (kept for comparing with testers).
export default function StoryReader({ data, inline, open: openAt, writer, more }: {
  data: ReaderData; inline: boolean; open?: string; writer: WriterInfo; more: { id: string; title: string }[];
}) {
  const { storyId, chapters, mainKey } = data;
  // Formatting from the Tell editor, used only where its text matches the stored paragraph exactly.
  const layout = useMemo(() => (data.doc ? docLayout(data.doc) : null), [data.doc]);
  const [wide, setWide] = useState(false);
  const [showMarks, setShowMarks] = useState(true);
  const [legendSeen, setLegendSeen] = useState(true);
  const [focus, setFocus] = useState<Focus | null>(() => {
    if (!openAt) return null;
    const [c, p] = openAt.split(":").map(Number);
    return Number.isInteger(c) && Number.isInteger(p) && chapters[c]?.paragraphs[p] != null ? { c, p, span: null } : null;
  });
  const [intent, setIntent] = useState<Intent>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [hl, setHl] = useState(data.highlights);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [err, setErr] = useState("");
  const [, start] = useTransition();
  const justSelected = useRef(false);
  useEffect(() => setHl(data.highlights), [data.highlights]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1100px)");
    const on = () => setWide(mq.matches);
    on(); mq.addEventListener("change", on);
    try { setShowMarks(localStorage.getItem("cs:marks") !== "off"); setLegendSeen(localStorage.getItem("cs:legend") === "seen"); } catch {}
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setFocus(null); setPending(null); } };
    const out = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".seltool")) setPending(null); };
    window.addEventListener("keydown", k); window.addEventListener("pointerdown", out);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("pointerdown", out); };
  }, []);
  // the floating toolbar and tooltip belong to a spot in the text; drop them when the page scrolls
  useEffect(() => {
    if (!pending && !tip) return;
    const drop = () => { setPending(null); setTip(null); };
    window.addEventListener("scroll", drop, { passive: true, once: true });
    return () => window.removeEventListener("scroll", drop);
  }, [pending, tip]);

  useEffect(() => {
    if (pending?.mode !== "own") return;
    const t = setTimeout(() => setPending((x) => (x === pending ? null : x)), 3500);
    return () => clearTimeout(t);
  }, [pending]);
  // touch screens: keep the native selection handles; show the toolbar under the selection once it settles
  useEffect(() => {
    if (!window.matchMedia("(hover: none)").matches) return;
    let t: ReturnType<typeof setTimeout>;
    const on = () => { clearTimeout(t); t = setTimeout(() => pickSelection(true), 350); };
    document.addEventListener("selectionchange", on);
    return () => { clearTimeout(t); document.removeEventListener("selectionchange", on); };
  });

  const stats = useMemo(() => sentenceStats(chapters, hl), [chapters, hl]);
  const popular = useMemo(() => popularOf(stats), [stats]);
  const commentsByPara = useMemo(() => {
    const m = new Map<string, ReaderComment[]>();
    data.comments.forEach((x) => { const k = keyOf(x.c, x.p); m.set(k, [...(m.get(k) || []), x]); });
    return m;
  }, [data.comments]);

  // paragraphs in reading order, to walk across paragraph breaks
  const order = useMemo(() => chapters.flatMap((ch, c) => ch.paragraphs.map((_, p) => ({ c, p }))), [chapters]);
  const idxOf = (c: number, p: number) => order.findIndex((x) => x.c === c && x.p === p);
  const lenOf = (c: number, p: number) => chapters[c].paragraphs[p].length;
  // your highlight run at (c, p), followed across paragraph breaks when it runs to the end of one and the next starts with yours
  function chainAt(c: number, p: number, run: Range): Seg[] {
    const segs: Seg[] = [{ c, p, ...run }];
    for (let i = idxOf(c, p), cur = run; cur.start === 0 && i > 0; ) {
      const q = order[--i], prev = myRuns(hl, q.c, q.p, lenOf(q.c, q.p)).find((r) => r.end >= lenOf(q.c, q.p));
      if (!prev) break; segs.unshift({ ...q, ...prev }); cur = prev;
    }
    for (let i = idxOf(c, p), cur = run; cur.end >= lenOf(order[i].c, order[i].p) && i < order.length - 1; ) {
      const q = order[++i], next = myRuns(hl, q.c, q.p, lenOf(q.c, q.p)).find((r) => r.start === 0);
      if (!next) break; segs.push({ ...q, ...next }); cur = next;
    }
    return segs;
  }
  const segText = (segs: Seg[]) => segs.map((x) => chapters[x.c].paragraphs[x.p].slice(x.start, x.end)).join("\n\n");

  const toggleMarks = () => { const v = !showMarks; setShowMarks(v); try { localStorage.setItem("cs:marks", v ? "on" : "off"); } catch {} };
  const dismissLegend = () => { setLegendSeen(true); try { localStorage.setItem("cs:legend", "seen"); } catch {} };

  // The sentence a thread is about: the one picked, else the paragraph's most highlighted, else its first.
  const spanFor = (c: number, p: number, span: Span | null): Span => {
    if (span) return span;
    const best = stats.filter((x) => x.c === c && x.p === p).sort((a, b) => b.n - a.n)[0];
    if (best) return { start: best.start, end: best.end };
    const [a, b] = sentences(chapters[c].paragraphs[p])[0];
    return { start: a, end: b };
  };

  // --- selection: select text with a mouse, or tap a sentence on a touch screen -----------------
  const offsetIn = (p: HTMLElement, node: Node, off: number) => {
    const r = document.createRange(); r.setStart(p, 0); r.setEnd(node, off); return r.toString().length;
  };
  const paraOf = (n: Node | null) => (n ? ((n.nodeType === 1 ? (n as Element) : n.parentElement)?.closest("[data-k]") as HTMLElement | null) : null);
  const place = (rect: DOMRect, preferBelow: boolean) => {
    const below = preferBelow || rect.top < 120; // touch: below, so it doesn't fight the system callout
    return { x: Math.min(Math.max(rect.left + rect.width / 2, 150), window.innerWidth - 150), y: below ? rect.bottom + 10 : rect.top - 10, below };
  };

  // Turn the current selection into pending segments, snapped to whole words; it may cross paragraph breaks.
  function pickSelection(native: boolean) {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    let pa = paraOf(r.startContainer), pb = paraOf(r.endContainer);
    const all = [...document.querySelectorAll<HTMLElement>(".rtext p[data-k]")];
    // a selection that starts or ends between paragraphs (on a heading, say) snaps to the nearest paragraph inside it
    if (!pa) pa = all.find((x) => r.intersectsNode(x)) || null;
    if (!pb) pb = [...all].reverse().find((x) => r.intersectsNode(x)) || null;
    if (!pa || !pb) return;
    const ia = all.indexOf(pa), ib = all.indexOf(pb);
    const segs: Seg[] = [];
    for (let i = ia; i <= ib; i++) {
      const el = all[i], [c, p] = el.dataset.k!.split(":").map(Number), text = chapters[c].paragraphs[p];
      const s0 = i === ia && paraOf(r.startContainer) === el ? offsetIn(el, r.startContainer, r.startOffset) : 0;
      const e0 = i === ib && paraOf(r.endContainer) === el ? offsetIn(el, r.endContainer, r.endOffset) : text.length;
      const w = snapWords(text, s0, Math.min(e0, text.length));
      if (w.end - w.start >= 2) segs.push({ c, p, ...w });
    }
    if (!segs.length) return;
    const first = all.find((x) => x.dataset.k === keyOf(segs[0].c, segs[0].p))!;
    const rect = native ? r.getBoundingClientRect() : rangeRect(first, segs[0].start, segs[0].end) || r.getBoundingClientRect();
    setPending({ segs, ...place(rect, native), mode: "new", native });
    if (!native) { justSelected.current = true; setTimeout(() => { justSelected.current = false; }, 0); sel.removeAllRanges(); } // the selection becomes one clean band right away
  }
  const onMouseUp = () => { if (!window.matchMedia("(hover: none)").matches) pickSelection(false); };

  function onParaClick(e: React.MouseEvent<HTMLElement>, c: number, p: number, text: string) {
    if (justSelected.current) { justSelected.current = false; return; } // the click that ends a drag selection
    if (window.getSelection()?.toString()) return;
    const pos = caretOffset(e.clientX, e.clientY, e.currentTarget);
    if (pos == null) return;
    // your own highlight: the small toolbar (Remove, Comment)
    const own = myRuns(hl, c, p, text.length).find((r) => pos >= r.start && pos <= r.end);
    if (own) {
      const rect = rangeRect(e.currentTarget, own.start, own.end);
      if (rect) setPending({ segs: chainAt(c, p, own), ...place(rect, false), mode: "own" });
      return;
    }
    const [a, b] = sentenceAt(text, pos), span = { start: a, end: b };
    const here = focus && focus.c === c && focus.p === p;
    if ((e.target as HTMLElement).closest(".pop") || here) { openThread(c, p, span, here ? intent : null); return; } // a popular sentence, or switching in an open thread
    const touch = (e.nativeEvent as PointerEvent).pointerType === "touch" || window.matchMedia("(hover: none)").matches;
    if (touch) {
      const rect = rangeRect(e.currentTarget, a, b);
      if (rect) setPending({ segs: [{ c, p, ...span }], ...place(rect, true), mode: "new" });
    }
  }

  function openThread(c: number, p: number, span: Span | null, why: Intent = null, segs?: Seg[]) {
    setPending(null); setTip(null);
    window.getSelection()?.removeAllRanges();
    setIntent(why);
    setFocus({ c, p, span: spanFor(c, p, span), segs: segs && segs.length > 1 ? segs : undefined });
  }
  // a conversation on a selection lives with its first paragraph and quotes all of it
  const threadOn = (segs: Seg[], why: Intent) => openThread(segs[0].c, segs[0].p, { start: segs[0].start, end: segs[0].end }, why, segs);

  // on: save each segment as yours (merged with your highlights it touches); off: remove yours that overlap them
  function highlight(segs: Seg[], on: boolean): Seg[] {
    setErr("");
    const before = hl, runs: Seg[] = [];
    let list = hl;
    for (const sg of segs) {
      const res = applyHighlight(list, sg.c, sg.p, sg, on, lenOf(sg.c, sg.p));
      list = res.list; runs.push({ c: sg.c, p: sg.p, ...res.run });
    }
    setHl(list);
    start(async () => {
      try { await setHighlight(storyId, on, runs.map((r) => ({ chapter: r.c, paragraph: r.p, start: r.start, end: r.end, quote: chapters[r.c].paragraphs[r.p].slice(r.start, r.end) }))); }
      catch (x) { setHl(before); setErr((x as Error).message); }
    });
    return runs;
  }

  function onHover(e: React.MouseEvent) {
    const el = (e.target as HTMLElement).closest("[data-n]") as HTMLElement | null;
    if (!el || window.matchMedia("(hover: none)").matches) { if (tip) setTip(null); return; }
    setTip({ x: e.clientX, y: e.clientY - 14, text: countLine(Number(el.dataset.n), el.dataset.mine === "1") });
  }

  const goTo = (c: number, p: number, span: Span | null, why: Intent = null) => {
    document.getElementById(`p-${c}-${p}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    openThread(c, p, span, why);
  };

  // --- end of story --------------------------------------------------------------------------------
  const top = useMemo(() => [...stats].filter((x) => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3), [stats]);
  const kinds = useMemo(() => countKinds(data.comments.filter((x) => !x.parent_id)), [data.comments]);
  const [mc, mp] = mainKey ? mainKey.split(":").map(Number) : [0, 0];

  const threadFor = (c: number, p: number) => {
    const k = keyOf(c, p), text = chapters[c].paragraphs[p], span = spanFor(c, p, focus!.span), st = rangeCount(text, stats, hl, c, p, span);
    const segs: Seg[] = focus!.segs || [{ c, p, ...span }];
    const mineAll = st.mine || segs.some((x) => rangeCount(chapters[x.c].paragraphs[x.p], stats, hl, x.c, x.p, x).mine);
    return (
      <Thread key={`${k}:${span.start}:${span.end}`} storyId={storyId} c={c} p={p} chapterTitle={chapters[c].title}
        text={text} span={span} quote={segText(segs)} n={st.n} mine={mineAll} comments={commentsByPara.get(k) || []} intent={intent}
        canNote={data.canNote} relatedCount={k === mainKey ? data.related.length : 0} canSwitch={sentences(chapters[c].paragraphs[p]).length > 1}
        onHighlight={(on) => { highlight(segs, on); }} onClose={() => setFocus(null)} />
    );
  };

  const sheet = !inline && !wide && focus;
  const anyMarks = popular.length > 0 || stats.some((x) => x.mine);

  return (
    <div className={`reader${inline ? " inline" : ""}${showMarks ? "" : " nomarks"}${focus ? " has-focus" : ""}`}>
      <div className="readbar">
        {!legendSeen && popular.length > 0 ? (
          <p className="legend">
            <span><u className="key-pop">Dotted lines</u> show what many readers highlighted. <mark className="key-mine">Filled</mark> ones are yours. Select any words to highlight them or respond.</span>
            <button className="link sm" onClick={dismissLegend}>Got it</button>
          </p>
        ) : <span>Select any words to highlight them or respond.</span>}
        {anyMarks && <button className="link sm marksbtn" onClick={toggleMarks}>{showMarks ? "Hide highlights" : "Show highlights"}</button>}
      </div>
      <div className="rtext" onMouseUp={onMouseUp} onMouseMove={onHover} onMouseLeave={() => setTip(null)}>
        {chapters.map((ch, c) => (
          <section key={c}>
            {(chapters.length > 1 || ch.title) && (
              <div className="row"><h2 className="chap" style={layout?.[c]?.align ? { textAlign: layout[c].align as "center" | "right" } : undefined}>{chapters.length > 1 && <em>{ROM[c] || c + 1}</em>}
                {layout?.[c]?.runs && layout[c].title === ch.title ? <FmtText text={ch.title} runs={layout[c].runs!} /> : ch.title}</h2><div className="rail" /></div>
            )}
            {ch.paragraphs.map((text, p) => {
              const k = keyOf(c, p), count = commentsByPara.get(k)?.length || 0;
              const isFocus = focus?.c === c && focus?.p === p;
              const pend = pending && pending.mode === "new" && !pending.native ? pending.segs.find((x) => x.c === c && x.p === p) || null : null;
              const focSeg = focus?.segs?.find((x) => x.c === c && x.p === p) || (isFocus ? spanFor(c, p, focus!.span) : null);
              const lp = layout?.[c]?.paragraphs[p];
              const fmt = lp && lp.text === text ? lp : null;
              return (
                <div className={`row${isFocus ? " focus" : ""}${k === mainKey ? " pullrow" : ""}${fmt?.ruleBefore ? " ruled" : ""}`} key={p} id={`p-${c}-${p}`}>
                  <div className="cell">
                    <p data-k={k} className={[k === mainKey ? "pull" : "", fmt && fmt.kind !== "p" ? `fmt-${fmt.kind}` : ""].filter(Boolean).join(" ") || undefined}
                      style={fmt?.align ? { textAlign: fmt.align as "center" | "right" } : undefined} onClick={(e) => onParaClick(e, c, p, text)}>
                      <Marked runs={fmt?.runs} text={text} stats={stats.filter((x) => x.c === c && x.p === p)} popular={popular.filter((x) => x.c === c && x.p === p)} mine={myRuns(hl, c, p, text.length)} pending={pend} focus={focSeg} />
                      {count > 0 && (!wide || inline) && !(inline && isFocus) && <button className="ibub" aria-label={`${count} comments`} onClick={(e) => { e.stopPropagation(); openThread(c, p, null); }}><Bubble /> {count}</button>}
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

      {tip && !pending && <div className="hltip" style={{ left: tip.x, top: tip.y }} role="tooltip">{tip.text}</div>}

      {pending && (
        <div className={`seltool${pending.below ? " below" : ""}`} style={{ left: pending.x, top: pending.y }} role="toolbar" aria-label="Respond to this sentence" onMouseDown={(e) => e.preventDefault()}>
          {(() => {
            const g = pending.segs, done = () => { setPending(null); window.getSelection()?.removeAllRanges(); };
            return pending.mode === "new" ? <>
              <button onClick={() => { const runs = highlight(g, true); window.getSelection()?.removeAllRanges(); setPending({ ...pending, segs: runs, mode: "own", native: false }); }}><Pen />Highlight</button>
              <button onClick={() => threadOn(g, "comment")}><Bubble />Comment</button>
              {data.canNote && <button onClick={() => threadOn(g, "note")}>This shaped my thinking</button>}
            </> : <>
              <button onClick={() => { highlight(g, false); done(); }}><Pen />Remove</button>
              <button onClick={() => threadOn(g, "comment")}><Bubble />Comment</button>
              {data.canNote && <button onClick={() => threadOn(g, "note")}>Add note</button>}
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

      <div className="endmark" aria-hidden><span /></div>

      <section className="endsec writerblock" aria-label="About the writer">
        <span className="wav" style={{ background: `hsl(${hueOf(writer.name)} 32% 86%)`, color: `hsl(${hueOf(writer.name)} 35% 26%)` }} aria-hidden>{initialsOf(writer.name)}</span>
        <div>
          <p className="wname">{writer.href ? <Link href={writer.href}>{writer.name}</Link> : writer.name}{writer.example && <span className="example">Example</span>}</p>
          {writer.desc && <p className="wdesc">{writer.desc}</p>}
          {writer.bio && <p className="wbio">{writer.bio}</p>}
          <div className="wact">
            <button className="btn sm" onClick={() => goTo(mc, mp, null, data.canNote ? "note" : "comment")}>{data.canNote ? "This shaped my thinking" : "Respond to this story"}</button>
            <Link className="link" href={`/write?from=${storyId}`}>Tell your own version</Link>
          </div>
          {more.length > 0 && (
            <p className="wmore">More from this writer: {more.slice(0, 2).map((m, i) => <span key={m.id}>{i > 0 && " · "}<Link href={`/story/${m.id}`}>{m.title}</Link></span>)}</p>
          )}
        </div>
      </section>

      <section className="endsec" aria-labelledby="noticed-h">
        <h2 id="noticed-h">What readers noticed</h2>
        {top.length === 0 ? <p className="note">Nothing yet. Select a sentence that stays with you.</p> : (
          <ol className="tophl">
            {top.map((h, i) => {
              const q = chapters[h.c].paragraphs[h.p].slice(h.start, h.end);
              return (
                <li key={i}>
                  <a href={`#p-${h.c}-${h.p}`} onClick={(e) => { e.preventDefault(); goTo(h.c, h.p, { start: h.start, end: h.end }); }}>{q}</a>
                  <span className="cnt">{countLine(h.n, h.mine)}</span>
                </li>
              );
            })}
          </ol>
        )}
        {kinds.total >= 5 && <p className="kinds">Readers responded with {kindSummary(kinds)}.</p>}
        {/* TODO: cluster comments into themes with AI once there is real reader volume (not built yet on purpose). */}
      </section>

      <RelatedStories related={data.related} />
    </div>
  );
}

// --- one paragraph's text: only popular sentences and your own get a mark --------------------------
// Each kind of mark is a list of runs; the text is cut at every run edge and neighbouring pieces with the same marks
// are joined, so a highlight reads as one continuous band, never sentence-by-sentence boxes.
function Marked({ text, stats, popular, mine, pending, focus, runs = [] }: {
  text: string; stats: SentenceStat[]; popular: SentenceStat[]; mine: Range[]; pending: Range | null; focus: Range | null; runs?: Run[];
}) {
  const layers: [string, Range[]][] = [
    ["pop", mergeRuns(popular.map((x) => ({ start: x.start, end: x.end })), text)],
    ["mine", mine],
    ["pend", pending ? [pending] : []],
    ["foc", focus ? [focus] : []],
  ];
  const cuts = new Set([0, text.length]);
  layers.forEach(([, rs]) => rs.forEach((r) => { cuts.add(r.start); cuts.add(r.end); }));
  runs.forEach((r) => { cuts.add(r.start); cuts.add(r.end); });
  const pts = [...cuts].filter((x) => x >= 0 && x <= text.length).sort((a, b) => a - b);
  const pieces: { a: number; b: number; cls: string; fmt?: Fmt }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const cls = layers.filter(([, rs]) => rs.some((r) => r.start <= a && r.end >= b)).map(([k]) => k).join(" ");
    const fmt = runs.find((r) => r.start <= a && r.end >= b)?.fmt;
    const last = pieces[pieces.length - 1];
    if (last && last.cls === cls && last.fmt === fmt) last.b = b; else pieces.push({ a, b, cls, fmt });
  }
  return <>{pieces.map(({ a, b, cls, fmt }) => {
    const body = fmt ? <Fmted key={`f${a}`} fmt={fmt}>{text.slice(a, b)}</Fmted> : text.slice(a, b);
    if (!cls) return body;
    const st = stats.find((x) => x.start <= a && x.end >= b) || stats.find((x) => x.start < b && x.end > a);
    const tag = cls.includes("pop") || cls.includes("mine");
    return <span key={a} className={cls} data-n={tag && st ? st.n : undefined} data-mine={cls.includes("mine") ? "1" : undefined}>{body}</span>;
  })}</>;
}

// Bold, italic, color and the rest from the Tell editor, wrapped around a stretch of text without changing it.
// Text with the writer's formatting and nothing else (section headings).
function FmtText({ text, runs }: { text: string; runs: Run[] }) {
  const out: ReactNode[] = [];
  let at = 0;
  runs.forEach((r, i) => {
    if (r.start > at) out.push(text.slice(at, r.start));
    out.push(<Fmted key={i} fmt={r.fmt}>{text.slice(r.start, r.end)}</Fmted>);
    at = Math.max(at, r.end);
  });
  out.push(text.slice(at));
  return <>{out}</>;
}
function Fmted({ fmt, children }: { fmt: Fmt; children: string }) {
  let el: React.ReactNode = children;
  if (fmt.bold) el = <strong>{el}</strong>;
  if (fmt.italic) el = <em>{el}</em>;
  if (fmt.underline) el = <u>{el}</u>;
  if (fmt.strike) el = <s>{el}</s>;
  if (fmt.style) el = <span style={fmt.style}>{el}</span>;
  if (fmt.href) el = <a href={fmt.href} target="_blank" rel="noopener noreferrer nofollow" onClick={(e) => e.stopPropagation()}>{el}</a>;
  return <>{el}</>;
}

// --- one paragraph's conversation -----------------------------------------------------------------
function Thread({ storyId, c, p, chapterTitle, text, span, quote, n, mine, comments, intent, canNote, relatedCount, canSwitch, onHighlight, onClose }: {
  storyId: string; c: number; p: number; chapterTitle: string; text: string; span: Span; quote: string; n: number; mine: boolean; comments: ReaderComment[];
  intent: Intent; canNote: boolean; relatedCount: number; canSwitch: boolean; onHighlight: (on: boolean) => void; onClose: () => void;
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

  void text;
  const top = comments.filter((x) => !x.parent_id);
  const kids = (id: string) => comments.filter((x) => x.parent_id === id);
  const kinds = countKinds(top);

  function post(e: React.FormEvent) {
    e.preventDefault();
    const v = body; setErr("");
    start(async () => {
      try {
        await postComment(storyId, v, replyTo?.id ?? null, { chapter: c, paragraph: p }, !replyTo ? { ...span, quote } : null, replyTo ? null : kind);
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
      <blockquote className="th-quote">{quote.length > 280 ? quote.slice(0, 277).trimEnd() + "..." : quote}</blockquote>
      <div className="th-hl">
        <button className={`hlbtn2${mine ? " on" : ""}`} aria-pressed={mine} onClick={() => onHighlight(!mine)}><Pen />{mine ? "Highlighted" : "Highlight"}</button>
        {(n > 0 || mine) && <span className="cnt">{countLine(n, mine)}</span>}
      </div>
      {/* One short line. A quiet passage just invites a response; otherwise say where highlights go. */}
      <p className="th-sub">{n === 0 && !mine && top.length === 0 ? "Be the first to highlight or respond. Others only ever see a highlight count." : mine ? "Saved to your highlights. Others see only the count." : "Highlights are saved to your profile. Others see only the count."}{canSwitch && " Click another sentence in this paragraph to switch."}</p>
      {kinds.total > 0 && <p className="th-kinds">{kindSummary(kinds)}</p>}
      {top.length > 0 && <ul className="cms">{top.map((x) => <Row key={x.id} x={x} depth={0} />)}</ul>}
      <form className="reply" onSubmit={post}>
        {replyTo ? <div className="note">Replying to <b>{replyTo.who}</b> <button type="button" className="link sm" onClick={() => setReplyTo(null)}>Cancel</button></div>
          : <div className="kinds-pick" role="group" aria-label="Kind of response (optional)">
              {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>{k === "same" ? "Same here" : k === "question" ? "Question" : "Different view"}</button>)}
            </div>}
        <textarea ref={box} rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder={replyTo ? "Write a reply" : "Respond to this passage"} aria-label="Comment" />
        <div className="reply-go"><button className="btn sm" disabled={pending || !body.trim()}>{replyTo ? "Reply" : "Post"}</button></div>
      </form>
      {canNote && (
        <div className="th-note">
          {sent ? <p className="note"><b>Sent.</b> Only the writer can read it.</p> : (
            <>
              <button className="link" aria-expanded={noteOpen} onClick={() => setNoteOpen(!noteOpen)}>This shaped my thinking <span className="note">· private to the writer</span></button>
              {noteOpen && (
                <form onSubmit={(e) => { e.preventDefault(); start(async () => { try { await sendNote(storyId, `"${quote}"\n\n` + note, q, { chapter: c, paragraph: p }); setSent(true); } catch (x) { setErr((x as Error).message); } }); }}>
                  <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What it changed for you (optional)" aria-label="Private note" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="A question for the writer (optional, no referral requests)" aria-label="Question for the writer" />
                  <button className="btn sm" disabled={pending}>Send privately</button>
                </form>
              )}
            </>
          )}
        </div>
      )}
      {relatedCount > 0 && <a className="link th-rel" href="#related" onClick={onClose}>{relatedCount} {relatedCount === 1 ? "story" : "stories"} from others who faced this moment ↓</a>}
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

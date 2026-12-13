"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type { Editor } from "@tiptap/react";
import { publishStory, unpublish, updateStory } from "@/lib/actions";
import { shapeTelling } from "@/lib/tell/actions";
import { MicIcon, PenIcon } from "@/components/Nav";
import dynamic from "next/dynamic";
import { ACCENTS, LOOKS, type Accent, type Look } from "@/lib/looks";
import { chaptersToDoc, docToChapters, type RichDoc } from "@/lib/richdoc";
import { NamesPanel, withPicks, type Pick } from "./Names";
import { THEMES } from "@/lib/types";
import {
  STARTER, MAX_WORDS, checkDraft, sid, tidySpoken, toPublishable, wordCount,
  type Choice, type Take, type TellDraft, type Unit,
} from "@/lib/tell/text";
import { EXAMPLE_TELLING } from "./example-telling";
import { tid } from "./speech";
import { Sk } from "@/components/Skeleton";
import "./tell.css";

// The editor, preview and voice composer are the heaviest code in the app, and the start screen needs none of them:
// load each one only when the writer gets to it, with a shimmering placeholder in the meantime.
const StoryEditor = dynamic(() => import("@/components/editor/StoryEditor"), { loading: () => <div aria-busy="true"><Sk h={46} className="card" /><div style={{ height: 18 }} /><Sk w="70%" h={34} /><Sk h={18} /><Sk h={18} /><Sk w="80%" h={18} /></div> });
const LookView = dynamic(() => import("@/components/looks/LookView"), { loading: () => <Sk h={420} className="card" /> });
const Composer = dynamic(() => import("./Composer"), { loading: () => <div className="sk-page" style={{ margin: "0 auto" }} aria-busy="true"><Sk w="60%" h={34} /><div style={{ height: 18 }} /><Sk h={240} className="card" /></div> });

const VIS = [["description", "Description only", "Readers see your description, not your name."], ["named", "Named", "Readers see your name and description."], ["anonymous", "Anonymous", "Only the story is shown."]] as const;

const SparkIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z" /></svg>
);
const InfoIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 7.5h.01" /></svg>
);

export type ShapeAction = (takes: Take[], mode: "shape" | "organize" | "asis", starter: string | null, fromId: string | null) => ReturnType<typeof shapeTelling>;

export type Writer = { name: string | null; description: string | null; affiliation: string | null };

// Editing a story already published: the editor opens on it directly, and saving updates it in place.
export type Editing = { id: string; draft: TellDraft; look: Look; accent: Accent; visibility: (typeof VIS)[number][0] };

const EMPTY: TellDraft = { title: "", dek: "", tags: [], chapters: [], highlightId: null, doc: { type: "doc", content: [{ type: "paragraph" }] } };

// Write starts with a choice: talk or jot it down in the composer, or write in the editor. Polish (optional) tidies spoken
// words and suggests sections and a title, then asks about names before handing the story back to the editor.
export default function TellFlow({ fromId, fromQuote, fromTitle, shapeAction = shapeTelling, preview = false, writer, editing }: {
  fromId: string | null; fromQuote: string | null; fromTitle: string | null; shapeAction?: ShapeAction; preview?: boolean; writer?: Writer; editing?: Editing;
}) {
  const saveKey = `tell:v2:${preview ? "preview" : fromId || "new"}`;
  const [draft, setDraft] = useState<TellDraft>(editing?.draft ?? EMPTY);
  const [round, setRound] = useState(0); // bumps when a polished version replaces the draft, so the editor starts fresh
  const [before, setBefore] = useState<TellDraft | null>(null); // the draft as it was before Polish, for Undo
  const [leftOut, setLeftOut] = useState<Unit[]>([]);
  const [note, setNote] = useState("");
  const [choices, setChoices] = useState<Choice[]>([]);
  const [look, setLook] = useState<Look>(editing?.look ?? "classic");
  const [accent, setAccent] = useState<Accent>(editing?.accent ?? "gold");
  const [vis, setVis] = useState<(typeof VIS)[number][0]>(editing?.visibility ?? "description");
  const [err, setErr] = useState("");
  const [restored, setRestored] = useState(false);
  const [spoke, setSpoke] = useState(false); // some words were spoken, so Polish takes out the ums
  // Start: choose between telling it loosely for us to shape, or writing in the editor yourself.
  const [mode, setMode] = useState<"choose" | "tell" | "edit">(editing ? "edit" : "choose");

  // A new story is kept in this browser as it grows, so closing the tab loses nothing.
  useEffect(() => {
    if (editing) { setRestored(true); return; }
    try {
      const saved = JSON.parse(localStorage.getItem(saveKey) || "null");
      if (saved?.draft) { setDraft(saved.draft); setLook(saved.look ?? "classic"); setAccent(saved.accent ?? "gold"); setSpoke(!!saved.spoke); setRound((r) => r + 1); setMode("edit"); }
      else if (localStorage.getItem(`tell:v1:${preview ? "preview" : fromId || "new"}`)) setMode("tell");
    } catch { /* ignore a damaged save */ }
    setRestored(true);
  }, [saveKey, editing, preview, fromId]);
  useEffect(() => {
    if (!restored || editing) return;
    if (wordCount(toPublishable(draft).chapters.flatMap((c) => c.paragraphs).join(" ")) || draft.title.trim()) localStorage.setItem(saveKey, JSON.stringify({ draft, look, accent, spoke }));
    else localStorage.removeItem(saveKey);
  }, [draft, look, accent, spoke, restored, editing, saveKey]);

  async function polish() {
    const spoken = spoke;
    const chapters = toPublishable(draft).chapters;
    const text = chapters.map((c) => [c.title, ...c.paragraphs].filter(Boolean).join("\n\n")).join("\n\n");
    const n = wordCount(text);
    if (n < 15) throw new Error("Write a few sentences first, then polish.");
    if (n > MAX_WORDS) throw new Error(`That's more than can be polished in one go (about ${MAX_WORDS.toLocaleString()} words).`);
    const r = await shapeAction([{ id: tid(), kind: spoken ? "spoken" : "typed", text }], spoken ? "shape" : "organize", STARTER, fromId);
    setBefore(draft);
    setDraft({ ...r.draft, title: draft.title.trim() || r.draft.title, dek: draft.dek.trim() || r.draft.dek, tags: draft.tags.length ? draft.tags : r.draft.tags, doc: undefined });
    setLeftOut(checkDraft(r.draft, r.units).leftOut); setNote(r.note || ""); setChoices(r.choices);
    setRound((x) => x + 1);
    window.scrollTo({ top: 0 });
  }
  function undoPolish() {
    if (!before) return;
    setDraft(before); setBefore(null); setChoices([]); setLeftOut([]); setNote(""); setRound((x) => x + 1);
  }

  // The composer's result lands in the editor, with the names check first when the story names anyone.
  function shaped(r: Awaited<ReturnType<ShapeAction>>, spoken: boolean) {
    setDraft({ ...r.draft, doc: undefined }); setLeftOut(checkDraft(r.draft, r.units).leftOut); setNote(r.note || ""); setChoices(r.choices);
    setSpoke(spoken); setBefore(null); setRound((x) => x + 1); setMode("edit");
    window.scrollTo({ top: 0 });
  }

  if (!restored) return <div className="sk-write" style={{ margin: "0 auto" }} aria-busy="true"><Sk w="44%" h={40} className="sk-center" /><div className="sk-cards"><Sk h={260} className="card" /><Sk h={260} className="card" /></div></div>;
  if (mode === "choose") return <StartChoice from={fromQuote ? { title: fromTitle, quote: fromQuote } : null} onPick={(m) => { setMode(m); window.scrollTo({ top: 0 }); }} />;
  if (mode === "tell") return <Composer saveKey={`tell:v1:${preview ? "preview" : fromId || "new"}`} shapeAction={shapeAction} fromId={fromId} preview={preview}
    from={fromQuote ? { title: fromTitle, quote: fromQuote } : null} onShaped={shaped} onBack={() => setMode("choose")} />;
  return <Review key={round} draft={draft} setDraft={setDraft} details={choices.filter((c) => c.kind === "detail")} leftOut={leftOut} setLeftOut={setLeftOut} note={note} vis={vis} setVis={setVis} err={err} setErr={setErr} fromId={fromId} preview={preview} writer={writer} editingId={editing?.id ?? null}
    look={look} accent={accent} setLook={setLook} setAccent={setAccent}
    from={fromQuote ? { title: fromTitle, quote: fromQuote } : null}
    polish={polish} polished={!!before} undoPolish={undoPolish} setSpoke={setSpoke}
    onBack={editing ? undefined : () => { if (words(draft) && !confirm("Start over? This draft will be cleared from this device.")) return; localStorage.removeItem(saveKey); setDraft(EMPTY); setChoices([]); setLeftOut([]); setBefore(null); setSpoke(false); setRound((x) => x + 1); setMode("choose"); }}
    onPublished={() => localStorage.removeItem(saveKey)} />;
}

const words = (d: TellDraft) => wordCount(toPublishable(d).chapters.flatMap((c) => c.paragraphs).join(" "));

// The two ways in, as two big cards.
function StartChoice({ from, onPick }: { from: { title: string | null; quote: string } | null; onPick: (m: "tell" | "edit") => void }) {
  return (
    <div className="startpick">
      <h1>How do you want to start?</h1>
      <p className="startpick-sub">Either way, you edit everything before anyone sees it.</p>
      {from && <div className="fromq"><p className="note">Your version of a moment from <b>{from.title}</b></p><p className="ctxq">{from.quote}</p></div>}
      <div className="startpick-cards">
        <button type="button" className="startcard tell" onClick={() => onPick("tell")}>
          <span className="startcard-ic"><MicIcon /></span>
          <b>Talk or jot it down</b>
          <span>Say it or type it however it comes out, in any order. We take out the ums and repeats and suggest sections and a title. Your sentences stay yours.</span>
          <em>Start talking →</em>
        </button>
        <button type="button" className="startcard write" onClick={() => onPick("edit")}>
          <span className="startcard-ic"><PenIcon /></span>
          <b>Write it yourself</b>
          <span>Go straight to the editor with a live preview. Ask for a polish anytime if you want sections and a title suggested.</span>
          <em>Open the editor →</em>
        </button>
      </div>
    </div>
  );
}

const MAX_TAGS = 3;
const cleanTag = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, 24);
const fit = (el: HTMLTextAreaElement | null) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } };

// Review: the editor on the left, a live preview in the chosen look on the right. Publishing asks for themes
// and who sees it in a small dialog, so the page itself is just writing and seeing.
function Review({ draft, setDraft, details, leftOut, setLeftOut, note, vis, setVis, err, setErr, fromId, preview, writer, editingId, look, accent, setLook, setAccent, from, polish, polished, undoPolish, setSpoke, onBack, onPublished }: {
  draft: TellDraft; setDraft: (d: TellDraft) => void; details: Choice[]; leftOut: Unit[]; setLeftOut: (u: Unit[]) => void; note: string;
  vis: (typeof VIS)[number][0]; setVis: (v: (typeof VIS)[number][0]) => void;
  err: string; setErr: (s: string) => void; fromId: string | null; preview: boolean; writer?: Writer; editingId: string | null; onPublished: () => void; onBack?: () => void;
  look: Look; accent: Accent; setLook: (l: Look) => void; setAccent: (a: Accent) => void;
  from: { title: string | null; quote: string } | null; polish: () => Promise<void>; polished: boolean; undoPolish: () => void; setSpoke: (v: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [newTag, setNewTag] = useState("");
  // Two steps on one screen: check the names in the story, then edit freely.
  const [stage, setStage] = useState<"names" | "edit">(details.length ? "names" : "edit");
  const [picks, setPicks] = useState<Record<string, Pick>>(() => Object.fromEntries(details.map((c) => [c.id, "keep" as Pick])));
  const [doc, setDoc] = useState<RichDoc | null>(() => (details.length ? null : draft.doc ?? chaptersToDoc(toPublishable(draft).chapters)));
  function toEditing() {
    const nd = withPicks(latest.current, details, picks);
    setDraft(nd);
    setDoc(chaptersToDoc(toPublishable(nd).chapters));
    setStage("edit");
    window.scrollTo({ top: 0 });
  }
  const editor = useRef<Editor | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const latest = useRef(draft);
  latest.current = draft;

  const set = (p: Partial<TellDraft>) => setDraft({ ...latest.current, ...p, highlightId: null });

  const [polishing, startPolish] = useTransition();
  function runPolish() {
    setErr("");
    startPolish(async () => {
      try { await polish(); }
      catch (x) { setErr((x as Error).message || "Polishing didn't work. Your words are still here."); }
    });
  }
  const words = wordCount(toPublishable(draft).chapters.flatMap((c) => c.paragraphs).join(" "));
  const onDoc = (d: RichDoc) => set({
    doc: d,
    chapters: docToChapters(d).map((c) => ({ title: c.title, paragraphs: c.paragraphs.map((t) => [{ id: sid(), text: t, sources: [] }]) })),
  });
  const onEditor = useCallback((e: Editor | null) => { editor.current = e; }, []);

  // Point the editor and the preview at each other: the block being edited (or hovered) is lit on both sides.
  const [active, setActive] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const prev = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = prev.current;
    if (!root) return;
    root.querySelectorAll("[data-b]").forEach((el) => {
      const i = Number((el as HTMLElement).dataset.b);
      el.classList.toggle("is-linked", i === active);
      el.classList.toggle("is-hover", i === hover && i !== active);
    });
    const ed = editor.current?.view.dom;
    ed?.querySelectorAll(":scope > [data-b]").forEach((el) => el.classList.toggle("is-hover", Number((el as HTMLElement).dataset.b) === hover));
  });
  useEffect(() => {
    if (active === null) return;
    prev.current?.querySelector(`[data-b="${active}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active]);
  const blockAt = (t: EventTarget | null) => { const el = (t as HTMLElement | null)?.closest?.("[data-b]") as HTMLElement | null; return el ? Number(el.dataset.b) : null; };
  function jumpTo(i: number) {
    const e = editor.current;
    if (!e) return;
    let pos: number | null = null;
    e.state.doc.forEach((node, offset, idx) => { if (idx === i) pos = offset + (node.isTextblock ? node.content.size + 1 : 1); });
    if (pos !== null) { e.chain().focus().setTextSelection(pos).scrollIntoView().run(); setActive(i); }
  }

  function addBack(u: Unit) {
    const e = editor.current;
    if (!e) return;
    e.chain().focus("end").insertContent({ type: "paragraph", content: [{ type: "text", text: u.kind === "spoken" ? tidySpoken(u.text) : u.text }] }).run();
    setLeftOut(leftOut.filter((x) => x.n !== u.n));
  }
  const toggleTag = (t: string) => set({ tags: draft.tags.includes(t) ? draft.tags.filter((x) => x !== t) : draft.tags.length < MAX_TAGS ? [...draft.tags, t] : draft.tags });
  function addTag() {
    const t = cleanTag(newTag);
    if (t && !draft.tags.some((x) => x.toLowerCase() === t.toLowerCase()) && draft.tags.length < MAX_TAGS) set({ tags: [...draft.tags, t] });
    setNewTag("");
  }

  function publish() {
    const p = { ...toPublishable(draft), doc: draft.doc ?? doc ?? null };
    if (!p.title.trim()) { setErr("Give it a title first."); return; }
    if (preview) {
      // Dev preview: nothing is saved; open the real story page with exactly what would be published.
      sessionStorage.setItem("tell:published-preview", JSON.stringify({ draft: p, vis, look, accent }));
      window.open("/dev/tell/published", "_blank");
      return;
    }
    setErr("");
    start(async () => {
      try {
        if (editingId) await updateStory(editingId, p, vis, { look, accent });
        else { onPublished(); await publishStory(p, vis, fromId, { look, accent }); }
      }
      catch (x) { if (!String(x).includes("NEXT_REDIRECT")) setErr((x as Error).message); else throw x; }
    });
  }

  const custom = draft.tags.filter((t) => !THEMES.includes(t));
  const story = stage === "names" ? toPublishable(withPicks(draft, details, picks)) : { ...toPublishable(draft), doc: draft.doc ?? doc };
  return (
    <div className="tell review studio">
      <div className="studio-top">
        {editingId ? <a className="link" href={`/story/${editingId}?as=writer`}>← Back to your story</a> : <>{onBack && <button type="button" className="link" onClick={onBack}>← Start over</button>}<span className="saved-note">{words ? "Draft saved on this device" : "New story"}</span></>}
        {details.length > 0 && <span className="stage-note">{stage === "names" ? "Step 1 of 2: check names" : "Step 2 of 2: edit"}</span>}
        <details className="info">
          <summary aria-label="How this works"><InfoIcon /></summary>
          <p>Polish is optional: it suggests sections and a title (and takes out the ums from anything you talked through), without rewriting your sentences. Readers see the story the way the preview shows. Nothing goes out until you publish.</p>
        </details>
        <div className="viewtabs" role="tablist" aria-label="Edit or preview">
          <button type="button" role="tab" aria-selected={view === "edit"} onClick={() => setView("edit")}>Edit</button>
          <button type="button" role="tab" aria-selected={view === "preview"} onClick={() => setView("preview")}>Preview</button>
        </div>
        {stage === "edit" && <>
          <button type="button" className="tool-btn" disabled={polishing || words < 15} title={words < 15 ? "Write a few sentences first" : "Suggest sections and a title"} onClick={runPolish}><SparkIcon /> {polishing ? "Polishing…" : "Polish"}</button>
          <button type="button" className="btn" onClick={() => { setErr(""); dlg.current?.showModal(); }}>{editingId ? "Save changes…" : "Publish…"}</button>
        </>}
      </div>
      {polished && <div className="polished" role="status"><span>{note || "Polished: filler taken out, sections and a title suggested. Your sentences are still yours."}</span><button type="button" className="link" onClick={undoPolish}>Undo polish</button></div>}
      {err && !dlg.current?.open && <p className="err studio-err">{err}</p>}

      <div className="studio-cols" data-view={view}>
        <div className="studio-edit">
          {stage === "names" ? <NamesPanel draft={draft} details={details} picks={picks} setPicks={setPicks} onDone={toEditing} /> : <>
          {from && <div className="fromq"><p className="note">Your version of a moment from <b>{from.title}</b></p><p className="ctxq">{from.quote}</p></div>}
          {preview && !words && <button type="button" className="link quiet" onClick={() => { editor.current?.commands.setContent({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: EXAMPLE_TELLING }] }] }, { emitUpdate: true }); setSpoke(true); }}>Load the example telling (fictional, as if spoken)</button>}
          <textarea className="doc-title" aria-label="Title" rows={1} placeholder="Title" value={draft.title} ref={fit}
            onChange={(e) => set({ title: e.target.value.replace(/\n/g, " ") })} />
          <textarea className="doc-dek" aria-label="Subtitle" rows={1} placeholder="Add a subtitle (optional)" value={draft.dek} ref={fit}
            onChange={(e) => set({ dek: e.target.value.replace(/\n/g, " ") })} />
          <div onMouseOver={(e) => setHover(blockAt(e.target))} onMouseLeave={() => setHover(null)}>
            <StoryEditor doc={doc!} onChange={onDoc} onEditor={onEditor} onActive={setActive} />
          </div>
          {leftOut.length > 0 && (
            <details className="leftout">
              <summary>{leftOut.length} thing{leftOut.length > 1 ? "s" : ""} you said aren&apos;t in the story</summary>
              <ul>{leftOut.map((u) => <li key={u.n}><span>{u.text}</span><button type="button" className="link" onClick={() => addBack(u)}>Add back</button></li>)}</ul>
            </details>
          )}
          </>}
        </div>

        <div className="studio-prev" aria-label="Preview">
          <div className="prev-hd">
            <span className="lbl">Preview</span>
            <span className="prev-looks" role="radiogroup" aria-label="Look">
              {LOOKS.map((l) => <button key={l.key} type="button" role="radio" aria-checked={look === l.key} title={l.blurb} onClick={() => setLook(l.key)}>{l.name}</button>)}
            </span>
            <span className="prev-sw" role="radiogroup" aria-label="Accent color">
              {ACCENTS.map((a) => <button key={a.key} type="button" role="radio" aria-checked={accent === a.key} title={a.name} aria-label={a.name} onClick={() => setAccent(a.key)}><i style={{ background: a.color }} /></button>)}
            </span>
          </div>
          <div className="prev-paper" ref={prev} onMouseOver={(e) => setHover(blockAt(e.target))} onMouseLeave={() => setHover(null)}
            onClick={(e) => { const i = blockAt(e.target); if (i !== null) jumpTo(i); }}>
            <LookView story={story} look={look} accent={accent} />
          </div>
        </div>
      </div>

      <dialog ref={dlg} className="pubdlg" onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }}>
        <form method="dialog" onSubmit={(e) => e.preventDefault()}>
          <h2>{editingId ? "Save your changes" : "Before it goes out"}</h2>
          <div className="fld"><span>Themes <small>(up to {MAX_TAGS})</small></span>
            <div className="chips">
              {[...THEMES, ...custom].map((t) => <button key={t} type="button" aria-pressed={draft.tags.includes(t)} onClick={() => toggleTag(t)}>{t}</button>)}
            </div>
            <div className="addtag">
              <input value={newTag} onChange={(e) => setNewTag(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }}
                placeholder={draft.tags.length >= MAX_TAGS ? "Unpick one to add your own" : "Add your own"} maxLength={24} aria-label="Add your own theme" disabled={draft.tags.length >= MAX_TAGS} />
              {newTag.trim() && <button type="button" className="link" onClick={addTag}>Add</button>}
            </div>
          </div>
          <div className="fld"><span>Who sees it as yours</span>
            <div className="viscards" role="radiogroup" aria-label="Who sees it as yours">
              {VIS.map(([k, l, help]) => (
                <button key={k} type="button" role="radio" aria-checked={vis === k} onClick={() => setVis(k)}>
                  <b>{l}</b>
                  <Byline vis={k} writer={writer} />
                  <small>{help}</small>
                </button>
              ))}
            </div>
          </div>
          {err && <p className="err">{err}</p>}
          <div className="wbar">
            {editingId && <button type="button" className="link danger" disabled={pending}
              onClick={() => { if (confirm("Unpublish this story? It will be removed for readers, along with its comments and highlights.")) start(async () => { await unpublish(editingId); }); }}>Unpublish</button>}
            <button type="button" className="link" onClick={() => dlg.current?.close()}>Keep editing</button>
            <button type="button" className="btn" disabled={pending} onClick={publish}>{pending ? (editingId ? "Saving…" : "Publishing…") : editingId ? "Save changes" : "Publish"}</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

// How the byline reads to a reader under each choice, using the writer's own profile (same rules as story_feed).
function Byline({ vis, writer }: { vis: (typeof VIS)[number][0]; writer?: Writer }) {
  const desc = writer?.description || "Your description";
  const primary = vis === "anonymous" ? "Anonymous writer" : vis === "named" ? writer?.name || "Your name" : desc;
  const secondary = vis === "anonymous" ? null : vis === "named" ? desc : writer?.affiliation || null;
  return (
    <span className="mini-by" aria-hidden="true">
      <i className={vis === "anonymous" ? "anon" : ""}>{vis === "named" ? (writer?.name || "Y").trim()[0]?.toUpperCase() : ""}</i>
      <span><em>{primary}</em>{secondary && <span>{secondary}</span>}</span>
    </span>
  );
}

"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { makeDraft, publishStory } from "@/lib/actions";
import { makeDictatedDraft } from "@/lib/dictate";
import { MicIcon } from "@/components/Nav";
import type { Draft } from "@/lib/draft";
import { THEMES } from "@/lib/types";

const PROMPTS = [
  ["The moment", "Where were you, and what was pulling at you?"],
  ["What you did", "What did you try, decide, or give up? What happened?"],
  ["Looking back", "What would you tell someone standing where you stood?"],
];
const VIS = [["description", "Description only", "Readers see your description, not your name."], ["named", "Named", "Readers see your name and description."], ["anonymous", "Anonymous", "Only the story is shown."]] as const;

// Browser speech recognition (Chrome, Edge, Safari). Typing always works.
type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type Mode = "dictate" | "questions";
type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> };
type Rec = { start(): void; stop(): void; onresult: ((e: SpeechEvent) => void) | null; onend: (() => void) | null; continuous: boolean; interimResults: boolean };
type RecCtor = new () => Rec;
const speechCtor = (): RecCtor | undefined => { const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor }; return w.SpeechRecognition || w.webkitSpeechRecognition; };

export default function WriteFlow({ fromId, fromQuote, fromTitle, initialMode }: { fromId: string | null; fromQuote: string | null; fromTitle: string | null; initialMode: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [answers, setAnswers] = useState(["", "", ""]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [note, setNote] = useState("");
  const [vis, setVis] = useState<(typeof VIS)[number][0]>("description");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const [mic, setMic] = useState<number | null>(null);
  const [canSpeak, setCanSpeak] = useState(false);
  const rec = useRef<Rec | null>(null);

  useEffect(() => { setCanSpeak(!!speechCtor()); }, []);

  function toggleMic(i: number) {
    if (mic === i) { rec.current?.stop(); return; }
    rec.current?.stop();
    const R = speechCtor();
    if (!R) return;
    const r = new R();
    r.continuous = true; r.interimResults = false;
    r.onresult = (e) => {
      let text = "";
      for (let k = e.resultIndex; k < e.results.length; k++) if (e.results[k].isFinal) text += e.results[k][0].transcript;
      if (text) setAnswers((a) => a.map((v, j) => (j === i ? (v ? v.replace(/\s*$/, " ") : "") + text.trim() : v)));
    };
    r.onend = () => setMic(null);
    rec.current = r; r.start(); setMic(i);
  }

  // Free-form dictation: one long take, shown live, editable afterwards. mic index -1 means "dictating".
  function toggleDictation() {
    if (mic === -1) { rec.current?.stop(); return; }
    rec.current?.stop();
    const R = speechCtor();
    if (!R) return;
    const r = new R();
    r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      let done = "", live = "";
      for (let k = e.resultIndex; k < e.results.length; k++) {
        if (e.results[k].isFinal) done += e.results[k][0].transcript; else live += e.results[k][0].transcript;
      }
      if (done.trim()) setTranscript((v) => (v ? v.replace(/\s*$/, " ") : "") + done.trim());
      setInterim(live);
    };
    r.onend = () => { setMic(null); setInterim(""); };
    rec.current = r; r.start(); setMic(-1);
  }

  const switcher = (
    <div className="modes" role="tablist" aria-label="How do you want to tell it?">
      <button type="button" role="tab" aria-selected={mode === "dictate"} onClick={() => { rec.current?.stop(); setMode("dictate"); }}><MicIcon /> Just talk</button>
      <button type="button" role="tab" aria-selected={mode === "questions"} onClick={() => { rec.current?.stop(); setMode("questions"); }}>Answer 3 questions</button>
    </div>
  );

  if (!draft && mode === "dictate") {
    const listening = mic === -1;
    return (
      <>
        {switcher}
        {fromQuote && <><p className="note">Your version of a moment from <b>{fromTitle}</b></p><p className="ctxq">{fromQuote}</p></>}
        <div className="dictate">
          {canSpeak ? (
            <>
              <button type="button" className={`bigmic${listening ? " on" : ""}`} aria-pressed={listening} onClick={toggleDictation} aria-label={listening ? "Stop dictating" : "Start dictating"}><MicIcon /></button>
              <p className="note">{listening ? "Listening… tap to stop. Take your time." : transcript ? "Tap to keep talking." : "Tap and tell it the way you'd tell a friend: where you were, what you did, what you'd say now."}</p>
            </>
          ) : <p className="note">Dictation works in Chrome, Edge and Safari. You can also type or paste below.</p>}
        </div>
        <label className="fld"><span>Your words <small>(edit anything)</small></span>
          <textarea rows={10} value={transcript + (interim ? (transcript ? " " : "") + interim : "")} readOnly={listening} onChange={(e) => setTranscript(e.target.value)} placeholder="Your transcript appears here as you speak." />
        </label>
        {err && <p className="err">{err}</p>}
        <button className="btn" disabled={pending || listening} onClick={() => {
          if (transcript.trim().split(/\s+/).length < 15) { setErr("Say a little more first: a few sentences is enough."); return; }
          setErr("");
          start(async () => { const r = await makeDictatedDraft(transcript, fromId); setDraft(r.draft); setNote(r.note || ""); });
        }}>{pending ? "Shaping it… nothing new is added" : "Turn this into a story"}</button>
        <p className="note">The draft uses only what you said. Read every line before publishing; an AI draft can still get things wrong.</p>
      </>
    );
  }

  if (!draft) {
    return (
      <>
        {switcher}
        {fromQuote && <><p className="note">Your version of a moment from <b>{fromTitle}</b></p><p className="ctxq">{fromQuote}</p></>}
        {PROMPTS.map(([t, q], i) => (
          <div key={i}>
            <label className="fld"><span>{t}<br /><small>{q}</small></span>
              <textarea rows={5} value={answers[i]} onChange={(e) => setAnswers(answers.map((v, j) => (j === i ? e.target.value : v)))} placeholder={i === 0 ? "Say it the way you'd tell a friend. Rough is fine." : ""} />
            </label>
            {canSpeak && <button type="button" className="btn line sm mic" aria-pressed={mic === i} onClick={() => toggleMic(i)}>{mic === i ? "Stop" : "Speak"}</button>}
          </div>
        ))}
        {err && <p className="err">{err}</p>}
        <button className="btn" disabled={pending} onClick={() => {
          if (!answers[0].trim()) { setErr("Answer at least the first question."); return; }
          setErr(""); rec.current?.stop();
          start(async () => { const r = await makeDraft(answers, fromId); setDraft(r.draft); setNote(r.note || ""); });
        }}>{pending ? "Drafting… nothing new is added" : "Draft my story"}</button>
        <p className="note">The draft uses only your answers. Read every line before publishing; an AI draft can still get things wrong.</p>
      </>
    );
  }

  const set = (p: Partial<Draft>) => setDraft({ ...draft, ...p });
  return (
    <>
      <p className="note">{note || "Draft. Edit anything. It reads as yours or it doesn't go out."}</p>
      <label className="fld"><span>Title</span><input value={draft.title} onChange={(e) => set({ title: e.target.value })} /></label>
      <label className="fld"><span>Subtitle</span><input value={draft.dek} onChange={(e) => set({ dek: e.target.value })} /></label>
      {draft.chapters.map((c, i) => (
        <div key={i} className="chapbox">
          <label className="fld"><span>Chapter {i + 1}</span><input value={c.title} onChange={(e) => set({ chapters: draft.chapters.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} /></label>
          <label className="fld"><textarea rows={8} value={c.paragraphs.join("\n\n")} onChange={(e) => set({ chapters: draft.chapters.map((x, j) => (j === i ? { ...x, paragraphs: e.target.value.split(/\n\s*\n/) } : x)) })} aria-label={`Chapter ${i + 1} text`} /></label>
        </div>
      ))}
      <label className="fld"><span>The line readers can respond to<br /><small>Highlighted in the story; comments and related stories attach here.</small></span><textarea rows={3} value={draft.highlight} onChange={(e) => set({ highlight: e.target.value })} /></label>
      <div className="fld"><span>Themes <small>(up to 3)</small></span><div className="chips">{THEMES.map((t) => (
        <button key={t} type="button" aria-pressed={draft.tags.includes(t)} onClick={() => set({ tags: draft.tags.includes(t) ? draft.tags.filter((x) => x !== t) : draft.tags.length < 3 ? [...draft.tags, t] : draft.tags })}>{t}</button>))}</div></div>
      <div className="fld"><span>Who sees it as yours</span><div className="chips">{VIS.map(([k, l]) => <button key={k} type="button" aria-pressed={vis === k} onClick={() => setVis(k)}>{l}</button>)}</div><small>{VIS.find((v) => v[0] === vis)![2]}</small></div>
      {err && <p className="err">{err}</p>}
      <div className="wbar">
        <button className="link" onClick={() => setDraft(null)}>{mode === "dictate" ? "Back to your words" : "Back to answers"}</button>
        <button className="btn" disabled={pending} onClick={() => start(async () => { try { await publishStory(draft, vis, fromId); } catch (x) { if (!String(x).includes("NEXT_REDIRECT")) setErr((x as Error).message); else throw x; } })}>Publish</button>
      </div>
    </>
  );
}

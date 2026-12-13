"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { MicIcon, PenIcon } from "@/components/Nav";
import { STARTER, MAX_WORDS, wordCount, type Take } from "@/lib/tell/text";
import { EXAMPLE_TELLING } from "./example-telling";
import { speechCtor, tid, type Rec } from "./speech";
import type { ShapeAction } from "./TellFlow";

const fit = (el: HTMLTextAreaElement | null) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } };

// "Talk or jot it down": one centered box. Words go in by voice, by typing, or both, in as many parts as the
// teller likes; "Turn into a story" shapes them and hands the result to the editor.
export default function Composer({ saveKey, shapeAction, fromId, preview, from, onShaped, onBack }: {
  saveKey: string; shapeAction: ShapeAction; fromId: string | null; preview: boolean;
  from: { title: string | null; quote: string } | null;
  onShaped: (r: Awaited<ReturnType<ShapeAction>>, spoken: boolean) => void; onBack: () => void;
}) {
  const [takes, setTakes] = useState<Take[]>([]);
  const [openTake, setOpenTake] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [canSpeak, setCanSpeak] = useState(false);
  const [restored, setRestored] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const rec = useRef<Rec | null>(null);
  const want = useRef(false); // keep listening through the browser's own pauses until the teller pauses
  const openRef = useRef<string | null>(null);
  openRef.current = openTake;

  // Keep an unfinished telling in this browser as it grows.
  useEffect(() => {
    setCanSpeak(!!speechCtor());
    try {
      const saved = JSON.parse(localStorage.getItem(saveKey) || "null");
      if (saved?.takes?.length) setTakes(saved.takes);
    } catch { /* ignore a damaged save */ }
    setRestored(true);
  }, [saveKey]);
  useEffect(() => {
    if (!restored) return;
    if (takes.some((t) => t.text.trim())) localStorage.setItem(saveKey, JSON.stringify({ takes }));
    else localStorage.removeItem(saveKey);
  }, [takes, restored, saveKey]);
  useEffect(() => () => { want.current = false; rec.current?.stop(); }, []);
  useEffect(() => { document.querySelectorAll<HTMLTextAreaElement>(".c-text").forEach(fit); }, [takes, interim]);

  function listen(into: string) {
    const R = speechCtor();
    if (!R) return;
    const r = new R();
    r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      let done = "", live = "";
      for (let k = e.resultIndex; k < e.results.length; k++) {
        if (e.results[k].isFinal) done += e.results[k][0].transcript; else live += e.results[k][0].transcript;
      }
      const id = openRef.current;
      if (done.trim() && id) setTakes((ts) => ts.map((t) => (t.id === id ? { ...t, text: (t.text ? t.text.replace(/\s*$/, " ") : "") + done.trim() } : t)));
      setInterim(live);
    };
    r.onerror = (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { want.current = false; setErr("The browser blocked the microphone. Allow it for this site, or type instead."); } };
    r.onend = () => {
      setInterim("");
      if (want.current && openRef.current === into) { try { r.start(); return; } catch { /* fall through */ } }
      setListening(false);
    };
    rec.current = r; want.current = true;
    r.start(); setListening(true); setErr("");
  }
  function pause() { want.current = false; rec.current?.stop(); }
  function speak() {
    if (listening) { pause(); return; }
    const last = takes.at(-1);
    if (openTake && last?.id === openTake && last.kind === "spoken") { listen(openTake); return; }
    const t: Take = { id: tid(), kind: "spoken", text: "" };
    setTakes((ts) => [...ts.filter((x) => x.text.trim()), t]); setOpenTake(t.id); openRef.current = t.id;
    listen(t.id);
  }
  function newTake() {
    const t: Take = { id: tid(), kind: "spoken", text: "" };
    setTakes((ts) => [...ts.filter((x) => x.text.trim() || x.id !== openTake), t]); setOpenTake(t.id); openRef.current = t.id;
    if (listening) { rec.current!.onend = null; rec.current?.stop(); listen(t.id); }
  }
  function type() {
    if (listening) pause();
    const t: Take = { id: tid(), kind: "typed", text: "" };
    setTakes((ts) => [...ts.filter((x) => x.text.trim()), t]); setOpenTake(null); setFocusId(t.id);
  }

  const total = takes.reduce((n, t) => n + wordCount(t.text), 0);
  const anySpoken = takes.some((t) => t.kind === "spoken" && t.text.trim());
  function shapeIt(mode: "shape" | "organize" | "asis") {
    if (listening) pause();
    if (total < 15) { setErr("Say or type a little more first: a few sentences is enough."); return; }
    if (total > MAX_WORDS) { setErr(`That's more than can be shaped in one go (about ${MAX_WORDS.toLocaleString()} words). Trim it or split it into two stories.`); return; }
    setErr("");
    start(async () => {
      try {
        const r = await shapeAction(takes.filter((t) => t.text.trim()), mode, STARTER, fromId);
        localStorage.removeItem(saveKey);
        onShaped(r, anySpoken);
      } catch (x) { setErr((x as Error).message || "Something went wrong. Your words are still here."); }
    });
  }

  const last = takes.at(-1);
  const state = listening ? "Listening" : !canSpeak ? "Type your story" : anySpoken ? "Paused" : "Tap to talk";
  const remove = (id: string) => { setTakes(takes.filter((x) => x.id !== id)); if (openTake === id) setOpenTake(null); };
  // The first box is the same element before and after the first keystroke, so typing never loses focus.
  const startTyping = (text: string) => { const t: Take = { id: tid(), kind: "typed", text }; setTakes([t]); setOpenTake(null); };
  if (!restored) return null;
  return (
    <div className="tell composer">
      <button type="button" className="link c-back" onClick={() => { if (listening) pause(); onBack(); }}>← Other ways to start</button>
      <header className="c-head">
        <h1>Talk it through, or jot it down.</h1>
        <p>{STARTER} Start anywhere, in any order. Rough is fine.</p>
      </header>
      {from && <div className="fromq"><p className="note">Your version of a moment from <b>{from.title}</b></p><p className="ctxq">{from.quote}</p></div>}

      <div className={`c-box${listening ? " live" : ""}`}>
        <div className="c-body">
          {takes.length === 0 ? (
            <textarea key="t0" className="c-text" rows={6} placeholder="Tap the mic and talk, or start typing here."
              aria-label="Your story" value="" onChange={(e) => startTyping(e.target.value)} />
          ) : takes.map((t, i) => {
            const live = listening && t.id === openTake;
            const labelled = takes.length > 1 || t.kind === "spoken";
            return (
              <div key={i === 0 ? "t0" : t.id} className={`c-take${live ? " live" : ""}`}>
                {labelled && (
                  <div className="c-take-hd">
                    <span className="c-chip">{t.kind === "spoken" ? <MicIcon /> : <PenIcon />}{t.kind === "spoken" ? "Spoken" : "Typed"}{takes.length > 1 && ` · part ${i + 1}`}</span>
                    {!live && <button type="button" className="c-x" aria-label={`Remove part ${i + 1}`} onClick={() => remove(t.id)}>×</button>}
                  </div>
                )}
                <textarea className="c-text" rows={t.kind === "typed" && takes.length === 1 ? 6 : 2} onInput={(e) => fit(e.currentTarget)}
                  aria-label={`${t.kind === "spoken" ? "Spoken" : "Typed"} part ${i + 1}`}
                  value={live && interim ? `${t.text}${t.text ? " " : ""}${interim}` : t.text}
                  readOnly={live}
                  autoFocus={t.id === focusId}
                  placeholder={t.kind === "spoken" ? "Your words appear here as you speak." : "Type here. Paste works too."}
                  onChange={(e) => setTakes(takes.map((x) => (x.id === t.id ? { ...x, text: e.target.value } : x)))}
                />
              </div>
            );
          })}
        </div>

        <div className="c-bar">
          {canSpeak && (
            <button type="button" className={`c-mic${listening ? " on" : ""}`} aria-pressed={listening} onClick={speak} aria-label={listening ? "Pause" : "Talk"}><MicIcon /></button>
          )}
          <span className="c-state">{listening && <i className="c-dot" />}{state}</span>
          {canSpeak && openTake && takes.find((t) => t.id === openTake)?.text.trim() && <button type="button" className="c-ghost" onClick={newTake}>New part</button>}
          {last && last.kind === "spoken" && <button type="button" className="c-ghost" onClick={type}><PenIcon /> Type</button>}
          <span className="c-fill" />
          {total > 0 && <span className="c-count">{total.toLocaleString()} {total === 1 ? "word" : "words"}</span>}
          {anySpoken || !takes.length ? (
            <button className="btn" disabled={pending || !total} onClick={() => shapeIt("shape")}>{pending ? "Shaping…" : "Turn into a story"}</button>
          ) : (<>
            <button className="c-ghost" disabled={pending} onClick={() => shapeIt("asis")}>Keep as written</button>
            <button className="btn" disabled={pending} onClick={() => shapeIt("organize")}>{pending ? "Shaping…" : "Help me organize"}</button>
          </>)}
        </div>
      </div>

      {err && <p className="err c-err">{err}</p>}
      <p className="c-foot">No audio is recorded. Your words stay in this browser, and nothing is published until you approve it.</p>
      {preview && takes.length === 0 && <button type="button" className="c-ghost c-example" onClick={() => setTakes([{ id: tid(), kind: "spoken", text: EXAMPLE_TELLING }])}>Load the example telling (fictional)</button>}
    </div>
  );
}

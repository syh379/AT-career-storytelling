"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { toggleSave } from "@/lib/actions";
import { newCollectionWith, setInCollection } from "@/lib/curate-actions";
import type { MyPick } from "@/lib/collections-data";
import { StackIcon } from "./Icons";

const Bookmark = ({ on }: { on: boolean }) => (
  <svg className="ic" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z" /></svg>
);
const Lock = () => <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
const Globe = () => <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" /></svg>;

// Save a story to your list, and put it in any of your collections (or start one) from the same menu.
export default function SaveMenu({ storyId, saved: saved0, picks: picks0, editBase = "/curate" }: { storyId: string; saved: boolean; picks: MyPick[]; editBase?: string }) {
  const [saved, setSaved] = useState(saved0);
  const [picks, setPicks] = useState(picks0);
  const [open, setOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [open]);

  const run = (f: () => Promise<unknown>, undo: () => void) => start(async () => {
    setErr("");
    try { await f(); } catch (e) { undo(); setErr(e instanceof Error ? e.message : "That didn't save. Try again."); }
  });
  const press = () => {
    if (!saved) { setSaved(true); run(() => toggleSave(storyId, false), () => setSaved(false)); }
    setOpen((o) => !o || !saved);
  };
  const flip = (p: MyPick) => {
    const set = (has: boolean) => setPicks((l) => l.map((x) => (x.id === p.id ? { ...x, has } : x)));
    set(!p.has);
    run(() => setInCollection(p.id, storyId, !p.has), () => set(p.has));
  };
  const create = () => {
    const t = name.trim();
    if (!t) return;
    run(async () => {
      const c = await newCollectionWith(t, storyId);
      setPicks((l) => [{ ...c, published: false, has: true }, ...l]);
      setName(""); setNaming(false);
    }, () => {});
  };
  const unsave = () => { setSaved(false); setOpen(false); run(() => toggleSave(storyId, true), () => setSaved(true)); };

  return (
    <div className="savem" ref={box}>
      <button className={`btn line sm${saved ? " on" : ""}`} aria-pressed={saved} aria-expanded={open} aria-haspopup="dialog" onClick={press}>
        <Bookmark on={saved} /> {saved ? "Saved" : "Save"}
      </button>
      {open && (
        <div className="savem-pop" role="dialog" aria-label="Save to a collection">
          <p className="savem-hd"><Bookmark on /> Saved to your list</p>
          <p className="savem-lbl"><StackIcon /> Add to a collection</p>
          {picks.length > 0 && (
            <ul className="savem-list">
              {picks.map((p) => (
                <li key={p.id}>
                  <label>
                    <input type="checkbox" checked={p.has} onChange={() => flip(p)} />
                    <span className="savem-t">{p.title}</span>
                    <span className="savem-vis" title={p.published ? "Public" : "Private"}>{p.published ? <Globe /> : <Lock />}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {naming ? (
            <form className="savem-new" onSubmit={(e) => { e.preventDefault(); create(); }}>
              <input autoFocus value={name} onChange={(e) => setName(e.target.value.slice(0, 120))} placeholder="Name it, e.g. Before my first job" aria-label="New collection name" />
              <button className="btn sm" disabled={pending || !name.trim()}>Create</button>
            </form>
          ) : (
            <button className="savem-add" onClick={() => setNaming(true)}>+ New collection</button>
          )}
          <p className="savem-note">New collections are private. Make one public from your profile when you want others to see it.</p>
          {err && <p className="err">{err}</p>}
          <div className="savem-ft">
            <a href={`${editBase}`} className="link">Your collections</a>
            <button className="savem-rm" onClick={unsave}>Remove from Saved</button>
          </div>
        </div>
      )}
    </div>
  );
}

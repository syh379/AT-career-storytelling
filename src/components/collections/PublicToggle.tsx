"use client";
import { useState, useTransition } from "react";

const Lock = () => <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
const Globe = () => <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" /></svg>;

// A two-way switch between Private and Public for one of your collections.
export default function PublicToggle({ id, published: p0, publish, empty }: { id: string; published: boolean; publish: (id: string, on: boolean) => Promise<void>; empty?: boolean }) {
  const [on, setOn] = useState(p0);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const flip = (next: boolean) => {
    if (next === on) return;
    if (next && empty) { setErr("Add a story first."); return; }
    setOn(next); setErr("");
    start(async () => { try { await publish(id, next); } catch (e) { setOn(!next); setErr(e instanceof Error ? e.message : "That didn't save."); } });
  };
  return (
    <span className="ptog-wrap">
      <span className="ptog" role="radiogroup" aria-label="Who can see this collection" data-pending={pending || undefined}>
        <button role="radio" aria-checked={!on} onClick={(e) => { e.preventDefault(); flip(false); }}><Lock /> Private</button>
        <button role="radio" aria-checked={on} onClick={(e) => { e.preventDefault(); flip(true); }}><Globe /> Public</button>
      </span>
      {err && <small className="ptog-err">{err}</small>}
    </span>
  );
}

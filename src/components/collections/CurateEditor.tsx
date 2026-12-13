"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { THEMES } from "@/lib/types";
import type { CollectionInput } from "@/lib/curate-actions";
import "./collections.css";

export type PickStory = { id: string; title: string; dek: string; tags: string[]; who: string; whoMore: string | null; example: boolean; blocked: boolean; mine?: boolean; saved?: boolean };
export type CurateInitial = Omit<CollectionInput, "id"> & { id: string | null; published: boolean };
export type CurateActions = {
  save: (input: CollectionInput) => Promise<string>;
  publish: (id: string, published: boolean) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

const WHY_MAX = 280;

// The collection editor: name it, pick stories (yours, saved, or anyone's), optionally say why each is here,
// order them, and choose private or public. A private collection is visible only to you.
export default function CurateEditor({ initial, stories, actions, back, viewBase }: {
  initial: CurateInitial; stories: PickStory[]; actions: CurateActions;
  back: string; viewBase: string; // plain strings: a server page can pass them
}) {
  const router = useRouter();
  const [id, setId] = useState(initial.id);
  const [title, setTitle] = useState(initial.title);
  const [note, setNote] = useState(initial.note);
  const [curator, setCurator] = useState(initial.curator);
  const [seasonal, setSeasonal] = useState(!!(initial.seasonStart || initial.seasonEnd));
  const [s0, setS0] = useState(initial.seasonStart || "");
  const [s1, setS1] = useState(initial.seasonEnd || "");
  const [items, setItems] = useState(initial.items);
  const [published, setPublished] = useState(initial.published);
  const [q, setQ] = useState("");
  const [theme, setTheme] = useState("");
  const [from, setFrom] = useState<"" | "mine" | "saved">(stories.some((s) => s.mine) ? "mine" : stories.some((s) => s.saved) ? "saved" : "");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  const input = (): CollectionInput => ({ id, title, note, curator, seasonStart: seasonal ? s0 || null : null, seasonEnd: seasonal ? s1 || null : null, items });
  const snap = (v: CollectionInput) => JSON.stringify({ ...v, id: null });
  const [saved, setSaved] = useState(() => snap({ id: null, title: initial.title, note: initial.note, curator: initial.curator, seasonStart: initial.seasonStart || null, seasonEnd: initial.seasonEnd || null, items: initial.items }));
  const dirty = snap(input()) !== saved;

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const byId = useMemo(() => new Map(stories.map((s) => [s.id, s])), [stories]);
  const picked = new Set(items.map((i) => i.storyId));
  const term = q.trim().toLowerCase();
  const results = stories.filter((s) => (!from || (from === "mine" ? s.mine : s.saved)) && (!theme || s.tags.includes(theme)) && (!term || `${s.title} ${s.dek} ${s.who} ${s.whoMore || ""}`.toLowerCase().includes(term)));

  const move = (n: number, d: -1 | 1) => setItems((l) => { const m = [...l]; const t = n + d; if (t < 0 || t >= m.length) return l; [m[n], m[t]] = [m[t], m[n]]; return m; });
  const setWhy = (n: number, why: string) => setItems((l) => l.map((x, k) => (k === n ? { ...x, why: why.slice(0, WHY_MAX) } : x)));

  async function doSave(): Promise<string> {
    const v = input();
    const nid = await actions.save(v);
    setSaved(snap({ ...v, id: nid }));
    if (!id) setId(nid); // the page stays put (changing the URL here would reload the editor); the list links to it
    return nid;
  }
  const run = (f: () => Promise<void>) => { setErr(""); setMsg(""); start(async () => { try { await f(); } catch (e) { setErr((e as Error).message); } }); };
  const save = () => run(async () => { await doSave(); setMsg(published ? "Saved. Everyone sees the changes now." : "Saved. Only you can see it."); });
  const publish = () => {
    if (!title.trim()) { setErr("Give the collection a title."); return; }
    if (!items.length) { setErr("Add at least one story before making it public."); return; }
    run(async () => { const nid = dirty || !id ? await doSave() : id; await actions.publish(nid, true); setPublished(true); setMsg("Public. It shows on Collections for everyone now."); });
  };
  const unpublish = () => run(async () => { if (id) { await actions.publish(id, false); setPublished(false); setMsg("Private. Only you can see it now."); } });
  const remove = () => { if (id && confirm("Delete this collection? The stories stay; only the collection goes.")) run(async () => { await actions.remove(id); router.push(back); }); };

  return (
    <div className="curate">
      <div className="cu-top">
        <Link href={back} className="cback">← Your collections</Link>
        <span className={`cu-state${published ? " live" : ""}`}>{published ? "Public" : "Private"}{dirty && " · unsaved changes"}</span>
        <span className="cu-acts">
          {id && <Link href={`${viewBase}/${id}`} className="link">View</Link>}
          <button className="cu-tool" onClick={save} disabled={pending || !dirty}>{pending ? "Saving…" : "Save"}</button>
          {published ? <button className="btn line sm" onClick={unpublish} disabled={pending}>Make private</button>
            : <button className="btn sm" onClick={publish} disabled={pending}>Make public</button>}
        </span>
      </div>
      {(err || msg) && <p className={err ? "err cu-msg" : "note cu-msg"} role="status">{err || msg}</p>}

      <div className="cu-cols">
        <section className="cu-main" aria-label="Collection">
          <input className="cu-title" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder="Name the collection" aria-label="Title" />
          <textarea className="cu-note" rows={3} value={note} onChange={(e) => setNote(e.target.value.slice(0, 1200))} placeholder="A note on what ties these together (optional)" aria-label="Note" />
          <div className="cu-meta">
            <label>Picked by <input value={curator} onChange={(e) => setCurator(e.target.value.slice(0, 80))} aria-label="Name shown with a public collection" /></label>
            <label className="cu-check"><input type="checkbox" checked={seasonal} onChange={(e) => setSeasonal(e.target.checked)} /> Seasonal</label>
            {seasonal && <span className="cu-dates"><input type="date" value={s0} onChange={(e) => setS0(e.target.value)} aria-label="In season from" /> to <input type="date" value={s1} onChange={(e) => setS1(e.target.value)} aria-label="In season until" /></span>}
          </div>

          <div className="listhd"><span className="lbl">Stories · {items.length}</span></div>
          {!items.length && <p className="cu-empty">Add stories from the right: your own, ones you saved, or any published story.</p>}
          <ol className="cu-items">
            {items.map((it, n) => {
              const s = byId.get(it.storyId);
              return (
                <li key={it.storyId}>
                  <span className="cnum" aria-hidden>{String(n + 1).padStart(2, "0")}</span>
                  <div className="cu-item">
                    <div className="cu-ih">
                      <span><b>{s?.title || "A story that is no longer published"}</b><small>{s ? `${s.who}${s.example ? " · Example" : ""}` : ""}</small></span>
                      <span className="cu-btns">
                        <button onClick={() => move(n, -1)} disabled={n === 0} aria-label="Move up">↑</button>
                        <button onClick={() => move(n, 1)} disabled={n === items.length - 1} aria-label="Move down">↓</button>
                        <button onClick={() => setItems((l) => l.filter((_, k) => k !== n))} aria-label="Remove from collection">×</button>
                      </span>
                    </div>
                    <textarea rows={2} value={it.why} onChange={(e) => setWhy(n, e.target.value)}
                      placeholder="Why it's here, in one line (optional)" aria-label={`Why ${s?.title || "this story"} is here`} />
                    {it.why.length > WHY_MAX - 60 && <small className="cu-count">{WHY_MAX - it.why.length} left</small>}
                  </div>
                </li>
              );
            })}
          </ol>
          {id && <button className="link danger cu-del" onClick={remove} disabled={pending}>Delete collection</button>}
        </section>

        <aside className="cu-pick" aria-label="Add stories">
          <input className="cu-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search stories" aria-label="Search stories" />
          <div className="cu-from" role="tablist" aria-label="Which stories">
            {([["mine", "Your stories"], ["saved", "Saved"], ["", "All"]] as const).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={from === k} onClick={() => setFrom(k)}>{l}</button>
            ))}
          </div>
          <div className="tagrow">
            {THEMES.map((t) => <a key={t} href="#" aria-current={t === theme} onClick={(e) => { e.preventDefault(); setTheme(t === theme ? "" : t); }}>{t}</a>)}
          </div>
          <ul className="cu-results">
            {results.map((s) => (
              <li key={s.id}>
                <span><b>{s.title}</b><small>{s.mine ? "You" : s.who}{s.example && " · Example"}</small></span>
                {picked.has(s.id) ? <span className="cu-added">Added</span>
                  : s.blocked ? <span className="cu-pair"><small className="cu-priv" title="This writer asked not to be featured">Only you will see it</small><button className="cu-tool sm" onClick={() => setItems((l) => [...l, { storyId: s.id, why: "" }])}>Add</button></span>
                  : <button className="cu-tool sm" onClick={() => setItems((l) => [...l, { storyId: s.id, why: "" }])}>Add</button>}
              </li>
            ))}
            {!results.length && <li className="note">No stories match.</li>}
          </ul>
        </aside>
      </div>
    </div>
  );
}

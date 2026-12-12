"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { postComment, sendNote } from "@/lib/actions";

export type CommentRow = { id: string; parent_id: string | null; body: string; when: string; who: string; mine: boolean; example: boolean };
export type RelatedRow = { id: string; title: string; who: string; quote: string };

export default function Passage({ storyId, text, comments, related, canNote }: { storyId: string; text: string; comments: CommentRow[]; related: RelatedRow[]; canNote: boolean }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"related" | "comments">(related.length ? "related" : "comments");
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<CommentRow | null>(null);
  const [pending, start] = useTransition();
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState(""); const [q, setQ] = useState(""); const [sent, setSent] = useState(false); const [err, setErr] = useState("");

  const top = comments.filter((c) => !c.parent_id);
  const kids = (id: string) => comments.filter((c) => c.parent_id === id);
  const Row = ({ c }: { c: CommentRow }) => (
    <div className={`resp${c.mine ? " mine" : ""}`}>
      <div className="meta"><b>{c.who}</b>{c.example && <span className="example">Example</span>} · {c.when}</div>
      <p>{c.body}</p>
      <button className="link" onClick={() => { setReplyTo(c); setTab("comments"); }}>Reply</button>
      {kids(c.id).length > 0 && <div className="replies">{kids(c.id).map((k) => <Row key={k.id} c={k} />)}</div>}
    </div>
  );

  return (
    <>
      <p className="hl"><button className="hlbtn" onClick={() => setOpen(!open)} aria-expanded={open}>{text}</button></p>
      <button className="trigger" onClick={() => setOpen(!open)} aria-expanded={open}>
        {related.length > 0 && <u>{related.length} related {related.length === 1 ? "story" : "stories"}</u>}{related.length > 0 && " · "}<u>{comments.length} {comments.length === 1 ? "comment" : "comments"}</u>
      </button>
      {open && (
        <div className="aside">
          <div className="atabs">
            {related.length > 0 && <button aria-pressed={tab === "related"} onClick={() => setTab("related")}>Related stories <span>{related.length}</span></button>}
            <button aria-pressed={tab === "comments"} onClick={() => setTab("comments")}>Comments <span>{comments.length}</span></button>
          </div>
          {tab === "related" ? (
            <>
              {related.map((r) => (
                <div className="rel" key={r.id}>
                  <div className="byline"><b>{r.who}</b></div>
                  <div className="t">{r.title}</div>
                  <p className="q">“{r.quote}”</p>
                  <Link className="link" href={`/story/${r.id}?from=${storyId}#passage`}>Read from this passage →</Link>
                </div>
              ))}
              <Link className="link" href={`/write?from=${storyId}`}>Tell your own version of this moment →</Link>
            </>
          ) : (
            <>
              <form className="compose" onSubmit={(e) => { e.preventDefault(); const v = body; setErr(""); start(async () => { try { await postComment(storyId, v, replyTo?.id ?? null); setBody(""); setReplyTo(null); } catch (x) { setErr(String((x as Error).message)); } }); }}>
                {replyTo && <div className="note">Replying to {replyTo.who} <button type="button" className="link" onClick={() => setReplyTo(null)}>Cancel</button></div>}
                <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={replyTo ? "Write a reply…" : "Add to this passage…"} aria-label="Comment" />
                <button className="btn sm" disabled={pending || !body.trim()}>Post</button>
              </form>
              {top.map((c) => <Row key={c.id} c={c} />)}
            </>
          )}
          {canNote && (
            <div className="credit">
              {sent ? <p className="note"><b>Sent.</b> Only the writer can read it.</p> : (
                <>
                  <button className="shape" aria-pressed={noteOpen} onClick={() => setNoteOpen(!noteOpen)}>This shaped my thinking<small>Sent privately to the writer</small></button>
                  {noteOpen && (
                    <form onSubmit={(e) => { e.preventDefault(); start(async () => { try { await sendNote(storyId, note, q); setSent(true); } catch (x) { setErr(String((x as Error).message)); } }); }}>
                      <label className="fld"><textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="A private note to the writer (optional)" aria-label="Private note" /></label>
                      <label className="fld"><span>Ask about this passage <small>(optional; no referral or job requests)</small></span><input value={q} onChange={(e) => setQ(e.target.value)} /></label>
                      <button className="btn" disabled={pending}>Send to the writer</button>
                    </form>
                  )}
                </>
              )}
            </div>
          )}
          {err && <p className="err">{err}</p>}
        </div>
      )}
    </>
  );
}

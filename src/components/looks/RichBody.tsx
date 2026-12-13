import type { CSSProperties, ReactNode } from "react";
import type { JSONContent } from "@tiptap/core";
import { markStyle, okAlign, type RichDoc } from "@/lib/richdoc";

const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

// Draws a formatted story body without any raw HTML: only known nodes, marks and allowed style values.
function inline(n: JSONContent, k: number): ReactNode {
  if (n.type === "hardBreak") return <br key={k} />;
  if (n.type !== "text") return null;
  let el: ReactNode = n.text || "";
  for (const m of n.marks || []) {
    if (m.type === "bold") el = <strong>{el}</strong>;
    else if (m.type === "italic") el = <em>{el}</em>;
    else if (m.type === "underline") el = <u>{el}</u>;
    else if (m.type === "strike") el = <s>{el}</s>;
    else if (m.type === "textStyle") { const st = markStyle(m.attrs); if (Object.keys(st).length) el = <span style={st}>{el}</span>; }
    else if (m.type === "link" && typeof m.attrs?.href === "string" && /^https?:\/\//.test(m.attrs.href)) el = <a href={m.attrs.href} target="_blank" rel="noopener noreferrer nofollow">{el}</a>;
  }
  return <span key={k}>{el}</span>;
}
const kids = (n: JSONContent) => (n.content || []).map(inline);
const align = (n: JSONContent): CSSProperties | undefined => (okAlign(n.attrs?.textAlign) ? { textAlign: n.attrs!.textAlign } : undefined);

// `b` is the block's place in the story (top-level index), so the editor and the preview can point at each other.
function block(n: JSONContent, k: number, b?: number): ReactNode {
  const tag = b === undefined ? {} : { "data-b": b };
  switch (n.type) {
    case "paragraph": return <p key={k} style={align(n)} {...tag}>{kids(n)}</p>;
    case "heading": return <h3 key={k} className="sub" style={align(n)} {...tag}>{kids(n)}</h3>;
    case "horizontalRule": return <hr key={k} {...tag} />;
    case "blockquote": return <blockquote key={k} {...tag}>{(n.content || []).map((c, i) => block(c, i))}</blockquote>;
    case "bulletList": return <ul key={k} {...tag}>{(n.content || []).map((c, i) => block(c, i))}</ul>;
    case "orderedList": return <ol key={k} {...tag}>{(n.content || []).map((c, i) => block(c, i))}</ol>;
    case "listItem": return <li key={k} style={align(n.content?.[0] || {})}>{(n.content || []).map((c, i) => (c.type === "paragraph" ? <span key={i}>{kids(c)}</span> : block(c, i)))}</li>;
    default: return null;
  }
}

export default function RichBody({ doc, mini = false }: { doc: RichDoc; mini?: boolean }) {
  // Group into sections at each top-level heading of level 1 or 2, like the plain chapters.
  type B = { n: JSONContent; i: number };
  const sections: { head: B | null; body: B[] }[] = [];
  (doc.content || []).forEach((n, i) => {
    if (n.type === "heading" && (n.attrs?.level ?? 2) <= 2) sections.push({ head: { n, i }, body: [] });
    else { if (!sections.length) sections.push({ head: null, body: [] }); sections.at(-1)!.body.push({ n, i }); }
  });
  const shown = mini ? sections.slice(0, 2).map((s) => ({ ...s, body: s.body.slice(0, 1) })) : sections;
  const numbered = sections.filter((s) => s.head).length > 1;
  let num = 0;
  return (
    <div className="lv-body rich">
      {shown.map((s, si) => (
        <section key={si}>
          {s.head && <h2 className="chap" style={align(s.head.n)} data-b={s.head.i}>{numbered && <em>{ROM[num++] || num}</em>}{kids(s.head.n)}</h2>}
          {s.body.map(({ n, i }) => block(n, i, i))}
        </section>
      ))}
    </div>
  );
}

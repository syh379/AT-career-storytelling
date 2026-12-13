"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Extension, type ChainedCommands, type JSONContent } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { Color, FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { TextAlign } from "@tiptap/extension-text-align";
import { COLORS, FONTS, SIZES, type RichDoc } from "@/lib/richdoc";
import "./editor.css";

// The kinds of blocks a story is made of. Each top-level block in the editor shows its kind in the margin,
// and the same block lights up in the preview.
export const BLOCKS = [
  { key: "h2", name: "Section heading" },
  { key: "h3", name: "Subheading" },
  { key: "p", name: "Text" },
  { key: "quote", name: "Quote" },
  { key: "bullet", name: "Bulleted list" },
  { key: "ordered", name: "Numbered list" },
] as const;
type BlockKey = (typeof BLOCKS)[number]["key"];

export function blockLabel(n: PMNode | JSONContent): string {
  const t = typeof n.type === "string" ? n.type : n.type?.name;
  if (t === "heading") return (n.attrs?.level ?? 2) <= 2 ? "Section" : "Subheading";
  if (t === "blockquote") return "Quote";
  if (t === "bulletList") return "List";
  if (t === "orderedList") return "Numbered";
  if (t === "horizontalRule") return "Divider";
  return "Text";
}

// Margin labels on every top-level block, and an outline on the one being edited.
const Blocks = Extension.create({
  name: "storyBlocks",
  addProseMirrorPlugins() {
    return [new Plugin({
      key: new PluginKey("storyBlocks"),
      props: {
        decorations(state) {
          const active = state.selection.$from.index(0);
          const decos: Decoration[] = [];
          state.doc.forEach((node, offset, i) => {
            decos.push(Decoration.node(offset, offset + node.nodeSize, { class: i === active ? "blk is-active" : "blk", "data-label": blockLabel(node), "data-b": String(i) }));
          });
          return DecorationSet.create(state.doc, decos);
        },
      },
    })];
  },
});

// What to insert for each kind of new block, and where the cursor goes inside it (offset from the insert point).
const NEW: Record<BlockKey | "divider", { json: JSONContent[]; at: number; select?: number }> = {
  h2: { json: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "New section" }] }, { type: "paragraph" }], at: 1, select: 11 },
  h3: { json: [{ type: "heading", attrs: { level: 3 } }], at: 1 },
  p: { json: [{ type: "paragraph" }], at: 1 },
  quote: { json: [{ type: "blockquote", content: [{ type: "paragraph" }] }], at: 2 },
  bullet: { json: [{ type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph" }] }] }], at: 3 },
  ordered: { json: [{ type: "orderedList", content: [{ type: "listItem", content: [{ type: "paragraph" }] }] }], at: 3 },
  divider: { json: [{ type: "horizontalRule" }, { type: "paragraph" }], at: 2 },
};

export default function StoryEditor({ doc, onChange, onEditor, onActive }: {
  doc: RichDoc; onChange: (d: RichDoc) => void; onEditor?: (e: Editor | null) => void; onActive?: (i: number) => void;
}) {
  const cb = useRef({ onChange, onActive });
  cb.current = { onChange, onActive };
  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, link: { openOnClick: false, autolink: true } }),
      TextStyle, Color, FontFamily, FontSize,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({ includeChildren: true, placeholder: ({ editor, node }) => (node.type.name === "heading" ? "Heading" : editor.isEmpty ? "Start writing. Rough is fine; you can polish it later." : "Write here…") }),
      Blocks,
    ],
    content: doc,
    editorProps: { attributes: { class: "se-body", "aria-label": "Story", spellcheck: "true" } },
    onUpdate: ({ editor }) => { cb.current.onChange(editor.getJSON()); cb.current.onActive?.(editor.state.selection.$from.index(0)); },
    onSelectionUpdate: ({ editor }) => cb.current.onActive?.(editor.state.selection.$from.index(0)),
    onFocus: ({ editor }) => cb.current.onActive?.(editor.state.selection.$from.index(0)),
  });
  useEffect(() => { onEditor?.(editor); }, [editor, onEditor]);

  if (!editor) return <div className="se"><div className="se-body se-loading" /></div>;
  const e = editor;
  const block: BlockKey = e.isActive("blockquote") ? "quote" : e.isActive("bulletList") ? "bullet" : e.isActive("orderedList") ? "ordered"
    : e.isActive("heading", { level: 2 }) ? "h2" : e.isActive("heading", { level: 3 }) ? "h3" : "p";
  const ts = e.getAttributes("textStyle");
  const st = {
    font: (ts.fontFamily as string) || "", size: (ts.fontSize as string) || "", color: (ts.color as string) || "",
    bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"),
    align: (["center", "right"] as const).find((a) => e.isActive({ textAlign: a })) || ("left" as const),
  };
  const c = () => e.chain().focus();

  // Turn the current block into another kind: unwrap it first, then wrap or retag it.
  function setBlock(k: BlockKey) {
    if (e.isActive("bulletList")) c().toggleBulletList().run();
    if (e.isActive("orderedList")) c().toggleOrderedList().run();
    if (e.isActive("blockquote")) c().lift("blockquote").run();
    if (k === "h2" || k === "h3") c().setHeading({ level: k === "h2" ? 2 : 3 }).run();
    else c().setParagraph().run();
    if (k === "quote") c().toggleBlockquote().run();
    if (k === "bullet") c().toggleBulletList().run();
    if (k === "ordered") c().toggleOrderedList().run();
  }
  // Add a new block right after the one being edited, and put the cursor in it.
  function addBlock(k: BlockKey | "divider") {
    const { $from } = e.state.selection;
    const pos = $from.depth ? $from.after(1) : $from.pos;
    const n = NEW[k];
    c().insertContentAt(pos, n.json).setTextSelection(n.select ? { from: pos + n.at, to: pos + n.at + n.select } : pos + n.at).scrollIntoView().run();
  }
  // Font, size and color: with nothing selected, they style the whole paragraph or heading the cursor is in.
  function styleBlock(apply: (ch: ChainedCommands) => ChainedCommands) {
    const { empty, $from, from } = e.state.selection;
    let ch = c();
    const whole = empty && $from.parent.isTextblock && $from.parent.content.size > 0;
    if (whole) ch = ch.setTextSelection({ from: $from.start(), to: $from.end() });
    ch = apply(ch);
    if (whole) ch = ch.setTextSelection(from);
    ch.run();
  }

  return (
    <div className="se">
      <div className="se-tools" role="toolbar" aria-label="Formatting">
        <select className="se-kind" aria-label="Block type" value={block} onChange={(ev) => setBlock(ev.target.value as BlockKey)}>
          {BLOCKS.map((b) => <option key={b.key} value={b.key}>{b.name}</option>)}
        </select>
        <details className="se-menu">
          <summary title="Add a block after this one">+ Add block</summary>
          <div className="se-pop">
            {[...BLOCKS, { key: "divider" as const, name: "Divider line" }].map((b) => (
              <button key={b.key} type="button" onMouseDown={(ev) => ev.preventDefault()}
                onClick={(ev) => { addBlock(b.key); (ev.currentTarget.closest("details") as HTMLDetailsElement).open = false; }}>
                <span className={`se-ico k-${b.key}`} aria-hidden="true" />{b.name}
              </button>
            ))}
          </div>
        </details>
        <Sep />
        <details className="se-menu">
          <summary title="Font" aria-label="Font"><span className="se-fontname" style={{ fontFamily: st.font || undefined }}>{FONTS.find((f) => f.css === st.font)?.name || "Default font"}</span><Caret /></summary>
          <div className="se-pop se-fonts">
            {FONTS.map((f) => (
              <button key={f.key} type="button" aria-pressed={st.font === f.css} style={{ fontFamily: f.css || undefined }} onMouseDown={(ev) => ev.preventDefault()}
                onClick={(ev) => { styleBlock((ch) => (f.css ? ch.setFontFamily(f.css) : ch.unsetFontFamily())); (ev.currentTarget.closest("details") as HTMLDetailsElement).open = false; }}>
                {f.name}
              </button>
            ))}
          </div>
        </details>
        <select aria-label="Size" value={st.size} onChange={(ev) => { const v = ev.target.value; styleBlock((ch) => (v ? ch.setFontSize(v) : ch.unsetFontSize())); }}>
          {SIZES.map((s) => <option key={s.name} value={s.css}>{s.name}</option>)}
        </select>
        <details className="se-menu">
          <summary title="Text color" aria-label="Text color"><span className="se-a" style={{ borderColor: st.color || "currentColor" }}>A</span></summary>
          <div className="se-pop se-swatches">
            {COLORS.map((k) => (
              <button key={k.name} type="button" title={k.name} aria-label={k.name} aria-pressed={st.color === k.css} onMouseDown={(ev) => ev.preventDefault()}
                onClick={(ev) => { styleBlock((ch) => (k.css ? ch.setColor(k.css) : ch.unsetColor())); (ev.currentTarget.closest("details") as HTMLDetailsElement).open = false; }}>
                <i style={{ background: k.css || "var(--ink)" }} />
              </button>
            ))}
            <span className="se-swname">{COLORS.find((k) => k.css === st.color)?.name || "Default"}</span>
          </div>
        </details>
        <Tool label="Bold (⌘B)" on={st.bold} run={() => c().toggleBold().run()}><b>B</b></Tool>
        <Tool label="Italic (⌘I)" on={st.italic} run={() => c().toggleItalic().run()}><i>I</i></Tool>
        <Tool label="Underline (⌘U)" on={st.underline} run={() => c().toggleUnderline().run()}><u>U</u></Tool>
        <Tool label="Strikethrough" on={st.strike} run={() => c().toggleStrike().run()}><s>S</s></Tool>
        <details className="se-menu">
          <summary title="Alignment" aria-label="Alignment"><AlignIcon a={st.align} /></summary>
          <div className="se-pop se-row">
            {(["left", "center", "right"] as const).map((a) => (
              <button key={a} type="button" title={`Align ${a}`} aria-label={`Align ${a}`} aria-pressed={st.align === a} onMouseDown={(ev) => ev.preventDefault()}
                onClick={(ev) => { c().setTextAlign(a).run(); (ev.currentTarget.closest("details") as HTMLDetailsElement).open = false; }}><AlignIcon a={a} /></button>
            ))}
          </div>
        </details>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

const Sep = () => <span className="se-sep" aria-hidden="true" />;
const Caret = () => <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ marginLeft: 6, opacity: 0.6 }}><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>;
function Tool({ label, on, run, children }: { label: string; on?: boolean; run: () => void; children: ReactNode }) {
  return <button type="button" title={label} aria-label={label} aria-pressed={on} onMouseDown={(e) => e.preventDefault()} onClick={run}>{children}</button>;
}
function AlignIcon({ a }: { a: "left" | "center" | "right" }) {
  const rows = [18, 12, 16].map((width, i) => {
    const left = a === "left" ? 3 : a === "right" ? 21 - width : (24 - width) / 2;
    return <rect key={i} x={left} y={6 + i * 5} width={width} height={2} rx={1} />;
  });
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{rows}</svg>;
}

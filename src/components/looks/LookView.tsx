import { lookClass } from "@/lib/looks";
import "./looks.css";
import RichBody from "./RichBody";
import type { RichDoc } from "@/lib/richdoc";

const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
type Story = { title: string; dek: string; highlight?: string; chapters: { title: string; paragraphs: string[] }[]; doc?: RichDoc | null };

// A read-only story in a chosen look, for the Tell flow's previews. `mini` shows just the opening.
export default function LookView({ story, look, accent, mini = false }: { story: Story; look: string; accent: string; mini?: boolean }) {
  const clip = (t: string) => (t.length > 150 ? `${t.slice(0, t.lastIndexOf(" ", 150))}…` : t);
  const chapters = mini ? story.chapters.slice(0, 2).map((c) => ({ ...c, paragraphs: c.paragraphs.slice(0, 1).map(clip) })) : story.chapters;
  return (
    <article className={`lv ${lookClass(look, accent)}${mini ? " mini" : ""}`}>
      <h1 className="st">{story.title || "Untitled"}</h1>
      {story.dek && !mini && <p className="dek">{story.dek}</p>}
      {story.doc ? <RichBody doc={story.doc} mini={mini} /> : <div className="lv-body">
        {chapters.map((c, i) => (
          <section key={i}>
            {story.chapters.length > 1 && <h2 className="chap"><em>{ROM[i] || i + 1}</em>{c.title}</h2>}
            {c.paragraphs.map((p, j) => <p key={j}>{p}</p>)}
          </section>
        ))}
      </div>}
    </article>
  );
}

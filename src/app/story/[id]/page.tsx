import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FeedStory } from "@/lib/types";

const ROM = ["I", "II", "III", "IV", "V", "VI"];

export default async function Story({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("story_feed").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const s = data as FeedStory;
  const { count } = await supabase.from("comments").select("id", { count: "exact", head: true }).eq("story_id", id);

  return (
    <main>
      <div className="topbar"><Link href="/">← Explore</Link></div>
      <h1 className="st">{s.title}</h1>
      <p className="dek">{s.dek}</p>
      <div className="byline"><b>{s.author_name || s.author_description}{s.is_seed && s.seed_author_key !== "teller" && <span className="example">Example</span>}</b>{s.author_name ? s.author_description : s.author_affiliation}</div>
      <article className="story">
        {s.chapters.map((c, ci) => (
          <section key={ci}>
            {s.chapters.length > 1 && <h2 className="chap"><em>{ROM[ci] || ci + 1}</em>{c.title}</h2>}
            {c.paragraphs.map((p, pi) => {
              const hl = s.highlight && s.highlight.chapter === ci && s.highlight.paragraph === pi;
              return <p key={pi} className={hl ? "hl" : undefined}>{p}</p>;
            })}
          </section>
        ))}
      </article>
      <p className="note">{count ?? 0} comments. Commenting, related stories and private notes come in the next build step.</p>
      <div className="tags">{s.tags.map((t) => <Link key={t} href={`/?tag=${encodeURIComponent(t)}`}>#{t}</Link>)}</div>
    </main>
  );
}

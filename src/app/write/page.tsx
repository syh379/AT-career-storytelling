import { requireProfile } from "@/lib/profile";
import { highlightText } from "@/lib/story";
import type { FeedStory } from "@/lib/types";
import Nav from "@/components/Nav";
import TellFlow, { type Editing } from "./TellFlow";
import { chaptersToDoc, type RichDoc } from "@/lib/richdoc";
import { isAccent, isLook } from "@/lib/looks";

// One Tell flow: speak, type, or mix the two. (?mode=dictate from older links lands here too.)
export default async function Write({ searchParams }: { searchParams: Promise<{ from?: string; edit?: string }> }) {
  const { from, edit } = await searchParams;
  const { supabase, user } = await requireProfile();
  const { data: me } = await supabase.from("profiles").select("display_name, description, affiliation").eq("id", user.id).maybeSingle();
  // ?edit=<id>: open one of your own published stories in the editor (RLS returns only your own rows).
  let editing: Editing | undefined;
  if (edit) {
    const { data: st } = await supabase.from("stories").select("id, title, dek, tags, chapters, doc, look, accent, visibility").eq("id", edit).eq("author_id", user.id).maybeSingle();
    if (st) {
      const chapters = (st.chapters as { title: string; paragraphs: string[] }[]).map((c) => ({ title: c.title, paragraphs: c.paragraphs.map((t, i) => [{ id: `e${i}-${t.length}-${Math.random().toString(36).slice(2, 7)}`, text: t, sources: [] }]) }));
      editing = {
        id: st.id,
        draft: { title: st.title, dek: st.dek || "", tags: st.tags || [], chapters, highlightId: null, doc: (st.doc as RichDoc | null) ?? chaptersToDoc(st.chapters) },
        look: isLook(st.look) ? st.look : "classic", accent: isAccent(st.accent) ? st.accent : "gold", visibility: st.visibility,
      };
    }
  }
  let quote: string | null = null, title: string | null = null;
  if (from) {
    const { data } = await supabase.from("story_feed").select("*").eq("id", from).maybeSingle();
    if (data) { quote = highlightText(data as FeedStory); title = (data as FeedStory).title; }
  }
  return (
    <main className="wide tellpage">
      <TellFlow fromId={title ? from! : null} fromQuote={quote} fromTitle={title}
        editing={editing}
        writer={{ name: me?.display_name ?? null, description: me?.description ?? null, affiliation: me?.affiliation ?? null }} />
      <Nav active="write" />
    </main>
  );
}

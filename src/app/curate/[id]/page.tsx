import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/profile";
import { oneCollection } from "@/lib/collections-data";
import { pickable } from "@/lib/curate-data";
import { deleteCollection, saveCollection, setCollectionPublished } from "@/lib/curate-actions";
import CurateEditor, { type CurateInitial } from "@/components/collections/CurateEditor";
import Nav from "@/components/Nav";

export default async function CurateOne({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireProfile();
  const { data: me } = await supabase.from("profiles").select("description").eq("id", user.id).maybeSingle();
  let initial: CurateInitial = { id: null, title: "", note: "", curator: me?.description || "A reader", seasonStart: null, seasonEnd: null, items: [], published: false };
  if (id !== "new") {
    if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
    const { data: own } = await supabase.from("collections").select("id").eq("id", id).eq("curator_id", user.id).maybeSingle();
    const c = own ? await oneCollection(supabase, id) : null;
    if (!c) notFound();
    initial = { id: c.id, title: c.title, note: c.note, curator: c.curator, seasonStart: c.seasonStart, seasonEnd: c.seasonEnd, published: c.published, items: c.entries.map((e) => ({ storyId: e.id, why: e.why })) };
  }
  return (
    <main className="wide">
      <CurateEditor initial={initial} stories={await pickable(supabase, user.id)} actions={{ save: saveCollection, publish: setCollectionPublished, remove: deleteCollection }}
        back="/me?tab=collections" viewBase="/collections" />
      <Nav active="explore" />
    </main>
  );
}

import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/profile";
import { oneCollection, publishedCollections } from "@/lib/collections-data";
import { REAL_LINKS } from "@/lib/collections";
import { CollectionView } from "@/components/collections/Collections";
import Nav from "@/components/Nav";
import { setCollectionPublished } from "@/lib/curate-actions";

export default async function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireProfile();
  const c = /^[0-9a-f-]{36}$/.test(id) ? await oneCollection(supabase, id) : null;
  if (!c) notFound();
  const [others, { data: own }] = await Promise.all([
    publishedCollections(supabase),
    supabase.from("collections").select("id").eq("id", id).eq("curator_id", user.id).maybeSingle(),
  ]);
  return (
    <main className="wide">
      <CollectionView c={c} links={REAL_LINKS} others={others} owner={own ? { edit: `/curate/${id}`, publish: setCollectionPublished } : undefined} />
      <Nav active="explore" />
    </main>
  );
}

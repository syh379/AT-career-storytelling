import { requireProfile } from "@/lib/profile";
import { topPassages } from "@/lib/collections-data";
import { REAL_LINKS } from "@/lib/collections";
import { PassagesView } from "@/components/collections/Collections";
import Nav from "@/components/Nav";

export default async function PassagesPage() {
  const { supabase } = await requireProfile();
  const list = await topPassages(supabase, 30);
  return (
    <main className="wide">
      <PassagesView list={list} links={REAL_LINKS} />
      <Nav active="explore" />
    </main>
  );
}

import { notFound } from "next/navigation";
import CurateEditor, { type CurateInitial } from "@/components/collections/CurateEditor";
import Nav from "@/components/Nav";
import { devCollections, devPickable } from "../../collections/data";
import { devPublish, devRemove, devSave } from "../actions";

export default async function DevCurateOne({ params }: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { id } = await params;
  const c = devCollections().find((x) => x.id === id);
  const initial: CurateInitial = c
    ? { id: c.id, title: c.title, note: c.note, curator: c.curator, seasonStart: c.seasonStart, seasonEnd: c.seasonEnd, published: c.published, items: c.entries.map((e) => ({ storyId: e.id, why: e.why })) }
    : { id: null, title: "", note: "", curator: "Example second-year grad student", seasonStart: null, seasonEnd: null, items: [], published: false };
  return (
    <main className="wide">
      <CurateEditor initial={initial} stories={devPickable()} actions={{ save: devSave, publish: devPublish, remove: devRemove }} back="/dev/me?tab=collections" viewBase="/dev/collections" />
      <Nav active="explore" demo />
    </main>
  );
}

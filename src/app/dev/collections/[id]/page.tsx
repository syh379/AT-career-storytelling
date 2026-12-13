import { notFound } from "next/navigation";
import { CollectionView } from "@/components/collections/Collections";
import Nav from "@/components/Nav";
import { DEV_LINKS, devCollections, devMyCollections } from "../data";
import { devPublish } from "../../curate/actions";

export default async function DevCollection({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mine?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { id } = await params;
  const mine = !!(await searchParams).mine;
  const c = (mine ? devMyCollections() : devCollections()).find((x) => x.id === id);
  if (!c) notFound();
  return <main className="wide"><CollectionView c={c} links={DEV_LINKS} others={devCollections()} owner={mine ? { edit: `/dev/curate/${id}`, publish: devPublish } : undefined} /><Nav active="explore" demo /></main>;
}

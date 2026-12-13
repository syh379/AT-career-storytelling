import { notFound } from "next/navigation";
import { PassagesView } from "@/components/collections/Collections";
import Nav from "@/components/Nav";
import { DEV_LINKS, devPassages } from "../data";

export default function DevPassages() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <main className="wide"><PassagesView list={devPassages()} links={DEV_LINKS} /><Nav active="explore" demo /></main>;
}

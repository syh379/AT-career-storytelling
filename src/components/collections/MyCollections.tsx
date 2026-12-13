import Link from "next/link";
import type { CollectionCard } from "@/lib/collections";
import PublicToggle from "./PublicToggle";
import Ribbon from "./Ribbon";
import { StackIcon } from "./Icons";
import "./collections.css";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Your collections on your profile: each a paper stack you can open, edit, and switch between private and public.
export default function MyCollections({ list, view, edit, publish }: {
  list: CollectionCard[]; view: (id: string) => string; edit: (id: string) => string; publish: (id: string, on: boolean) => Promise<void>;
}) {
  return (
    <div className="mycolls">
      <Link href={edit("new")} className="ccard newc">
        <span className="newc-plus" aria-hidden>+</span>
        <span className="ct">New collection</span>
        <span className="cn">Gather stories, yours or anyone&apos;s, around a question or a moment. It stays private until you make it public.</span>
      </Link>
      {list.map((c) => (
        <div key={c.id} className="ccard stack mine">
          <Ribbon />
          <Link href={view(c.id)} className="mine-open">
            <span className="ck"><StackIcon />{plural(c.count, "story", "stories")}</span>
            <span className="ct">{c.title}</span>
            {c.note && <span className="cn">{c.note}</span>}
          </Link>
          <span className="mine-ft">
            <PublicToggle id={c.id} published={c.published} publish={publish} empty={c.count === 0} />
            <Link href={edit(c.id)} className="link">Edit</Link>
          </span>
        </div>
      ))}
    </div>
  );
}

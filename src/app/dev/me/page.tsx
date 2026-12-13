import { notFound } from "next/navigation";
import ProfileView, { type Mine } from "@/app/me/ProfileView";
import { devMyCollections } from "../collections/data";
import { devPublish } from "../curate/actions";

// Dev-only: the profile page with a fictional Example writer and stories, to check the layout without signing in.
const para = (n: number) => Array.from({ length: n }, () => "Example sentence for the layout check only.").join(" ");
const STORIES: Mine[] = [
  { id: "e1", title: "The internship I turned down", dek: "Saying no to the safe offer in my junior year, and the semester that followed.", visibility: "description", created_at: "2026-12-10T12:00:00Z", tags: ["Recruiting", "Values"], chapters: [{ title: "", paragraphs: [para(60)] }], look: "classic", accent: "gold" },
  { id: "e2", title: "Learning to ask for help in my first lab", dek: "Three months of pretending I understood the codebase.", visibility: "named", created_at: "2026-11-21T12:00:00Z", tags: ["Research", "Mentors"], chapters: [{ title: "", paragraphs: [para(140)] }], look: "journal", accent: "sage" },
  { id: "e3", title: "One year ahead", dek: "What happened when the program paired me with a new student.", visibility: "anonymous", created_at: "2026-10-02T12:00:00Z", tags: ["Mentors"], chapters: [{ title: "", paragraphs: [para(90)] }], look: "classic", accent: "rose" },
];

export default async function DevMe({ searchParams }: { searchParams: Promise<{ q?: string; tag?: string; tab?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { q: qParam, tag, tab } = await searchParams;
  const q = (qParam || "").trim().toLowerCase();
  const shown = STORIES.filter((s) => (!q || `${s.title} ${s.dek} ${(s.tags || []).join(" ")}`.toLowerCase().includes(q)) && (!tag || (s.tags || []).includes(tag)));
  return (
    <ProfileView demo profile={{ display_name: null, description: "Example writer, second-year grad student", affiliation: "Example University", bio: "Fictional profile for checking the layout." }}
      tab={tab === "collections" ? "collections" : "published"} colls={devMyCollections()} publish={devPublish} qParam={qParam} tag={tag} published={STORIES} pubShown={shown} saved={[]} savedShown={[]} savedCount={2} hlGroups={[]} hlShown={[]} hlCount={5}
      themes={[...new Set(STORIES.flatMap((s) => s.tags || []))].sort()} commentsBy={{ e1: 3, e2: 7 }} highlightsBy={{ e1: 12, e2: 4, e3: 1 }} q={q} />
  );
}

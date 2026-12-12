import Link from "next/link";
import { requireProfile } from "@/lib/profile";
import Nav from "@/components/Nav";

export default async function Published() {
  const { supabase } = await requireProfile();
  const { data } = await supabase.from("stories").select("id, title, dek, visibility, created_at").order("created_at", { ascending: false });
  return (
    <main>
      <div className="topbar"><span className="lbl">Published</span><form action="/signout" method="post"><button className="btn line sm">Sign out</button></form></div>
      <h1 className="ask">What you have shared</h1>
      {(data || []).length === 0 && <p className="note">Nothing yet. <Link href="/write">Tell a story →</Link></p>}
      {(data || []).map((s) => (
        <Link key={s.id} href={`/me/${s.id}`} className="entry"><div className="t">{s.title}</div><p className="d">{s.dek}</p><div className="tags"><span>{s.visibility === "anonymous" ? "Anonymous" : s.visibility === "named" ? "Named" : "Description only"}</span><span>See who it reached →</span></div></Link>
      ))}
      <Nav active="me" />
    </main>
  );
}

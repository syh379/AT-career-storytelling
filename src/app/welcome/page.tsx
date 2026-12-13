import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import Nav from "@/components/Nav";

async function save(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const description = String(formData.get("description") || "").trim().slice(0, 80);
  if (description.length < 2) redirect(formData.get("edit") ? "/welcome?error=1&edit=1" : "/welcome?error=1");
  await supabase.from("profiles").upsert({
    id: user.id,
    description,
    affiliation: String(formData.get("affiliation") || "").trim().slice(0, 80) || null,
    display_name: String(formData.get("display_name") || "").trim().slice(0, 80) || null,
  });
  // Separate from the upsert so saving still works before migration 0008 adds the column.
  if (formData.get("edit")) await supabase.from("profiles").update({ feature_opt_out: !formData.get("feature_ok") }).eq("id", user.id);
  redirect(formData.get("edit") ? "/me" : "/");
}

// First visit: set how readers know you. From the account menu (?edit=1): change it later.
export default async function Welcome({ searchParams }: { searchParams: Promise<{ error?: string; edit?: string }> }) {
  const { error, edit } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: p } = await supabase.from("profiles").select("description, affiliation, display_name").eq("id", user.id).maybeSingle();
  const editing = !!edit && !!p;
  const { data: pref } = editing ? await supabase.from("profiles").select("feature_opt_out").eq("id", user.id).maybeSingle() : { data: null };
  return (
    <main className="wide split">
      <div className="split-l">
        {editing && <Link href="/me" className="link">← Your stories</Link>}
        <h1 className="ask">{editing ? "Settings" : "How should readers know you?"}</h1>
        <p className="dek">A short description shows on what you write and comment. Your name only appears on stories you mark as named.</p>
      </div>
      <form action={save} className="split-r">
        {editing && <input type="hidden" name="edit" value="1" />}
        <label className="fld"><span>Description</span><input name="description" required placeholder="Second-year CS undergrad" defaultValue={p?.description ?? ""} /></label>
        <label className="fld"><span>Where <small>(optional)</small></span><input name="affiliation" placeholder="Carnegie Mellon · MSAII" defaultValue={p?.affiliation ?? ""} /></label>
        <label className="fld"><span>Name <small>(optional, only on named stories)</small></span><input name="display_name" defaultValue={p?.display_name ?? ""} /></label>
        {editing && (
          <label className="fld chk"><input type="checkbox" name="feature_ok" defaultChecked={!pref?.feature_opt_out} />
            <span>Others may add my stories to their public collections <small>Anyone can gather stories into collections and share them. Turn this off and your stories only ever appear in people&apos;s private collections, starting right away.</small></span></label>
        )}
        {error && <p className="err">Add a short description.</p>}
        <button className="btn">{editing ? "Save" : "Continue"}</button>
      </form>
      {editing && <Nav active="profile" />}
    </main>
  );
}

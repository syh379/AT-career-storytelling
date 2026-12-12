import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function save(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const description = String(formData.get("description") || "").trim().slice(0, 80);
  if (description.length < 2) redirect("/welcome?error=1");
  await supabase.from("profiles").upsert({
    id: user.id,
    description,
    affiliation: String(formData.get("affiliation") || "").trim().slice(0, 80) || null,
    display_name: String(formData.get("display_name") || "").trim().slice(0, 80) || null,
  });
  redirect("/");
}

export default async function Welcome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main>
      <h1 className="ask">How should readers know you?</h1>
      <p className="dek">A short description shows on what you write and comment. Your name only appears on stories you mark as named.</p>
      <form action={save}>
        <label className="fld"><span>Description</span><input name="description" required placeholder="Second-year CS undergrad" /></label>
        <label className="fld"><span>Where <small>(optional)</small></span><input name="affiliation" placeholder="Carnegie Mellon · MSAII" /></label>
        <label className="fld"><span>Name <small>(optional, only on named stories)</small></span><input name="display_name" /></label>
        {error && <p className="err">Add a short description.</p>}
        <button className="btn">Continue</button>
      </form>
    </main>
  );
}

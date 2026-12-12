import { redirect } from "next/navigation";

// Saved stories now live on the profile page.
export default function Saved() {
  redirect("/me?tab=saved");
}

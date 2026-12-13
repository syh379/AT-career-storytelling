import { redirect } from "next/navigation";

// Collections live on Explore now; old links land there.
export default function CollectionsPage() {
  redirect("/#collections");
}

import { redirect } from "next/navigation";

// Your collections live on your profile now.
export default function CuratePage() {
  redirect("/me?tab=collections");
}

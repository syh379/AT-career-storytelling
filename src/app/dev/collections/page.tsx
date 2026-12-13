import { notFound, redirect } from "next/navigation";

export default function DevCollections() {
  if (process.env.NODE_ENV !== "development") notFound();
  redirect("/dev/explore#collections");
}

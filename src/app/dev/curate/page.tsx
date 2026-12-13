import { notFound, redirect } from "next/navigation";

export default function DevCurate() {
  if (process.env.NODE_ENV !== "development") notFound();
  redirect("/dev/me?tab=collections");
}

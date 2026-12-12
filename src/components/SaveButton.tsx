"use client";
import { useTransition } from "react";
import { toggleSave } from "@/lib/actions";
export default function SaveButton({ storyId, saved }: { storyId: string; saved: boolean }) {
  const [pending, start] = useTransition();
  return <button className="btn line sm" disabled={pending} aria-pressed={saved} onClick={() => start(() => toggleSave(storyId, saved))}>{saved ? "Saved" : "Save"}</button>;
}

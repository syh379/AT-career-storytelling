"use server";
import { notFound } from "next/navigation";
import { paragraphStarts, shape, type ShapeMode } from "@/lib/tell/pipeline";
import { toUnits, type Take } from "@/lib/tell/text";

// Dev-only twin of shapeTelling for the /dev/tell preview: no sign-in, no passage lookup. Refuses outside `next dev`.
export async function shapeDev(takes: Take[], mode: ShapeMode, starter: string | null) {
  if (process.env.NODE_ENV !== "development") notFound();
  const clean = takes.filter((t) => t.text.trim());
  if (mode !== "shape" && clean.some((t) => t.kind === "spoken")) mode = "shape";
  const units = toUnits(clean);
  const r = await shape(units, mode, { prompt: null, starter, starts: paragraphStarts(clean) });
  return { ...r, units };
}

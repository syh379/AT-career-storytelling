"use server";
import type { CollectionInput } from "@/lib/curate-actions";

// Dev-only stand-ins for the curator actions: nothing is stored.
export async function devSave(input: CollectionInput): Promise<string> {
  if (process.env.NODE_ENV !== "development") throw new Error("Dev only");
  if (!input.title.trim()) throw new Error("Give the collection a title.");
  return input.id || "5c0a1d6e-1f0b-4c55-9a51-6f1b0c2a7e99";
}
export async function devPublish(id: string, published: boolean) { void id; void published; if (process.env.NODE_ENV !== "development") throw new Error("Dev only"); }
export async function devRemove(id: string) { void id; if (process.env.NODE_ENV !== "development") throw new Error("Dev only"); }

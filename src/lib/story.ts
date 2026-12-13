import type { FeedStory } from "./types";

export function highlightText(s: Pick<FeedStory, "chapters" | "highlight">): string | null {
  if (!s.highlight) return null;
  return s.chapters[s.highlight.chapter]?.paragraphs[s.highlight.paragraph] ?? null;
}

export function bylineOf(s: FeedStory) {
  return {
    primary: s.author_name || s.author_description,
    secondary: s.author_name ? s.author_description : s.author_affiliation,
    example: s.is_seed && s.seed_author_key !== "teller",
  };
}

export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return `${Math.floor(s / 604800)}w`;
}

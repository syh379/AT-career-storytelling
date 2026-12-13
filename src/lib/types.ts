export type Chapter = { title: string; paragraphs: string[] };
export type FeedStory = {
  id: string;
  title: string;
  dek: string;
  tags: string[];
  chapters: Chapter[];
  highlight: { chapter: number; paragraph: number } | null;
  visibility: "named" | "description" | "anonymous";
  moment: string | null;
  linked_story_id: string | null;
  is_seed: boolean;
  created_at: string;
  author_id: string | null;
  author_description: string;
  author_affiliation: string | null;
  author_bio: string | null;
  author_name: string | null;
  seed_author_key: string | null;
  author_alias: string | null; // description-only stories by an account (migration 0003)
  look?: string | null;   // the look the teller picked, and its accent (migration 0006)
  accent?: string | null;
  doc?: import("./richdoc").RichDoc | null; // the formatted body from the Tell editor (migration 0007)
};
export const THEMES = ["Recruiting","Values","PhD","Research","Career switch","Entrepreneurship","Mentors","Product","Consulting","Family"];

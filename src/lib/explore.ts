import type { FeedStory } from "./types";
import { bylineOf } from "./story";

// What the Explore header shows above the stories: trending topics and the stories readers are responding to most.
export type Activity = { highlights: number; comments: number };
export type Topic = { tag: string; stories: number; score: number };
export type Rising = { id: string; title: string; who: string; whoMore: string | null; example: boolean; highlights: number; comments: number };

// Topics ranked by reader activity on their stories (comments count more than highlights), then by how many stories.
export function trendingTopics(stories: FeedStory[], act: Map<string, Activity>, themes: string[]): Topic[] {
  const by = new Map<string, Topic>(themes.map((t) => [t, { tag: t, stories: 0, score: 0 }]));
  for (const s of stories) {
    const a = act.get(s.id);
    for (const t of s.tags) {
      const x = by.get(t) ?? { tag: t, stories: 0, score: 0 };
      x.stories += 1;
      x.score += (a?.highlights || 0) + 3 * (a?.comments || 0) + 1;
      by.set(t, x);
    }
  }
  return [...by.values()].filter((t) => t.stories > 0).sort((a, b) => b.score - a.score || b.stories - a.stories);
}

export function risingStories(stories: FeedStory[], act: Map<string, Activity>, n = 4): Rising[] {
  return stories
    .map((s) => ({ s, a: act.get(s.id) || { highlights: 0, comments: 0 } }))
    .filter((x) => x.a.highlights + x.a.comments > 0)
    .sort((x, y) => y.a.highlights + 3 * y.a.comments - (x.a.highlights + 3 * x.a.comments))
    .slice(0, n)
    .map(({ s, a }) => { const b = bylineOf(s); return { id: s.id, title: s.title, who: b.primary, whoMore: b.secondary || null, example: b.example, highlights: a.highlights, comments: a.comments }; });
}

// Perspectives, frontend-only prototype. No sign-in, no server: the seed data in data.js plus whatever you do here,
// kept in this browser's localStorage. Markup and class names follow the app's components (src/) so the app's own
// CSS (copied into css/) styles it. Routes live in the hash: #/, #/story/<id>, #/write, #/me, #/collections, ...
"use strict";
(() => {
  // ---------------------------------------------------------------------------------------------------------------
  // Helpers
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  // An untitled first section before titled ones is an opening: no heading, not in the contents, and numbering
  // starts at I with the first titled section.
  const hasOpening = (chs) => chs.length > 1 && !chs[0].title.trim() && chs.slice(1).some((x) => x.title.trim());
  const secNum = (chs, c) => { const o = hasOpening(chs) ? 1 : 0; return c < o ? "" : ROM[c - o] || c - o + 1; };
  const newId = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const fmtDate = (iso, withYear = false) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });
  const wordCount = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);
  const wordsIn = (ch) => ch.reduce((n, c) => n + c.paragraphs.join(" ").split(/\s+/).filter(Boolean).length, 0);
  const readMinutes = (s) => Math.max(1, Math.round(wordsIn(s.chapters) / 230));
  const href = (path, q = {}) => { const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v)); const s = p.toString(); return `#${path}${s ? "?" + s : ""}`; };
  function ago(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "now";
    if (s < 3600) return `${Math.floor(s / 60)}m`;
    if (s < 86400) return `${Math.floor(s / 3600)}h`;
    if (s < 604800) return `${Math.floor(s / 86400)}d`;
    return `${Math.floor(s / 604800)}w`;
  }
  const postedAt = (iso) => ((Date.now() - new Date(iso).getTime()) / 864e5 < 7 ? ago(iso) : fmtDate(iso, new Date(iso).getFullYear() !== new Date().getFullYear()));
  // A person's round avatar: initials on a tint from their name; a blank one for anonymous writers.
  // A person's avatar: their photo when there is one, otherwise tinted initials.
  const personAv = (name, cls, anon = false, photo = null) => anon
    ? `<span class="${cls} anon" aria-hidden="true"></span>`
    : photo
      ? `<span class="${cls} photo" style="background-image:url('${esc(photo)}')" aria-hidden="true"></span>`
      : `<span class="${cls}" style="background:hsl(${hueOf(name)} 32% 86%);color:hsl(${hueOf(name)} 35% 26%)" aria-hidden="true">${esc(initialsOf(name))}</span>`;
  function hashOf(id) { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }
  const toneOf = (id) => ["tone-a", "tone-b", "tone-c", "tone-d"][hashOf(id) % 4];
  const tintOf = (id) => `tint-${["sage", "gold", "sky", "rose"][hashOf(id) % 4]}`;
  function hueOf(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
  function initialsOf(who) {
    const w = who.replace(/[^A-Za-z ]/g, " ").split(/\s+/).filter((x) => x.length > 1 && !/^(of|and|the|in|at|a|an|to|for)$/i.test(x));
    return ((w[0]?.[0] || "R") + (w[1]?.[0] || "")).toUpperCase();
  }

  // Icons (the same paths the app's components draw)
  const svg = (inner, attrs = 'width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"') => `<svg ${attrs} aria-hidden="true">${inner}</svg>`;
  const I = {
    compass: svg('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>'),
    pen: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
    mic: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/>', 'width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'),
    shelf: svg('<path d="M4 19V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v14"/><path d="M9 19V8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v11"/><path d="m14.5 7.5 3-.8a1 1 0 0 1 1.2.7l2.8 10.4"/><path d="M3 19h18"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"'),
    chevL: svg('<path d="m15 6-6 6 6 6"/>', 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'),
    chevR: svg('<path d="m9 6 6 6-6 6"/>', 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'),
    fire: '<svg width="13" height="14" viewBox="0 0 16 18" aria-hidden="true"><path d="M8.2 1.2c.4 2.3-.7 3.7-1.9 5C5 7.6 3.5 9.2 3.5 11.6 3.5 14.6 5.6 16.8 8.3 16.8s4.7-2 4.7-4.9c0-2.3-1.1-3.6-2.1-4.9-.3 1.3-.9 2.2-1.9 2.6.6-2.9-.2-6.1-.8-8.4Z" fill="currentColor"/></svg>',
    book: '<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.2c1.8-.6 3.7-.5 5.5.6 1.8-1.1 3.7-1.2 5.5-.6v9.4c-1.8-.6-3.7-.5-5.5.6-1.8-1.1-3.7-1.2-5.5-.6z M8 3.8v9.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    hash: '<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2.5 4.8 13.5M11.2 2.5 10 13.5M2.8 6h11M2.2 10.2h11" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    bubble: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    hl: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13h4M10.5 2.5l3 3-7 7H3.5v-3z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    bookmark: (on) => `<svg class="ic" viewBox="0 0 24 24" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>`,
    stack: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17.5 9 5 9-5" opacity=".55"/></svg>',
    lock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    globe: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18"/></svg>',
    spark: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.5h.01"/>'),
    ribbon: '<svg class="ribbon" viewBox="0 0 18 30" aria-hidden="true"><path d="M0 0h18v30l-9-7-9 7z"/></svg>',
    comment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h14v10H10l-5 4z"/></svg>',
  };
  const logo = () => `<svg class="logo-mark" width="26" height="26" viewBox="320 230 600 600" aria-hidden="true"><defs><clipPath id="logo-back"><polygon points="360,410 712,245 712,597 360,752"/></clipPath></defs><polygon points="360,410 712,245 712,597 360,752" fill="currentColor"/><polygon points="538,465 881,311 881,662 538,816" fill="none" stroke="currentColor" stroke-width="18" stroke-linejoin="miter"/><polygon points="538,465 881,311 881,662 538,816" fill="none" stroke="var(--bg)" stroke-width="8" stroke-linejoin="miter" clip-path="url(#logo-back)"/></svg><span class="logo-text"><span class="logo-word">perspectives</span><span class="logo-by">by Applied Teaming</span></span>`;

  // ---------------------------------------------------------------------------------------------------------------
  // Data: the seed (read-only) plus your own activity (localStorage)
  const SEED = window.SEED;
  const THEMES = SEED.themes;
  // Seed times were fixed when data.js was built; shift them so "3d ago" stays 3 days ago whenever you open this.
  const shift = Date.now() - Date.parse(SEED.now);
  const moved = (iso) => (iso ? new Date(Date.parse(iso) + shift).toISOString() : iso);
  SEED.stories.forEach((s) => { s.created_at = moved(s.created_at); });
  SEED.comments.forEach((c) => { c.created_at = moved(c.created_at); });

  const KEY = "perspectives-proto:v1";
  const fresh = () => ({
    profile: { name: "", description: "Example reader, second-year grad student", affiliation: "Example University", bio: "" },
    saved: [], hl: [], comments: [], notes: [], stories: [], collections: [], draft: null, marks: true, legend: false, palette: [],
  });
  let S;
  try { S = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { S = fresh(); }
  if (S.profile?.bio === "A fictional profile for the prototype. Edit it from Your stories.") S.profile = { ...S.profile, bio: "" }; // old default
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
  const me = () => S.profile.name || S.profile.description || "You";

  // Your published stories, shaped like rows of the story_feed view (the byline follows the visibility you picked).
  function feedOf(m) {
    const p = S.profile, named = m.visibility === "named", anon = m.visibility === "anonymous";
    return {
      ...m, is_seed: false, mine: true, example: false, seed_author_key: null,
      author_name: named ? p.name || null : null,
      author_description: anon ? "Anonymous writer" : p.description || "A writer",
      author_affiliation: anon ? null : p.affiliation || null, author_bio: anon ? null : p.bio || null,
    };
  }
  const allStories = () => [...S.stories.map(feedOf).sort((a, b) => b.created_at.localeCompare(a.created_at)), ...SEED.stories];
  const storyById = (id) => allStories().find((s) => s.id === id);
  const byline = (s) => ({ primary: s.author_name || s.author_description, secondary: s.author_name ? s.author_description : s.author_affiliation, example: !!s.example, photo: s.author_name ? s.author_photo || null : null });
  const highlightText = (s) => (s.highlight ? s.chapters[s.highlight.chapter]?.paragraphs[s.highlight.paragraph] ?? null : null);

  function activity() {
    const m = new Map(), get = (id) => { if (!m.has(id)) m.set(id, { highlights: 0, comments: 0 }); return m.get(id); };
    SEED.highlights.forEach((h) => { get(h.story_id).highlights += h.n; });
    S.hl.forEach((h) => { get(h.story_id).highlights += 1; });
    SEED.comments.forEach((c) => { get(c.story_id).comments += 1; });
    S.comments.forEach((c) => { get(c.story_id).comments += 1; });
    return m;
  }

  // Highlights for one story: everyone else's as counted ranges, yours as n = 1, mine = true.
  const highlightsOf = (id) => [
    ...SEED.highlights.filter((h) => h.story_id === id).map((h) => ({ c: h.chapter, p: h.paragraph, start: h.start_offset, end: h.end_offset, n: h.n, mine: false })),
    ...S.hl.filter((h) => h.story_id === id).map((h) => ({ c: h.c, p: h.p, start: h.start, end: h.end, n: 1, mine: true, color: colorOf(h.color).key })),
  ];
  const setMyHighlights = (id, list) => {
    S.hl = [...S.hl.filter((h) => h.story_id !== id), ...list.filter((h) => h.mine).map((h) => ({ story_id: id, c: h.c, p: h.p, start: h.start, end: h.end, color: colorOf(h.color).key, at: new Date().toISOString() }))];
    save();
  };

  // Comments for the reader (src/lib/reader-data.ts): anchored to a paragraph, replies stay with their parent.
  function commentsOf(s) {
    const rows = [...SEED.comments.filter((c) => c.story_id === s.id), ...S.comments.filter((c) => c.story_id === s.id).map((c) => ({ ...c, who: me(), example: false, mine: true }))];
    const has = (c, p) => c != null && p != null && s.chapters[c]?.paragraphs[p] != null;
    const main = s.highlight && has(s.highlight.chapter, s.highlight.paragraph) ? s.highlight : null;
    const fallback = main ? [main.chapter, main.paragraph] : [0, 0];
    const anchor = (r) => (has(r.chapter, r.paragraph) ? [r.chapter, r.paragraph] : fallback);
    const byId = new Map(rows.map((r) => [r.id, r]));
    return rows.map((r) => {
      const parent = r.parent_id ? byId.get(r.parent_id) : null;
      const [c, p] = anchor(parent || r);
      return { id: r.id, parent_id: r.parent_id, c, p, body: r.body, when: ago(r.created_at), at: r.created_at, who: r.who_name || r.who, role: r.who_name ? r.who : null, initials: initialsOf(r.who_name || r.who), hue: hueOf(r.who_name || r.who),
        mine: !!r.mine, example: !!r.example, kind: r.parent_id ? null : r.kind, quote: r.quote, start: r.start_offset, end: r.end_offset };
    }).sort((a, b) => (a.mine === b.mine ? a.at.localeCompare(b.at) : a.mine ? 1 : -1));
  }

  // --- collections (src/lib/collections.ts) ---
  const entryOf = (s, why) => { const b = byline(s); return { id: s.id, title: s.title, dek: s.dek, why, tags: s.tags, who: b.primary, whoMore: b.secondary || null, example: b.example }; };
  function collections() {
    const by = new Map(allStories().map((s) => [s.id, s]));
    const mk = (c, mine) => {
      const entries = c.entries.filter((e) => by.has(e.id)).map((e) => entryOf(by.get(e.id), e.why || ""));
      return { id: c.id, title: c.title, note: c.note || "", curator: mine ? me() : c.curator, example: !!c.example, mine,
        seasonStart: c.seasonStart || null, seasonEnd: c.seasonEnd || null, published: !!c.published, count: entries.length, entries };
    };
    return [...S.collections.map((c) => mk(c, true)), ...SEED.collections.map((c) => mk(c, false))];
  }
  const today = () => new Date().toISOString().slice(0, 10);
  const inSeason = (c) => (!c.seasonStart || c.seasonStart <= today()) && (!c.seasonEnd || today() <= c.seasonEnd);
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dayOf = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
  function seasonLabel(c) {
    if (!c.seasonStart && !c.seasonEnd) return null;
    if (!inSeason(c)) return c.seasonStart && c.seasonStart > today() ? `Back ${dayOf(c.seasonStart)}` : "Out of season";
    return c.seasonEnd ? `In season through ${dayOf(c.seasonEnd)}` : "In season";
  }
  const forExplore = (list) => list.filter((c) => c.published && c.count > 0 && inSeason(c)).sort((a, b) => Number(!!b.seasonEnd) - Number(!!a.seasonEnd));

  function passageText(chapters, c, p, s0, s1) {
    const para = chapters[c]?.paragraphs[p];
    if (!para) return null;
    let t = para;
    if (s0 != null && s1 != null) {
      const spans = [...para.matchAll(/[^.!?]+(?:[.!?]+["”’)]*|$)\s*/g)].map((m) => [m.index, m.index + m[0].length]);
      const hit = spans.filter(([a, b]) => a < s1 && b > s0);
      if (hit.length) t = para.slice(hit[0][0], hit[hit.length - 1][1]);
    }
    t = t.trim();
    if (t.length < 12) return null;
    return t.length > 320 ? t.slice(0, 317).replace(/\s+\S*$/, "") + "…" : t;
  }
  // The most highlighted sentences across every story, at most two per story.
  function anthology(limit = 24) {
    const by = new Map(allStories().map((s) => [s.id, s]));
    const rows = [...SEED.highlights, ...S.hl.map((h) => ({ story_id: h.story_id, chapter: h.c, paragraph: h.p, start_offset: h.start, end_offset: h.end, n: 1 }))];
    const byText = new Map();
    for (const r of rows) {
      const s = by.get(r.story_id), text = s && passageText(s.chapters, r.chapter, r.paragraph, r.start_offset, r.end_offset);
      if (!s || !text) continue;
      const key = `${s.id}|${text}`, had = byText.get(key);
      if (had) { had.n += r.n; continue; }
      const b = byline(s);
      byText.set(key, { storyId: s.id, chapter: r.chapter, paragraph: r.paragraph, text, n: r.n, title: s.title, who: b.primary, example: b.example });
    }
    const per = new Map(), out = [];
    for (const x of [...byText.values()].sort((a, b) => b.n - a.n)) {
      if (x.n < 2 || (per.get(x.storyId) || 0) >= 2) continue;
      per.set(x.storyId, (per.get(x.storyId) || 0) + 1);
      out.push(x);
      if (out.length >= limit) break;
    }
    return out;
  }

  // Topics ranked by reader activity on their stories (src/lib/explore.ts).
  function trendingTopics(stories, act) {
    const by = new Map(THEMES.map((t) => [t, { tag: t, stories: 0, score: 0 }]));
    for (const s of stories) {
      const a = act.get(s.id);
      for (const t of s.tags) {
        const x = by.get(t) ?? { tag: t, stories: 0, score: 0 };
        x.stories += 1; x.score += (a?.highlights || 0) + 3 * (a?.comments || 0) + 1;
        by.set(t, x);
      }
    }
    return [...by.values()].filter((t) => t.stories > 0).sort((a, b) => b.score - a.score || b.stories - a.stories);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Reader logic, ported from src/lib/reader.ts
  const keyOf = (c, p) => `${c}:${p}`;
  const KIND_LABEL = { same: ["same here", "same here"], question: ["question", "questions"], different: ["different view", "different views"] };
  const POPULAR_MIN = 3, POPULAR_TOP = 3;
  // Highlight colors. "Important" is built in; readers add their own (each will become a category their highlights land in).
  const IMPORTANT = { key: "gold", name: "Important", swatch: "#f5d33f" };
  const NEW_SWATCHES = ["#86b2e6", "#8cc79a", "#eb9ab0", "#b7a3e6", "#6fc2bb"];
  const colors = () => [IMPORTANT, ...(S.palette || [])].map((c) => ({ ...c, name: S.renames?.[c.key] || c.name }));
  const colorOf = (key) => colors().find((x) => x.key === key) || IMPORTANT;
  // The band behind your highlighted text: each color, lightened.
  function syncColorStyles() {
    let el = document.getElementById("hl-colors");
    if (!el) { el = document.createElement("style"); el.id = "hl-colors"; document.head.appendChild(el); }
    el.textContent = colors().map((x) => `.rtext .mine.hl-${x.key}{background:color-mix(in srgb,${x.swatch} 30%,#fff)}`).join("\n");
  }
  function sentences(t) {
    const out = [], re = /[^.!?]+(?:[.!?]+["')]*|$)/g;
    let m;
    while ((m = re.exec(t)) && m[0]) {
      const lead = m[0].length - m[0].trimStart().length, body = m[0].trim();
      if (body.length > 1) out.push([m.index + lead, m.index + lead + body.length]);
      if (re.lastIndex >= t.length) break;
    }
    return out.length ? out : [[0, t.length]];
  }
  const lo = (h) => h.start ?? 0;
  const hi = (h, len) => h.end ?? len;
  const overlaps = (h, a, b) => h.start == null || (h.start < b && h.end > a);
  const coversHalf = (h, a, b, len) => Math.min(hi(h, len), b) - Math.max(lo(h), a) >= (b - a) / 2;
  function sentenceStats(chapters, hl) {
    const byPara = new Map();
    hl.forEach((h) => { const k = keyOf(h.c, h.p); byPara.set(k, [...(byPara.get(k) || []), h]); });
    const out = [];
    byPara.forEach((list, k) => {
      const [c, p] = k.split(":").map(Number), text = chapters[c]?.paragraphs[p];
      if (text == null) return;
      for (const [a, b] of sentences(text)) {
        const on = list.filter((h) => coversHalf(h, a, b, text.length)), n = on.reduce((x, h) => x + h.n, 0);
        if (n > 0) out.push({ c, p, start: a, end: b, n, mine: on.some((h) => h.mine) });
      }
    });
    return out;
  }
  const popularOf = (stats) => stats.filter((s) => s.n >= POPULAR_MIN).sort((a, b) => b.n - a.n || a.c - b.c || a.p - b.p || a.start - b.start).slice(0, POPULAR_TOP);
  function countLine(n, mine) {
    if (mine) return n <= 1 ? "You highlighted this" : `You and ${n - 1} ${n - 1 === 1 ? "other" : "others"} highlighted this`;
    return n === 0 ? "No one has highlighted this yet" : `${n} ${n === 1 ? "reader" : "readers"} highlighted this`;
  }
  function rangeCount(stats, hl, c, p, r) {
    const mine = hl.some((h) => h.c === c && h.p === p && h.mine && overlaps(h, r.start, r.end));
    let best, most = 0;
    for (const st of stats) {
      if (st.c !== c || st.p !== p) continue;
      const ov = Math.min(st.end, r.end) - Math.max(st.start, r.start);
      if (ov > most) { most = ov; best = st; }
    }
    return { n: (best?.n || 0) + (mine && !best?.mine ? 1 : 0), mine };
  }
  function mergeRuns(rs, text) {
    const sorted = [...rs].sort((a, b) => a.start - b.start), out = [];
    for (const r of sorted) {
      const last = out[out.length - 1];
      if (last && (r.start <= last.end || (text && !text.slice(last.end, r.start).trim()))) last.end = Math.max(last.end, r.end);
      else out.push({ ...r });
    }
    return out;
  }
  const myRuns = (hl, c, p, len) => mergeRuns(hl.filter((h) => h.c === c && h.p === p && h.mine).map((h) => ({ start: lo(h), end: hi(h, len) })), "");
  function applyHighlight(hl, c, p, r, on, len, color) {
    const touches = (h) => h.c === c && h.p === p && h.mine && (h.start == null || (h.start <= r.end && h.end >= r.start));
    const hits = hl.filter(touches);
    const run = on ? hits.reduce((u, h) => ({ start: Math.min(u.start, lo(h)), end: Math.max(u.end, hi(h, len)) }), { start: r.start, end: r.end }) : r;
    let list = hl.map((h) => ((on ? touches(h) : touches(h) && overlaps(h, r.start, r.end)) ? { ...h, n: h.n - 1, mine: false } : h)).filter((h) => h.n > 0);
    if (on) {
      const same = list.find((h) => h.c === c && h.p === p && h.start === run.start && h.end === run.end);
      list = same ? list.map((h) => (h === same ? { ...h, n: h.n + 1, mine: true, color } : h)) : [...list, { c, p, start: run.start, end: run.end, n: 1, mine: true, color }];
    }
    return { list, run };
  }
  function snapWords(text, s, e) {
    const w = /[\p{L}\p{N}'’-]/u;
    while (s < e && /\s/.test(text[s])) s++;
    while (e > s && /\s/.test(text[e - 1])) e--;
    while (s > 0 && w.test(text[s - 1]) && w.test(text[s])) s--;
    while (e < text.length && w.test(text[e]) && w.test(text[e - 1])) e++;
    while (e < text.length && /[.!?,;:"')”]/.test(text[e]) && e > 0 && !/\s/.test(text[e - 1])) e++;
    return { start: s, end: e };
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Router and page frame
  const app = $("#app"), navEl = $("#nav");
  let cleanups = [];
  const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };

  function route() {
    cleanups.forEach((f) => f()); cleanups = [];
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, qs] = raw.split("?");
    const q = Object.fromEntries(new URLSearchParams(qs || ""));
    const parts = path.split("/").filter(Boolean);
    let active = "explore";
    const [a, b] = parts;
    if (!a) Explore(q);
    else if (a === "story" && b) { const s = storyById(b); active = s?.mine ? "me" : "explore"; StoryView(b, q); }
    else if (a === "write") { active = "write"; Write(q); }
    else if (a === "me") { active = "me"; Me(q); }
    else if (a === "collections" && b === "passages") Passages();
    else if (a === "collections" && b) CollectionPage(b);
    else if (a === "collections") CollectionsIndex();
    else if (a === "writer" && b) WriterPage(decodeURIComponent(b), q);
    else NotFound();
    renderNav(active);
    if (!q.open && !q.section) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  function renderNav(active) {
    const mine = active === "me";
    const label = me(), initial = (label.trim()[0] || "·").toUpperCase();
    const cur = (on) => (on ? ' aria-current="page"' : "");
    navEl.innerHTML = `
      <nav class="tabbar" aria-label="Main">
        <a href="#/" class="brand" aria-label="Perspectives, home">${logo()}</a>
        <div class="navtabs">
          <a href="#/" class="navtab"${cur(active === "explore")}>${I.compass}<span class="navtab-label">Explore</span></a>
          <a href="#/write" class="navtab"${cur(active === "write")}>${I.pen}<span class="navtab-label">Write</span></a>
          <a href="#/me" class="navtab"${cur(mine)}>${I.shelf}<span class="navtab-label">Profile</span></a>
        </div>
        <details class="acct">
          <summary aria-label="Account"${mine ? " data-on" : ""}><span class="acct-av" aria-hidden="true">${esc(initial)}</span><span class="acct-name">${esc(label)}</span></summary>
          <div class="acct-menu" role="menu">
            <div class="acct-who"><span class="acct-av lg" aria-hidden="true">${esc(initial)}</span><span><b>${esc(S.profile.name || S.profile.description)}</b>${S.profile.name && S.profile.description ? `<small>${esc(S.profile.description)}</small>` : ""}</span></div>
            <a href="#/me" role="menuitem">Profile</a>
            <button type="button" role="menuitem" data-act="profile">Settings</button>
            <button type="button" role="menuitem" data-act="reset">Reset</button>
          </div>
        </details>
      </nav>
      <div class="proto-flag"><b>Prototype</b></div>`;
  }
  navEl.addEventListener("click", (e) => {
    const t = e.target.closest("[data-act]");
    if (t?.dataset.act === "reset") {
      if (confirm("Reset the prototype? Everything done here is cleared.")) { localStorage.removeItem(KEY); S = fresh(); route(); }
    } else if (t?.dataset.act === "profile") { $(".acct", navEl).open = false; editProfile(); }
    if (e.target.closest(".acct-menu a")) $(".acct", navEl).open = false;
  });
  document.addEventListener("mousedown", (e) => { const d = $(".acct", navEl); if (d?.open && !d.contains(e.target)) d.open = false; });

  // Sideways rows (shelves and the topic rail): arrows only while there is more to see.
  function mountRows(root) {
    $$(".shelf", root).forEach((sh) => {
      const track = $(".shelf-track", sh), prev = $("[data-dir='-1']", sh), next = $("[data-dir='1']", sh);
      const upd = () => {
        const start = track.scrollLeft <= 2, end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
        prev.hidden = next.hidden = start && end; prev.disabled = start; next.disabled = end;
      };
      [prev, next].forEach((b) => b.addEventListener("click", () => track.scrollBy({ left: Number(b.dataset.dir) * track.clientWidth * 0.8, behavior: "smooth" })));
      track.addEventListener("scroll", upd, { passive: true });
      const ro = new ResizeObserver(upd); ro.observe(track); cleanups.push(() => ro.disconnect());
      upd();
    });
    $$(".trail", root).forEach((tr) => {
      const nav = $(".feed-topics", tr), l = $(".trail-btn.l", tr), r = $(".trail-btn.r", tr);
      const upd = () => {
        const start = nav.scrollLeft <= 2, end = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 2;
        l.hidden = start; r.hidden = end; tr.classList.toggle("more-l", !start); tr.classList.toggle("more-r", !end);
      };
      [l, r].forEach((b) => b.addEventListener("click", () => nav.scrollBy({ left: (b === l ? -1 : 1) * nav.clientWidth * 0.8, behavior: "smooth" })));
      nav.addEventListener("scroll", upd, { passive: true });
      const ro = new ResizeObserver(upd); ro.observe(nav); cleanups.push(() => ro.disconnect());
      const cur = $("[aria-current=page]", nav);
      if (cur && cur.offsetLeft + cur.offsetWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - 48;
      upd();
    });
    $$(".lmore", root).forEach((lm) => {
      const step = Number(lm.dataset.step || 12), btn = $("[data-load]", lm);
      if (!btn) return;
      btn.addEventListener("click", () => {
        $$("[data-more-hidden]", lm).slice(0, step).forEach((el) => el.removeAttribute("data-more-hidden"));
        const left = $$("[data-more-hidden]", lm).length;
        if (!left) { $(".lmore-ft", lm).remove(); lm.classList.remove("has-more"); } else $(".lmore-n", lm).textContent = `${left} more`;
      });
    });
  }
  const shelf = (title, sub, link, cards) => {
    const id = `shelf-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    return `<section class="shelf" aria-labelledby="${id}"><header class="shelf-h"><div><h2 id="${id}">${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div>
      <div class="shelf-nav">${link ? `<a href="${link}" class="link">See all</a>` : ""}<button type="button" class="shelf-btn" data-dir="-1" aria-label="Previous in ${esc(title)}">${I.chevL}</button><button type="button" class="shelf-btn" data-dir="1" aria-label="Next in ${esc(title)}">${I.chevR}</button></div></header>
      <div class="shelf-track">${cards.join("")}</div></section>`;
  };
  const loadMore = (cls, items, step = 12) => `<div class="lmore${items.length > step ? " has-more" : ""}" data-step="${step}"><div class="${cls}">${items.map((h, i) => (i < step ? h : h.replace(/^<(\w+)/, "<$1 data-more-hidden"))).join("")}</div>${items.length > step ? `<div class="lmore-ft"><button class="btn line" data-load>Load more <span class="lmore-n">${items.length - step} more</span></button></div>` : ""}</div>`;

  // Cards (src/components/shelf/Cards.tsx)
  const avatar = (name, size = "sm", photo = null) => photo
    ? `<span class="av av-${size} photo" style="background-image:url('${esc(photo)}')" aria-hidden="true"></span>`
    : `<span class="av av-${size}" style="background:hsl(${hueOf(name)} 32% 86%);color:hsl(${hueOf(name)} 35% 26%)" aria-hidden="true">${esc((name.trim()[0] || "?").toUpperCase())}</span>`;
  function storyCard(s, st, { by = true } = {}) {
    const b = byline(s);
    return `<a href="#/story/${s.id}" class="card scard"><div class="cover ${s.banner ? "has-img" : toneOf(s.id)}"${s.banner ? ` style="background-image:linear-gradient(to top,rgb(0 0 0 / .66),rgb(0 0 0 / .12) 55%,rgb(0 0 0 / .28)),url('${esc(s.banner)}')"` : ""}><span class="cover-k">${esc(s.tags[0] || "")}${b.example ? '<span class="cover-ex">Example</span>' : ""}</span><span class="cover-t">${esc(s.title)}</span></div>
      ${by ? `<div class="card-by">${avatar(b.primary, "sm", b.photo)}<span class="card-who"><b>${esc(b.primary)}</b>${b.secondary ? `<span>${esc(b.secondary)}</span>` : ""}</span></div>` : ""}
      ${s.dek ? `<p class="card-d">${esc(s.dek)}</p>` : ""}
      <div class="card-stats"><span>${readMinutes(s)} min</span>${st?.highlights ? `<span>${plural(st.highlights, "highlight")}</span>` : ""}${st?.comments ? `<span>${plural(st.comments, "comment")}</span>` : ""}</div></a>`;
  }
  function collectionCard(c) {
    const season = seasonLabel(c);
    return `<a href="#/collections/${c.id}" class="card ccard2"><div class="cover stack ${toneOf(c.id)}"><span class="cover-k">${plural(c.count, "story", "stories")}${c.example ? '<span class="cover-ex">Example</span>' : ""}</span><ol>${c.entries.slice(0, 3).map((e) => `<li>${esc(e.title)}</li>`).join("")}</ol></div>
      <div class="card-by">${avatar(c.curator)}<span class="card-who"><span>Picked by</span><b>${esc(c.curator)}</b></span></div>
      <h3 class="card-t">${esc(c.title)}</h3>${c.note ? `<p class="card-d">${esc(c.note)}</p>` : ""}${season ? `<div class="card-stats"><span>${esc(season)}</span></div>` : ""}</a>`;
  }
  const passageCard = (p) => `<a href="#/story/${p.storyId}?open=${p.chapter}:${p.paragraph}" class="card pcard"><blockquote>${esc(p.text)}</blockquote><div class="card-by">${avatar(p.who)}<span class="card-who"><b>${esc(p.who)}</b><span>${esc(p.title)}</span></span></div><div class="card-stats"><span>Highlighted by ${plural(p.n, "reader")}</span></div></a>`;

  // ---------------------------------------------------------------------------------------------------------------
  // Explore (src/app/page.tsx)
  function Explore({ q = "", tag = "" }) {
    const all = allStories(), act = activity();
    const term = q.trim().toLowerCase(), browsing = !term && !tag;
    const list = all.filter((s) => (!tag || s.tags.includes(tag)) && (!term || [s.title, s.dek, s.author_description, s.author_affiliation].some((f) => (f || "").toLowerCase().includes(term))));
    const topics = trendingTopics(all, act);
    const topicHref = (t) => (t ? href("/", { tag: t }) : "#/");
    const card = (s) => storyCard(s, act.get(s.id));
    const SHELF = 12;
    let body;
    if (browsing) {
      const score = (s) => { const a = act.get(s.id); return (a?.highlights || 0) + 3 * (a?.comments || 0); };
      const talked = all.filter((s) => score(s) > 0).sort((a, b) => score(b) - score(a)).slice(0, SHELF);
      const colls = forExplore(collections()), passages = anthology(SHELF);
      const byTopic = topics.slice(0, 3).map((t) => ({ t, list: all.filter((s) => s.tags.includes(t.tag)).slice(0, SHELF) })).filter((x) => x.list.length > 1);
      body = [
        talked.length ? shelf("Readers are talking about", null, null, talked.map(card)) : "",
        colls.length ? shelf("Collections", null, "#/collections", colls.map(collectionCard)) : "",
        shelf("New stories", null, null, all.slice(0, SHELF).map(card)),
        passages.length ? shelf("Most highlighted", null, "#/collections/passages", passages.map(passageCard)) : "",
        ...byTopic.map(({ t, list: l }) => shelf(t.tag, null, topicHref(t.tag), l.map(card))),
        `<section class="x-all" id="all" aria-labelledby="x-all-h"><header class="shelf-h"><div><h2 id="x-all-h">All stories</h2></div></header>${loadMore("card-grid", all.slice(0, 120).map(card))}</section>`,
      ].join("");
    } else {
      body = `<section class="x-all" aria-labelledby="x-res-h"><header class="shelf-h"><div><h2 id="x-res-h">${term ? `Stories about “${esc(q)}”` : esc(tag)}</h2>
        <p>${plural(list.length, "story", "stories")} · <a href="${term && tag ? topicHref(tag) : "#/"}" class="link">Clear</a></p></div></header>
        ${list.length === 0 ? '<p class="note">Nothing here yet.</p>' : ""}${loadMore("card-grid", list.slice(0, 120).map(card))}</section>`;
    }
    app.innerHTML = `<main class="explore">
      <header class="x-hero"><h1>Stories for the moment you&apos;re in</h1>
        <form class="x-search" role="search"><input name="q" value="${esc(q)}" placeholder="Search" aria-label="Search stories"><button type="submit" class="x-go" aria-label="Search">${I.search}</button></form></header>
      <div class="trail chips"><button type="button" class="trail-btn l" aria-label="Scroll topics left" tabindex="-1" hidden>${I.chevL}</button>
        <nav class="feed-topics" aria-label="Topics"><a href="#/"${!tag ? ' aria-current="page"' : ""}>All</a>${topics.map((t) => `<a href="${topicHref(t.tag)}"${tag === t.tag ? ' aria-current="page"' : ""}>${esc(t.tag)}</a>`).join("")}</nav>
        <button type="button" class="trail-btn r" aria-label="Scroll topics right" tabindex="-1" hidden>${I.chevR}</button></div>
      ${body}</main>`;
    $(".x-search", app).addEventListener("submit", (e) => { e.preventDefault(); go(href("/", { q: e.target.q.value.trim(), tag })); });
    mountRows(app);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Story page and reader (src/components/reader/StoryPage.tsx, StoryReader.tsx)
  const SHARE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/></svg>';
  const CHECK_SM = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const COLL_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="16" height="11" rx="2"/><path d="M6.5 6h11M9 3h6"/></svg>';
  const HL_ICON = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>';
  const CM_ICON = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  const SH = {
    link: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.5 4.4"/><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.33-1.32"/></svg>',
    send: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10.5 13.5"/><path d="m21 3-6.5 18-4-7.5L3 9.5z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13M7.12 20.45H3.56V9h3.56zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07"/></svg>',
    bluesky: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M5.2 2.9C7.95 4.97 10.9 9.15 12 11.42c1.1-2.27 4.05-6.45 6.8-8.52C20.78 1.41 24 .26 24 3.94c0 .73-.42 6.17-.67 7.05-.86 3.07-3.99 3.85-6.78 3.38 4.87.83 6.11 3.57 3.43 6.31-5.08 5.21-7.3-1.31-7.87-2.98-.1-.31-.15-.45-.11-.33-.04-.12-.09.02-.2.33-.56 1.67-2.79 8.19-7.87 2.98-2.68-2.74-1.44-5.48 3.43-6.31-2.79.47-5.92-.31-6.78-3.38C.42 10.11 0 4.67 0 3.94 0 .26 3.22 1.41 5.2 2.9"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.58-6.63 7.58H.48l8.6-9.83L0 1.15h7.59l5.24 6.93zm-1.29 19.5h2.04L6.48 3.24H4.3z"/></svg>',
  };
  // Share a story (like Substack's): copy the link, send it, or post it elsewhere
  function shareMenu(s) {
    const url = `${location.origin}${location.pathname}#/story/${s.id}`, u = encodeURIComponent(url), t = encodeURIComponent(s.title);
    const out = (href, icon, label) => `<a role="menuitem" href="${href}" target="_blank" rel="noopener noreferrer">${icon}<span>${label}</span></a>`;
    return `<div class="share-menu" role="menu" aria-label="Share">
      <button type="button" role="menuitem" data-share-copy>${SH.link}<span>Copy link</span></button>
      <button type="button" role="menuitem" data-share-send>${SH.send}<span>Send as message</span></button>
      <hr>
      ${out(`https://www.linkedin.com/sharing/share-offsite/?url=${u}`, SH.linkedin, "Share to LinkedIn")}
      ${out(`https://www.facebook.com/sharer/sharer.php?u=${u}`, SH.facebook, "Share to Facebook")}
      ${out(`https://bsky.app/intent/compose?text=${encodeURIComponent(`${s.title} ${url}`)}`, SH.bluesky, "Share to Bluesky")}
      ${out(`https://x.com/intent/post?text=${t}&url=${u}`, SH.x, "Share to X")}
    </div>`;
  }
  const BACK_CHEV = '<span class="back-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></span>';
  const backLink = (hrefTo, label, cls = "") => `<a class="backnav${cls ? " " + cls : ""}" href="${hrefTo}">${BACK_CHEV}<span>${esc(label)}</span></a>`;
  const backButton = (attr, label, cls = "") => `<button type="button" class="backnav${cls ? " " + cls : ""}" ${attr}>${BACK_CHEV}<span>${esc(label)}</span></button>`;
  function StoryView(id, query) {
    const s = storyById(id);
    if (!s) return NotFound();
    const mine = !!s.mine, by = byline(s);
    const writerHref = s.seed_author_key ? `#/writer/${encodeURIComponent(s.seed_author_key)}` : null;
    const related = s.moment ? allStories().filter((r) => r.id !== s.id && r.moment === s.moment && highlightText(r)).map((r) => ({ id: r.id, title: r.title, who: byline(r).primary, quote: highlightText(r) })) : [];
    const more = s.seed_author_key ? allStories().filter((r) => r.id !== s.id && r.seed_author_key === s.seed_author_key) : [];
    const wTopics = writerTopics([s, ...more], 4);
    const offers = s.author_services || [];
    const inColls = collections().filter((c) => (c.published || c.mine) && c.entries.some((e) => e.id === s.id));
    const words = wordsIn(s.chapters);
    // The byline reads like a post's header: avatar, name, then what they do and when it went up.
    const anon = s.visibility === "anonymous";
    const bylineHtml = `${personAv(by.primary, "sav", anon, by.photo)}<span class="sby"><b>${esc(by.primary)}${s.author_school ? `<span class="wc-school">${esc(s.author_school)}</span>` : ""}${by.example ? '<span class="example">Example</span>' : ""}</b>${by.secondary ? `<span class="sby-m">${esc(by.secondary)}</span>` : ""}</span>`;
    const look = `look-${s.look || "classic"} accent-${s.accent || "gold"}`;
    const act = activity().get(s.id) || { highlights: 0, comments: 0 };

    app.innerHTML = `<main class="storypage ${look}">
      <header class="shead">
        <div class="topbar">${mine ? backLink("#/me", "Profile") : backLink("#/", "Explore")}</div>
        ${mine ? `<div class="proto-owner"><span>Published ${fmtDate(s.created_at, true)} · ${esc({ description: "Description only", named: "Named", anonymous: "Anonymous" }[s.visibility])}</span><span class="fill"></span><a class="btn line sm" href="#/write?edit=${s.id}">Edit</a><button type="button" class="link" data-unpublish>Unpublish</button></div>` : ""}
        ${s.banner ? `<figure class="sbanner"><img src="${esc(s.banner)}" alt=""></figure>` : ""}
        <h1 class="st">${esc(s.title)}</h1>
        <p class="dek">${esc(s.dek)}</p>
        ${s.tags.length || inColls.length ? `<div class="stagrow">${s.tags.length ? `<nav class="stags" aria-label="Topics">${s.tags.map((t) => `<a href="${href("/", { tag: t })}"><span aria-hidden="true">#</span>${esc(t)}</a>`).join("")}</nav>` : ""}${inColls.map((c) => { const i = c.entries.findIndex((e) => e.id === s.id); return `<a class="scoll" href="#/collections/${c.id}" aria-label="Collection: ${esc(c.title)}, story ${i + 1} of ${c.entries.length}">${COLL_ICON}<span class="scoll-t">${esc(c.title)}</span><span class="scoll-n">${i + 1}/${c.entries.length}</span></a>`; }).join("")}</div>` : ""}
        <div class="sact">
          <span class="sact-n" role="img" aria-label="${plural(act.highlights, "highlight")}">${HL_ICON}${act.highlights ? `<span>${act.highlights.toLocaleString()}</span>` : ""}</span>
          <span class="sact-n" role="img" aria-label="${plural(act.comments, "comment")}">${CM_ICON}${act.comments ? `<span>${act.comments.toLocaleString()}</span>` : ""}</span>
          <div class="share"><button type="button" class="share-btn" data-share aria-label="Share" aria-haspopup="menu" aria-expanded="false">${SHARE_ICON}</button></div>
          <time class="sact-t" datetime="${s.created_at}">${postedAt(s.created_at)}</time>
        </div>
        <div class="postmeta">${writerHref ? `<a href="${writerHref}" class="byline sbyline">${bylineHtml}</a>` : `<div class="byline sbyline">${bylineHtml}</div>`}</div>
        ${s.chapters.length > 1 && s.chapters.some((c) => c.title.trim()) ? `<nav class="toc" aria-label="Contents"><ol>${s.chapters.map((ch, c) => (hasOpening(s.chapters) && c === 0 ? "" : `<li><a href="#" data-goto="${c}"><span>${secNum(s.chapters, c)}</span>${esc(ch.title || `Part ${c + 1}`)}</a></li>`)).join("")}</ol></nav>` : ""}
      </header>
      <aside class="ctoc" aria-label="About this story"><div class="ctoc-in">
        <div class="wcard">
          ${writerHref ? `<a class="wc-who" href="${writerHref}">` : `<div class="wc-who">`}${personAv(by.primary, "sav", anon, by.photo)}<span class="wc-id"><b>${esc(by.primary)}${s.author_school ? `<span class="wc-school">${esc(s.author_school)}</span>` : ""}${by.example ? '<span class="example">Example</span>' : ""}</b>${by.secondary ? `<span class="wc-m">${esc(by.secondary)}</span>` : ""}</span>${writerHref ? "</a>" : "</div>"}
          ${s.author_bio ? `<p class="wc-bio">${esc(s.author_bio)}</p>` : ""}
          <dl class="wc-dl">
            ${wTopics.length ? `<dt>Topics</dt><dd class="wc-topics">${wTopics.map((x) => `<a class="${x.cls}" href="${href("/", { tag: x.t })}" aria-label="${esc(x.t)}, ${plural(x.n, "story", "stories")}">${esc(x.t)}</a>`).join("")}</dd>` : ""}
            ${offers.length ? `<dt>Offerings</dt><dd class="wc-services">${writerHref ? `<a href="${writerHref}?tab=offerings">${offers.map(esc).join(", ")}</a>` : offers.map(esc).join(", ")}</dd>` : ""}
          </dl>
        </div>
        <button type="button" class="ctoc-cur" data-ctoc aria-expanded="false"></button>
        <div class="ctoc-panel">
          <label class="sbox">${I.search}<input type="search" name="q" placeholder="Search" aria-label="Search" autocomplete="off" data-ssearch></label>
          <div class="sres" hidden></div>
          ${s.chapters.length > 1 && s.chapters.some((c) => c.title.trim()) ? `<ol class="ctoc-list">${s.chapters.map((ch, c) => (hasOpening(s.chapters) && c === 0 ? "" : `<li><a href="#" data-goto="${c}"><span>${secNum(s.chapters, c)}</span>${esc(ch.title || `Part ${c + 1}`)}</a></li>`)).join("")}</ol>` : ""}
        </div>
      </div></aside>
      <div class="reader" id="rd"></div>
    </main>`;

    {
      const box = $(".share", app), btn = $("[data-share]", app);
      const url = `${location.origin}${location.pathname}#/story/${s.id}`;
      const close = () => { box.querySelector(".share-menu")?.remove(); btn.setAttribute("aria-expanded", "false"); };
      btn.addEventListener("click", (e) => {
        if (box.querySelector(".share-menu")) return close();
        box.insertAdjacentHTML("beforeend", shareMenu(s)); btn.setAttribute("aria-expanded", "true");
        // opens toward whichever side has room
        const m = box.querySelector(".share-menu");
        if (m.getBoundingClientRect().right > document.documentElement.clientWidth - 8) m.classList.add("flip");
        // from the keyboard, focus moves into the menu
        if (e.detail === 0) box.querySelector("[role=menuitem]")?.focus({ preventScroll: true });
      });
      box.addEventListener("click", (e) => {
        const cp = e.target.closest("[data-share-copy]");
        if (cp) {
          const write = navigator.clipboard?.writeText ? navigator.clipboard.writeText(url) : Promise.reject();
          write.catch(() => { const ta = Object.assign(document.createElement("textarea"), { value: url }); document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); })
            .finally(() => { cp.querySelector("span").textContent = "Copied"; cp.classList.add("done"); setTimeout(close, 900); });
          return;
        }
        if (e.target.closest("[data-share-send]")) {
          close();
          if (navigator.share) navigator.share({ title: s.title, text: s.dek || s.title, url }).catch(() => {});
          else location.href = `mailto:?subject=${encodeURIComponent(s.title)}&body=${encodeURIComponent(`${s.dek ? s.dek + "\n\n" : ""}${url}`)}`;
          return;
        }
        if (e.target.closest(".share-menu a")) setTimeout(close, 0);
      });
      listen(document, "pointerdown", (e) => { if (!e.target.closest(".share")) close(); });
      listen(window, "keydown", (e) => { if (e.key === "Escape" && box.querySelector(".share-menu")) { close(); btn.focus(); } });
    }
    $("[data-unpublish]", app)?.addEventListener("click", () => {
      if (!confirm("Unpublish this story? It will be removed for readers, along with its comments and highlights.")) return;
      S.stories = S.stories.filter((x) => x.id !== s.id); S.hl = S.hl.filter((h) => h.story_id !== s.id); S.comments = S.comments.filter((c) => c.story_id !== s.id);
      save(); go("#/me");
    });
    // Save is off for now; SaveMenu below is kept for when it comes back.
    // Contents before the story: each section jumps to its heading.
    $(".toc", app)?.addEventListener("click", (e) => { const a = e.target.closest("[data-goto]"); if (!a) return; e.preventDefault(); document.getElementById(`p-${a.dataset.goto}-0`)?.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" }); });

    // --- the right column on wide screens (narrower ones keep the byline and contents under the title).
    // Before reading starts: the writer's card, search, then the contents, level with the top of the story.
    // Once you're in, it folds into one line pinned at the top of the margin (the current section); that line
    // drops down search and the contents.
    const ctoc = $(".ctoc-in", app), ROMS = (c) => secNum(s.chapters, c), named = s.chapters.length > 1 && s.chapters.some((c) => c.title.trim());
    const CHEV = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    let tocState = "", tocOpen = false, tocH = 0, tocMt = 0;
    // where the full column ends on the page (in viewport coordinates), folded or not
    const columnBottom = () => (ctoc && ctoc.offsetParent ? ctoc.parentElement.getBoundingClientRect().top + tocMt + tocH : -Infinity);
    function drawStoc() {
      if (!ctoc) return;
      const first = document.getElementById("p-0-0");
      if (!first || !ctoc.offsetParent) return;
      // the full column scrolls with the page; once it has gone off the top, the pinned bar takes over
      const top = $(".storypage .sbanner, .storypage h1.st", app), col = ctoc.parentElement;
      tocMt = top ? Math.max(0, Math.round(top.getBoundingClientRect().top - col.getBoundingClientRect().top)) : 0;
      ctoc.style.marginTop = `${tocMt}px`;
      if (!ctoc.classList.contains("folded")) tocH = ctoc.offsetHeight;
      // ...and only once the title's own contents have scrolled away too, so the two never show together
      const started = columnBottom() < 8 && ($(".storypage .shead", app)?.getBoundingClientRect().bottom ?? 0) < 40;
      let cur = 0;
      s.chapters.forEach((_, c) => { const el = document.getElementById(`p-${c}-0`); if (el && el.getBoundingClientRect().top < window.innerHeight * 0.6) cur = c; });
      if (!started) tocOpen = false;
      const state = [started, cur, tocOpen].join("|");
      if (state === tocState) return;
      tocState = state;
      ctoc.classList.toggle("folded", started);
      ctoc.classList.toggle("open", started && tocOpen);
      const bar = $(".ctoc-cur", ctoc);
      bar.setAttribute("aria-expanded", String(tocOpen));
      bar.innerHTML = named && ROMS(cur) !== "" ? `<span>${ROMS(cur)}</span><b>${esc(s.chapters[cur].title || `Part ${cur + 1}`)}</b>${CHEV}` : `${I.search}<b>Search</b>${CHEV}`;
      $$(".ctoc-list li", ctoc).forEach((li) => { if (started && Number(li.querySelector("[data-goto]")?.dataset.goto) === cur) li.setAttribute("aria-current", "true"); else li.removeAttribute("aria-current"); });
      if (started && tocOpen) setTimeout(() => $("[data-ssearch]", ctoc)?.focus({ preventScroll: true }), 0);
    }
    // Search: sentences in this story first, then the writer's other stories
    const snip = (text, at, len) => {
      const a = Math.max(0, at - 38), b = Math.min(text.length, at + len + 70);
      return `${a > 0 ? "…" : ""}${esc(text.slice(a, at))}<mark>${esc(text.slice(at, at + len))}</mark>${esc(text.slice(at + len, b))}${b < text.length ? "…" : ""}`;
    };
    function searchHits(q) {
      const here = [], there = [];
      s.chapters.forEach((ch, c) => ch.paragraphs.forEach((t, p) => sentences(t).forEach(([a, b]) => {
        const seg = t.slice(a, b), i = seg.toLowerCase().indexOf(q);
        if (i >= 0) here.push({ c, p, a, html: snip(seg, i, q.length) });
      })));
      for (const r of more) {
        const ti = r.title.toLowerCase().indexOf(q);
        let hit = null;
        r.chapters.some((ch, c) => ch.paragraphs.some((t, p) => { const i = t.toLowerCase().indexOf(q); if (i >= 0) { const [a] = sentences(t).find(([x, y]) => i >= x && i < y) || [0]; hit = { c, p, a, html: snip(t, i, q.length) }; return true; } return false; }));
        if (ti >= 0 || hit) there.push({ id: r.id, title: r.title, hit });
      }
      return { here, there };
    }
    function drawSearch() {
      const box = $(".sres", ctoc), q = $("[data-ssearch]", ctoc).value.trim().toLowerCase();
      if (q.length < 2) { box.hidden = true; box.innerHTML = ""; return; }
      const { here, there } = searchHits(q);
      box.hidden = false;
      box.innerHTML = !here.length && !there.length ? `<p class="sr-none">No matches.</p>` : `<ol class="sr-list">${here.slice(0, 5).map((h) => `<li><button type="button" class="sr" data-hit="${h.c}:${h.p}:${h.a}"><span class="sr-n">${named ? ROMS(h.c) : ""}</span><span class="sr-t">${h.html}</span></button></li>`).join("")}${here.length > 5 ? `<li class="sr-more">${plural(here.length - 5, "more match", "more matches")}</li>` : ""}${there.slice(0, 3).map((r) => `<li><a class="sr" href="${r.hit ? href(`/story/${r.id}`, { at: `${r.hit.c}:${r.hit.p}:${r.hit.a}` }) : `#/story/${r.id}`}"><span class="sr-n">${I.book}</span><span class="sr-t"><b>${esc(r.title)}</b>${r.hit ? `<span>${r.hit.html}</span>` : ""}</span></a></li>`).join("")}</ol>`;
    }
    function goToSentence(c, p, a) {
      const text = chapters[c]?.paragraphs[p];
      if (text == null) return;
      const si = sentences(text).findIndex(([x, y]) => a >= x && a < y), els = $$(`#p-${c}-${p} p[data-k] .s[data-si="${si}"]`, rd);
      els[0]?.scrollIntoView({ behavior: "smooth", block: "center" });
      els.forEach((el) => { el.classList.remove("landed"); void el.offsetWidth; el.classList.add("landed"); });
    }
    ctoc?.addEventListener("click", (e) => {
      if (e.target.closest("[data-ctoc]")) { tocOpen = !tocOpen; tocState = ""; drawStoc(); return; }
      const h = e.target.closest("[data-hit]");
      if (h) { const [c, p, a] = h.dataset.hit.split(":").map(Number); tocOpen = false; tocState = ""; goToSentence(c, p, a); setTimeout(drawStoc, 600); return; }
      const g = e.target.closest("[data-goto]");
      if (!g) return;
      e.preventDefault(); tocOpen = false; tocState = "";
      document.getElementById(`p-${g.dataset.goto}-0`)?.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      drawStoc();
    });
    ctoc?.addEventListener("input", (e) => { if (e.target.matches("[data-ssearch]")) drawSearch(); });
    ctoc?.addEventListener("keydown", (e) => {
      if (!e.target.matches("[data-ssearch]")) return;
      if (e.key === "Enter") { e.preventDefault(); $(".sres .sr", ctoc)?.click(); }
      if (e.key === "Escape" && e.target.value) { e.stopPropagation(); e.target.value = ""; drawSearch(); }
    });
    listen(document, "pointerdown", (e) => { if (tocOpen && !e.target.closest(".ctoc")) { tocOpen = false; tocState = ""; drawStoc(); } });
    listen(window, "keydown", (e) => { if (tocOpen && e.key === "Escape") { tocOpen = false; tocState = ""; drawStoc(); } });
    $(".sbanner img", app)?.addEventListener("load", () => { tocState = ""; drawStoc(); });
    listen(window, "keydown", (e) => { if (tocOpen && e.key === "Escape") { tocOpen = false; drawStoc(); } });
    listen(window, "scroll", drawStoc, { passive: true });

    // --- reader state
    const rd = $("#rd", app), chapters = s.chapters;
    const mainKey = s.highlight && chapters[s.highlight.chapter]?.paragraphs[s.highlight.paragraph] != null ? keyOf(s.highlight.chapter, s.highlight.paragraph) : null;
    const canNote = !mine;
    const R = {
      hl: highlightsOf(s.id), comments: commentsOf(s), wide: matchMedia("(min-width: 1100px)").matches,
      focus: null, peek: null, intent: null, picks: [], side: false, rail: false, adding: false, newSwatch: "", newName: "", tool: "hl", pal: false, renaming: null, renameVal: "", undo: [], justSelected: false,
      draft: { body: "", kind: null, replyTo: null, noteOpen: false, note: "", q: "", sent: false },
    };
    if (query.open) {
      const [c, p] = query.open.split(":").map(Number);
      if (chapters[c]?.paragraphs[p] != null) R.focus = { c, p, span: null };
    }
    // Connections: a few hand-picked topics, passages and conversations, each beside one sentence in the margin
    const links = (SEED.connections || []).filter((x) => x.story_id === s.id && chapters[x.chapter]?.paragraphs[x.paragraph] != null).map((x) => {
      const to = x.target_id ? allStories().find((r) => r.id === x.target_id) : null;
      if (x.kind === "topic") {
        const act = activity(), score = (r) => (act.get(r.id)?.highlights || 0) + 2 * (act.get(r.id)?.comments || 0);
        const pool = allStories().filter((r) => r.id !== s.id && r.tags.includes(x.tag));
        return { ...x, href: href("/", { tag: x.tag }), n: pool.length, top: [...pool].sort((a, b) => score(b) - score(a)).slice(0, 8).map((r) => ({ id: r.id, title: r.title, who: byline(r).primary, role: byline(r).secondary || null, banner: r.banner || null, tone: toneOf(r.id), mins: readMinutes(r) })) };
      }
      if (!to) return null;
      if (x.kind === "thread") {
        const cm = SEED.comments.find((m) => m.id === x.comment_id);
        if (!cm) return null;
        const msg = (m) => ({ who: m.who_name || m.who, role: m.who_name ? m.who : null, body: m.body, when: ago(m.created_at), initials: initialsOf(m.who_name || m.who), hue: hueOf(m.who_name || m.who), example: !!m.example });
        const replies = SEED.comments.filter((m) => m.parent_id === cm.id).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(msg);
        return { ...x, title: to.title, body: cm.body, who: cm.who_name || cm.who, root: msg(cm), replies, n: 1 + replies.length, href: href(`/story/${to.id}`, { thread: cm.id }) };
      }
      const para = to.chapters[x.target_chapter]?.paragraphs[x.target_paragraph] || "", ss = sentences(para);
      const qi = Math.max(0, ss.findIndex(([a, b]) => x.target_start >= a && x.target_start < b)), by = byline(to);
      const ctx = ss.slice(Math.max(0, qi - 1), qi + 2).map(([a, b], i, all) => ({ text: para.slice(a, b).trim(), mark: a === ss[qi][0] }));
      return { ...x, title: to.title, who: by.primary, whoMore: by.secondary || null, ctx, href: href(`/story/${to.id}`, { at: `${x.target_chapter}:${x.target_paragraph}:${x.target_start}` }) };
    }).filter(Boolean);
    const order = chapters.flatMap((ch, c) => ch.paragraphs.map((_, p) => ({ c, p })));
    const idxOf = (c, p) => order.findIndex((x) => x.c === c && x.p === p);
    const lenOf = (c, p) => chapters[c].paragraphs[p].length;
    const stats = () => sentenceStats(chapters, R.hl);
    const spanFor = (c, p, span, st = stats()) => {
      if (span) return span;
      const best = st.filter((x) => x.c === c && x.p === p).sort((a, b) => b.n - a.n)[0];
      if (best) return { start: best.start, end: best.end };
      const [a, b] = sentences(chapters[c].paragraphs[p])[0];
      return { start: a, end: b };
    };
    function chainAt(c, p, run) {
      const segs = [{ c, p, ...run }];
      for (let i = idxOf(c, p), cur = run; cur.start === 0 && i > 0;) {
        const q = order[--i], prev = myRuns(R.hl, q.c, q.p, lenOf(q.c, q.p)).find((r) => r.end >= lenOf(q.c, q.p));
        if (!prev) break; segs.unshift({ ...q, ...prev }); cur = prev;
      }
      for (let i = idxOf(c, p), cur = run; cur.end >= lenOf(order[i].c, order[i].p) && i < order.length - 1;) {
        const q = order[++i], next = myRuns(R.hl, q.c, q.p, lenOf(q.c, q.p)).find((r) => r.start === 0);
        if (!next) break; segs.push({ ...q, ...next }); cur = next;
      }
      return segs;
    }
    const segText = (segs) => segs.map((x) => chapters[x.c].paragraphs[x.p].slice(x.start, x.end)).join("\n\n");

    // The color you highlight with: the one shown on the dock.
    const activeColor = () => colorOf(S.activeColor).key;
    // Every change to your highlights can be undone.
    function pushUndo() { R.undo = [...R.undo.slice(-49), R.hl]; }
    function undo() { if (!R.undo.length) return; R.hl = R.undo[R.undo.length - 1]; R.undo = R.undo.slice(0, -1); setMyHighlights(s.id, R.hl); draw(); }
    function highlight(segs, on, color = activeColor()) {
      pushUndo();
      const runs = [];
      let list = R.hl;
      for (const sg of segs) { const res = applyHighlight(list, sg.c, sg.p, sg, on, lenOf(sg.c, sg.p), color); list = res.list; runs.push({ c: sg.c, p: sg.p, ...res.run }); }
      R.hl = list; setMyHighlights(s.id, list);
      return runs;
    }
    // Take [a, b) out of your highlights in one paragraph, keeping what's on either side (in its color).
    function unhighlight(c, p, a, b) {
      pushUndo();
      const text = chapters[c].paragraphs[p], len = text.length, out = [];
      const trim = (x, y) => { while (x < y && /\s/.test(text[x])) x++; while (y > x && /\s/.test(text[y - 1])) y--; return [x, y]; };
      for (const h of R.hl) {
        if (!(h.mine && h.c === c && h.p === p && lo(h) < b && hi(h, len) > a)) { out.push(h); continue; }
        if (h.n > 1) out.push({ ...h, n: h.n - 1, mine: false });
        [[lo(h), a], [b, hi(h, len)]].forEach(([x, y]) => { [x, y] = trim(x, y); if (y - x > 1) out.push({ c, p, start: x, end: y, n: 1, mine: true, color: h.color }); });
      }
      R.hl = out; setMyHighlights(s.id, out);
    }
    // Your own highlight runs in one paragraph, merged per color.
    function myColored(c, p, len) {
      const by = new Map();
      R.hl.filter((h) => h.c === c && h.p === p && h.mine).forEach((h) => { const k = colorOf(h.color).key; by.set(k, [...(by.get(k) || []), { start: lo(h), end: hi(h, len) }]); });
      return [...by.entries()].map(([color, rs]) => ({ color, runs: mergeRuns(rs, chapters[c].paragraphs[p]) })); // one continuous band per color
    }
    function openThread(c, p, span, why = null, segs) {
      window.getSelection()?.removeAllRanges();
      R.intent = why;
      R.draft = { body: "", kind: null, replyTo: null, noteOpen: why === "note", note: "", q: "", sent: false };
      R.focus = { c, p, span: spanFor(c, p, span), segs: segs && segs.length > 1 ? segs : undefined };
      R.peek = null;
      draw();
      if (why === "comment") setTimeout(() => $(".thread textarea[name=body]", app)?.focus({ preventScroll: true }), 0);
    }
    const threadOn = (segs, why) => openThread(segs[0].c, segs[0].p, { start: segs[0].start, end: segs[0].end }, why, segs);
    const goTo = (c, p, span, why = null) => { document.getElementById(`p-${c}-${p}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); openThread(c, p, span, why); };

    // One paragraph's text: popular sentences, your highlights (by color), your picks and the open thread get marks.
    function marked(text, st, heat, mineByColor, picks, focus) {
      const layers = [...[1, 2, 3, 4].map((L) => [`heat h${L}`, heat.filter((x) => x.level === L)]),
        ...mineByColor.map(({ color, runs }) => [`mine hl-${color}`, runs]), ["pend", picks], ["foc", focus ? [focus] : []]];
      // Every sentence is a click target (class "s", data-si = its index), so the text itself says it can be picked.
      const sents = sentences(text), cuts = new Set([0, text.length]);
      sents.forEach(([a, b]) => { cuts.add(a); cuts.add(b); });
      layers.forEach(([, rs]) => rs.forEach((r) => { cuts.add(r.start); cuts.add(r.end); }));
      const pts = [...cuts].filter((x) => x >= 0 && x <= text.length).sort((a, b) => a - b), pieces = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], cls = layers.filter(([, rs]) => rs.some((r) => r.start <= a && r.end >= b)).map(([k]) => k).join(" ");
        const si = sents.findIndex(([x, y]) => x <= a && y >= b), last = pieces[pieces.length - 1];
        if (last && last.cls === cls && last.si === si) last.b = b; else pieces.push({ a, b, cls, si });
      }
      return pieces.map(({ a, b, cls, si }) => {
        const body = esc(text.slice(a, b));
        if (!cls && si < 0) return body;
        const x = st.find((y) => y.start <= a && y.end >= b) || st.find((y) => y.start < b && y.end > a);
        const tag = cls.includes("heat") || cls.includes("mine");
        return `<span class="${si >= 0 ? "s " : ""}${cls}"${si >= 0 ? ` data-si="${si}"` : ""}${tag && x ? ` data-n="${x.n}"` : ""}${cls.includes("mine") ? ' data-mine="1"' : ""}>${body}</span>`;
      }).join("");
    }

    function countKinds(list) { const k = { same: 0, question: 0, different: 0, total: 0 }; list.forEach((c) => { if (c.kind) { k[c.kind]++; k.total++; } }); return k; }
    const kindSummary = (k) => Object.keys(KIND_LABEL).filter((x) => k[x] > 0).sort((a, b) => k[b] - k[a]).map((x) => `${k[x]} ${KIND_LABEL[x][k[x] === 1 ? 0 : 1]}`).join(" · ");

    // The conversation beside the story: just the comments and one box to add to them. The passage itself
    // is already marked in the text, so it isn't repeated here.
    function thread(st, byPara) {
      const { c, p } = R.focus, k = keyOf(c, p), d = R.draft;
      const span0 = R.focus.span || spanFor(c, p, null, st), text = chapters[c].paragraphs[p];
      const from = R.focus.whole || !span0 ? null : sentenceAt(text, span0.start)[0], to = from == null ? null : Math.max(span0.end, from + 1), byId = cmById();
      const list = (byPara.get(k) || []).filter((x) => { if (from == null) return true; const a = anchorOf(rootOf(x, byId), st)?.[0]; return a >= from && a < to; });
      const lead = R.focus.lead, top = list.filter((x) => !x.parent_id).sort((a, b) => (b.id === lead) - (a.id === lead)), kids = (id) => list.filter((x) => x.parent_id === id);
      // chat bubbles: name and words inside the bubble; time, Example and Reply underneath. Your own sit on the right.
      const row = (x, depth) => `<li class="cm${x.mine ? " mine" : ""}${x.id === lead ? " lead" : ""}">${x.mine ? "" : `<span class="av" style="background:hsl(${x.hue} 32% 86%);color:hsl(${x.hue} 35% 26%)" aria-hidden="true">${esc(x.initials)}</span>`}
        <div class="cmb"><div class="bub">${x.mine ? "" : `<div class="who"><b>${esc(x.who)}</b>${x.role ? `<span class="role">${esc(x.role)}</span>` : ""}</div>`}<p>${esc(x.body)}</p></div>
        <div class="cm-meta"><span class="when">${x.when}</span>${x.example ? '<span class="example">Example</span>' : ""}${depth === 0 ? `<button type="button" class="cm-reply" data-reply="${x.id}">Reply</button>` : ""}</div>
        ${kids(x.id).length ? `<ul class="replies">${kids(x.id).map((y) => row(y, 1)).join("")}</ul>` : ""}</div></li>`;
      const replyTo = d.replyTo ? list.find((x) => x.id === d.replyTo) : null;
      return `<div class="thread" role="region" aria-label="Conversation">
        <button class="x" data-close aria-label="Close">×</button>
        ${top.length ? `<ul class="cms">${top.map((x) => row(x, 0)).join("")}</ul>` : ""}
        <form class="compose" data-post>
          ${replyTo ? `<div class="compose-to"><span>Replying to <b>${esc(replyTo.who)}</b></span><button type="button" class="x sm" data-reply="" aria-label="Cancel reply">×</button></div>` : ""}
          <div class="compose-row"><textarea name="body" rows="1" placeholder="${replyTo ? "Add a reply" : "Add a comment"}" aria-label="${replyTo ? "Reply" : "Comment"}">${esc(d.body)}</textarea>
            <button class="compose-go" aria-label="${replyTo ? "Reply" : "Post"}"${d.body.trim() ? "" : " disabled"}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></div>
        </form>
        ${canNote && d.noteOpen ? `<div class="th-note">${d.sent ? '<p class="note"><b>Sent.</b> Only the writer can read it.</p>' : `<form data-note><textarea name="note" rows="2" placeholder="What it changed for you (optional)" aria-label="Private note">${esc(d.note)}</textarea><input name="q" value="${esc(d.q)}" placeholder="A question for the writer (optional, no referral requests)" aria-label="Question for the writer"><button class="btn sm">Send privately</button></form>`}</div>` : ""}
      </div>`;
    }

    // --- the annotation panel: a centered panel in the right margin when there is room, else a dock at the bottom
    // Where things go. The tools float as a slim dock on the right edge when it clears the text and comment bubbles;
    // otherwise they sit in a dock at the bottom. A thread needs more room: beside the text, or in a bottom sheet.
    // Threads open in the margin itself wherever the margin pills show (wide screens).
    const marginThreads = () => { const r = $(".rtext .rail", rd); return !!r && getComputedStyle(r).display !== "none"; };
    function layout() {
      const p = $(".rtext p[data-k]", rd);
      if (!p) return { rail: false, side: false };
      const left = p.getBoundingClientRect().right + (R.wide ? 56 + 76 : 48);
      const room = window.innerWidth - left - 20;
      // with the margin showing, the edge dock also has to clear the margin's widest item (else it sits at the bottom)
      const need = marginThreads() ? p.getBoundingClientRect().right + 40 + 236 : left - 24;
      return { rail: window.innerWidth - 16 - 52 >= need, side: room >= 250, left: Math.round(left), width: Math.round(Math.min(room, 340)) };
    }
    // a laurel branch for the Community highlight badge (the right one is mirrored in CSS)
    const LAUREL = '<svg class="laurel" viewBox="0 0 10 18" aria-hidden="true"><path d="M7.8 17.2C4.6 14.6 3.6 9.6 4.8 3" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/><g fill="currentColor"><ellipse cx="2.6" cy="6" rx="1.05" ry="2.3" transform="rotate(-28 2.6 6)"/><ellipse cx="2.6" cy="10.6" rx="1.05" ry="2.3" transform="rotate(-48 2.6 10.6)"/><ellipse cx="4" cy="14.6" rx="1.05" ry="2.3" transform="rotate(-66 4 14.6)"/><ellipse cx="4.9" cy="2.4" rx="1.05" ry="2.3" transform="rotate(8 4.9 2.4)"/></g></svg>';
    const PLUS_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
    const CHECK_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
    const LINK_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/></svg>';
    // A link straight to one section: #/story/<id>?section=2 opens the story there.
    const sectionUrl = (c) => `${location.origin}${location.pathname}#/story/${s.id}?section=${c + 1}`;
    function copyText(text) {
      if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta);
      return Promise.resolve();
    }
    const UNDO_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
    // One button in the dock: a fixed square for the icon, then a label that slides out when the dock is expanded.
    const item = (attrs, icon, label) => `<button type="button" class="an-i" ${attrs} data-tip="${esc(label)}" aria-label="${esc(label)}"><span class="an-ic">${icon}</span><span class="an-lb">${esc(label)}</span></button>`;

    // The dock: the color you're highlighting with (click it for the others, to rename one, or to add one), Comment, Undo.
    // Same three buttons at all times, so it never changes shape.
    function panel(st, byPara) {
      const L = layout(), host = $(".annot-host", rd);
      R.side = L.side; R.rail = L.rail;
      const inMargin = !!R.focus && marginThreads();
      const mh = $(".mthread-host", rd);
      if (mh) mh.innerHTML = inMargin ? `<section class="mthread" aria-label="Conversation">${thread(st, byPara)}</section>` : "";
      if (R.peek != null && !R.focus && !marginThreads() && links[R.peek]) {
        host.dataset.sig = "";
        host.innerHTML = L.side ? `<aside class="annot side has-thread" style="left:${L.left}px;width:${L.width}px" aria-label="Preview">${peekHtml(links[R.peek])}</aside>` : "";
        return;
      }
      if (R.focus && !inMargin) {
        host.dataset.sig = "";
        host.innerHTML = L.side ? `<aside class="annot side has-thread" style="left:${L.left}px;width:${L.width}px" aria-label="Conversation">${thread(st, byPara)}</aside>` : "";
        return;
      }
      if (host.querySelector(".has-thread")) { host.innerHTML = ""; host.dataset.sig = ""; }
      const mode = L.rail ? "rail" : "dock", cur = colorOf(activeColor());
      const sig = [mode, colors().map((c) => c.key + c.swatch + c.name).join(","), cur.key, R.tool, R.pal, R.adding, R.renaming].join("|");
      if (host.dataset.sig !== sig) {
        // Colors pop out of the dock as bubbles. Hover one for its name; click the name to rename it.
        // New color and rename are small pills in the same row, never a card.
        const n = colors().length;
        const newPill = `<form class="an-b an-newpill" data-newcolor style="--i:0" aria-label="New color">
            <span class="an-choices" role="group" aria-label="Color">${NEW_SWATCHES.map((c) => `<button type="button" data-swatch="${c}" aria-pressed="${R.newSwatch === c}" aria-label="Color ${c}"><i style="background:${c}"></i></button>`).join("")}</span>
            <input name="cname" value="${esc(R.newName)}" placeholder="e.g. Interview prep" aria-label="Color name" maxlength="28" autocomplete="off">
            <button class="an-ok" aria-label="Add"${R.newName.trim() ? "" : " disabled"}>${CHECK_ICON}</button>
          </form>`;
        const pal = R.pal ? `<div class="an-bubbles" role="dialog" aria-label="Highlight colors">
            ${(R.adding ? [] : colors()).map((c, i) => `<div class="an-b" style="--i:${i}">
                ${R.renaming === c.key
                  ? `<form class="an-blabel an-bren" data-renameform="${c.key}"><input name="rname" value="${esc(R.renameVal)}" aria-label="Color name" maxlength="28" autocomplete="off"></form>`
                  : `<button type="button" class="an-blabel" data-rename="${c.key}" aria-label="Rename ${esc(c.name)}">${esc(c.name)}${I.pen}</button>`}
                <button type="button" class="an-bub" data-usecolor="${c.key}" aria-pressed="${c.key === cur.key}" aria-label="${esc(c.name)}" style="--sw:${c.swatch}"></button>
              </div>`).join("")}
            ${R.adding ? newPill : ""}
          </div>` : "";
        const addBtn = item(`data-addcolor aria-pressed="${R.pal && R.adding}"`, `<i class="an-dot an-plus">${PLUS_ICON}</i>`, "New color");
        const tools = `${item(`data-pal${colors().length < 2 ? ' data-solo="1"' : ` aria-expanded="${R.pal}"`} aria-pressed="${R.tool === "hl"}"`, `<i class="an-dot" style="background:${cur.swatch}"></i>`, cur.name)}${addBtn}<span class="an-div" aria-hidden="true"></span>
          ${item(`data-tool="cm" aria-pressed="${R.tool === "cm"}"`, I.bubble, "Comment")}${item("data-undo", UNDO_ICON, "Undo")}`;
        host.innerHTML = mode === "rail"
          ? `<aside class="annot rail${S.railOpen ? " open" : ""}" role="toolbar" aria-label="Annotate">
              <button type="button" class="an-i an-tog" data-railtog aria-expanded="${!!S.railOpen}" aria-label="Expand"><span class="an-ic">${I.chevL}</span><span class="an-lb"></span></button>${tools}${pal}</aside>`
          : `<div class="annot dock" role="toolbar" aria-label="Annotate">${tools}${pal}</div>`;
        host.dataset.sig = sig;
        // on the side dock, the bubbles line up with the color button
        const bub = $(".annot.rail .an-bubbles", host), cb = $("[data-pal]", host);
        if (bub && cb) bub.style.top = `${cb.offsetTop + cb.offsetHeight / 2}px`;
      }
      const u = $("[data-undo]", host);
      if (u) u.disabled = !R.undo.length;
    }

    // Community heat: how strongly readers gravitate to each sentence, in four steps relative to the story's hottest line.
    // Where each conversation sits: on its own sentence when it has one; a comment on the whole paragraph (or the
    // story) sits on the paragraph's most-highlighted sentence, else its first. Every comment and reply in a
    // conversation warms that sentence, so conversations and the heatmap's swells line up.
    // Which sentence a conversation belongs to: its own when it has one; a comment on a whole paragraph (or the
    // story) belongs to that paragraph's most-highlighted sentence, else its first. Replies follow their comment.
    // Pills, heat and threads all use this, so a pill's count is exactly what its conversation shows.
    const cmById = () => new Map(R.comments.map((m) => [m.id, m]));
    const rootOf = (m, byId) => { let r = m; for (let i = 0; r.parent_id && byId.has(r.parent_id) && i < 50; i++) r = byId.get(r.parent_id); return r; };
    function anchorOf(root, st) {
      const text = chapters[root.c]?.paragraphs[root.p];
      if (text == null) return null;
      if (root.start != null) return sentenceAt(text, root.start);
      const best = st.filter((x) => x.c === root.c && x.p === root.p).sort((a, b) => b.n - a.n)[0];
      return best ? sentenceAt(text, best.start) : sentences(text)[0] || null;
    }
    let chipAt = new Map(), talkAt = [];
    function heatOf(st) {
      const items = st.map((x) => ({ c: x.c, p: x.p, start: x.start, end: x.end, score: x.n - (x.mine ? 1 : 0), hl: x.n, cm: 0 }));
      const byId = cmById();
      R.comments.forEach((m) => {
        const root = rootOf(m, byId), at = anchorOf(root, st);
        if (!at) return;
        const [a, b] = at;
        let it = items.find((x) => x.c === root.c && x.p === root.p && x.start === a);
        if (!it) { it = { c: root.c, p: root.p, start: a, end: b, score: 0, hl: 0, cm: 0 }; items.push(it); }
        it.cm++;
        if (!m.mine) it.score += m === root ? 2 : 1;
      });
      // each paragraph's chip goes beside its most-discussed sentence
      talkAt = items.filter((x) => x.cm > 0);
      chipAt = new Map();
      items.filter((x) => x.cm > 0).forEach((x) => { const k = keyOf(x.c, x.p), cur = chipAt.get(k); if (!cur || x.cm > cur.cm) chipAt.set(k, x); });
      const max = Math.max(0, ...items.map((x) => x.score));
      return items.filter((x) => x.score >= 2).map((x) => ({ ...x, level: Math.max(1, Math.ceil((x.score / max) * 4)) }));
    }
    function momentsOf(heat) {
      const siOf = (x) => sentences(chapters[x.c].paragraphs[x.p]).findIndex(([a]) => a === x.start);
      const talk = talkAt.map((x) => ({ ...(heat.find((h) => h.c === x.c && h.p === x.p && h.start === x.start) || x), cm: x.cm, talk: true }));
      const big = heat.filter((x) => x.level >= 3).sort((a, b) => b.score - a.score);
      const out = [];
      for (const x of [...talk, ...big]) {
        const si = siOf(x);
        if (out.some((m) => m.c === x.c && m.p === x.p && m.si === si)) continue;
        out.push({ ...x, si });
      }
      out.sort((a, b) => a.c - b.c || a.p - b.p || a.si - b.si);
      const merged = [];
      for (const m of out) {
        const prev = merged[merged.length - 1];
        if (prev && prev.c === m.c && prev.p === m.p && m.si - prev.sis[prev.sis.length - 1] <= 1) {
          prev.sis.push(m.si); prev.end = m.end;
          prev.hl = Math.max(prev.hl || 0, m.hl || 0); prev.cm = (prev.cm || 0) + (m.cm || 0); prev.talk = prev.talk || m.talk;
        } else merged.push({ ...m, sis: [m.si] });
      }
      out.length = 0; out.push(...merged);
      // "Community highlight": the most interacted moments (highlights, and comments counted double),
      // those within reach of the busiest, at most three
      const act = (m) => (m.hl || 0) + 2 * (m.cm || 0), most = Math.max(0, ...out.map(act));
      out.filter((m) => most > 0 && act(m) >= most * 0.6).sort((a, b) => act(b) - act(a)).slice(0, 3).forEach((m) => { m.community = true; });
      return out;
    }
    // Narrow screens (no margin): what the margin would show sits in a quiet row of chips under its paragraph.
    function inlineRow(c, p, text) {
      const ms = lastMoments.filter((m) => m.c === c && m.p === p), ls = links.filter((x) => x.chapter === c && x.paragraph === p);
      if (!ms.length && !ls.length) return "";
      return `<div class="inl">${ms.map((m) => {
        const cm = m.cm || 0, hl = m.hl || 0;
        const label = [m.community ? "Community highlight" : "", hl ? `${hl} ${hl === 1 ? "highlight" : "highlights"}` : "", cm ? `${cm} ${cm === 1 ? "comment" : "comments"}` : ""].filter(Boolean).join(", ");
        return `<button type="button" class="ichip moment${m.community ? " community" : ""}" data-moment="${c}:${p}:${m.start}:${m.end}" aria-label="${label}">${m.community ? `<span class="ic-badge" aria-hidden="true">${LAUREL}Community highlight${LAUREL}</span>` : ""}${hl ? `<span class="mo-hl">${I.fire}${hl}</span>` : ""}${cm ? `<span class="mo-cm">${I.bubble}${cm}</span>` : ""}</button>`;
      }).join("")}${ls.map((x) => {
        const li = links.indexOf(x), icon = x.kind === "topic" ? I.hash : x.kind === "thread" ? I.bubble : I.book;
        const text = x.kind === "topic" ? x.tag : x.kind === "thread" ? `${x.who} · ${x.title}` : x.title;
        const [sa, sb] = sentenceAt(chapters[c].paragraphs[p], x.start_offset);
        return `<a class="ichip rel${R.peek === li ? " on" : ""}" data-li="${li}" data-at="${c}:${p}:${sa}:${sb}" href="${x.href}">${icon}<span>${esc(text)}</span></a>`;
      }).join("")}</div>`;
    }
    function peekHtml(x) {
      const close = `<button type="button" class="x" data-peekclose aria-label="Close">×</button>`;
      const go = (label) => `<a class="pk-go" href="${x.href}">${label}<span aria-hidden="true">→</span></a>`;
      if (x.kind === "topic") return `<section class="mpeek pk-topic" aria-label="${esc(x.tag)}">${close}
        <ol class="pk-swipe" data-swipe>${x.top.map((r) => `<li><a class="pk-card" href="#/story/${r.id}"><span class="pk-cv ${r.banner ? "has-img" : r.tone}"${r.banner ? ` style="background-image:url('${esc(r.banner)}')"` : ""}></span><span class="pk-t">${esc(r.title)}</span><span class="pk-w"><b>${esc(r.who)}</b>${r.role ? ` · ${esc(r.role)}` : ""}</span></a></li>`).join("")}</ol>
        <div class="pk-foot">${go(`All ${plural(x.n, "story", "stories")}`)}<span class="pk-nav"><button type="button" data-swipe-by="-1" aria-label="Previous">${I.chevL}</button><button type="button" data-swipe-by="1" aria-label="Next">${I.chevR}</button></span></div></section>`;
      if (x.kind === "thread") {
        const row = (m) => `<li class="cm"><span class="av" style="background:hsl(${m.hue} 32% 86%);color:hsl(${m.hue} 35% 26%)" aria-hidden="true">${esc(m.initials)}</span>
          <div class="cmb"><div class="bub"><div class="who"><b>${esc(m.who)}</b>${m.role ? `<span class="role">${esc(m.role)}</span>` : ""}</div><p>${esc(m.body)}</p></div>
          <div class="cm-meta"><span class="when">${m.when}</span>${m.example ? '<span class="example">Example</span>' : ""}</div></div></li>`;
        return `<section class="mpeek pk-thread" aria-label="Conversation">${close}
          <div class="thread"><ol class="cms">${row(x.root).replace("</div></div></li>", `</div>${x.replies.length ? `<ul class="replies">${x.replies.map(row).join("")}</ul>` : ""}</div></li>`)}</ol></div>
          ${go("Open conversation")}</section>`;
      }
      return `<section class="mpeek pk-story" aria-label="${esc(x.title)}">${close}
        <p class="pk-by">${esc(x.who)}${x.whoMore ? ` · ${esc(x.whoMore)}` : ""}</p>
        <blockquote class="pk-q">${x.ctx.map((c) => (c.mark ? `<b>${esc(c.text)}</b>` : esc(c.text))).join(" ")}</blockquote>
        ${go("Read story")}</section>`;
    }
    let lastSt = null, lastByPara = null, lastMoments = [];
    function draw() {
      hovKey = null;
      const st = stats(), popular = popularOf(st), byPara = new Map();
      R.comments.forEach((x) => { const k = keyOf(x.c, x.p); byPara.set(k, [...(byPara.get(k) || []), x]); });
      lastSt = st; lastByPara = byPara;
      syncColorStyles();
      const focus = R.focus;
      const heat = heatOf(st), anyHeat = heat.length > 0, moments = momentsOf(heat);
      lastMoments = moments;
      rd.className = `reader tool-${R.tool}${focus ? " has-focus" : ""}`;
      rd.style.setProperty("--hl-hover", `color-mix(in srgb,${colorOf(activeColor()).swatch} 22%,#fff)`);
      const paras = chapters.map((ch, c) => `<section${hasOpening(chapters) && c === 0 ? ' class="opening"' : ""}>${(chapters.length > 1 || ch.title) && !(hasOpening(chapters) && c === 0) ? `<div class="row"><h2 class="chap">${chapters.length > 1 ? `<em>${secNum(chapters, c)}</em>` : ""}${esc(ch.title)}${chapters.length > 1 ? `<button type="button" class="chap-link" data-copylink="${c}" aria-label="Copy link to this section">${LINK_ICON}<span class="chap-done" aria-hidden="true">Copied</span></button>` : ""}</h2><div class="rail"></div></div>` : ""}
        ${ch.paragraphs.map((text, p) => {
          const k = keyOf(c, p), count = byPara.get(k)?.length || 0, isFocus = focus?.c === c && focus?.p === p;
          // an open connection preview marks the sentence it belongs to, like a conversation does
          const pk = !focus && R.peek != null ? links[R.peek] : null, pkSeg = pk && pk.chapter === c && pk.paragraph === p ? (([a, b]) => ({ start: a, end: b }))(sentenceAt(text, pk.start_offset)) : null;
          const focSeg = focus?.segs?.find((x) => x.c === c && x.p === p) || (isFocus ? spanFor(c, p, focus.span, st) : null) || pkSeg;
          const inner = marked(text, st.filter((x) => x.c === c && x.p === p), heat.filter((x) => x.c === c && x.p === p), myColored(c, p, text.length), [], focSeg);
          return `<div class="row${isFocus ? " focus" : ""}${k === mainKey ? " pullrow" : ""}" id="p-${c}-${p}"><div class="cell"><p data-k="${k}"${k === mainKey ? ' class="pull"' : ""}>${inner}</p>${inlineRow(c, p, text)}</div>
            <div class="rail">${moments.filter((m) => m.c === c && m.p === p).map((m) => {
              const cm = m.cm || 0, hl = m.hl || 0;
              const label = [m.community ? "Community highlight" : "", hl ? `${hl} ${hl === 1 ? "highlight" : "highlights"}` : "", cm ? `${cm} ${cm === 1 ? "comment" : "comments"}` : ""].filter(Boolean).join(", ");
              return `<button class="mbub moment${m.community ? " community" : ""}" data-moment="${c}:${p}:${m.start}:${m.end}" aria-label="${label}">${m.community ? `<span class="mo-badge" aria-hidden="true">${LAUREL}<b>Community highlight</b>${LAUREL}</span>` : ""}${hl ? `<span class="mo-hl">${I.fire}${hl}</span>` : ""}${cm ? `<span class="mo-cm">${I.bubble}${cm}</span>` : ""}</button>`;
            }).join("")}${links.filter((x) => x.chapter === c && x.paragraph === p).map((x) => {
              const li = links.indexOf(x), [a, b] = sentenceAt(text, x.start_offset), at = `data-at="${c}:${p}:${a}:${b}" data-li="${li}"${R.peek === li ? ' aria-expanded="true"' : ""}`;
              if (x.kind === "topic") return `<a class="rel rel-topic${R.peek === li ? " on" : ""}" ${at} href="${x.href}">${I.hash}<span class="rel-t">${esc(x.tag)}</span><span class="rel-n">${plural(x.n, "story", "stories")}</span></a>`;
              if (x.kind === "thread") return `<a class="rel rel-thread${R.peek === li ? " on" : ""}" ${at} href="${x.href}"><span class="rel-q">${esc(x.body)}</span><span class="rel-s">${I.bubble}<span class="rel-who">${esc(x.who)}</span><span class="rel-on">${esc(x.title)}</span></span></a>`;
              return `<a class="rel rel-story${R.peek === li ? " on" : ""}" ${at} href="${x.href}"><span class="rel-q">${esc(x.quote)}</span><span class="rel-s">${I.book}<span class="rel-on">${esc(x.title)}</span></span></a>`;
            }).join("")}</div></div>`;
        }).join("")}</section>`).join("");
      const top3 = [...st].filter((x) => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3);
      const kinds = countKinds(R.comments.filter((x) => !x.parent_id));
      const [mc, mp] = mainKey ? mainKey.split(":").map(Number) : [0, 0];
      const wname = by.primary;
      const keepHost = $(".annot-host", rd);
      rd.innerHTML = `
        <div class="rtext"><svg class="heatfield" aria-hidden="true"></svg><div class="mthread-host"></div><div class="mpeek-host">${R.peek != null && links[R.peek] && marginThreads() ? peekHtml(links[R.peek]) : ""}</div><span class="hf-read" aria-hidden="true"></span><span class="hf-pos" aria-hidden="true"></span>${paras}</div>
        <div class="annot-host"></div>
        <div class="sheet-host"></div>
        <div class="endmark" aria-hidden="true"><span></span></div>
        <section class="endsec writerblock" aria-label="About the writer">
          ${personAv(wname, "wav", false, by.photo)}
          <div><p class="wname">${writerHref ? `<a href="${writerHref}">${esc(wname)}</a>` : esc(wname)}${by.example ? '<span class="example">Example</span>' : ""}</p>
            ${by.secondary ? `<p class="wdesc">${esc(by.secondary)}</p>` : ""}${s.author_bio ? `<p class="wbio">${esc(s.author_bio)}</p>` : ""}
            <div class="wact"><button class="btn sm" data-respond="${mc}:${mp}">${canNote ? "This shaped my thinking" : "Respond to this story"}</button><a class="link" href="#/write?from=${s.id}">Tell your version</a></div>
            ${more.length ? `<p class="wmore">More: ${more.slice(0, 2).map((m) => `<a href="#/story/${m.id}">${esc(m.title)}</a>`).join(" · ")}</p>` : ""}</div>
        </section>
        <section class="endsec" aria-labelledby="noticed-h"><h2 id="noticed-h">What readers noticed</h2>
          ${top3.length === 0 ? '<p class="note">Nothing yet.</p>' : `<ol class="tophl">${top3.map((h) => `<li><a href="#" data-goto="${h.c}:${h.p}:${h.start}:${h.end}">${esc(chapters[h.c].paragraphs[h.p].slice(h.start, h.end))}</a><span class="cnt">${countLine(h.n, h.mine)}</span></li>`).join("")}</ol>`}
          ${kinds.total >= 5 ? `<p class="kinds">Readers responded with ${kindSummary(kinds)}.</p>` : ""}</section>
        ${related.length ? `<section class="endsec related" id="related" aria-labelledby="related-h"><h2 id="related-h">Others who faced this moment</h2><ul class="rellist">${related.map((r, i) => `<li${i >= 3 ? " data-more-hidden" : ""}><a href="#/story/${r.id}"><span class="t">${esc(r.title)}</span><span class="who">${esc(r.who)}</span><span class="q">${esc(r.quote)}</span></a></li>`).join("")}</ul>${related.length > 3 ? `<button class="link" data-allrel>See all ${related.length} stories</button>` : ""}</section>` : ""}`;
      $$(".rellist [data-more-hidden]", rd).forEach((el) => { el.style.display = "none"; });
      if (keepHost) $(".annot-host", rd).replaceWith(keepHost);
      // Show/hide highlights lives in the byline row, so it can appear without moving the story.
      panel(st, byPara);
      // Narrow screens: the thread opens in a bottom sheet instead of the side panel.
      if (!focus && R.peek != null && !R.side && !marginThreads() && links[R.peek]) $(".sheet-host", rd).innerHTML = `<div class="scrim" data-peekclose></div><div class="sheet" role="dialog" aria-modal="false" aria-label="Preview"><div class="grab" data-peekclose><span></span></div><div class="sheet-body">${peekHtml(links[R.peek])}</div></div>`;
      if (focus && !R.side && !marginThreads()) $(".sheet-host", rd).innerHTML = `<div class="scrim" data-close></div><div class="sheet" role="dialog" aria-modal="false" aria-label="Conversation"><div class="grab" data-close><span></span></div><div class="sheet-body">${thread(st, byPara)}</div></div>`;
      document.body.classList.toggle("annot-dock", !R.rail);
      drawStoc();
      paintHeat();
    }
    cleanups.push(() => document.body.classList.remove("annot-dock"));

    // The heatmap is a waveform in the margin beside the text, not marks on it: every line readers gravitated to
    // adds weight that falls off smoothly over the lines around it, and the rail swells and narrows with it,
    // on a hairline that runs the length of the story. The text itself stays untouched.
    // erf, for a line's contribution: a flat step (the line box) blurred by a Gaussian, so neighbouring lines merge seamlessly
    const erf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
    function paintHeat() {
      const sv = $(".heatfield", rd), box = $(".rtext", rd);
      if (!sv || !box) return;
      const spans = $$(".rtext .heat", rd), ps = $$(".rtext p[data-k]", rd);
      if (!spans.length || !ps.length) { sv.style.display = "none"; railAt = null; $$(".hf-pos, .hf-read", rd).forEach((x) => { x.style.cssText = "opacity:0"; }); placeRail(); placeThread(); tieNear(); return; }
      const bx = box.getBoundingClientRect(), col = ps[0].getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(ps[0]).lineHeight) || 30;
      // a short quiet lead-in above the first paragraph, so a hot opening grows out of the resting line instead of starting at full width
      const LEAD = Math.round(lh * 2);
      const y0 = col.top - bx.top - LEAD, y1 = ps[ps.length - 1].getBoundingClientRect().bottom - bx.top, H = Math.ceil(y1 - y0);
      const STEP = 3, N = Math.ceil(H / STEP) + 1, field = new Float64Array(N);
      const k = 1 / (lh * 0.9 * Math.SQRT2);
      for (const el of spans) {
        const w = Number(el.className.match(/\bh([1-4])\b/)?.[1] || 1);
        for (const r of el.getClientRects()) {
          const mid = r.top + r.height / 2 - bx.top - y0, a = mid - lh / 2, b = mid + lh / 2, amt = w * Math.min(1, r.width / col.width);
          const i0 = Math.max(0, Math.floor((a - lh * 3) / STEP)), i1 = Math.min(N - 1, Math.ceil((b + lh * 3) / STEP));
          for (let i = i0; i <= i1; i++) { const y = i * STEP; field[i] += amt * 0.5 * (erf((y - a) * k) - erf((y - b) * k)); }
        }
      }
      const max = Math.max(...field) || 1;
      // the rail sits just right of the text, before the comment counts (and inside the screen edge on phones)
      const W = 16, C = W / 2, HALF = 7, gap = Math.max(C + 2, Math.min(24, document.documentElement.clientWidth - col.right - C - 4));
      // width tapers smoothly to nothing (no cut-off), so the tips are fine points
      const hw = (i) => { const v = Math.max(0, field[i] / max - 0.02) / 0.98; return HALF * Math.pow(v * v * (3 - 2 * v), 0.7); };
      const pts = Array.from({ length: N }, (_, i) => [hw(i), Math.min(H, i * STEP)]);
      // Catmull-Rom through the samples, as cubic Béziers: one smooth edge, mirrored for the other side
      const edge = (sgn, list) => list.map(([x, y], n) => {
        if (n === 0) return "";
        const p0 = list[Math.max(0, n - 2)], p1 = list[n - 1], p3 = list[Math.min(list.length - 1, n + 1)];
        const c1x = C + sgn * (p1[0] + (x - p0[0]) / 6), c1y = p1[1] + (y - p0[1]) / 6;
        const c2x = C + sgn * (x - (p3[0] - p1[0]) / 6), c2y = y - (p3[1] - p1[1]) / 6;
        return `C${c1x.toFixed(2)} ${c1y.toFixed(1)} ${c2x.toFixed(2)} ${c2y.toFixed(1)} ${(C + sgn * x).toFixed(2)} ${y.toFixed(1)}`;
      }).join("");
      const down = edge(-1, pts), up = edge(1, [...pts].reverse());
      sv.style.display = "";
      sv.setAttribute("viewBox", `0 0 ${W} ${H}`);
      Object.assign(sv.style, { left: `${col.right - bx.left + gap - C}px`, top: `${y0}px`, width: `${W}px`, height: `${H}px` });
      sv.style.maskImage = sv.style.webkitMaskImage = `linear-gradient(to bottom, transparent, #000 ${Math.round(LEAD * 0.7)}px)`;
      railAt = { x: col.right - bx.left + gap, y0, H };
      trackScroll();
      sv.innerHTML = `<rect class="hf-line" x="${C - 0.5}" y="0" width="1" height="${H}"/><path class="hf-wave" d="M${C} 0${down}L${C + pts[N - 1][0]} ${pts[N - 1][1]}${up}Z"/>`;
      placeRail();
    }
    // Everything in the margin centres on its sentence (a moment's pill beside its swell, a connection beside its line),
    // then items that would touch nudge apart, in reading order.
    function placeRail() {
      const items = $$(".rtext .rail .moment, .rtext .rail .rel", rd);
      items.forEach((b) => b.style.transform = "");
      items.forEach((b) => {
        const spec = (b.dataset.moment || b.dataset.at).split(":").map(Number), at = { c: spec[0], p: spec[1], start: spec[2] };
        const me = spec[3], para = $(`#p-${at.c}-${at.p} p[data-k]`, rd);
        const sis = sentences(chapters[at.c].paragraphs[at.p]).map(([a], i) => (a >= at.start && a < me ? i : -1)).filter((i) => i >= 0);
        const rects = sis.flatMap((si) => $$(`.s[data-si="${si}"]`, para).flatMap((el) => [...el.getClientRects()]));
        if (!rects.length) return;
        const mid = (Math.min(...rects.map((r) => r.top)) + Math.max(...rects.map((r) => r.bottom))) / 2, r = b.getBoundingClientRect();
        b.style.transform = `translateY(${Math.round(mid - (r.top + r.height / 2))}px)`;
      });
      queueMicrotask(placeThread);
      let lastBottom = columnBottom() + 10;
      items.map((b) => [b, b.getBoundingClientRect()]).sort((x, y) => x[1].top - y[1].top).forEach(([b, r]) => {
        const badge = b.querySelector(".mo-badge")?.offsetHeight || 0, push = lastBottom + 4 + (badge ? badge + 4 : 0) - r.top;
        if (push > 0) { b.style.transform = `translateY(${(parseFloat(b.style.transform.slice(11)) || 0) + push}px)`; lastBottom = r.bottom + push; } else lastBottom = r.bottom;
      });
    }
    function placeThread() {
      const t = $(".mthread", rd), box = $(".rtext", rd);
      $$(".rtext .rail .under-thread", rd).forEach((b) => b.classList.remove("under-thread"));
      $$(".rtext .rail .moment.on", rd).forEach((b) => b.classList.remove("on"));
      if (!t || !box || !R.focus) { placePeek(); return; }
      const bx = box.getBoundingClientRect(), f = R.focus, span = f.span || spanFor(f.c, f.p, null);
      const pills = $$(".rtext .rail .moment", rd), mine = pills.find((b) => { const [c, p, a] = b.dataset.moment.split(":").map(Number); return c === f.c && p === f.p && span && a === span.start; })
        || pills.find((b) => b.dataset.moment.startsWith(`${f.c}:${f.p}:`));
      const para = $(`#p-${f.c}-${f.p} p[data-k]`, rd), pr = para?.getBoundingClientRect();
      const anchor = mine ? mine.getBoundingClientRect() : null;
      const x = anchor ? anchor.left : (pr ? pr.right + 56 : bx.right + 56);
      const top = anchor ? anchor.bottom + 8 : ($(".rtext .foc", rd)?.getBoundingClientRect().top ?? pr?.top ?? bx.top);
      const width = Math.max(240, Math.min(340, innerWidth - x - (R.rail ? 84 : 40)));
      Object.assign(t.style, { left: `${x - bx.left}px`, top: `${top - bx.top}px`, width: `${width}px` });
      if (mine) mine.classList.add("on");
      const tr = t.getBoundingClientRect();
      $$(".rtext .rail .moment, .rtext .rail .rel", rd).forEach((b) => { if (b === mine) return; const r = b.getBoundingClientRect(); if (r.bottom > tr.top - 6 && r.top < tr.bottom + 6) b.classList.add("under-thread"); });
      placePeek();
    }
    function placePeek() {
      const pk = $(".mpeek", rd), box = $(".rtext", rd), rel = R.peek != null ? $(`.rtext .rail .rel[data-li="${R.peek}"]`, rd) : null;
      if (!pk || !box || !rel) return;
      const bx = box.getBoundingClientRect(), r = rel.getBoundingClientRect();
      const width = Math.max(224, Math.min(R.peek != null && links[R.peek]?.kind === "topic" ? 384 : 320, innerWidth - r.left - (R.rail ? 100 : 40)));
      Object.assign(pk.style, { left: `${r.left - bx.left}px`, top: `${r.bottom + 8 - bx.top}px`, width: `${width}px` });
      const pr = pk.getBoundingClientRect();
      $$(".rtext .rail .moment, .rtext .rail .rel", rd).forEach((b) => { if (b === rel) return; const q = b.getBoundingClientRect(); if (q.bottom > pr.top - 6 && q.top < pr.bottom + 6) b.classList.add("under-thread"); });
    }
    // Where you are: a small dot rides the rail at the reading line (40% down the screen), and the hairline above it
    // darkens a little to show how far you've read.
    let railAt = null;
    function trackScroll() {
      const box = $(".rtext", rd), dot = $(".hf-pos", rd), line = $(".hf-read", rd);
      if (!railAt || !box || !dot) return;
      const y = Math.max(0, Math.min(railAt.H, innerHeight * 0.4 - box.getBoundingClientRect().top - railAt.y0));
      const on = y > 0 && y < railAt.H;
      dot.style.cssText = `left:${railAt.x}px;top:${railAt.y0 + y}px;opacity:${on ? 1 : 0}`;
      line.style.cssText = `left:${railAt.x}px;top:${railAt.y0}px;height:${y}px`;
      tieNear();
    }
    // As a discussed passage (or one with a connection) passes the reading line, a faint dotted underline ties it to
    // its item in the margin (or its chip under the paragraph), which gets the same underline.
    let tied = "";
    function tieNear() {
      const readY = innerHeight * 0.4, quiet = R.focus || R.peek != null;
      let best = null;
      if (!quiet) $$(".rtext [data-moment], .rtext .rel[data-at]", rd).forEach((el) => {
        if (!el.offsetParent || (el.dataset.moment && !el.querySelector(".mo-cm"))) return;
        const [c, p, a, b] = (el.dataset.moment || el.dataset.at).split(":").map(Number), para = $(`#p-${c}-${p} p[data-k]`, rd), text = chapters[c]?.paragraphs[p];
        if (!para || text == null) return;
        const sis = sentences(text).map(([x], i) => (x >= a && x < b ? i : -1)).filter((i) => i >= 0);
        const spans = sis.flatMap((si) => $$(`.s[data-si="${si}"]`, para)), rects = spans.flatMap((x) => [...x.getClientRects()]);
        if (!rects.length) return;
        const top = Math.min(...rects.map((r) => r.top)), bot = Math.max(...rects.map((r) => r.bottom));
        if (readY < top - 24 || readY > bot + 24) return;
        const d = Math.abs((top + bot) / 2 - readY);
        if (!best || d < best.d) best = { d, el, spans, key: `${c}:${p}:${sis.join(",")}` };
      });
      const key = best ? best.key + (best.el.dataset.moment || best.el.dataset.at) : "";
      if (key === tied && (!best || best.el.classList.contains("tie"))) return; // a redraw drops the classes
      tied = key;
      const keep = new Set(best ? [...best.spans, best.el] : []);
      // the old one fades out the way the new one fades in
      $$(".rtext .tie", rd).forEach((x) => { if (keep.has(x)) return; x.classList.remove("tie"); x.classList.add("untie"); setTimeout(() => x.classList.remove("untie"), 500); });
      keep.forEach((x) => { x.classList.remove("untie"); x.classList.add("tie"); });
    }
    { let raf = 0; listen(window, "scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(trackScroll); }, { passive: true }); }
    { let raf = 0; const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paintHeat); }); ro.observe(rd); cleanups.push(() => ro.disconnect()); }
    document.fonts?.ready.then(() => paintHeat());

    // --- picking: click a sentence (or tap it), or drag across words
    const paraOf = (n) => (n ? (n.nodeType === 1 ? n : n.parentElement)?.closest("[data-k]") : null);
    const offsetIn = (p, node, off) => { const r = document.createRange(); r.setStart(p, 0); r.setEnd(node, off); return r.toString().length; };
    function caretOffset(x, y, p) {
      let node = null, off = 0;
      const cp = document.caretPositionFromPoint?.(x, y);
      if (cp) { node = cp.offsetNode; off = cp.offset; } else { const r = document.caretRangeFromPoint?.(x, y); if (r) { node = r.startContainer; off = r.startOffset; } }
      if (!node || !p.contains(node)) return null;
      return offsetIn(p, node, off);
    }
    const sentenceAt = (text, pos) => sentences(text).find(([a, b]) => pos >= a && pos <= b) || [0, text.length];

    function pickSelection() {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const r = sel.getRangeAt(0), all = $$(".rtext p[data-k]", rd);
      let pa = paraOf(r.startContainer), pb = paraOf(r.endContainer);
      if (!pa) pa = all.find((x) => r.intersectsNode(x)) || null;
      if (!pb) pb = [...all].reverse().find((x) => r.intersectsNode(x)) || null;
      if (!pa || !pb) return;
      const ia = all.indexOf(pa), ib = all.indexOf(pb), segs = [];
      for (let i = ia; i <= ib; i++) {
        const el = all[i], [c, p] = el.dataset.k.split(":").map(Number), text = chapters[c].paragraphs[p];
        const s0 = i === ia && paraOf(r.startContainer) === el ? offsetIn(el, r.startContainer, r.startOffset) : 0;
        const e0 = i === ib && paraOf(r.endContainer) === el ? offsetIn(el, r.endContainer, r.endOffset) : text.length;
        const w = snapWords(text, s0, Math.min(e0, text.length));
        if (w.end - w.start >= 2) segs.push({ c, p, ...w });
      }
      if (!segs.length) return;
      R.justSelected = true; setTimeout(() => { R.justSelected = false; }, 0);
      sel.removeAllRanges();
      if (R.tool === "cm") { R.tool = "hl"; threadOn(segs, "comment"); return; }
      highlight(segs, true);
      draw();
    }
    const hover = matchMedia("(hover: none)");
    let tipEl = null;
    const dropTip = () => { tipEl?.remove(); tipEl = null; };

    // Clicking anywhere outside an open thread closes it. That click only closes: it doesn't also highlight a sentence.
    let dismissing = false;
    listen(document, "pointerdown", (e) => {
      if ((!R.focus && R.peek == null) || e.button > 0) return;
      if (e.target.closest(".mthread, .mpeek, .thread, .sheet, .annot, [data-moment], [data-open], .rel, .ctoc, .proto-flag")) return;
      dismissing = true;
      R.focus = null; R.peek = null; draw();
    }, true);
    // the closing click ends when the button comes up (its click, if the browser still sends one, is swallowed first)
    listen(document, "pointerup", () => { if (dismissing) setTimeout(() => { dismissing = false; }, 0); }, true);
    listen(document, "click", (e) => { if (dismissing) { dismissing = false; e.stopPropagation(); e.preventDefault(); window.getSelection()?.removeAllRanges(); } }, true);
    rd.addEventListener("mouseup", (e) => { if (!dismissing && !hover.matches && e.target.closest(".rtext")) pickSelection(); });
    rd.addEventListener("mousemove", (e) => {
      const el = e.target.closest(".rtext [data-n]");
      if (!el || hover.matches) { dropTip(); return; }
      if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "hltip"; tipEl.setAttribute("role", "tooltip"); rd.appendChild(tipEl); }
      tipEl.style.left = `${e.clientX}px`; tipEl.style.top = `${e.clientY - 14}px`; tipEl.textContent = countLine(Number(el.dataset.n), el.dataset.mine === "1");
    });
    rd.addEventListener("mouseleave", () => { dropTip(); setHover(null); });
    let hovKey = null;
    function setHover(sp) {
      const k = sp ? `${sp.closest("p").dataset.k}|${sp.dataset.si}` : null;
      if (R.freshKey && k !== R.freshKey) { R.freshKey = null; rd.classList.remove("fresh"); }
      if (k === hovKey) return;
      $$(".rtext .hov", rd).forEach((x) => x.classList.remove("hov"));
      hovKey = k;
      if (sp) $$(`.s[data-si="${sp.dataset.si}"]`, sp.closest("p")).forEach((x) => x.classList.add("hov"));
    }
    rd.addEventListener("mouseover", (e) => { if (!hover.matches) setHover(e.target.closest?.(".rtext .s") || null); });
    rd.addEventListener("mousedown", (e) => { if (e.target.closest(".annot") && !e.target.closest("input, textarea")) e.preventDefault(); });
    rd.addEventListener("input", (e) => {
      const t = e.target;
      if (t.name === "body") { R.draft.body = t.value; const b = t.form.querySelector(".compose-go"); if (b) b.disabled = !t.value.trim(); t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight, 160)}px`; }
      else if (t.name === "note") R.draft.note = t.value;
      else if (t.name === "q") R.draft.q = t.value;
      else if (t.name === "rname") R.renameVal = t.value;
      else if (t.name === "cname") { R.newName = t.value; const b = t.form.querySelector(".btn, .an-ok"); if (b) b.disabled = !t.value.trim(); }
    });
    rd.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.matches("[data-newcolor]")) {
        const name = R.newName.trim();
        if (!name) return;
        const color = { key: `c${Date.now().toString(36)}`, name, swatch: R.newSwatch };
        S.palette = [...(S.palette || []), color]; S.activeColor = color.key; save();
        R.adding = false; R.newName = ""; R.pal = false; R.tool = "hl";
        draw(); return;
      }
      if (f.matches("[data-renameform]")) {
        const name = R.renameVal.trim();
        if (name) { S.renames = { ...(S.renames || {}), [f.dataset.renameform]: name }; save(); }
        R.renaming = null; draw(); return;
      }
      const { c, p } = R.focus;
      if (f.matches("[data-post]")) {
        const body = R.draft.body.trim();
        if (!body) return;
        const st = stats(), span = spanFor(c, p, R.focus.span, st), segs = R.focus.segs || [{ c, p, ...span }];
        const reply = R.draft.replyTo;
        S.comments.push({ id: newId("c"), story_id: s.id, parent_id: reply || null, body, created_at: new Date().toISOString(), chapter: c, paragraph: p,
          start_offset: reply ? null : span.start, end_offset: reply ? null : span.end, quote: reply ? null : segText(segs), kind: null });
        save();
        R.comments = commentsOf(s); R.draft = { ...R.draft, body: "", kind: null, replyTo: null };
        draw();
      } else if (f.matches("[data-note]")) {
        const st = stats(), span = spanFor(c, p, R.focus.span, st), segs = R.focus.segs || [{ c, p, ...span }];
        S.notes.push({ id: newId("n"), story_id: s.id, chapter: c, paragraph: p, body: `"${segText(segs)}"\n\n${R.draft.note}`, question: R.draft.q || null, created_at: new Date().toISOString() });
        save(); R.draft.sent = true; draw();
      }
    });
    rd.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target.matches(".compose textarea")) { e.preventDefault(); e.target.form.requestSubmit(); }
    });
    rd.addEventListener("click", (e) => {
      const t = e.target;
      const cl = t.closest("[data-copylink]");
      if (cl) {
        copyText(sectionUrl(Number(cl.dataset.copylink))).then(() => {
          cl.classList.add("copied"); cl.setAttribute("aria-label", "Copied");
          setTimeout(() => { cl.classList.remove("copied"); cl.setAttribute("aria-label", "Copy link to this section"); }, 1600);
        });
        return;
      }
      if (t.closest("[data-pal]")) {
        if (colors().length < 2) { if (R.tool !== "hl") { R.tool = "hl"; draw(); } return; }
        R.pal = !R.pal; R.adding = false; R.renaming = null; R.tool = "hl"; panel(lastSt, lastByPara); return;
      }
      const use = t.closest("[data-usecolor]");
      if (use) { S.activeColor = use.dataset.usecolor; save(); R.pal = false; R.tool = "hl"; draw(); return; }
      const ren = t.closest("[data-rename]");
      if (ren) { R.renaming = ren.dataset.rename; R.renameVal = colorOf(R.renaming).name; R.adding = false; panel(lastSt, lastByPara); const i = $(".an-renrow input", rd); i?.focus(); i?.select(); return; }
      if (t.closest("[data-tool]")) { R.tool = R.tool === "cm" ? "hl" : "cm"; R.pal = false; draw(); return; }
      if (t.closest("[data-undo]")) { undo(); return; }
      const tog = t.closest("[data-railtog]");
      if (tog) { S.railOpen = !S.railOpen; save(); tog.closest(".annot").classList.toggle("open", S.railOpen); tog.setAttribute("aria-expanded", String(S.railOpen)); return; }
      if (t.closest("[data-addcolor]")) {
        const used = new Set(colors().map((x) => x.swatch));
        if (R.pal && R.adding) { R.pal = false; R.adding = false; panel(lastSt, lastByPara); return; } // the + again closes it
        R.pal = true; R.renaming = null; R.tool = "hl";
        R.adding = true; R.newName = ""; R.newSwatch = NEW_SWATCHES.find((c) => !used.has(c)) || NEW_SWATCHES[0];
        draw(); $("[data-newcolor] input", rd)?.focus({ preventScroll: true }); return;
      }
      const swc = t.closest("[data-swatch]");
      if (swc) { R.newSwatch = swc.dataset.swatch; $$("[data-swatch]", rd).forEach((b) => b.setAttribute("aria-pressed", String(b === swc))); return; }
      if (t.closest("[data-canceladd]")) { R.adding = false; draw(); return; }
      if (t.closest("[data-close]")) { R.focus = null; draw(); return; }
      if (t.closest("[data-peekclose]")) { R.peek = null; draw(); return; }
      const sb = t.closest("[data-swipe-by]");
      if (sb) { const row = sb.closest(".mpeek")?.querySelector("[data-swipe]"), card = row?.querySelector("li"); if (row && card) row.scrollBy({ left: Number(sb.dataset.swipeBy) * (card.offsetWidth + (parseFloat(getComputedStyle(row).columnGap) || 0)), behavior: "smooth" }); return; }
      const rl = t.closest(".rel[data-li]");
      if (rl && !(e.metaKey || e.ctrlKey || e.shiftKey)) { e.preventDefault(); e.stopPropagation(); const i = Number(rl.dataset.li); R.peek = R.peek === i ? null : i; R.focus = null; draw(); return; }
      const mo = t.closest("[data-moment]");
      if (mo) { e.stopPropagation(); const [c, p, a, b] = mo.dataset.moment.split(":").map(Number); openThread(c, p, { start: a, end: b }); return; }
      const open = t.closest("[data-open]");
      if (open) { e.stopPropagation(); const [c, p] = open.dataset.open.split(":").map(Number), at = chipAt.get(open.dataset.open); openThread(c, p, at ? { start: at.start, end: at.end } : null); R.focus.whole = true; draw(); return; }
      if (t.closest("[data-legend]")) { S.legend = true; save(); draw(); return; }
      if (t.closest("[data-allrel]")) { $$(".rellist [data-more-hidden]", rd).forEach((el) => { el.style.display = ""; }); t.remove(); return; }
      if (t.closest("[data-torelated]")) { e.preventDefault(); R.focus = null; draw(); $("#related", rd)?.scrollIntoView({ behavior: "smooth" }); return; }
      const gt = t.closest("[data-goto]");
      if (gt) { e.preventDefault(); const [c, p, a, b] = gt.dataset.goto.split(":").map(Number); goTo(c, p, { start: a, end: b }); return; }
      const resp = t.closest("[data-respond]");
      if (resp) { const [c, p] = resp.dataset.respond.split(":").map(Number); goTo(c, p, null, canNote ? "note" : "comment"); return; }
      const thl = t.closest("[data-thl]");
      if (thl) { const { c, p } = R.focus, span = spanFor(c, p, R.focus.span); highlight(R.focus.segs || [{ c, p, ...span }], thl.dataset.thl === "1"); draw(); return; }
      const kb = t.closest("[data-kind]");
      if (kb) { R.draft.kind = R.draft.kind === kb.dataset.kind ? null : kb.dataset.kind; $$("[data-kind]", rd).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === R.draft.kind))); return; }
      const rp = t.closest("[data-reply]");
      if (rp) { R.draft.replyTo = rp.dataset.reply || null; draw(); $(".thread textarea[name=body]", app)?.focus({ preventScroll: true }); return; }
      if (t.closest("[data-noteopen]")) { R.draft.noteOpen = !R.draft.noteOpen; draw(); return; }
      const para = t.closest(".rtext p[data-k]");
      if (para) onParaClick(e, para);
    });

    // Highlighter: a click highlights the sentence in the dock's color; a click on your highlight takes that sentence out.
    // With Comment on, a click opens a thread on the sentence (or on your whole highlight, if it's in one).
    function onParaClick(e, el) {
      if (R.justSelected) { R.justSelected = false; return; }
      if (e.target.closest(".ibub")) return;
      if (window.getSelection()?.toString()) return;
      const [c, p] = el.dataset.k.split(":").map(Number), text = chapters[c].paragraphs[p];
      const pos = caretOffset(e.clientX, e.clientY, el);
      if (pos == null) return;
      const own = mergeRuns(myRuns(R.hl, c, p, text.length), text).find((r) => pos >= r.start && pos <= r.end);
      const [a, b] = sentenceAt(text, pos);
      if (R.tool === "cm") { R.tool = "hl"; threadOn(own ? chainAt(c, p, own) : [{ c, p, start: a, end: b }], "comment"); return; }
      if (own) unhighlight(c, p, a, b); else highlight([{ c, p, start: a, end: b }], true);
      draw();
      // the sentence you just clicked shows its new state, not the hover hint, until the pointer moves on
      const sp = e.target.closest?.(".s");
      R.freshKey = sp ? `${el.dataset.k}|${sp.dataset.si}` : null;
      if (R.freshKey) rd.classList.add("fresh");
    }

    listen(window, "keydown", (e) => {
      const typing = e.target.closest?.("input, textarea, [contenteditable]");
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !typing) { e.preventDefault(); undo(); return; }
      if (e.key !== "Escape") return;
      if (R.renaming) { R.renaming = null; panel(lastSt, lastByPara); }
      else if (R.adding) { R.adding = false; panel(lastSt, lastByPara); }
      else if (R.pal) { R.pal = false; panel(lastSt, lastByPara); }
      else if (R.peek != null) { R.peek = null; draw(); }
      else if (R.focus) { R.focus = null; draw(); }
      else if (R.tool === "cm") { R.tool = "hl"; draw(); }
    });
    rd.addEventListener("focusout", (e) => { const f = e.target.closest?.("[data-renameform]"); if (f && R.renaming) f.requestSubmit(); });
    // the color list closes when you click anywhere else
    listen(document, "mousedown", (e) => { if (R.pal && !e.target.closest(".annot")) { R.pal = false; R.adding = false; R.renaming = null; panel(lastSt, lastByPara); } });
    listen(window, "scroll", dropTip, { passive: true });
    let resizeT = 0;
    listen(window, "resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => panel(lastSt, lastByPara), 80); });
    const mq = matchMedia("(min-width: 1100px)"), onWide = () => { R.wide = mq.matches; draw(); };
    listen(mq, "change", onWide);
    // Touch screens: a long-press selection is highlighted once it settles.
    let selT = 0;
    listen(document, "selectionchange", () => { if (!hover.matches) return; clearTimeout(selT); selT = setTimeout(pickSelection, 450); });

    draw();
    if (query.thread) {
      const root = R.comments.find((m) => m.id === query.thread), at = root && anchorOf(root, stats());
      if (at) { openThread(root.c, root.p, { start: at[0], end: at[1] }); R.focus.lead = root.id; draw(); }
    }
    if (R.focus) setTimeout(() => document.getElementById(`p-${R.focus.c}-${R.focus.p}`)?.scrollIntoView({ block: "center" }), 0);
    if (query.at && !R.focus) {
      const [c, p, a] = query.at.split(":").map(Number), text = chapters[c]?.paragraphs[p];
      if (text != null) setTimeout(() => {
        const si = sentences(text).findIndex(([x, y]) => a >= x && a < y), els = $$(`#p-${c}-${p} p[data-k] .s[data-si="${si}"]`, rd);
        els[0]?.scrollIntoView({ block: "center" });
        els.forEach((el) => el.classList.add("landed"));
      }, 0);
    }
    // arriving from a section link: go to that section and mark its heading for a moment
    const sec = Number(query.section) - 1;
    if (!R.focus && chapters[sec]) setTimeout(() => {
      const el = $$(".rtext section", rd)[sec];
      el?.scrollIntoView({ block: "start" });
      el?.querySelector(".chap")?.classList.add("landed");
    }, 0);
  }

  // Save, and put the story in your collections (src/components/collections/SaveMenu.tsx)
  function SaveMenu(box, storyId) {
    let open = false, naming = false;
    function draw() {
      const saved = S.saved.includes(storyId);
      box.innerHTML = `<button class="btn line sm${saved ? " on" : ""}" aria-pressed="${saved}" aria-expanded="${open}" aria-haspopup="dialog" data-save>${I.bookmark(saved)} ${saved ? "Saved" : "Save"}</button>
        ${open ? `<div class="savem-pop" role="dialog" aria-label="Save to a collection">
          <p class="savem-lbl">${I.stack} Add to a collection</p>
          ${S.collections.length ? `<ul class="savem-list">${S.collections.map((c) => `<li><label><input type="checkbox" data-pick="${c.id}"${c.entries.some((e) => e.id === storyId) ? " checked" : ""}><span class="savem-t">${esc(c.title)}</span><span class="savem-vis" aria-label="${c.published ? "Public" : "Private"}">${c.published ? I.globe : I.lock}</span></label></li>`).join("")}</ul>` : ""}
          ${naming ? `<form class="savem-new"><input name="t" placeholder="e.g. Before my first job" aria-label="Collection name" maxlength="120"><button class="btn sm">Create</button></form>` : '<button class="savem-add" data-new>+ New collection</button>'}
          <div class="savem-ft"><button class="savem-rm" data-unsave>Unsave</button></div></div>` : ""}`;
      if (naming) $(".savem-new input", box)?.focus();
    }
    box.addEventListener("click", (e) => {
      const t = e.target;
      if (t.closest("[data-save]")) { if (!S.saved.includes(storyId)) { S.saved.unshift(storyId); save(); open = true; } else open = !open; draw(); }
      else if (t.closest("[data-new]")) { naming = true; draw(); }
      else if (t.closest("[data-unsave]")) { S.saved = S.saved.filter((x) => x !== storyId); save(); open = false; draw(); }
    });
    box.addEventListener("change", (e) => {
      const id = e.target.dataset.pick, c = S.collections.find((x) => x.id === id);
      if (!c) return;
      c.entries = e.target.checked ? [...c.entries, { id: storyId, why: "" }] : c.entries.filter((x) => x.id !== storyId);
      save();
    });
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      const t = e.target.t.value.trim();
      if (!t) return;
      S.collections.unshift({ id: newId("col"), title: t, note: "", published: false, created_at: new Date().toISOString(), entries: [{ id: storyId, why: "" }] });
      save(); naming = false; draw();
    });
    listen(document, "mousedown", (e) => { if (open && !box.contains(e.target)) { open = false; naming = false; draw(); } });
    listen(document, "keydown", (e) => { if (open && e.key === "Escape") { open = false; draw(); } });
    draw();
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Write (src/app/write/TellFlow.tsx, Composer.tsx). Polish here is a stand-in: simple local rules, not Claude.
  const STARTER = "Something that shaped your path.";
  const VIS = [["description", "Description only", "Readers see your description, not your name."], ["named", "Named", "Readers see your name and description."], ["anonymous", "Anonymous", "Only the story is shown."]];
  const LOOKS = [["classic", "Classic", "Numbered chapters, like a book."], ["journal", "Journal", "Loose and personal, like notes to yourself."], ["spotlight", "Spotlight", "Your opening lines in large type."], ["timeline", "Timeline", "Each chapter a step along a line."]];
  const ACCENTS = [["gold", "Gold", "#c9a227"], ["sage", "Sage", "#4f8052"], ["sky", "Sky", "#3b6fa8"], ["rose", "Rose", "#b4536a"]];
  const EXAMPLE_TELLING = "so um this was the spring of my second year in the PhD it was March no actually it was April because the review had already happened and I remember sitting in the lab at like eleven at night and I was looking at this plot that just would not you know would not do what it was supposed to do and I had been telling myself for months that it was the data it was the data and honestly it wasn't the data it was that I didn't care about the question anymore I cared about the people in the lab I cared about teaching but the question itself I just I didn't care so I went to my advisor and I was so scared I thought she'd be disappointed and she kind of just leaned back and said you know you're allowed to want a different life and I think I think that sentence is the reason I'm doing what I do now I left with a masters that summer and I started teaching chemistry at a high school and um it's two years later now and I still use the lab stuff every single week just with fifteen year olds instead of a mass spec";
  const FILLER = /(^|[\s,])(?:u+m+|u+h+|erm|hmm+|you know|i mean|sort of like|kind of like)(?=[\s,.!?]|$),?/gi;
  function tidySpoken(x) {
    let t = ` ${x} `.replace(FILLER, "$1").replace(/\b(\w+)(\s+\1\b)+/gi, "$1").replace(/\s+,/g, ",").replace(/,{2,}/g, ",");
    t = t.replace(/\s+/g, " ").trim().replace(/^[,\s]+/, "");
    if (!t) return "";
    t = t[0].toUpperCase() + t.slice(1);
    return /[.!?]["')\]]*$/.test(t) ? t : `${t}.`;
  }
  function splitSentences(text) {
    const out = [];
    for (const para of text.split(/\n\s*\n/)) {
      for (const raw of para.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || []) {
        const w = raw.trim().split(" ").filter(Boolean);
        if (!w.length) continue;
        if (w.length <= 25) { out.push(w.join(" ")); continue; }
        // Dictation often has no punctuation: cut long runs where a new clause starts, else every ~18 words.
        let cur = [];
        w.forEach((word, i) => { cur.push(word); const nxt = w[i + 1]; if (cur.length >= 12 && nxt && (/^(so|and|but|then|because|honestly)$/i.test(nxt) || cur.length >= 22)) { out.push(cur.join(" ")); cur = []; } });
        if (cur.length) out.push(cur.join(" "));
      }
    }
    return out;
  }
  const bodyToChapters = (body) => {
    const chapters = [];
    let cur = null;
    for (const block of body.split(/\n\s*\n/)) {
      const t = block.trim();
      if (!t) continue;
      const lines = t.split("\n");
      if (/^#{1,3}\s/.test(lines[0])) { cur = { title: lines[0].replace(/^#{1,3}\s+/, "").trim(), paragraphs: [] }; chapters.push(cur); const rest = lines.slice(1).join(" ").trim(); if (rest) cur.paragraphs.push(rest); continue; }
      if (!cur) { cur = { title: "", paragraphs: [] }; chapters.push(cur); }
      cur.paragraphs.push(t.replace(/\s*\n\s*/g, " "));
    }
    return chapters;
  };
  const chaptersToBody = (ch) => ch.map((c) => [c.title ? `## ${c.title}` : null, ...c.paragraphs].filter(Boolean).join("\n\n")).join("\n\n");
  // Stand-in for the AI shaping step: tidy spoken words, group sentences into paragraphs, suggest sections and a title.
  function shapeLocally(text, spoken, mode) {
    const typedParas = text.split(/\n\s*\n/).map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
    if (mode === "asis") return { title: "", chapters: [{ title: "", paragraphs: typedParas }], note: "Kept as written. Add sections with a line that starts with ## if you want them." };
    let paras;
    if (!spoken && typedParas.length > 1) paras = typedParas;
    else {
      const sents = splitSentences(text).map((x) => (spoken ? tidySpoken(x) : x.trim())).filter(Boolean);
      paras = [];
      for (let i = 0; i < sents.length; i += 3) paras.push(sents.slice(i, i + 3).join(" "));
    }
    const k = paras.length >= 9 ? 4 : paras.length >= 6 ? 3 : paras.length >= 3 ? 2 : 1;
    const NAMES = { 1: [""], 2: ["Where it started", "Where it led"], 3: ["Where it started", "The turn", "Where it led"], 4: ["Where it started", "The hard part", "The turn", "Looking back"] }[k];
    const size = Math.ceil(paras.length / k), chapters = [];
    for (let i = 0; i < k; i++) { const ps = paras.slice(i * size, (i + 1) * size); if (ps.length) chapters.push({ title: NAMES[i], paragraphs: ps }); }
    // A title from the opening words, never ending on a word like "in" or "the".
    const opening = (paras[0] || "").replace(/^(so|and|well|okay|ok)\b[,\s]*/i, "").split(/[.!?]/)[0].split(/\s+/).slice(0, 9);
    while (opening.length > 3 && /^(in|of|the|a|an|and|to|at|for|my|was|it|that|on|with|but)$/i.test(opening[opening.length - 1])) opening.pop();
    const first = opening.join(" ");
    const title = first ? first[0].toUpperCase() + first.slice(1).replace(/[,;:]$/, "") : "";
    return { title, chapters, note: spoken ? "Filler removed. Sections and title suggested." : "Sections and title suggested." };
  }
  const freshDraft = (from = null) => ({ mode: "choose", from, takes: "", spoken: false, title: "", dek: "", body: "", tags: [], look: "classic", accent: "gold", banner: "", vis: "description", note: "", before: null, editing: null });

  function Write(q) {
    // ?edit=<id>: one of your own stories. ?from=<id>: your version of a moment from someone else's story.
    if (q.edit) {
      const m = S.stories.find((x) => x.id === q.edit);
      if (m && S.draft?.editing !== m.id) S.draft = { ...freshDraft(), mode: "edit", editing: m.id, title: m.title, dek: m.dek, body: chaptersToBody(m.chapters), tags: [...m.tags], look: m.look || "classic", accent: m.accent || "gold", banner: m.banner || "", vis: m.visibility };
    } else if (!S.draft || S.draft.editing || (q.from && S.draft.from !== q.from && S.draft.mode === "choose")) S.draft = freshDraft(q.from || null);
    const D = S.draft;
    const fromStory = D.from ? storyById(D.from) : null;
    const fromQ = fromStory && highlightText(fromStory) ? `<div class="fromq"><p class="note">Your version of a moment from <b>${esc(fromStory.title)}</b></p><p class="ctxq">${esc(highlightText(fromStory))}</p></div>` : "";
    const persist = () => save();

    function draw() {
      if (D.mode === "choose") {
        app.innerHTML = `<main class="wide tellpage"><div class="startpick"><h1>How do you want to start?</h1>${fromQ}
          <div class="startpick-cards">
            <button type="button" class="startcard tell" data-mode="tell"><span class="startcard-ic">${I.mic}</span><b>Talk it through</b></button>
            <button type="button" class="startcard write" data-mode="edit"><span class="startcard-ic">${I.pen}</span><b>Write it yourself</b></button>
          </div></div></main>`;
      } else if (D.mode === "tell") drawComposer();
      else drawStudio();
    }

    // --- composer: one box, typed or spoken (browser speech recognition where available)
    let rec = null, listening = false;
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    function drawComposer() {
      const total = wordCount(D.takes);
      app.innerHTML = `<main class="wide tellpage"><div class="tell composer">
        ${backButton("data-back", "Back", "c-back")}
        <header class="c-head"><h1>${STARTER}</h1></header>${fromQ}
        <div class="c-box${listening ? " live" : ""}"><div class="c-body"><textarea class="c-text" rows="8" placeholder="Talk or type" aria-label="Story">${esc(D.takes)}</textarea></div>
          <div class="c-bar">${Speech ? `<button type="button" class="c-mic${listening ? " on" : ""}" aria-pressed="${listening}" data-mic aria-label="${listening ? "Pause" : "Talk"}">${I.mic}</button>` : ""}
            <span class="c-state">${listening ? '<i class="c-dot"></i>Listening' : D.spoken ? "Paused" : ""}</span><span class="c-fill"></span>
            <span class="c-count">${total ? `${total.toLocaleString()} ${total === 1 ? "word" : "words"}` : ""}</span>
            ${D.spoken || !total ? `<button class="btn" data-shape="shape"${total ? "" : " disabled"}>Turn into a story</button>` : `<button class="c-ghost" data-shape="asis">Keep as written</button><button class="btn" data-shape="organize">Help me organize</button>`}</div></div>
        <p class="err c-err" hidden></p>
        ${!D.takes ? '<button type="button" class="c-ghost c-example" data-example>Load example</button>' : ""}</div></main>`;
      const ta = $(".c-text", app), fit = () => { ta.style.height = "auto"; ta.style.height = `${ta.scrollHeight}px`; };
      fit();
      ta.addEventListener("input", () => {
        const had = !!D.takes.trim();
        D.takes = ta.value; persist(); fit();
        const n = wordCount(D.takes);
        $(".c-count", app).textContent = n ? `${n.toLocaleString()} ${n === 1 ? "word" : "words"}` : "";
        if (had !== !!D.takes.trim()) { draw(); const t = $(".c-text", app); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
      });
    }
    function listen_() {
      rec = new Speech(); rec.continuous = true; rec.interimResults = true;
      rec.onresult = (e) => {
        let done = "";
        for (let k = e.resultIndex; k < e.results.length; k++) if (e.results[k].isFinal) done += e.results[k][0].transcript;
        if (done.trim()) { D.takes = (D.takes ? D.takes.replace(/\s*$/, " ") : "") + done.trim(); D.spoken = true; persist(); const t = $(".c-text", app); if (t) t.value = D.takes; }
      };
      rec.onerror = (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { listening = false; const er = $(".c-err", app); er.hidden = false; er.textContent = "The browser blocked the microphone. Allow it for this page, or type instead."; } };
      rec.onend = () => { if (listening) { try { rec.start(); return; } catch { /* fall through */ } } listening = false; draw(); };
      rec.start(); listening = true; draw();
    }
    cleanups.push(() => { listening = false; rec?.stop(); });

    // --- studio: editor (plain text) on the left, the story in its look on the right
    let view = "edit";
    function previewHtml() {
      const ch = bodyToChapters(D.body).filter((c) => c.paragraphs.length);
      return `<article class="lv look-${D.look} accent-${D.accent}">${D.banner ? `<figure class="sbanner"><img src="${D.banner}" alt=""></figure>` : ""}<h1 class="st">${esc(D.title || "Untitled")}</h1>${D.dek ? `<p class="dek">${esc(D.dek)}</p>` : ""}
        <div class="lv-body">${ch.map((c, i) => `<section>${ch.length > 1 ? `<h2 class="chap"><em>${ROM[i] || i + 1}</em>${esc(c.title)}</h2>` : ""}${c.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</section>`).join("")}</div></article>`;
    }
    function setBanner(file) {
      if (!file) return;
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const w = Math.min(1600, img.naturalWidth), h = Math.round(img.naturalHeight * (w / img.naturalWidth));
        const cv = Object.assign(document.createElement("canvas"), { width: w, height: h });
        cv.getContext("2d").drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        D.banner = cv.toDataURL("image/jpeg", 0.82); persist(); draw();
      };
      img.src = url;
    }
    function drawStudio() {
      const words = wordCount(D.body.replace(/^#{1,3}\s.*$/gm, ""));
      const custom = D.tags.filter((t) => !THEMES.includes(t)), p = S.profile;
      const mini = (k) => {
        const desc = p.description || "Description";
        const primary = k === "anonymous" ? "Anonymous writer" : k === "named" ? p.name || "Name" : desc;
        const secondary = k === "anonymous" ? null : k === "named" ? desc : p.affiliation || null;
        return `<span class="mini-by" aria-hidden="true"><i class="${k === "anonymous" ? "anon" : ""}">${k === "named" ? esc((p.name || "Y").trim()[0]?.toUpperCase()) : ""}</i><span><em>${esc(primary)}</em>${secondary ? `<span>${esc(secondary)}</span>` : ""}</span></span>`;
      };
      app.innerHTML = `<main class="wide tellpage"><div class="tell review studio">
        <div class="studio-top">
          ${D.editing ? backLink(`#/story/${D.editing}`, "Story") : `<button type="button" class="link" data-over>← Start over</button>${words ? '<span class="saved-note">Saved</span>' : ""}`}
          <div class="viewtabs" role="tablist" aria-label="Edit or preview"><button type="button" role="tab" aria-selected="${view === "edit"}" data-view="edit">Edit</button><button type="button" role="tab" aria-selected="${view === "preview"}" data-view="preview">Preview</button></div>
          <button type="button" class="tool-btn" data-polish${words < 15 ? " disabled" : ""}>${I.spark} Polish</button>
          <button type="button" class="btn" data-pub>${D.editing ? "Save changes…" : "Publish…"}</button>
        </div>
        ${D.note ? `<div class="polished" role="status"><span>${esc(D.note)}</span>${D.before ? '<button type="button" class="link" data-undo>Undo polish</button>' : ""}</div>` : ""}
        <p class="err studio-err" hidden></p>
        <div class="studio-cols" data-view="${view}">
          <div class="studio-edit">${fromQ}
            ${!D.body && !D.editing ? '<button type="button" class="link quiet" data-example>Load example</button>' : ""}
            <textarea class="doc-title" aria-label="Title" rows="1" placeholder="Title" name="title">${esc(D.title)}</textarea>
            <textarea class="doc-dek" aria-label="Subtitle" rows="1" placeholder="Subtitle" name="dek">${esc(D.dek)}</textarea>
            <textarea class="proto-body" aria-label="Story" name="body" placeholder="Story">${esc(D.body)}</textarea>
            <p class="proto-hint">Blank line: new paragraph. <code>## </code>: new section.</p>
          </div>
          <div class="studio-prev" aria-label="Preview">
            <div class="prev-hd">
              <span class="prev-looks" role="radiogroup" aria-label="Look">${LOOKS.map(([k, n, b]) => `<button type="button" role="radio" aria-checked="${D.look === k}" data-look="${k}">${n}</button>`).join("")}</span>
              ${D.banner ? `<button type="button" class="prev-banner on" data-banner-off>Banner<span aria-hidden="true">×</span></button>` : `<label class="prev-banner">Banner<input type="file" accept="image/*" data-banner hidden></label>`}
              <span class="prev-sw" role="radiogroup" aria-label="Accent color">${ACCENTS.map(([k, n, c]) => `<button type="button" role="radio" aria-checked="${D.accent === k}" aria-label="${n}" data-accent="${k}"><i style="background:${c}"></i></button>`).join("")}</span></div>
            <div class="prev-paper">${previewHtml()}</div>
          </div>
        </div>
        <dialog class="pubdlg"><form method="dialog">
          <h2>${D.editing ? "Save changes" : "Publish"}</h2>
          <div class="fld"><span>Themes <small>(up to 3)</small></span>
            <div class="chips">${[...THEMES, ...custom].map((t) => `<button type="button" aria-pressed="${D.tags.includes(t)}" data-tag="${esc(t)}">${esc(t)}</button>`).join("")}</div>
            <div class="addtag"><input name="newtag" maxlength="24" aria-label="Add a theme" placeholder="Add a theme"${D.tags.length >= 3 ? " disabled" : ""}></div></div>
          <div class="fld"><span>Byline</span><div class="viscards" role="radiogroup" aria-label="Byline">${VIS.map(([k, l, h]) => `<button type="button" role="radio" aria-checked="${D.vis === k}" data-vis="${k}"><b>${l}</b>${mini(k)}</button>`).join("")}</div></div>
          <p class="err" hidden></p>
          <div class="wbar"><button type="button" class="link" data-keep>Keep editing</button><button type="button" class="btn" data-publish>${D.editing ? "Save changes" : "Publish"}</button></div>
        </form></dialog>
      </div></main>`;
      $$(".doc-title, .doc-dek, .proto-body", app).forEach((ta) => { ta.style.height = "auto"; ta.style.height = `${Math.max(ta.scrollHeight, ta.classList.contains("proto-body") ? 360 : 0)}px`; });
      const dlg = $(".pubdlg", app);
      dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
      if (reopenDialog) { reopenDialog = false; dlg.showModal(); }
    }
    let reopenDialog = false;
    const showErr = (sel, msg) => { const el = $(sel, app); if (el) { el.hidden = !msg; el.textContent = msg; } };

    app.addEventListener("input", onInput);
    app.addEventListener("change", (e) => { if (e.target.matches?.("[data-banner]")) setBanner(e.target.files?.[0]); });
    cleanups.push(() => app.removeEventListener("input", onInput));
    function onInput(e) {
      const t = e.target;
      if (!["title", "dek", "body"].includes(t.name) || D.mode !== "edit") return;
      D[t.name] = t.name === "body" ? t.value : t.value.replace(/\n/g, " ");
      t.style.height = "auto"; t.style.height = `${Math.max(t.scrollHeight, t.name === "body" ? 360 : 0)}px`;
      $(".prev-paper", app).innerHTML = previewHtml();
      const words = wordCount(D.body.replace(/^#{1,3}\s.*$/gm, "")), pb = $("[data-polish]", app);
      pb.disabled = words < 15;
      const sn = $(".saved-note", app); if (sn) sn.textContent = words ? "Draft saved on this device" : "New story";
      persist();
    }
    app.addEventListener("keydown", onKey);
    cleanups.push(() => app.removeEventListener("keydown", onKey));
    function onKey(e) {
      if (e.target.name !== "newtag" || e.key !== "Enter") return;
      e.preventDefault();
      const t = e.target.value.replace(/\s+/g, " ").trim().slice(0, 24);
      if (t && !D.tags.some((x) => x.toLowerCase() === t.toLowerCase()) && D.tags.length < 3) D.tags.push(t);
      persist(); reopenDialog = true; draw(); $(".pubdlg [name=newtag]", app)?.focus();
    }
    app.addEventListener("click", onClick);
    cleanups.push(() => app.removeEventListener("click", onClick));
    function onClick(e) {
      const t = e.target;
      const m = t.closest("[data-mode]");
      if (m) { D.mode = m.dataset.mode; persist(); draw(); return; }
      if (t.closest("[data-back]")) { listening = false; rec?.stop(); D.mode = "choose"; persist(); draw(); return; }
      if (t.closest("[data-mic]")) { if (listening) { listening = false; rec?.stop(); } else listen_(); return; }
      if (t.closest("[data-example]")) {
        if (D.mode === "tell") { D.takes = EXAMPLE_TELLING; D.spoken = true; } else { D.body = EXAMPLE_TELLING; D.spoken = true; }
        persist(); draw(); return;
      }
      const sh = t.closest("[data-shape]");
      if (sh) {
        if (listening) { listening = false; rec?.stop(); }
        const n = wordCount(D.takes);
        if (n < 15) { showErr(".c-err", "Say or type a little more first: a few sentences is enough."); return; }
        sh.disabled = true; sh.textContent = "Shaping…";
        setTimeout(() => {
          const r = shapeLocally(D.takes, D.spoken, sh.dataset.shape);
          Object.assign(D, { mode: "edit", title: r.title, body: chaptersToBody(r.chapters), note: r.note, before: null, takes: "" });
          persist(); draw(); window.scrollTo(0, 0);
        }, 700);
        return;
      }
      if (t.closest("[data-over]")) {
        if (D.body.trim() && !confirm("Start over? This draft will be cleared.")) return;
        S.draft = freshDraft(D.from); save(); route(); return;
      }
      if (t.closest("[data-banner-off]")) { D.banner = ""; persist(); draw(); return; }
      const v = t.closest("[data-view]");
      if (v) { view = v.dataset.view; draw(); return; }
      const lk = t.closest("[data-look]");
      if (lk) { D.look = lk.dataset.look; persist(); $$("[data-look]", app).forEach((b) => b.setAttribute("aria-checked", String(b === lk))); $(".prev-paper", app).innerHTML = previewHtml(); return; }
      const ac = t.closest("[data-accent]");
      if (ac) { D.accent = ac.dataset.accent; persist(); $$("[data-accent]", app).forEach((b) => b.setAttribute("aria-checked", String(b === ac))); $(".prev-paper", app).innerHTML = previewHtml(); return; }
      const pol = t.closest("[data-polish]");
      if (pol) {
        const text = bodyToChapters(D.body).flatMap((c) => c.paragraphs).join("\n\n");
        if (wordCount(text) < 15) return;
        pol.disabled = true; pol.innerHTML = `${I.spark} Polishing…`;
        setTimeout(() => {
          const r = shapeLocally(text, D.spoken, "organize");
          D.before = { title: D.title, body: D.body };
          D.title = D.title.trim() || r.title; D.body = chaptersToBody(r.chapters); D.note = r.note;
          persist(); draw(); window.scrollTo(0, 0);
        }, 700);
        return;
      }
      if (t.closest("[data-undo]")) { Object.assign(D, D.before, { before: null, note: "" }); persist(); draw(); return; }
      if (t.closest("[data-pub]")) { showErr(".pubdlg .err", ""); $(".pubdlg", app).showModal(); return; }
      if (t.closest("[data-keep]")) { $(".pubdlg", app).close(); return; }
      const tg = t.closest("[data-tag]");
      if (tg) {
        const x = tg.dataset.tag;
        D.tags = D.tags.includes(x) ? D.tags.filter((y) => y !== x) : D.tags.length < 3 ? [...D.tags, x] : D.tags;
        persist(); reopenDialog = true; draw(); return;
      }
      const vs = t.closest("[data-vis]");
      if (vs) { D.vis = vs.dataset.vis; persist(); $$("[data-vis]", app).forEach((b) => b.setAttribute("aria-checked", String(b === vs))); return; }
      if (t.closest("[data-publish]")) publish();
    }
    function publish() {
      const chapters = bodyToChapters(D.body).filter((c) => c.paragraphs.length);
      if (!D.title.trim()) { showErr(".pubdlg .err", "Give it a title first."); return; }
      if (!chapters.length) { showErr(".pubdlg .err", "Write the story first."); return; }
      const fields = { title: D.title.trim(), dek: D.dek.trim(), tags: D.tags, chapters, visibility: D.vis, look: D.look, accent: D.accent, banner: D.banner || null };
      let id = D.editing;
      if (id) { const m = S.stories.find((x) => x.id === id); Object.assign(m, fields); }
      else {
        id = newId("story");
        // The writer's line: the first paragraph, so the story has a pull quote and shows on the anthology like the seed ones.
        S.stories.push({ id, ...fields, highlight: { chapter: 0, paragraph: 0 }, moment: D.from ? storyById(D.from)?.moment || null : null, linked_story_id: D.from, created_at: new Date().toISOString() });
      }
      S.draft = null; save();
      go(`#/story/${id}`);
    }
    draw();
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Your stories (src/app/me/ProfileView.tsx)
  function Me({ tab = "published", q: qParam = "", tag = "" }) {
    const q = qParam.trim().toLowerCase(), p = S.profile, act = activity();
    const published = S.stories.map(feedOf).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const saved = S.saved.map(storyById).filter(Boolean);
    const groups = [];
    for (const s of allStories()) {
      const lines = mergeByPara(S.hl.filter((h) => h.story_id === s.id)).map((h) => ({ text: s.chapters[h.c]?.paragraphs[h.p]?.slice(h.start ?? 0, h.end ?? undefined) || "", c: h.c, p: h.p, color: colorOf(h.color) })).filter((l) => l.text);
      const comments = S.comments.filter((c) => c.story_id === s.id).map((c) => ({ body: c.body, kind: c.kind, reply: !!c.parent_id, quote: c.quote || "", c: c.chapter, p: c.paragraph, at: c.created_at }));
      if (lines.length || comments.length) groups.push({ story: s, lines, comments });
    }
    const match = (s) => (!q || `${s.title} ${s.dek} ${(s.tags || []).join(" ")}`.toLowerCase().includes(q)) && (!tag || (s.tags || []).includes(tag));
    const pubShown = published.filter(match), savedShown = saved.filter(match), hlShown = groups.filter((g) => match(g.story));
    const pool = tab === "published" ? published : tab === "saved" ? saved : groups.map((g) => g.story);
    const themes = [...new Set(pool.flatMap((s) => s.tags || []))].sort();
    const mine = collections().filter((c) => c.mine);
    const name = p.name || p.description || "You", sub = [p.name ? p.description : null, p.affiliation].filter(Boolean).join(" · ");
    const totalWords = published.reduce((n, s) => n + wordsIn(s.chapters), 0);
    const reached = published.reduce((n, s) => n + (act.get(s.id)?.highlights || 0) + (act.get(s.id)?.comments || 0), 0);
    const since = published.length ? fmtDate(published[published.length - 1].created_at, true) : null;
    const link = (o) => href("/me", { tab: (o.tab ?? tab) === "published" ? "" : o.tab ?? tab, q: o.q ?? qParam, tag: "tag" in o ? o.tag : tag });
    const VIS_LABEL = { anonymous: "Anonymous", named: "Named", description: "Description only" };
    const KIND = { same: "Same here", question: "Question", different: "A different view" };
    const hlCount = groups.reduce((n, g) => n + g.lines.length + g.comments.length, 0);
    let body = "";
    if (tab === "published") body = published.length === 0 ? '<p class="note">Nothing yet. <a href="#/write">Write a story</a></p>'
      : `<ol class="idx">${pubShown.map((s) => `<li><a href="#/story/${s.id}" class="idx-row"><span class="idx-date">${fmtDate(s.created_at)}</span><span class="idx-main"><span class="idx-t">${esc(s.title)}</span>${s.dek ? `<span class="idx-d">${esc(s.dek)}</span>` : ""}
          <span class="idx-meta"><span class="vis vis-${s.visibility}">${VIS_LABEL[s.visibility]}</span>${s.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</span></span>
          <span class="idx-nums"><span>${readMinutes(s)} min read</span><span>${plural(act.get(s.id)?.highlights || 0, "highlight")}</span><span>${plural(act.get(s.id)?.comments || 0, "comment")}</span></span></a></li>`).join("")}</ol>`;
    else if (tab === "collections") {
      const shown = mine.filter((c) => !q || `${c.title} ${c.note}`.toLowerCase().includes(q));
      body = `        <div class="mycolls"><a href="#" class="ccard newc" data-newcoll><span class="newc-plus" aria-hidden="true">+</span><span class="ct">New collection</span></a>
          ${shown.map((c) => `<div class="ccard stack mine">${I.ribbon}<a href="#/collections/${c.id}" class="mine-open"><span class="ck">${I.stack}${plural(c.count, "story", "stories")}</span><span class="ct">${esc(c.title)}</span>${c.note ? `<span class="cn">${esc(c.note)}</span>` : ""}</a>
            <span class="mine-ft">${ptog(c)}<a href="#/collections/${c.id}" class="link">Edit</a></span></div>`).join("")}</div>`;
    } else if (tab === "saved") body = saved.length === 0 ? '<p class="note">Nothing saved yet.</p>'
      : `<ol class="idx">${savedShown.map((s) => `<li><a href="#/story/${s.id}" class="idx-row"><span class="idx-date">${fmtDate(s.created_at)}</span><span class="idx-main"><span class="idx-t">${esc(s.title)}</span>${s.dek ? `<span class="idx-d">${esc(s.dek)}</span>` : ""}<span class="idx-meta"><span class="vis">${esc(byline(s).primary)}</span>${s.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</span></span></a></li>`).join("")}</ol>`;
    else body = groups.length === 0 ? '<p class="note">Nothing yet.</p>'
      : hlShown.map(({ story, lines, comments }) => `<div class="entry myhl"><a href="#/story/${story.id}" class="t">${esc(story.title)}</a><div class="byline">${esc(byline(story).primary)}</div>
          ${lines.map((l) => `<a href="#/story/${story.id}?open=${l.c}:${l.p}" class="myq" style="border-left-color:${l.color.swatch}">${esc(l.text)}</a>`).join("")}
          ${comments.map((m) => `<a href="#/story/${story.id}${m.c == null ? "" : `?open=${m.c}:${m.p}`}" class="mycm">${m.quote ? `<span class="mycm-q">${esc(m.quote)}</span>` : ""}<span class="mycm-b">${esc(m.body)}</span><span class="mycm-m">${I.comment}${m.reply ? "Reply" : (m.kind && KIND[m.kind]) || "Comment"} · ${fmtDate(m.at)}</span></a>`).join("")}</div>`).join("");

    app.innerHTML = `<main class="wide mepage">
      <header class="masthead"><span class="mh-av" aria-hidden="true">${esc(name.trim()[0]?.toUpperCase())}</span>
        <div class="mh-who"><h1>${esc(name)}</h1>${sub ? `<p class="mh-sub">${esc(sub)}</p>` : ""}${p.bio ? `<p class="mh-bio">${esc(p.bio)}</p>` : ""}
          <p class="mh-stats"><span><b>${published.length}</b> ${published.length === 1 ? "story" : "stories"}</span><span><b>${totalWords.toLocaleString()}</b> words</span><span><b>${reached}</b> reader responses</span>${since ? `<span>Writing since ${since}</span>` : ""}</p></div>
        <div class="mh-act"><a href="#/write" class="btn">${I.pen} Write a story</a><button type="button" class="btn line" data-editprofile>Edit profile</button></div></header>
      <div class="idx-bar"><nav class="ptabs" aria-label="Profile">
          <a href="${link({ tab: "published", tag: undefined })}"${tab === "published" ? ' aria-current="page"' : ""}>Stories <span class="count">${published.length}</span></a>
          <a href="${link({ tab: "collections", tag: undefined })}"${tab === "collections" ? ' aria-current="page"' : ""}>Collections <span class="count">${mine.length}</span></a>
          <a href="${link({ tab: "saved", tag: undefined })}"${tab === "saved" ? ' aria-current="page"' : ""}>Saved <span class="count">${saved.length}</span></a>
          <a href="${link({ tab: "highlights", tag: undefined })}"${tab === "highlights" ? ' aria-current="page"' : ""}>Highlights &amp; comments <span class="count">${hlCount}</span></a></nav>
        <form class="idx-search" role="search">${I.search.replace("<svg", '<svg width="16" height="16"')}<input name="q" value="${esc(qParam)}" placeholder="Search" aria-label="Search"></form></div>
      ${themes.length && tab !== "collections" ? `<div class="idx-tags" aria-label="Filter by theme"><a href="${link({ tag: undefined })}"${!tag ? ' aria-current="true"' : ""}>All</a>${themes.map((t) => `<a href="${link({ tag: t })}"${tag === t ? ' aria-current="true"' : ""}>${esc(t)}</a>`).join("")}</div>` : ""}
      ${(q || tag) && tab !== "collections" ? `<p class="idx-note">Showing ${tab === "published" ? pubShown.length : tab === "saved" ? savedShown.length : hlShown.length} matching${q ? ` “${esc(qParam)}”` : ""}${tag ? ` in ${esc(tag)}` : ""}. <a href="${link({ q: "", tag: undefined })}">Clear</a></p>` : ""}
      ${body}</main>`;
    $(".idx-search", app).addEventListener("submit", (e) => { e.preventDefault(); go(link({ q: e.target.q.value.trim() })); });
    app.querySelector("[data-editprofile]").addEventListener("click", editProfile);
    app.addEventListener("click", onClick);
    cleanups.push(() => app.removeEventListener("click", onClick));
    function onClick(e) {
      if (togglePublic(e)) return;
      if (e.target.closest("[data-newcoll]")) { e.preventDefault(); newCollection(); }
    }
  }
  // Your highlights in one paragraph, merged into runs.
  function mergeByPara(list) {
    const by = new Map();
    list.forEach((h) => { const k = `${keyOf(h.c, h.p)}|${h.color || "gold"}`; by.set(k, [...(by.get(k) || []), h]); });
    return [...by.values()].flatMap((l) => mergeRuns(l.map((h) => ({ start: h.start ?? 0, end: h.end ?? 1e9 })), "").map((r) => ({ c: l[0].c, p: l[0].p, start: r.start, end: r.end === 1e9 ? null : r.end, color: l[0].color || "gold" })))
      .sort((a, b) => a.c - b.c || a.p - b.p || (a.start ?? 0) - (b.start ?? 0));
  }
  // Private / Public switch for one of your collections (src/components/collections/PublicToggle.tsx)
  const ptog = (c) => `<span class="ptog-wrap"><span class="ptog" role="radiogroup" aria-label="Who can see this collection" data-coll="${c.id}" data-empty="${c.count === 0}"><button role="radio" aria-checked="${!c.published}" data-on="0">${I.lock} Private</button><button role="radio" aria-checked="${c.published}" data-on="1">${I.globe} Public</button></span><small class="ptog-err" hidden>Add a story first.</small></span>`;
  function togglePublic(e) {
    const b = e.target.closest(".ptog [data-on]");
    if (!b) return false;
    e.preventDefault();
    const box = b.closest(".ptog"), on = b.dataset.on === "1", raw = S.collections.find((x) => x.id === box.dataset.coll);
    if (on && box.dataset.empty === "true") { box.parentElement.querySelector(".ptog-err").hidden = false; return true; }
    raw.published = on; save();
    $$("[data-on]", box).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    return true;
  }
  function newCollection() {
    const t = prompt("Collection name");
    if (!t?.trim()) return;
    const id = newId("col");
    S.collections.unshift({ id, title: t.trim().slice(0, 120), note: "", published: false, created_at: new Date().toISOString(), entries: [] });
    save(); go(`#/collections/${id}`);
  }

  function editProfile() {
    const p = S.profile, d = document.createElement("dialog");
    d.className = "pubdlg";
    d.innerHTML = `<form method="dialog"><h2>Profile</h2>
      <label class="fld"><span>Name</span><input name="name" value="${esc(p.name)}"></label>
      <label class="fld"><span>Description</span><input name="description" value="${esc(p.description)}" placeholder="e.g. Second-year PhD student"></label>
      <label class="fld"><span>Affiliation</span><input name="affiliation" value="${esc(p.affiliation)}"></label>
      <label class="fld"><span>Bio</span><textarea name="bio" rows="3">${esc(p.bio)}</textarea></label>
      <div class="wbar"><button type="button" class="link" data-cancel>Cancel</button><button class="btn">Save</button></div></form>`;
    document.body.appendChild(d);
    d.addEventListener("close", () => d.remove());
    $("[data-cancel]", d).addEventListener("click", () => d.close());
    $("form", d).addEventListener("submit", (e) => {
      const f = e.target;
      S.profile = { name: f.name.value.trim(), description: f.description.value.trim(), affiliation: f.affiliation.value.trim(), bio: f.bio.value.trim() };
      save(); route();
    });
    d.showModal();
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Collections (src/app/collections/page.tsx, src/components/collections/Collections.tsx)
  function CollectionsIndex() {
    const list = forExplore(collections()), passage = anthology(1)[0];
    app.innerHTML = `<main class="feed cindex-ed">
      <header class="feed-intro"><h1 class="ed-h1">Collections</h1>
        <div class="ed-actions"><button type="button" class="btn sm" data-newcoll>New collection</button></div></header>
      <ol class="ed-index">${list.map((c, i) => { const season = seasonLabel(c); return `<li><a href="#/collections/${c.id}" class="ed-entry"><span class="cnum" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
        <span class="ed-entry-main"><span class="kicker">${season ? `${esc(season)} · ` : ""}${plural(c.count, "story", "stories")}${c.example ? '<span class="example">Example</span>' : ""}</span><span class="post-t">${esc(c.title)}</span>${c.note ? `<span class="post-d">${esc(c.note)}</span>` : ""}<span class="post-meta">Picked by ${esc(c.curator)}</span></span></a></li>`; }).join("")}</ol>
      ${list.length === 0 ? '<p class="note">No collections yet.</p>' : ""}
      ${passage ? `<a href="#/collections/passages" class="ed-close"><span class="kicker">Most highlighted</span><blockquote class="post-q">${esc(passage.text)}</blockquote><span class="post-meta">${plural(passage.n, "reader")} highlighted this · ${esc(passage.title)}</span></a>` : ""}
    </main>`;
    $("[data-newcoll]", app).addEventListener("click", newCollection);
  }

  function CollectionPage(id) {
    const all = collections(), c = all.find((x) => x.id === id);
    if (!c) return NotFound();
    const season = seasonLabel(c), themes = [...new Set(c.entries.flatMap((e) => e.tags))];
    const more = forExplore(all.filter((o) => o.id !== c.id)).slice(0, 3);
    app.innerHTML = `<main class="wide"><article class="cview ${tintOf(c.id)}">
      ${backLink("#/collections", "Collections", "cback")}
      ${c.mine ? `<div class="cowner">
        ${ptog(c)}
        <button type="button" class="btn line sm" data-rename>Rename</button><button type="button" class="link" data-del>Delete</button></div>` : ""}
      <header class="chead enter">${I.ribbon}<span class="ckick">${season ? `${esc(season)} · ` : ""}${plural(c.count, "story", "stories")}${c.example ? '<span class="example">Example</span>' : ""}</span>
        <h1>${esc(c.title)}</h1>${c.note ? `<p class="cnote">${esc(c.note)}</p>` : ""}<p class="ccur">Picked by <b>${esc(c.curator)}</b></p></header>
      <div class="cbody"><ol class="centries">${c.entries.map((e, i) => `<li><span class="cnum" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><div>${e.why ? `<p class="cwhy">${esc(e.why)}</p>` : ""}
          <a href="#/story/${e.id}" class="cstory"><span class="ct">${esc(e.title)}</span><span class="cd">${esc(e.dek)}</span><span class="byline"><b>${esc(e.who)}${e.example ? '<span class="example">Example</span>' : ""}</b>${esc(e.whoMore || "")}</span></a>
          ${c.mine ? `<button type="button" class="link sm" data-rm="${e.id}">Remove</button>` : ""}</div></li>`).join("")}</ol>
        <aside class="crail">${themes.length ? `<section><span class="lbl">Themes</span><div class="crail-tags">${themes.map((t) => `<span>${esc(t)}</span>`).join("")}</div></section>` : ""}
          ${more.length ? `<section><span class="lbl">More collections</span>${more.map((o) => `<a href="#/collections/${o.id}">${esc(o.title)}<small>${plural(o.count, "story", "stories")}</small></a>`).join("")}</section>` : ""}
          <section><a href="#/collections/passages" class="crail-anth">Most highlighted →</a></section></aside></div>
      ${!c.entries.length ? `<p class="note">No stories yet.</p>` : ""}
    </article></main>`;
    if (!c.mine) return;
    const raw = S.collections.find((x) => x.id === id);
    $(".ptog", app).addEventListener("click", togglePublic);
    $("[data-rename]", app).addEventListener("click", () => {
      const t = prompt("Collection name", raw.title); if (t === null) return;
      const n = prompt("A note for readers (optional)", raw.note); raw.title = t.trim() || raw.title; if (n !== null) raw.note = n.trim(); save(); route();
    });
    $("[data-del]", app).addEventListener("click", () => { if (confirm("Delete this collection? The stories in it stay where they are.")) { S.collections = S.collections.filter((x) => x.id !== id); save(); go("#/me?tab=collections"); } });
    $$("[data-rm]", app).forEach((b) => b.addEventListener("click", () => { raw.entries = raw.entries.filter((e) => e.id !== b.dataset.rm); save(); route(); }));
  }

  function Passages() {
    const list = anthology(30);
    app.innerHTML = `<main class="wide"><div class="cpass">${backLink("#/collections", "Collections", "cback")}
      <header class="chead"><h1>Most highlighted</h1></header>
      <div class="pgrid">${list.map((p) => `<a href="#/story/${p.storyId}?open=${p.chapter}:${p.paragraph}" class="pq"><q><span class="sweep">${esc(p.text)}</span></q><span class="pn">${plural(p.n, "reader")} highlighted this</span><span class="pfrom"><b>${esc(p.title)}</b>${esc(p.who)}${p.example ? '<span class="example">Example</span>' : ""}</span></a>`).join("")}</div>
      ${!list.length ? '<p class="note">Nothing yet.</p>' : ""}</div></main>`;
  }

  // A writer's page: who they are and what they write about (topics shaded by how often), then tabs for their
  // stories, the pictures on them, and what they offer. No follower-style counts.
  const shadeOf = (n, max) => `wt-${Math.max(1, Math.round((n / (max || 1)) * 3))}`;
  function writerTopics(stories, limit) {
    const tally = new Map();
    stories.forEach((r) => r.tags.forEach((t) => tally.set(t, (tally.get(t) || 0) + 1)));
    const list = [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
    return list.map(([t, n]) => ({ t, n, cls: shadeOf(n, list[0]?.[1]) }));
  }
  function WriterPage(key, q = {}) {
    const stories = allStories().filter((s) => s.seed_author_key === key);
    if (!stories.length) return NotFound();
    const head = stories[0], act = activity();
    const name = head.author_name || head.author_description;
    const meta = [head.author_name ? head.author_description : null, head.author_affiliation].filter(Boolean).join(" · ");
    const topics = writerTopics(stories, 6);
    const visuals = stories.filter((s) => s.banner);
    const offerings = head.author_offerings || [];
    const tabs = [["stories", "Stories"], visuals.length ? ["visuals", "Visuals"] : null, offerings.length ? ["offerings", "Offerings"] : null].filter(Boolean);
    const tab = tabs.some(([k]) => k === q.tab) ? q.tab : "stories";
    const reqKey = (i) => `${key}:${i}`;
    S.requests = S.requests || [];
    const body = tab === "visuals"
      ? `<div class="wp-vis">${visuals.map((s) => `<a href="#/story/${s.id}"><img src="${esc(s.banner)}" alt="" loading="lazy"><span>${esc(s.title)}</span></a>`).join("")}</div>`
      : tab === "offerings"
      ? `<div class="wp-offers">${offerings.map((o, i) => {
          const asked = S.requests.includes(reqKey(i));
          const mentor = /mentor/i.test(o.name), done = mentor ? "Applied" : "Requested";
          const themes = (o.reviews || []).map((t) => (typeof t === "string" ? { theme: t } : t));
          return `<article class="svc">
            <header class="svc-head">
              <div><h3>${esc(o.name)}</h3><p class="svc-line"><span class="svc-field">${esc(o.area)}</span><span>${esc(o.format)}</span></p></div>
              <p class="svc-price">${esc(o.price || "")}</p>
            </header>
            <p class="svc-for">For ${esc(/^[A-Z][a-z]/.test(o.for) ? o.for.charAt(0).toLowerCase() + o.for.slice(1) : o.for)}</p>
            ${(() => {
              const panes = [
                (o.best || []).length ? ["Best for", `<ul class="svc-best">${o.best.map((b) => `<li>${CHECK_SM}<span>${esc(b)}</span></li>`).join("")}</ul>`] : null,
                themes.length ? ["Reviews", `<ul class="svc-themes">${themes.map((t) => `<li${t.good === false ? "" : ' class="good"'}>${esc(t.theme)}</li>`).join("")}</ul>`] : null,
              ].filter(Boolean);
              return panes.length ? `<div class="svc-sw">
                <div class="svc-tabs" role="tablist">${panes.map(([l], k) => `<button type="button" role="tab" data-svc-go="${k}" aria-selected="${k === 0}">${l}</button>`).join("")}</div>
                <div class="svc-strip" data-svc-strip>${panes.map(([l, h]) => `<section class="svc-pane" role="tabpanel" aria-label="${l}">${h}</section>`).join("")}</div>
              </div>` : "";
            })()}
            <footer class="svc-foot"><span>${esc(o.availability || "")}</span><button type="button" class="btn sm${asked ? " line" : ""} wo-req" data-request="${i}" data-done="${done}"${asked ? " disabled" : ""}>${asked ? `${CHECK_SM}${done}` : mentor ? "Apply" : "Book"}</button></footer>
          </article>`;
        }).join("")}</div>`
      : `<div class="card-grid">${stories.map((s) => storyCard(s, act.get(s.id), { by: false })).join("")}</div>`;
    app.innerHTML = `<main class="wide wprof"><div class="topbar">${backLink("#/", "Explore")}</div>
      <header class="wp-head">${personAv(name, "wpav", false, head.author_name ? head.author_photo : null)}
        <h1>${esc(name)}${head.author_school ? `<span class="wc-school">${esc(head.author_school)}</span>` : ""}${head.example ? '<span class="example">Example</span>' : ""}</h1>
        ${meta ? `<p class="wp-meta">${esc(meta)}</p>` : ""}${head.author_bio ? `<p class="wp-bio">${esc(head.author_bio)}</p>` : ""}
        ${topics.length ? `<nav class="wp-topics" aria-label="Topics">${topics.map((x) => `<a class="${x.cls}" href="${href("/", { tag: x.t })}" aria-label="${esc(x.t)}, ${plural(x.n, "story", "stories")}">${esc(x.t)}</a>`).join("")}</nav>` : ""}
      </header>
      ${tabs.length > 1 ? `<nav class="ptabs wp-tabs">${tabs.map(([k, label]) => `<a href="${href(`/writer/${encodeURIComponent(key)}`, { tab: k === "stories" ? undefined : k })}"${k === tab ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>` : ""}
      ${body}</main>`;
    $$(".svc-sw", app).forEach((sw) => {
      const strip = $("[data-svc-strip]", sw), tabsEls = $$("[data-svc-go]", sw);
      const mark = () => { const k = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)); tabsEls.forEach((t, n) => t.setAttribute("aria-selected", String(n === k))); };
      strip.addEventListener("scroll", () => requestAnimationFrame(mark), { passive: true });
      tabsEls.forEach((t) => t.addEventListener("click", () => strip.scrollTo({ left: Number(t.dataset.svcGo) * strip.clientWidth, behavior: "smooth" })));
    });
    $$("[data-request]", app).forEach((b) => b.addEventListener("click", () => {
      const k = reqKey(Number(b.dataset.request));
      if (!S.requests.includes(k)) { S.requests.push(k); save(); }
      b.disabled = true; b.classList.add("line"); b.innerHTML = `${CHECK_SM}${b.dataset.done}`;
    }));
  }

  function NotFound() {
    app.innerHTML = `<main class="wide"><div class="topbar">${backLink("#/", "Explore")}</div><h1 class="st">Not found</h1></main>`;
  }

  route();
})();

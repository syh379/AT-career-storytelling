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
    profile: { name: "", description: "Example reader, second-year grad student", affiliation: "Example University", bio: "A fictional profile for the prototype. Edit it from Your stories." },
    saved: [], hl: [], comments: [], notes: [], stories: [], collections: [], draft: null, marks: true, legend: false,
  });
  let S;
  try { S = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { S = fresh(); }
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
  const byline = (s) => ({ primary: s.author_name || s.author_description, secondary: s.author_name ? s.author_description : s.author_affiliation, example: !!s.example });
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
    ...S.hl.filter((h) => h.story_id === id).map((h) => ({ c: h.c, p: h.p, start: h.start, end: h.end, n: 1, mine: true })),
  ];
  const setMyHighlights = (id, list) => {
    S.hl = [...S.hl.filter((h) => h.story_id !== id), ...list.filter((h) => h.mine).map((h) => ({ story_id: id, c: h.c, p: h.p, start: h.start, end: h.end, at: new Date().toISOString() }))];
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
      return { id: r.id, parent_id: r.parent_id, c, p, body: r.body, when: ago(r.created_at), at: r.created_at, who: r.who, initials: initialsOf(r.who), hue: hueOf(r.who),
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
  // Clauses of the sentence [a, b): cut after , ; : or around a dash, when both sides keep at least three words.
  // Clicking a sentence a second time narrows the pick to the clause under the pointer.
  function clauses(text, a, b) {
    const wc = (t) => t.trim().split(/\s+/).filter(Boolean).length, out = [], re = /[,;:]\s+|\s[-\u2013\u2014]\s/g;
    let start = a, m;
    re.lastIndex = a;
    while ((m = re.exec(text)) && m.index < b) {
      const end = m.index + (/^[,;:]/.test(m[0]) ? 1 : 0), next = m.index + m[0].length;
      if (wc(text.slice(start, end)) >= 3 && wc(text.slice(next, b)) >= 3) { out.push([start, end]); start = next; }
    }
    out.push([start, b]);
    return out;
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
  function applyHighlight(hl, c, p, r, on, len) {
    const touches = (h) => h.c === c && h.p === p && h.mine && (h.start == null || (h.start <= r.end && h.end >= r.start));
    const hits = hl.filter(touches);
    const run = on ? hits.reduce((u, h) => ({ start: Math.min(u.start, lo(h)), end: Math.max(u.end, hi(h, len)) }), { start: r.start, end: r.end }) : r;
    let list = hl.map((h) => ((on ? touches(h) : touches(h) && overlaps(h, r.start, r.end)) ? { ...h, n: h.n - 1, mine: false } : h)).filter((h) => h.n > 0);
    if (on) {
      const same = list.find((h) => h.c === c && h.p === p && h.start === run.start && h.end === run.end);
      list = same ? list.map((h) => (h === same ? { ...h, n: h.n + 1, mine: true } : h)) : [...list, { c, p, start: run.start, end: run.end, n: 1, mine: true }];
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
    else if (a === "writer" && b) WriterPage(decodeURIComponent(b));
    else NotFound();
    renderNav(active);
    if (!q.open) window.scrollTo(0, 0);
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
          <a href="#/" class="navtab" title="Explore"${cur(active === "explore")}>${I.compass}<span class="navtab-label">Explore</span></a>
          <a href="#/write" class="navtab" title="Write"${cur(active === "write")}>${I.pen}<span class="navtab-label">Write</span></a>
          <a href="#/me" class="navtab" title="Your stories"${cur(mine)}>${I.shelf}<span class="navtab-label">Your stories</span></a>
        </div>
        <details class="acct">
          <summary aria-label="Your account" title="Your account"${mine ? " data-on" : ""}><span class="acct-av" aria-hidden="true">${esc(initial)}</span><span class="acct-name">${esc(label)}</span></summary>
          <div class="acct-menu" role="menu">
            <div class="acct-who"><span class="acct-av lg" aria-hidden="true">${esc(initial)}</span><span><b>${esc(S.profile.name || S.profile.description)}</b>${S.profile.name && S.profile.description ? `<small>${esc(S.profile.description)}</small>` : ""}</span></div>
            <a href="#/me" role="menuitem">Your stories</a>
            <button type="button" role="menuitem" data-act="profile">Settings</button>
            <button type="button" role="menuitem" data-act="reset">Reset prototype data</button>
          </div>
        </details>
      </nav>
      <div class="proto-flag" title="Frontend-only prototype: seed data plus what you do here, kept in this browser"><span><b>Prototype</b> · no sign-in, saved in this browser</span><button type="button" data-act="reset">Reset</button></div>`;
  }
  navEl.addEventListener("click", (e) => {
    const t = e.target.closest("[data-act]");
    if (t?.dataset.act === "reset") {
      if (confirm("Reset the prototype? Your highlights, comments, saved stories, collections and stories written here are cleared from this browser.")) { localStorage.removeItem(KEY); S = fresh(); route(); }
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
  const avatar = (name, size = "sm") => `<span class="av av-${size}" aria-hidden="true">${esc((name.trim()[0] || "?").toUpperCase())}</span>`;
  function storyCard(s, st) {
    const b = byline(s);
    return `<a href="#/story/${s.id}" class="card scard"><div class="cover ${toneOf(s.id)}"><span class="cover-k">${esc(s.tags[0] || "")}${b.example ? '<span class="cover-ex">Example</span>' : ""}</span><span class="cover-t">${esc(s.title)}</span></div>
      <div class="card-by">${avatar(b.primary)}<span class="card-who"><b>${esc(b.primary)}</b>${b.secondary ? `<span>${esc(b.secondary)}</span>` : ""}</span></div>
      ${s.dek ? `<p class="card-d">${esc(s.dek)}</p>` : ""}
      <div class="card-stats"><span title="Reading time">${readMinutes(s)} min</span>${st?.highlights ? `<span>${plural(st.highlights, "highlight")}</span>` : ""}${st?.comments ? `<span>${plural(st.comments, "comment")}</span>` : ""}</div></a>`;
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
        talked.length ? shelf("Readers are talking about", "The stories with the most highlights and comments", null, talked.map(card)) : "",
        colls.length ? shelf("Collections", "Stories gathered around a moment by readers and writers", "#/collections", colls.map(collectionCard)) : "",
        shelf("New stories", null, null, all.slice(0, SHELF).map(card)),
        passages.length ? shelf("Lines readers keep highlighting", null, "#/collections/passages", passages.map(passageCard)) : "",
        ...byTopic.map(({ t, list: l }) => shelf(t.tag, plural(t.stories, "story", "stories"), topicHref(t.tag), l.map(card))),
        `<section class="x-all" id="all" aria-labelledby="x-all-h"><header class="shelf-h"><div><h2 id="x-all-h">All stories</h2><p>${plural(all.length, "story", "stories")}, newest first</p></div></header>${loadMore("card-grid", all.slice(0, 120).map(card))}</section>`,
      ].join("");
    } else {
      body = `<section class="x-all" aria-labelledby="x-res-h"><header class="shelf-h"><div><h2 id="x-res-h">${term ? `Stories about “${esc(q)}”` : esc(tag)}</h2>
        <p>${plural(list.length, "story", "stories")} · <a href="${term && tag ? topicHref(tag) : "#/"}" class="link">Clear</a></p></div></header>
        ${list.length === 0 ? '<p class="note">Nothing here yet.</p>' : ""}${loadMore("card-grid", list.slice(0, 120).map(card))}</section>`;
    }
    app.innerHTML = `<main class="explore">
      <header class="x-hero"><h1>Stories for the moment you&apos;re in</h1><p>Real people on the decisions that shaped their careers.</p>
        <form class="x-search" role="search"><input name="q" value="${esc(q)}" placeholder="Search stories, roles or decisions" aria-label="Search stories"><button type="submit" class="x-go" aria-label="Search">${I.search}</button></form></header>
      <div class="trail chips"><button type="button" class="trail-btn l" aria-label="Scroll topics left" tabindex="-1" hidden>${I.chevL}</button>
        <nav class="feed-topics" aria-label="Topics"><a href="#/"${!tag ? ' aria-current="page"' : ""}>All</a>${topics.map((t) => `<a href="${topicHref(t.tag)}"${tag === t.tag ? ' aria-current="page"' : ""}>${esc(t.tag)}</a>`).join("")}</nav>
        <button type="button" class="trail-btn r" aria-label="Scroll topics right" tabindex="-1" hidden>${I.chevR}</button></div>
      ${body}</main>`;
    $(".x-search", app).addEventListener("submit", (e) => { e.preventDefault(); go(href("/", { q: e.target.q.value.trim(), tag })); });
    mountRows(app);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Story page and reader (src/components/reader/StoryPage.tsx, StoryReader.tsx)
  function StoryView(id, query) {
    const s = storyById(id);
    if (!s) return NotFound();
    const mine = !!s.mine, by = byline(s);
    const writerHref = s.seed_author_key ? `#/writer/${encodeURIComponent(s.seed_author_key)}` : null;
    const related = s.moment ? allStories().filter((r) => r.id !== s.id && r.moment === s.moment && highlightText(r)).map((r) => ({ id: r.id, title: r.title, who: byline(r).primary, quote: highlightText(r) })) : [];
    const more = s.seed_author_key ? allStories().filter((r) => r.id !== s.id && r.seed_author_key === s.seed_author_key) : [];
    const inColls = collections().filter((c) => (c.published || c.mine) && c.entries.some((e) => e.id === s.id));
    const words = wordsIn(s.chapters);
    const bylineHtml = `<b>${esc(by.primary)}${by.example ? '<span class="example">Example</span>' : ""}</b>${esc(by.secondary || "")}`;
    const look = `look-${s.look || "classic"} accent-${s.accent || "gold"}`;

    app.innerHTML = `<main class="storypage ${look}">
      <header class="shead">
        <div class="topbar"><a href="${mine ? "#/me" : "#/"}">${mine ? "← Your stories" : "← Explore"}</a></div>
        ${mine ? `<div class="proto-owner"><span><b>Your story.</b> Published ${fmtDate(s.created_at, true)} · ${esc({ description: "Description only", named: "Named", anonymous: "Anonymous" }[s.visibility])}</span><span class="fill"></span><a class="btn line sm" href="#/write?edit=${s.id}">Edit</a><button type="button" class="link" data-unpublish>Unpublish</button></div>` : ""}
        <h1 class="st">${esc(s.title)}</h1>
        <p class="dek">${esc(s.dek)}</p>
        <div class="postmeta">${writerHref ? `<a href="${writerHref}" class="byline">${bylineHtml}</a>` : `<div class="byline">${bylineHtml}</div>`}<div class="savem"></div></div>
        ${inColls.length ? `<p class="incoll">In the ${inColls.length === 1 ? "collection" : "collections"} ${inColls.map((c) => `<a href="#/collections/${c.id}">${esc(c.title)}</a>`).join(", ")}</p>` : ""}
        ${s.tags.length ? `<div class="stags">${s.tags.map((t) => `<a href="${href("/", { tag: t })}">${esc(t)}</a>`).join("")}</div>` : ""}
      </header>
      <aside class="stoc" aria-label="Story contents"><div class="stoc-in"></div></aside>
      <div class="reader" id="rd"></div>
    </main>`;

    $("[data-unpublish]", app)?.addEventListener("click", () => {
      if (!confirm("Unpublish this story? It will be removed for readers, along with its comments and highlights.")) return;
      S.stories = S.stories.filter((x) => x.id !== s.id); S.hl = S.hl.filter((h) => h.story_id !== s.id); S.comments = S.comments.filter((c) => c.story_id !== s.id);
      save(); go("#/me");
    });
    SaveMenu($(".savem", app), s.id);

    // --- contents rail: reading progress and chapters
    const stoc = $(".stoc-in", app), named = s.chapters.length > 1 && s.chapters.some((c) => c.title.trim());
    let pct = -1, at = -1;
    function drawStoc() {
      const text = $(".rtext", app);
      if (!text) return;
      const r = text.getBoundingClientRect();
      const np = Math.round(Math.min(1, Math.max(0, (window.innerHeight * 0.4 - r.top) / Math.max(1, r.height))) * 100);
      let cur = 0;
      s.chapters.forEach((_, c) => { const el = document.getElementById(`p-${c}-0`); if (el && el.getBoundingClientRect().top < window.innerHeight * 0.6) cur = c; });
      if (np === pct && cur === at) return;
      pct = np; at = cur;
      stoc.innerHTML = `<p class="stoc-k">${Math.max(1, Math.round(words / 230))} min read</p><div class="stoc-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <p class="stoc-p">${pct >= 98 ? "Finished" : pct > 0 ? `${pct}% read` : "Not started"}</p>
        ${named ? `<ol class="stoc-list">${s.chapters.map((ch, c) => `<li${c === at ? ' aria-current="true"' : ""}><a href="#" data-goto="${c}"><span>${ROM[c] || c + 1}</span>${esc(ch.title || `Part ${c + 1}`)}</a></li>`).join("")}</ol>` : ""}`;
    }
    stoc.addEventListener("click", (e) => { const a = e.target.closest("[data-goto]"); if (!a) return; e.preventDefault(); document.getElementById(`p-${a.dataset.goto}-0`)?.scrollIntoView({ behavior: "smooth", block: "start" }); });
    listen(window, "scroll", drawStoc, { passive: true });

    // --- reader state
    const rd = $("#rd", app), chapters = s.chapters;
    const mainKey = s.highlight && chapters[s.highlight.chapter]?.paragraphs[s.highlight.paragraph] != null ? keyOf(s.highlight.chapter, s.highlight.paragraph) : null;
    const canNote = !mine;
    const R = {
      hl: highlightsOf(s.id), comments: commentsOf(s), wide: matchMedia("(min-width: 1100px)").matches,
      focus: null, intent: null, pending: null, justSelected: false,
      draft: { body: "", kind: null, replyTo: null, noteOpen: false, note: "", q: "", sent: false },
    };
    if (query.open) {
      const [c, p] = query.open.split(":").map(Number);
      if (chapters[c]?.paragraphs[p] != null) R.focus = { c, p, span: null };
    }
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

    function highlight(segs, on) {
      const runs = [];
      let list = R.hl;
      for (const sg of segs) { const res = applyHighlight(list, sg.c, sg.p, sg, on, lenOf(sg.c, sg.p)); list = res.list; runs.push({ c: sg.c, p: sg.p, ...res.run }); }
      R.hl = list; setMyHighlights(s.id, list);
      return runs;
    }
    function openThread(c, p, span, why = null, segs) {
      R.pending = null; window.getSelection()?.removeAllRanges();
      R.intent = why;
      R.draft = { body: "", kind: null, replyTo: null, noteOpen: why === "note", note: "", q: "", sent: false };
      R.focus = { c, p, span: spanFor(c, p, span), segs: segs && segs.length > 1 ? segs : undefined };
      draw();
      if (why === "comment") setTimeout(() => $(".thread textarea[name=body]", app)?.focus({ preventScroll: true }), 0);
    }
    const threadOn = (segs, why) => openThread(segs[0].c, segs[0].p, { start: segs[0].start, end: segs[0].end }, why, segs);
    const goTo = (c, p, span, why = null) => { document.getElementById(`p-${c}-${p}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); openThread(c, p, span, why); };

    // One paragraph's text: only popular sentences and your own get a mark (Marked in StoryReader.tsx).
    function marked(text, st, popular, mine, pending, focus) {
      const layers = [["pop", mergeRuns(popular.map((x) => ({ start: x.start, end: x.end })), text)], ["mine", mine], ["pend", pending ? [pending] : []], ["foc", focus ? [focus] : []]];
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
        const tag = cls.includes("pop") || cls.includes("mine");
        return `<span class="${si >= 0 ? "s " : ""}${cls}"${si >= 0 ? ` data-si="${si}"` : ""}${tag && x ? ` data-n="${x.n}"` : ""}${cls.includes("mine") ? ' data-mine="1"' : ""}>${body}</span>`;
      }).join("");
    }

    function countKinds(list) { const k = { same: 0, question: 0, different: 0, total: 0 }; list.forEach((c) => { if (c.kind) { k[c.kind]++; k.total++; } }); return k; }
    const kindSummary = (k) => Object.keys(KIND_LABEL).filter((x) => k[x] > 0).sort((a, b) => k[b] - k[a]).map((x) => `${k[x]} ${KIND_LABEL[x][k[x] === 1 ? 0 : 1]}`).join(" · ");

    function thread(st, byPara) {
      const { c, p } = R.focus, k = keyOf(c, p), span = spanFor(c, p, R.focus.span, st), cnt = rangeCount(st, R.hl, c, p, span);
      const segs = R.focus.segs || [{ c, p, ...span }], quote = segText(segs);
      const mineAll = cnt.mine || segs.some((x) => rangeCount(st, R.hl, x.c, x.p, x).mine);
      const list = byPara.get(k) || [], top = list.filter((x) => !x.parent_id), kids = (id) => list.filter((x) => x.parent_id === id), kinds = countKinds(top);
      const canSwitch = sentences(chapters[c].paragraphs[p]).length > 1, relatedCount = k === mainKey ? related.length : 0, d = R.draft;
      const row = (x, depth) => `<li class="cm${x.mine ? " mine" : ""}"><span class="av" style="background:hsl(${x.hue} 32% 86%);color:hsl(${x.hue} 35% 26%)" aria-hidden="true">${esc(x.initials)}</span>
        <div class="cmb"><div class="cmh"><b>${esc(x.who)}</b>${x.example ? '<span class="example">Example</span>' : ""}<span class="when">${x.when}</span></div>
        ${x.kind ? `<span class="kchip k-${x.kind}">${KIND_LABEL[x.kind][0]}</span>` : ""}${x.quote && x.quote !== quote ? `<q class="cq">${esc(x.quote)}</q>` : ""}<p>${esc(x.body)}</p>
        ${depth === 0 ? `<button class="link sm" data-reply="${x.id}">Reply</button>` : ""}${kids(x.id).length ? `<ul class="replies">${kids(x.id).map((y) => row(y, 1)).join("")}</ul>` : ""}</div></li>`;
      const replyTo = d.replyTo ? list.find((x) => x.id === d.replyTo) : null;
      return `<div class="thread" role="region" aria-label="Conversation on this passage">
        <div class="th-head"><span class="lbl">${ROM[c] || c + 1}. ${esc(chapters[c].title)}</span><button class="x" data-close aria-label="Close">×</button></div>
        <blockquote class="th-quote">${esc(quote.length > 280 ? quote.slice(0, 277).trimEnd() + "..." : quote)}</blockquote>
        <div class="th-hl"><button class="hlbtn2${mineAll ? " on" : ""}" aria-pressed="${mineAll}" data-thl="${mineAll ? 0 : 1}">${I.hl}${mineAll ? "Highlighted" : "Highlight"}</button>${cnt.n > 0 || mineAll ? `<span class="cnt">${countLine(cnt.n, mineAll)}</span>` : ""}</div>
        <p class="th-sub">${cnt.n === 0 && !mineAll && top.length === 0 ? "Be the first to highlight or respond. Others only ever see a highlight count." : mineAll ? "Saved to your highlights. Others see only the count." : "Highlights are saved to your profile. Others see only the count."}${canSwitch ? " Click another sentence in this paragraph to switch." : ""}</p>
        ${kinds.total > 0 ? `<p class="th-kinds">${kindSummary(kinds)}</p>` : ""}
        ${top.length ? `<ul class="cms">${top.map((x) => row(x, 0)).join("")}</ul>` : ""}
        <form class="reply" data-post>
          ${replyTo ? `<div class="note">Replying to <b>${esc(replyTo.who)}</b> <button type="button" class="link sm" data-reply="">Cancel</button></div>`
            : `<div class="kinds-pick" role="group" aria-label="Kind of response (optional)">${Object.keys(KIND_LABEL).map((kk) => `<button type="button" data-kind="${kk}" aria-pressed="${d.kind === kk}">${kk === "same" ? "Same here" : kk === "question" ? "Question" : "Different view"}</button>`).join("")}</div>`}
          <textarea name="body" rows="2" placeholder="${replyTo ? "Write a reply" : "Respond to this passage"}" aria-label="Comment">${esc(d.body)}</textarea>
          <div class="reply-go"><button class="btn sm"${d.body.trim() ? "" : " disabled"}>${replyTo ? "Reply" : "Post"}</button></div>
        </form>
        ${canNote ? `<div class="th-note">${d.sent ? '<p class="note"><b>Sent.</b> Only the writer can read it.</p>' : `<button class="link" aria-expanded="${d.noteOpen}" data-noteopen>This shaped my thinking <span class="note">· private to the writer</span></button>
          ${d.noteOpen ? `<form data-note><textarea name="note" rows="2" placeholder="What it changed for you (optional)" aria-label="Private note">${esc(d.note)}</textarea><input name="q" value="${esc(d.q)}" placeholder="A question for the writer (optional, no referral requests)" aria-label="Question for the writer"><button class="btn sm">Send privately</button></form>` : ""}`}</div>` : ""}
        ${relatedCount > 0 ? `<a class="link th-rel" href="#" data-torelated>${relatedCount} ${relatedCount === 1 ? "story" : "stories"} from others who faced this moment ↓</a>` : ""}
      </div>`;
    }

    // How many readers marked what you picked, shown at the start of the toolbar.
    function toolCount(st, pending) {
      if (pending.segs.length !== 1) return "";
      const g = pending.segs[0], { n } = rangeCount(st, R.hl, g.c, g.p, g);
      return n > 0 ? `<span class="seltool-n">${plural(n, "reader")} highlighted this</span>` : "";
    }

    function draw() {
      hovKey = null;
      const st = stats(), popular = popularOf(st), byPara = new Map();
      R.comments.forEach((x) => { const k = keyOf(x.c, x.p); byPara.set(k, [...(byPara.get(k) || []), x]); });
      const focus = R.focus, pending = R.pending;
      const anyMarks = popular.length > 0 || st.some((x) => x.mine);
      const sheet = !R.wide && focus;
      rd.className = `reader${S.marks ? "" : " nomarks"}${focus ? " has-focus" : ""}`;
      const paras = chapters.map((ch, c) => `<section>${chapters.length > 1 || ch.title ? `<div class="row"><h2 class="chap">${chapters.length > 1 ? `<em>${ROM[c] || c + 1}</em>` : ""}${esc(ch.title)}</h2><div class="rail"></div></div>` : ""}
        ${ch.paragraphs.map((text, p) => {
          const k = keyOf(c, p), count = byPara.get(k)?.length || 0, isFocus = focus?.c === c && focus?.p === p;
          const pend = pending && pending.mode === "new" && !pending.native ? pending.segs.find((x) => x.c === c && x.p === p) || null : null;
          const focSeg = focus?.segs?.find((x) => x.c === c && x.p === p) || (isFocus ? spanFor(c, p, focus.span, st) : null);
          const inner = marked(text, st.filter((x) => x.c === c && x.p === p), popular.filter((x) => x.c === c && x.p === p), myRuns(R.hl, c, p, text.length), pend, focSeg);
          return `<div class="row${isFocus ? " focus" : ""}${k === mainKey ? " pullrow" : ""}" id="p-${c}-${p}"><div class="cell"><p data-k="${k}"${k === mainKey ? ' class="pull"' : ""}>${inner}${count > 0 && !R.wide ? `<button class="ibub" aria-label="${count} comments" data-open="${k}">${I.bubble} ${count}</button>` : ""}</p></div>
            <div class="rail">${isFocus && R.wide ? `<div class="card">${thread(st, byPara)}</div>` : count > 0 ? `<button class="mbub" data-open="${k}" aria-label="${count} comments on this paragraph">${I.bubble} ${count}</button>` : ""}</div></div>`;
        }).join("")}</section>`).join("");
      const top3 = [...st].filter((x) => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3);
      const kinds = countKinds(R.comments.filter((x) => !x.parent_id));
      const [mc, mp] = mainKey ? mainKey.split(":").map(Number) : [0, 0];
      const wname = by.primary;
      rd.innerHTML = `
        <div class="readbar">${!S.legend && popular.length ? `<p class="legend"><span><u class="key-pop">Dotted lines</u> show what many readers highlighted. <mark class="key-mine">Filled</mark> ones are yours. Click any sentence to highlight it or respond.</span><button class="link sm" data-legend>Got it</button></p>` : "<span>Click any sentence to highlight it or respond. Click again for part of it, or drag across any words.</span>"}
          ${anyMarks ? `<button class="link sm marksbtn" data-marks>${S.marks ? "Hide highlights" : "Show highlights"}</button>` : ""}</div>
        <div class="rtext">${paras}</div>
        ${pending ? `<div class="seltool${pending.below ? " below" : ""}" style="left:${pending.x}px;top:${pending.y}px" role="toolbar" aria-label="Respond to this sentence">${pending.mode === "new"
          ? `${toolCount(st, pending)}<button data-tool="hl">${I.hl}Highlight</button><button data-tool="comment">${I.bubble}Comment</button>${canNote ? '<button data-tool="note">This shaped my thinking</button>' : ""}${pending.tip ? `<span class="seltool-tip">${pending.tip}</span>` : ""}`
          : `<button data-tool="unhl">${I.hl}Remove</button><button data-tool="comment">${I.bubble}Comment</button>${canNote ? '<button data-tool="note">Add note</button>' : ""}`}</div>` : ""}
        ${sheet ? `<div class="scrim" data-close></div><div class="sheet" role="dialog" aria-modal="false" aria-label="Conversation"><div class="grab" data-close><span></span></div><div class="sheet-body">${thread(st, byPara)}</div></div>` : ""}
        <div class="endmark" aria-hidden="true"><span></span></div>
        <section class="endsec writerblock" aria-label="About the writer">
          <span class="wav" style="background:hsl(${hueOf(wname)} 32% 86%);color:hsl(${hueOf(wname)} 35% 26%)" aria-hidden="true">${esc(initialsOf(wname))}</span>
          <div><p class="wname">${writerHref ? `<a href="${writerHref}">${esc(wname)}</a>` : esc(wname)}${by.example ? '<span class="example">Example</span>' : ""}</p>
            ${by.secondary ? `<p class="wdesc">${esc(by.secondary)}</p>` : ""}${s.author_bio ? `<p class="wbio">${esc(s.author_bio)}</p>` : ""}
            <div class="wact"><button class="btn sm" data-respond="${mc}:${mp}">${canNote ? "This shaped my thinking" : "Respond to this story"}</button><a class="link" href="#/write?from=${s.id}">Tell your own version</a></div>
            ${more.length ? `<p class="wmore">More from this writer: ${more.slice(0, 2).map((m) => `<a href="#/story/${m.id}">${esc(m.title)}</a>`).join(" · ")}</p>` : ""}</div>
        </section>
        <section class="endsec" aria-labelledby="noticed-h"><h2 id="noticed-h">What readers noticed</h2>
          ${top3.length === 0 ? '<p class="note">Nothing yet. Select a sentence that stays with you.</p>' : `<ol class="tophl">${top3.map((h) => `<li><a href="#" data-goto="${h.c}:${h.p}:${h.start}:${h.end}">${esc(chapters[h.c].paragraphs[h.p].slice(h.start, h.end))}</a><span class="cnt">${countLine(h.n, h.mine)}</span></li>`).join("")}</ol>`}
          ${kinds.total >= 5 ? `<p class="kinds">Readers responded with ${kindSummary(kinds)}.</p>` : ""}</section>
        ${related.length ? `<section class="endsec related" id="related" aria-labelledby="related-h"><h2 id="related-h">Others who faced this moment</h2><ul class="rellist">${related.map((r, i) => `<li${i >= 3 ? " data-more-hidden" : ""}><a href="#/story/${r.id}"><span class="t">${esc(r.title)}</span><span class="who">${esc(r.who)}</span><span class="q">${esc(r.quote)}</span></a></li>`).join("")}</ul>${related.length > 3 ? `<button class="link" data-allrel>See all ${related.length} stories</button>` : ""}</section>` : ""}`;
      $$(".rellist [data-more-hidden]", rd).forEach((el) => { el.style.display = "none"; });
      drawStoc();
    }

    // --- selection: select text with a mouse, or tap a sentence on a touch screen
    const paraOf = (n) => (n ? (n.nodeType === 1 ? n : n.parentElement)?.closest("[data-k]") : null);
    const offsetIn = (p, node, off) => { const r = document.createRange(); r.setStart(p, 0); r.setEnd(node, off); return r.toString().length; };
    const place = (rect, preferBelow) => { const below = preferBelow || rect.top < 120; return { x: Math.min(Math.max(rect.left + rect.width / 2, 150), window.innerWidth - 150), y: below ? rect.bottom + 10 : rect.top - 10, below }; };
    function rangeRect(p, st, en) {
      const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      let pos = 0, sn = null, so = 0, enN = null, eo = 0;
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (n.parentElement.closest(".ibub")) continue;
        const len = n.textContent.length;
        if (!sn && st <= pos + len) { sn = n; so = st - pos; }
        if (!enN && en <= pos + len) { enN = n; eo = en - pos; break; }
        pos += len;
      }
      if (!sn || !enN) return null;
      const r = document.createRange(); r.setStart(sn, so); r.setEnd(enN, eo);
      return r.getBoundingClientRect();
    }
    function caretOffset(x, y, p) {
      let node = null, off = 0;
      const cp = document.caretPositionFromPoint?.(x, y);
      if (cp) { node = cp.offsetNode; off = cp.offset; } else { const r = document.caretRangeFromPoint?.(x, y); if (r) { node = r.startContainer; off = r.startOffset; } }
      if (!node || !p.contains(node)) return null;
      return offsetIn(p, node, off);
    }
    const sentenceAt = (text, pos) => sentences(text).find(([a, b]) => pos >= a && pos <= b) || [0, text.length];

    function pickSelection(native) {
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
      const first = all.find((x) => x.dataset.k === keyOf(segs[0].c, segs[0].p));
      const rect = native ? r.getBoundingClientRect() : rangeRect(first, segs[0].start, segs[0].end) || r.getBoundingClientRect();
      R.pending = { segs, ...place(rect, native), mode: "new", native };
      if (!native) { R.justSelected = true; setTimeout(() => { R.justSelected = false; }, 0); sel.removeAllRanges(); }
      draw();
    }
    // Drop the toolbar without redrawing the text, so a new drag selection is never interrupted.
    function dropPending() {
      if (!R.pending) return;
      R.pending = null; $(".seltool", rd)?.remove(); $$(".rtext .pend", rd).forEach((el) => el.classList.remove("pend"));
    }
    const hover = matchMedia("(hover: none)");
    let tipEl = null;
    const dropTip = () => { tipEl?.remove(); tipEl = null; };

    rd.addEventListener("mouseup", (e) => { if (!hover.matches && e.target.closest(".rtext")) pickSelection(false); });
    rd.addEventListener("mousemove", (e) => {
      const el = e.target.closest(".rtext [data-n]");
      if (!el || hover.matches || R.pending) { dropTip(); return; }
      if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "hltip"; tipEl.setAttribute("role", "tooltip"); rd.appendChild(tipEl); }
      tipEl.style.left = `${e.clientX}px`; tipEl.style.top = `${e.clientY - 14}px`; tipEl.textContent = countLine(Number(el.dataset.n), el.dataset.mine === "1");
    });
    rd.addEventListener("mouseleave", () => { dropTip(); setHover(null); });
    let hovKey = null;
    function setHover(sp) {
      const k = sp ? `${sp.closest("p").dataset.k}|${sp.dataset.si}` : null;
      if (k === hovKey) return;
      $$(".rtext .hov", rd).forEach((x) => x.classList.remove("hov"));
      hovKey = k;
      if (sp) $$(`.s[data-si="${sp.dataset.si}"]`, sp.closest("p")).forEach((x) => x.classList.add("hov"));
    }
    rd.addEventListener("mouseover", (e) => { if (!hover.matches) setHover(e.target.closest?.(".rtext .s") || null); });
    rd.addEventListener("mousedown", (e) => { if (e.target.closest(".seltool")) e.preventDefault(); });
    rd.addEventListener("input", (e) => {
      const t = e.target;
      if (t.name === "body") { R.draft.body = t.value; const b = t.form.querySelector(".reply-go .btn"); if (b) b.disabled = !t.value.trim(); }
      else if (t.name === "note") R.draft.note = t.value;
      else if (t.name === "q") R.draft.q = t.value;
    });
    rd.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target, { c, p } = R.focus;
      if (f.matches("[data-post]")) {
        const body = R.draft.body.trim();
        if (!body) return;
        const st = stats(), span = spanFor(c, p, R.focus.span, st), segs = R.focus.segs || [{ c, p, ...span }];
        const reply = R.draft.replyTo;
        S.comments.push({ id: newId("c"), story_id: s.id, parent_id: reply || null, body, created_at: new Date().toISOString(), chapter: c, paragraph: p,
          start_offset: reply ? null : span.start, end_offset: reply ? null : span.end, quote: reply ? null : segText(segs), kind: reply ? null : R.draft.kind });
        save();
        R.comments = commentsOf(s); R.draft = { ...R.draft, body: "", kind: null, replyTo: null };
        draw();
      } else if (f.matches("[data-note]")) {
        const st = stats(), span = spanFor(c, p, R.focus.span, st);
        S.notes.push({ id: newId("n"), story_id: s.id, chapter: c, paragraph: p, body: `"${chapters[c].paragraphs[p].slice(span.start, span.end)}"\n\n${R.draft.note}`, question: R.draft.q || null, created_at: new Date().toISOString() });
        save(); R.draft.sent = true; draw();
      }
    });
    rd.addEventListener("click", (e) => {
      const t = e.target;
      const tool = t.closest("[data-tool]");
      if (tool) {
        const g = R.pending.segs, kind = tool.dataset.tool;
        if (kind === "hl") { const runs = highlight(g, true); window.getSelection()?.removeAllRanges(); R.pending = { ...R.pending, segs: runs, mode: "own", native: false }; draw(); scheduleOwnDrop(); }
        else if (kind === "unhl") { highlight(g, false); R.pending = null; draw(); }
        else threadOn(g, kind);
        return;
      }
      if (t.closest("[data-close]")) { R.focus = null; draw(); return; }
      const open = t.closest("[data-open]");
      if (open) { e.stopPropagation(); const [c, p] = open.dataset.open.split(":").map(Number); openThread(c, p, null); return; }
      if (t.closest("[data-legend]")) { S.legend = true; save(); draw(); return; }
      if (t.closest("[data-marks]")) { S.marks = !S.marks; save(); draw(); return; }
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
    let ownTimer = 0;
    function scheduleOwnDrop() { clearTimeout(ownTimer); const was = R.pending; ownTimer = setTimeout(() => { if (R.pending === was) dropPending(); }, 3500); }

    function onParaClick(e, el) {
      if (R.justSelected) { R.justSelected = false; return; }
      if (e.target.closest(".ibub")) return;
      if (window.getSelection()?.toString()) return;
      const [c, p] = el.dataset.k.split(":").map(Number), text = chapters[c].paragraphs[p];
      const pos = caretOffset(e.clientX, e.clientY, el);
      if (pos == null) return;
      const own = myRuns(R.hl, c, p, text.length).find((r) => pos >= r.start && pos <= r.end);
      if (own) {
        const rect = rangeRect(el, own.start, own.end);
        if (rect) { R.pending = { segs: chainAt(c, p, own), ...place(rect, false), mode: "own" }; draw(); scheduleOwnDrop(); }
        return;
      }
      const [a, b] = sentenceAt(text, pos);
      const here = R.focus && R.focus.c === c && R.focus.p === p;
      if (here) { openThread(c, p, { start: a, end: b }, R.intent); return; } // switching sentences in an open thread
      // First click picks the sentence and shows the options. Clicking inside the pick again narrows it to the clause
      // under the pointer, then to another clause, and back to the whole sentence; a sentence with one clause closes.
      const prev = R.prevPending, pv = prev && prev.mode === "new" && prev.segs.length === 1 ? prev.segs[0] : null;
      const cl = clauses(text, a, b);
      let span = { start: a, end: b };
      if (pv && pv.c === c && pv.p === p && pv.start >= a && pv.end <= b) {
        const whole = pv.start === a && pv.end === b;
        if (cl.length < 2) { if (whole) return; }
        else {
          const at = cl.find(([x, y]) => pos >= x && pos <= y) || cl[0], same = pv.start === at[0] && pv.end === at[1];
          if (whole || !same) span = { start: at[0], end: at[1] };
        }
      }
      const isWhole = span.start === a && span.end === b;
      const tip = cl.length < 2 ? "" : isWhole ? "Click again for just part of it" : "Click again for the whole sentence";
      const rect = rangeRect(el, span.start, span.end);
      if (rect) { R.pending = { segs: [{ c, p, ...span }], ...place(rect, hover.matches), mode: "new", tip }; draw(); }
    }

    listen(window, "keydown", (e) => { if (e.key === "Escape" && (R.focus || R.pending)) { R.focus = null; R.pending = null; draw(); } });
    listen(window, "pointerdown", (e) => { if (!e.target.closest?.(".seltool")) { R.prevPending = R.pending; dropPending(); } });
    listen(window, "scroll", () => { dropPending(); dropTip(); }, { passive: true });
    const mq = matchMedia("(min-width: 1100px)"), onWide = () => { R.wide = mq.matches; draw(); };
    listen(mq, "change", onWide);
    let selT = 0;
    listen(document, "selectionchange", () => { if (!hover.matches) return; clearTimeout(selT); selT = setTimeout(() => pickSelection(true), 350); });

    draw();
    if (R.focus) setTimeout(() => document.getElementById(`p-${R.focus.c}-${R.focus.p}`)?.scrollIntoView({ block: "center" }), 0);
  }

  // Save, and put the story in your collections (src/components/collections/SaveMenu.tsx)
  function SaveMenu(box, storyId) {
    let open = false, naming = false;
    function draw() {
      const saved = S.saved.includes(storyId);
      box.innerHTML = `<button class="btn line sm${saved ? " on" : ""}" aria-pressed="${saved}" aria-expanded="${open}" aria-haspopup="dialog" data-save>${I.bookmark(saved)} ${saved ? "Saved" : "Save"}</button>
        ${open ? `<div class="savem-pop" role="dialog" aria-label="Save to a collection">
          <p class="savem-hd">${I.bookmark(true)} Saved to your list</p><p class="savem-lbl">${I.stack} Add to a collection</p>
          ${S.collections.length ? `<ul class="savem-list">${S.collections.map((c) => `<li><label><input type="checkbox" data-pick="${c.id}"${c.entries.some((e) => e.id === storyId) ? " checked" : ""}><span class="savem-t">${esc(c.title)}</span><span class="savem-vis" title="${c.published ? "Public" : "Private"}">${c.published ? I.globe : I.lock}</span></label></li>`).join("")}</ul>` : ""}
          ${naming ? `<form class="savem-new"><input name="t" placeholder="Name it, e.g. Before my first job" aria-label="New collection name" maxlength="120"><button class="btn sm">Create</button></form>` : '<button class="savem-add" data-new>+ New collection</button>'}
          <p class="savem-note">New collections are private. Make one public from your profile when you want others to see it.</p>
          <div class="savem-ft"><a href="#/me?tab=collections" class="link">Your collections</a><button class="savem-rm" data-unsave>Remove from Saved</button></div></div>` : ""}`;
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
    return { title, chapters, note: spoken ? "Shaped (prototype): filler taken out, sections and a title suggested by simple rules. In the app, Claude does this and keeps your sentences yours." : "Organized (prototype): sections and a title suggested by simple rules. In the app, Claude does this and keeps your sentences yours." };
  }
  const freshDraft = (from = null) => ({ mode: "choose", from, takes: "", spoken: false, title: "", dek: "", body: "", tags: [], look: "classic", accent: "gold", vis: "description", note: "", before: null, editing: null });

  function Write(q) {
    // ?edit=<id>: one of your own stories. ?from=<id>: your version of a moment from someone else's story.
    if (q.edit) {
      const m = S.stories.find((x) => x.id === q.edit);
      if (m && S.draft?.editing !== m.id) S.draft = { ...freshDraft(), mode: "edit", editing: m.id, title: m.title, dek: m.dek, body: chaptersToBody(m.chapters), tags: [...m.tags], look: m.look || "classic", accent: m.accent || "gold", vis: m.visibility };
    } else if (!S.draft || S.draft.editing || (q.from && S.draft.from !== q.from && S.draft.mode === "choose")) S.draft = freshDraft(q.from || null);
    const D = S.draft;
    const fromStory = D.from ? storyById(D.from) : null;
    const fromQ = fromStory && highlightText(fromStory) ? `<div class="fromq"><p class="note">Your version of a moment from <b>${esc(fromStory.title)}</b></p><p class="ctxq">${esc(highlightText(fromStory))}</p></div>` : "";
    const persist = () => save();

    function draw() {
      if (D.mode === "choose") {
        app.innerHTML = `<main class="wide tellpage"><div class="startpick"><h1>How do you want to start?</h1><p class="startpick-sub">Either way, you edit everything before anyone sees it.</p>${fromQ}
          <div class="startpick-cards">
            <button type="button" class="startcard tell" data-mode="tell"><span class="startcard-ic">${I.mic}</span><b>Talk or jot it down</b><span>Say it or type it however it comes out, in any order. We take out the ums and repeats and suggest sections and a title. Your sentences stay yours.</span><em>Start talking →</em></button>
            <button type="button" class="startcard write" data-mode="edit"><span class="startcard-ic">${I.pen}</span><b>Write it yourself</b><span>Go straight to the editor with a live preview. Ask for a polish anytime if you want sections and a title suggested.</span><em>Open the editor →</em></button>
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
        <button type="button" class="link c-back" data-back>← Other ways to start</button>
        <header class="c-head"><h1>Talk it through, or jot it down.</h1><p>${STARTER} Start anywhere, in any order. Rough is fine.</p></header>${fromQ}
        <div class="c-box${listening ? " live" : ""}"><div class="c-body"><textarea class="c-text" rows="8" placeholder="Tap the mic and talk, or start typing here." aria-label="Your story">${esc(D.takes)}</textarea></div>
          <div class="c-bar">${Speech ? `<button type="button" class="c-mic${listening ? " on" : ""}" aria-pressed="${listening}" data-mic aria-label="${listening ? "Pause" : "Talk"}">${I.mic}</button>` : ""}
            <span class="c-state">${listening ? '<i class="c-dot"></i>Listening' : !Speech ? "Type your story" : D.spoken ? "Paused" : "Tap to talk"}</span><span class="c-fill"></span>
            <span class="c-count">${total ? `${total.toLocaleString()} ${total === 1 ? "word" : "words"}` : ""}</span>
            ${D.spoken || !total ? `<button class="btn" data-shape="shape"${total ? "" : " disabled"}>Turn into a story</button>` : `<button class="c-ghost" data-shape="asis">Keep as written</button><button class="btn" data-shape="organize">Help me organize</button>`}</div></div>
        <p class="err c-err" hidden></p>
        <p class="c-foot">No audio is recorded. Your words stay in this browser, and nothing is published until you approve it.</p>
        ${!D.takes ? '<button type="button" class="c-ghost c-example" data-example>Load the example telling (fictional)</button>' : ""}</div></main>`;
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
      return `<article class="lv look-${D.look} accent-${D.accent}"><h1 class="st">${esc(D.title || "Untitled")}</h1>${D.dek ? `<p class="dek">${esc(D.dek)}</p>` : ""}
        <div class="lv-body">${ch.map((c, i) => `<section>${ch.length > 1 ? `<h2 class="chap"><em>${ROM[i] || i + 1}</em>${esc(c.title)}</h2>` : ""}${c.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</section>`).join("")}</div></article>`;
    }
    function drawStudio() {
      const words = wordCount(D.body.replace(/^#{1,3}\s.*$/gm, ""));
      const custom = D.tags.filter((t) => !THEMES.includes(t)), p = S.profile;
      const mini = (k) => {
        const desc = p.description || "Your description";
        const primary = k === "anonymous" ? "Anonymous writer" : k === "named" ? p.name || "Your name" : desc;
        const secondary = k === "anonymous" ? null : k === "named" ? desc : p.affiliation || null;
        return `<span class="mini-by" aria-hidden="true"><i class="${k === "anonymous" ? "anon" : ""}">${k === "named" ? esc((p.name || "Y").trim()[0]?.toUpperCase()) : ""}</i><span><em>${esc(primary)}</em>${secondary ? `<span>${esc(secondary)}</span>` : ""}</span></span>`;
      };
      app.innerHTML = `<main class="wide tellpage"><div class="tell review studio">
        <div class="studio-top">
          ${D.editing ? `<a class="link" href="#/story/${D.editing}">← Back to your story</a>` : `<button type="button" class="link" data-over>← Start over</button><span class="saved-note">${words ? "Draft saved on this device" : "New story"}</span>`}
          <details class="info"><summary aria-label="How this works">${I.info}</summary><p>Polish is optional: it suggests sections and a title (and takes out the ums from anything you talked through), without rewriting your sentences. In this prototype it runs simple rules in the browser instead of Claude. Nothing goes out until you publish.</p></details>
          <div class="viewtabs" role="tablist" aria-label="Edit or preview"><button type="button" role="tab" aria-selected="${view === "edit"}" data-view="edit">Edit</button><button type="button" role="tab" aria-selected="${view === "preview"}" data-view="preview">Preview</button></div>
          <button type="button" class="tool-btn" data-polish${words < 15 ? ' disabled title="Write a few sentences first"' : ' title="Suggest sections and a title"'}>${I.spark} Polish</button>
          <button type="button" class="btn" data-pub>${D.editing ? "Save changes…" : "Publish…"}</button>
        </div>
        ${D.note ? `<div class="polished" role="status"><span>${esc(D.note)}</span>${D.before ? '<button type="button" class="link" data-undo>Undo polish</button>' : ""}</div>` : ""}
        <p class="err studio-err" hidden></p>
        <div class="studio-cols" data-view="${view}">
          <div class="studio-edit">${fromQ}
            ${!D.body && !D.editing ? '<button type="button" class="link quiet" data-example>Load the example telling (fictional, as if spoken)</button>' : ""}
            <textarea class="doc-title" aria-label="Title" rows="1" placeholder="Title" name="title">${esc(D.title)}</textarea>
            <textarea class="doc-dek" aria-label="Subtitle" rows="1" placeholder="Add a subtitle (optional)" name="dek">${esc(D.dek)}</textarea>
            <textarea class="proto-body" aria-label="Story" name="body" placeholder="Tell it here. Leave a blank line between paragraphs.">${esc(D.body)}</textarea>
            <p class="proto-hint">Prototype editor: a blank line starts a new paragraph, and a line that starts with <code>## </code> starts a new section. The app uses a rich text editor here.</p>
          </div>
          <div class="studio-prev" aria-label="Preview">
            <div class="prev-hd"><span class="lbl">Preview</span>
              <span class="prev-looks" role="radiogroup" aria-label="Look">${LOOKS.map(([k, n, b]) => `<button type="button" role="radio" aria-checked="${D.look === k}" title="${b}" data-look="${k}">${n}</button>`).join("")}</span>
              <span class="prev-sw" role="radiogroup" aria-label="Accent color">${ACCENTS.map(([k, n, c]) => `<button type="button" role="radio" aria-checked="${D.accent === k}" title="${n}" aria-label="${n}" data-accent="${k}"><i style="background:${c}"></i></button>`).join("")}</span></div>
            <div class="prev-paper">${previewHtml()}</div>
          </div>
        </div>
        <dialog class="pubdlg"><form method="dialog">
          <h2>${D.editing ? "Save your changes" : "Before it goes out"}</h2>
          <div class="fld"><span>Themes <small>(up to 3)</small></span>
            <div class="chips">${[...THEMES, ...custom].map((t) => `<button type="button" aria-pressed="${D.tags.includes(t)}" data-tag="${esc(t)}">${esc(t)}</button>`).join("")}</div>
            <div class="addtag"><input name="newtag" maxlength="24" aria-label="Add your own theme" placeholder="${D.tags.length >= 3 ? "Unpick one to add your own" : "Add your own"}"${D.tags.length >= 3 ? " disabled" : ""}></div></div>
          <div class="fld"><span>Who sees it as yours</span><div class="viscards" role="radiogroup" aria-label="Who sees it as yours">${VIS.map(([k, l, h]) => `<button type="button" role="radio" aria-checked="${D.vis === k}" data-vis="${k}"><b>${l}</b>${mini(k)}<small>${h}</small></button>`).join("")}</div></div>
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
        if (D.body.trim() && !confirm("Start over? This draft will be cleared from this device.")) return;
        S.draft = freshDraft(D.from); save(); route(); return;
      }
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
      const fields = { title: D.title.trim(), dek: D.dek.trim(), tags: D.tags, chapters, visibility: D.vis, look: D.look, accent: D.accent };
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
      const lines = mergeByPara(S.hl.filter((h) => h.story_id === s.id)).map((h) => ({ text: s.chapters[h.c]?.paragraphs[h.p]?.slice(h.start ?? 0, h.end ?? undefined) || "", c: h.c, p: h.p })).filter((l) => l.text);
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
    if (tab === "published") body = published.length === 0 ? '<p class="note">Nothing yet. <a href="#/write">Write your first story</a>: talk it through or type it.</p>'
      : `<ol class="idx">${pubShown.map((s) => `<li><a href="#/story/${s.id}" class="idx-row"><span class="idx-date">${fmtDate(s.created_at)}</span><span class="idx-main"><span class="idx-t">${esc(s.title)}</span>${s.dek ? `<span class="idx-d">${esc(s.dek)}</span>` : ""}
          <span class="idx-meta"><span class="vis vis-${s.visibility}">${VIS_LABEL[s.visibility]}</span>${s.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</span></span>
          <span class="idx-nums"><span>${readMinutes(s)} min read</span><span>${plural(act.get(s.id)?.highlights || 0, "highlight")}</span><span>${plural(act.get(s.id)?.comments || 0, "comment")}</span></span></a></li>`).join("")}</ol>`;
    else if (tab === "collections") {
      const shown = mine.filter((c) => !q || `${c.title} ${c.note}`.toLowerCase().includes(q));
      body = `<p class="idx-note">Organize stories, yours and other people's, into collections. Save any story into one from its Save button. Private collections are only for you; public ones show on Collections for everyone.</p>
        <div class="mycolls"><a href="#" class="ccard newc" data-newcoll><span class="newc-plus" aria-hidden="true">+</span><span class="ct">New collection</span><span class="cn">Gather stories, yours or anyone's, around a question or a moment. It stays private until you make it public.</span></a>
          ${shown.map((c) => `<div class="ccard stack mine">${I.ribbon}<a href="#/collections/${c.id}" class="mine-open"><span class="ck">${I.stack}${plural(c.count, "story", "stories")}</span><span class="ct">${esc(c.title)}</span>${c.note ? `<span class="cn">${esc(c.note)}</span>` : ""}</a>
            <span class="mine-ft">${ptog(c)}<a href="#/collections/${c.id}" class="link">Edit</a></span></div>`).join("")}</div>`;
    } else if (tab === "saved") body = saved.length === 0 ? '<p class="note">Stories you save while reading land here, for the next time the decision comes back.</p>'
      : `<ol class="idx">${savedShown.map((s) => `<li><a href="#/story/${s.id}" class="idx-row"><span class="idx-date">${fmtDate(s.created_at)}</span><span class="idx-main"><span class="idx-t">${esc(s.title)}</span>${s.dek ? `<span class="idx-d">${esc(s.dek)}</span>` : ""}<span class="idx-meta"><span class="vis">${esc(byline(s).primary)}</span>${s.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</span></span></a></li>`).join("")}</ol>`;
    else body = groups.length === 0 ? '<p class="note">Sentences you highlight and comments you leave while reading land here. Other readers only ever see a count of your highlights.</p>'
      : hlShown.map(({ story, lines, comments }) => `<div class="entry myhl"><a href="#/story/${story.id}" class="t">${esc(story.title)}</a><div class="byline">${esc(byline(story).primary)}</div>
          ${lines.map((l) => `<a href="#/story/${story.id}?open=${l.c}:${l.p}" class="myq">${esc(l.text)}</a>`).join("")}
          ${comments.map((m) => `<a href="#/story/${story.id}${m.c == null ? "" : `?open=${m.c}:${m.p}`}" class="mycm">${m.quote ? `<span class="mycm-q">${esc(m.quote)}</span>` : ""}<span class="mycm-b">${esc(m.body)}</span><span class="mycm-m">${I.comment}${m.reply ? "Your reply" : (m.kind && KIND[m.kind]) || "Your comment"} · ${fmtDate(m.at)}</span></a>`).join("")}</div>`).join("");

    app.innerHTML = `<main class="wide mepage">
      <header class="masthead"><span class="mh-av" aria-hidden="true">${esc(name.trim()[0]?.toUpperCase())}</span>
        <div class="mh-who"><p class="kicker mh-kick">Your stories</p><h1>${esc(name)}</h1>${sub ? `<p class="mh-sub">${esc(sub)}</p>` : ""}${p.bio ? `<p class="mh-bio">${esc(p.bio)}</p>` : ""}
          <p class="mh-stats"><span><b>${published.length}</b> ${published.length === 1 ? "story" : "stories"}</span><span><b>${totalWords.toLocaleString()}</b> words</span><span><b>${reached}</b> highlights and comments from readers</span>${since ? `<span>Writing since ${since}</span>` : ""}</p></div>
        <div class="mh-act"><a href="#/write" class="btn">${I.pen} Write a story</a><button type="button" class="btn line" data-editprofile>Edit profile</button></div></header>
      <div class="idx-bar"><nav class="ptabs" aria-label="Your lists">
          <a href="${link({ tab: "published", tag: undefined })}"${tab === "published" ? ' aria-current="page"' : ""}>Your stories <span class="count">${published.length}</span></a>
          <a href="${link({ tab: "collections", tag: undefined })}"${tab === "collections" ? ' aria-current="page"' : ""}>Collections <span class="count">${mine.length}</span></a>
          <a href="${link({ tab: "saved", tag: undefined })}"${tab === "saved" ? ' aria-current="page"' : ""}>Saved <span class="count">${saved.length}</span></a>
          <a href="${link({ tab: "highlights", tag: undefined })}"${tab === "highlights" ? ' aria-current="page"' : ""}>Highlights &amp; comments <span class="count">${hlCount}</span></a></nav>
        <form class="idx-search" role="search">${I.search.replace("<svg", '<svg width="16" height="16"')}<input name="q" value="${esc(qParam)}" placeholder="Search titles, themes and words" aria-label="Search"></form></div>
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
    list.forEach((h) => { const k = keyOf(h.c, h.p); by.set(k, [...(by.get(k) || []), h]); });
    return [...by.values()].flatMap((l) => mergeRuns(l.map((h) => ({ start: h.start ?? 0, end: h.end ?? 1e9 })), "").map((r) => ({ c: l[0].c, p: l[0].p, start: r.start, end: r.end === 1e9 ? null : r.end })));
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
    const t = prompt("Name your collection, e.g. Before my first job");
    if (!t?.trim()) return;
    const id = newId("col");
    S.collections.unshift({ id, title: t.trim().slice(0, 120), note: "", published: false, created_at: new Date().toISOString(), entries: [] });
    save(); go(`#/collections/${id}`);
  }

  function editProfile() {
    const p = S.profile, d = document.createElement("dialog");
    d.className = "pubdlg";
    d.innerHTML = `<form method="dialog"><h2>Your profile</h2>
      <label class="fld"><span>Name <small>(shown only on stories you publish as Named)</small></span><input name="name" value="${esc(p.name)}"></label>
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
      <header class="feed-intro"><p class="kicker dateline">Collections</p><h1 class="ed-h1">Stories, gathered by hand</h1>
        <p class="standfirst">Readers and writers stack stories around a moment: recruiting season, a first job, a hard switch. Make your own from any story's Save button.</p>
        <div class="ed-actions"><button type="button" class="btn sm" data-newcoll>Start a collection</button><a href="#/collections/passages" class="link">The lines readers keep highlighting</a></div></header>
      <ol class="ed-index">${list.map((c, i) => { const season = seasonLabel(c); return `<li><a href="#/collections/${c.id}" class="ed-entry"><span class="cnum" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
        <span class="ed-entry-main"><span class="kicker">${season ? `${esc(season)} · ` : ""}${plural(c.count, "story", "stories")}${c.example ? '<span class="example">Example</span>' : ""}</span><span class="post-t">${esc(c.title)}</span>${c.note ? `<span class="post-d">${esc(c.note)}</span>` : ""}<span class="post-meta">Picked by ${esc(c.curator)}</span></span></a></li>`; }).join("")}</ol>
      ${list.length === 0 ? '<p class="note">No collections yet. Start one from any story\'s Save button.</p>' : ""}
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
      <a href="#/collections" class="cback">← Collections</a>
      ${c.mine ? `<div class="cowner"><span>Your collection. Private means only you can see it; public shows it on Collections.</span>
        ${ptog(c)}
        <button type="button" class="btn line sm" data-rename>Rename</button><button type="button" class="link" data-del>Delete</button></div>` : ""}
      <header class="chead enter">${I.ribbon}<span class="ckick">${season ? `${esc(season)} · ` : ""}${plural(c.count, "story", "stories")}${c.example ? '<span class="example">Example</span>' : ""}</span>
        <h1>${esc(c.title)}</h1>${c.note ? `<p class="cnote">${esc(c.note)}</p>` : ""}<p class="ccur">Picked by <b>${esc(c.curator)}</b></p></header>
      <div class="cbody"><ol class="centries">${c.entries.map((e, i) => `<li><span class="cnum" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><div>${e.why ? `<p class="cwhy">${esc(e.why)}</p>` : ""}
          <a href="#/story/${e.id}" class="cstory"><span class="ct">${esc(e.title)}</span><span class="cd">${esc(e.dek)}</span><span class="byline"><b>${esc(e.who)}${e.example ? '<span class="example">Example</span>' : ""}</b>${esc(e.whoMore || "")}</span></a>
          ${c.mine ? `<button type="button" class="link sm" data-rm="${e.id}">Remove from collection</button>` : ""}</div></li>`).join("")}</ol>
        <aside class="crail">${themes.length ? `<section><span class="lbl">Themes in here</span><div class="crail-tags">${themes.map((t) => `<span>${esc(t)}</span>`).join("")}</div></section>` : ""}
          ${more.length ? `<section><span class="lbl">More collections</span>${more.map((o) => `<a href="#/collections/${o.id}">${esc(o.title)}<small>${plural(o.count, "story", "stories")}</small></a>`).join("")}</section>` : ""}
          <section><a href="#/collections/passages" class="crail-anth">The lines readers keep highlighting →</a></section></aside></div>
      ${!c.entries.length ? `<p class="note">No stories in this collection yet. Open any story and use Save to add it here.</p>` : ""}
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
    app.innerHTML = `<main class="wide"><div class="cpass"><a href="#/collections" class="cback">← Collections</a>
      <header class="chead"><h1>The lines readers keep highlighting</h1><p class="dek">The most highlighted sentences across every story. Readers only ever see the counts, never who. Each one opens in its story.</p></header>
      <div class="pgrid">${list.map((p) => `<a href="#/story/${p.storyId}?open=${p.chapter}:${p.paragraph}" class="pq"><q><span class="sweep">${esc(p.text)}</span></q><span class="pn">${plural(p.n, "reader")} highlighted this</span><span class="pfrom"><b>${esc(p.title)}</b>${esc(p.who)}${p.example ? '<span class="example">Example</span>' : ""}</span></a>`).join("")}</div>
      ${!list.length ? '<p class="note">Nothing highlighted enough yet.</p>' : ""}</div></main>`;
  }

  // A writer's page (src/components/WriterPage.tsx)
  function WriterPage(key) {
    const stories = allStories().filter((s) => s.seed_author_key === key);
    if (!stories.length) return NotFound();
    const head = stories[0];
    app.innerHTML = `<main class="wide"><div class="topbar"><a href="#/">← Explore</a></div><div class="profile">
      <div><h1 class="st">${esc(head.author_description)}${head.example ? '<span class="example">Example</span>' : ""}</h1><p class="dek">${esc(head.author_affiliation || "")}</p>${head.author_bio ? `<p>${esc(head.author_bio)}</p>` : ""}</div>
      <div><div class="listhd"><span class="lbl">${plural(stories.length, "story", "stories")}</span></div>
        ${stories.map((s) => `<a href="#/story/${s.id}" class="entry"><div class="t">${esc(s.title)}</div><p class="d">${esc(s.dek)}</p><div class="tags">${s.tags.map((t) => `<span>#${esc(t)}</span>`).join("")}</div></a>`).join("")}</div></div></main>`;
  }

  function NotFound() {
    app.innerHTML = `<main class="wide"><div class="topbar"><a href="#/">← Explore</a></div><h1 class="st">Nothing here</h1><p class="dek">That page doesn't exist in the prototype, or the story was unpublished.</p></main>`;
  }

  route();
})();

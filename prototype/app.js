// Applied Teaming, frontend-only prototype. No sign-in, no server: the seed data in data.js plus whatever you do here,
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
    home: svg('<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1Z"/>'),
    market: svg('<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0"/><path d="M5.5 12.2V20h13v-7.8"/><path d="M10 20v-4.5h4V20"/>'),
    spark: '<svg class="ic" viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M12 2.5c.6 4.6 2.6 7.6 7.5 9.5-4.9 1.9-6.9 4.9-7.5 9.5-.6-4.6-2.6-7.6-7.5-9.5 4.9-1.9 6.9-4.9 7.5-9.5Z"/></svg>',
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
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
    unlock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.7-1.5"/></svg>',
    globe: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18"/></svg>',
    spark: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.5h.01"/>'),
    ribbon: '<svg class="ribbon" viewBox="0 0 18 30" aria-hidden="true"><path d="M0 0h18v30l-9-7-9 7z"/></svg>',
    comment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h14v10H10l-5 4z"/></svg>',
  };
  const logo = () => `<svg class="logo-mark" width="26" height="26" viewBox="320 230 600 600" aria-hidden="true"><defs><clipPath id="logo-back"><polygon points="360,410 712,245 712,597 360,752"/></clipPath></defs><polygon points="360,410 712,245 712,597 360,752" fill="currentColor"/><polygon points="538,465 881,311 881,662 538,816" fill="none" stroke="currentColor" stroke-width="18" stroke-linejoin="miter"/><polygon points="538,465 881,311 881,662 538,816" fill="none" stroke="var(--bg)" stroke-width="8" stroke-linejoin="miter" clip-path="url(#logo-back)"/></svg><span class="logo-text"><span class="logo-word">Applied Teaming</span></span>`;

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
  // Prototype only: Emma, the example reader, starts with a library of her own: stories she saved, lines she
  // highlighted, a few comments and what she has read. Lines are found by their text, so offsets stay right.
  const EMMA = {
    palette: [
      { key: "c-emma-stay", name: "If I stay in academia", swatch: "#8cc79a" },
      { key: "c-emma-go", name: "If I go to industry", swatch: "#86b2e6" },
      { key: "c-emma-ask", name: "Ask my advisor", swatch: "#eb9ab0" },
    ],
    saved: ["39dc25dd", "e9956caa", "1269d44e", "c20deae2", "4470c9b9"],
    read: ["4470c9b9", "73ed53b5", "c20deae2", "785fe45b", "1269d44e", "e9956caa", "39dc25dd"],
    hl: [
      ["39dc25dd", "That hour decided more than any paper did.", 2, "gold"],
      ["39dc25dd", "ask a current student what a bad week looks like, ask who they eat lunch with, ask what happened to the last person who left early", 2, "c-emma-stay"],
      ["e9956caa", "My advisor asked what experiment I was avoiding by polishing this one.", 4, "c-emma-ask"],
      ["e9956caa", "Whenever someone in lab meeting asked a question I could not answer, I promised a new supplementary figure instead of saying I did not know.", 4, "gold"],
      ["1269d44e", "I started to suspect the spreadsheet was measuring my mood", 9, "c-emma-go"],
      ["1269d44e", "what do I want a normal Tuesday to look like in five years?", 9, "c-emma-go"],
      ["c20deae2", "I keep coming back to the same question and nobody is paid to answer it.", 12, "c-emma-stay"],
      ["4470c9b9", "good product people don't solutions-engineer", 16, "c-emma-go"],
      ["73ed53b5", "said the new topic sounded like the old one, just honest about what I cared about", 6, "c-emma-ask"],
      ["785fe45b", "Stepping out of it for one semester was the first time I could hear my own reasons.", 7, "c-emma-stay"],
      ["c20deae2", "A PhD is five or six years of not deciding certain things, and I knew that going in.", 12, "c-emma-stay"],
      ["39dc25dd", "Nobody told me I'd spend five years with the people.", 2, "c-emma-stay"],
      ["785fe45b", "I don't know if a PhD was the right call.", 7, "c-emma-stay"],
      ["871203b4", "Keep it short, ask a real question, and don't apologize for writing.", 20, "c-emma-stay"],
      ["9b21faab", "In the end my mother asked one question: will you be able to explain why, in five years?", 25, "c-emma-stay"],
      ["d1a24c54", "What I actually looked forward to was the end of the week, when I cleaned up the data and made the plots.", 30, "c-emma-stay"],
      ["1269d44e", "Every honest answer I wrote for that row was in the second column.", 9, "c-emma-go"],
      ["4470c9b9", "They ask questions without hesitation, and they don't go to the solution.", 16, "c-emma-go"],
      ["d1a24c54", "I don't fully know whether I left biology or just moved to a different part of it.", 30, "c-emma-go"],
      ["ce6154f4", "The job is to find out what they were actually trying to do.", 34, "c-emma-go"],
      ["e6e23e3f", "In product, finding the right question is the job.", 38, "c-emma-go"],
      ["c7bfa71e", "I didn't think of it as a product document.", 40, "c-emma-go"],
      ["203854d4", "I realized I wanted to stay for the part after the recommendation, when it actually has to work.", 45, "c-emma-go"],
      ["9497c6e4", "The team asked me what I wanted to learn, not what I already knew.", 50, "c-emma-go"],
      ["398b6815", "A former manager asked me to describe the best day I'd had at work.", 52, "c-emma-go"],
      ["ffed0fb4", "A year in, I realised I'd never asked what I wanted the work to be for.", 55, "c-emma-go"],
      ["d9c753b2", "She read every line out loud and asked, 'What did you actually do?'", 60, "c-emma-go"],
      ["e9956caa", "I had listed it in my thesis outline as 'future work' for eight months.", 4, "c-emma-ask"],
      ["73ed53b5", "I wrote three versions of the email and sent none.", 6, "c-emma-ask"],
      ["8a7315f7", "My first manager ended every one-on-one with the same question: why does this project matter to you?", 22, "c-emma-ask"],
      ["0c0f1d1b", "I ask what they'd choose if nobody would ever find out.", 28, "c-emma-ask"],
      ["dcceb985", "There was no breather, and no room to ask the longer questions: what am I really trying to get out of a job?", 18, "gold"],
      ["0c0f1d1b", "They want someone who has been there to tell them it's allowed.", 28, "gold"],
      ["28b2ce40", "You learn to ask the second question, and then to be quiet.", 65, "gold"],
    ],
    done: [["73ed53b5", "I wrote three versions of the email and sent none."]],
    comments: [
      ["e9956caa", "My advisor asked what experiment I was avoiding by polishing this one.", "I have a figure like this right now. Asking myself this before my committee meeting.", "same", 4],
      ["39dc25dd", "ask a current student what a bad week looks like", "Saving this for visit weekend. I'm hosting two prospective students in March.", null, 2],
      ["4470c9b9", "good product people don't solutions-engineer", "Does this hold for research roles too, where the customer is a reviewer?", "question", 16],
    ],
  };
  function emmaLibrary() {
    const byPre = (pre) => SEED.stories.find((x) => x.id.startsWith(pre));
    const find = (st, text) => { for (const [c, ch] of st.chapters.entries()) for (const [p, t] of ch.paragraphs.entries()) { const i = t.indexOf(text); if (i >= 0) return { c, p, start: i, end: i + text.length }; } return null; };
    const ago = (d) => new Date(Date.now() - d * 864e5 - 3 * 36e5).toISOString();
    const hl = [], comments = [];
    EMMA.hl.forEach(([pre, text, d, color]) => { const st = byPre(pre), at = st && find(st, text); if (at) hl.push({ story_id: st.id, ...at, color, at: ago(d) }); });
    EMMA.comments.forEach(([pre, text, body, kind, d], k) => { const st = byPre(pre), at = st && find(st, text);
      if (at) comments.push({ id: `c-emma-${k}`, story_id: st.id, parent_id: null, body, created_at: ago(d), chapter: at.c, paragraph: at.p, start_offset: at.start, end_offset: at.end, quote: text, kind }); });
    const ids = (list) => list.map((pre) => byPre(pre)?.id).filter(Boolean);
    const hlDone = {};
    EMMA.done.forEach(([pre, text]) => { const st = byPre(pre), at = st && find(st, text); if (at) hlDone[`${st.id}:${at.c}:${at.p}:${at.start}`] = true; });
    // what she's highlighted, she's read: older reading first, then the seeded order
    const opened = [...new Set([...hl.map((h) => h.story_id).reverse(), ...ids(EMMA.read)])];
    return { saved: ids(EMMA.saved), opened, hl, comments, palette: EMMA.palette, hlDone };
  }
  // what Emma has written on each lens's page in her Library
  const EMMA_PAGES = {
    "c-emma-stay": "Stay if the questions still feel like mine by spring.\nAsk two fourth-years what changed for them in year three.",
    "c-emma-go": "Roles I'd actually want: research engineer, product for science tools.\nAsk Ben how the spreadsheet ended.",
    "c-emma-ask": "For Thursday: am I polishing figures to avoid the next experiment? Is a topic change on the table?",
  };
  const fresh = () => ({
    profile: { name: "Emma", description: "Second-year grad student", affiliation: "UC Berkeley", bio: "" }, verified: ["berkeley", "stanford"],
    saved: [], hl: [], comments: [], notes: [], stories: [], collections: [], draft: null, marks: true, legend: false, palette: [],
    ...emmaLibrary(), following: ["maya", "lena", "alex", "mei", "omar"], lensNotes: { ...EMMA_PAGES }, emma: 6,
  });
  let S;
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { stored = {}; }
  S = { ...fresh(), ...stored };
  if (S.profile?.bio === "A fictional profile for the prototype. Edit it from Your stories.") S.profile = { ...S.profile, bio: "" }; // old default
  if (!S.profile?.name && S.profile?.description === "Example reader, second-year grad student") S.profile = { ...S.profile, name: "Emma", description: "Second-year grad student" }; // old default
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
  if (Object.keys(stored).length && stored.emma === 1) {
    const e = emmaLibrary(), colorBy = new Map(e.hl.map((h) => [`${h.story_id}:${h.c}:${h.p}:${h.start}`, h.color]));
    S.palette = [...(S.palette || []), ...e.palette.filter((c) => !(S.palette || []).some((x) => x.key === c.key))];
    S.hl = S.hl.map((h) => (h.color === "gold" && colorBy.has(`${h.story_id}:${h.c}:${h.p}:${h.start}`) ? { ...h, color: colorBy.get(`${h.story_id}:${h.c}:${h.p}:${h.start}`) } : h));
    S.hl = [...S.hl, ...e.hl.filter((h) => !S.hl.some((y) => y.story_id === h.story_id && y.c === h.c && y.p === h.p && y.start === h.start))];
    S.emma = 2; save();
  } else if (Object.keys(stored).length && !stored.emma) {
    const e = emmaLibrary(), has = (list, x, key) => list.some((y) => key(y) === key(x));
    S.saved = [...new Set([...(S.saved || []), ...e.saved])];
    S.opened = [...new Set([...e.opened, ...(S.opened || [])])];
    S.hl = [...(S.hl || []), ...e.hl.filter((h) => !has(S.hl || [], h, (y) => `${y.story_id}:${y.c}:${y.p}:${y.start}`))];
    S.comments = [...(S.comments || []), ...e.comments.filter((c) => !has(S.comments || [], c, (y) => y.id))];
    S.palette = [...(S.palette || []), ...e.palette.filter((c) => !(S.palette || []).some((x) => x.key === c.key))];
    S.emma = 2; save();
  }
  if (Object.keys(stored).length && (S.emma || 0) < 3) {
    S.verified = [...new Set([...(S.verified || []), "berkeley"])];
    if (S.profile?.affiliation === "Example University") S.profile = { ...S.profile, affiliation: "UC Berkeley" };
    S.emma = 3; save();
  }
  if (Object.keys(stored).length && (S.emma || 0) < 5 && !stored.lensNotes) { S.lensNotes = { ...EMMA_PAGES }; }
  if (Object.keys(stored).length && (S.emma || 0) < 4) { if (!stored.following) S.following = ["maya", "lena", "alex", "mei", "omar"]; S.emma = 4; save(); }
  if (Object.keys(stored).length && (S.emma || 0) < 5) { S.emma = 5; save(); }
  if (Object.keys(stored).length && (S.emma || 0) < 6) { // two months of reading for the Library's themes
    const e = emmaLibrary(), k = (y) => `${y.story_id}:${y.c}:${y.p}:${y.start}`;
    S.hl = [...(S.hl || []), ...e.hl.filter((h) => !(S.hl || []).some((y) => k(y) === k(h)))];
    S.opened = [...new Set([...e.opened, ...(S.opened || [])])];
    if (!stored.hlDone) S.hlDone = e.hlDone;
    S.emma = 6; save();
  }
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
      const entries = c.entries.filter((e) => by.has(e.id)).map((e) => ({ ...entryOf(by.get(e.id), e.why || ""), added: e.added || null }));
      return { id: c.id, title: c.title, note: c.note || "", curator: mine ? me() : c.curator, example: !!c.example, mine, owner: c.owner || null, exclusive: c.exclusive || null,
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
  // Exclusive collections open only to verified members of that school (prototype: S.verified holds the school keys)
  if (Object.keys(stored).length && (S.emma || 0) < 7) { S.verified = [...new Set([...(S.verified || []), "berkeley", "stanford"])]; S.emma = 7; save(); }
  // each members-only community has its own colors: a ground, a darker ground for hover, and an accent
  const X_COLORS = { berkeley: ["#003262", "#00254a", "#fdb515"], stanford: ["#8c1515", "#6f1010", "#ffffff"] };
  const xStyle = (g) => { const c = X_COLORS[g?.id || g]; return c ? `--x-bg:${c[0]};--x-bg2:${c[1]};--x-hi:${c[2]}` : ""; };
  const xAttr = (g) => { const v = xStyle(g); return v ? ` style="${v}"` : ""; };
  const canRead = (c) => !c.exclusive || (S.verified || []).includes(c.exclusive.id);
  const xclIcon = (c) => (canRead(c) ? I.unlock : I.lock);
  const xclTag = (c) => (c.exclusive ? `<span class="xcl${canRead(c) ? "" : " locked"}"${xAttr(c.exclusive)}>${xclIcon(c)}${esc(c.exclusive.label)}</span>` : "");
  const forExplore = (list) => list.filter((c) => c.published && c.count > 0 && inSeason(c) && !c.owner).sort((a, b) => Number(!!b.seasonEnd) - Number(!!a.seasonEnd));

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
  let cleanups = [], lastPath = null;
  const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };

  // The trail: the pages visited in this tab, so a back button returns to the page you came from (the last story,
  // a writer, a collection, Home with its filters) and to where you were on it. A new query on the same page updates
  // its step; arriving at the page before the current one counts as going back.
  const TRAIL = "at-trail";
  // a topic page (Home with a tag or a community) is its own page on the trail, so its back button leads to Home
  const pageOf = (h) => { const [path, qs = ""] = (h.replace(/^#/, "") || "/").split("?"); if (path !== "/") return path; const q = new URLSearchParams(qs), k = q.get("tag") ? `tag=${q.get("tag")}` : q.get("x") ? `x=${q.get("x")}` : ""; return k ? `/topic/${k}` : "/"; };
  const readTrail = () => { try { return JSON.parse(sessionStorage.getItem(TRAIL) || "[]"); } catch { return []; } };
  function stepTrail() {
    const here = location.hash || "#/", t = readTrail();
    let y = null;
    if (t.length) t[t.length - 1].y = scrollY;
    if (t.length && pageOf(t[t.length - 1].h) === pageOf(here)) t[t.length - 1].h = here;
    else if (t.length > 1 && pageOf(t[t.length - 2].h) === pageOf(here)) { t.pop(); y = t[t.length - 1].y; t[t.length - 1].h = here; }
    else t.push({ h: here, y: 0 });
    sessionStorage.setItem(TRAIL, JSON.stringify(t.slice(-40)));
    return y;
  }
  function trailLabel(h) {
    const [a, b] = pageOf(h).split("/").filter(Boolean);
    if (!a) return "Home";
    if (a === "topic") { const [k, v] = decodeURIComponent(b).split("="); return k === "x" ? v.charAt(0).toUpperCase() + v.slice(1) : `#${v}`; }
    if (a === "story") return storyById(b)?.title || "Story";
    if (a === "writer") { const st = allStories().find((x) => x.seed_author_key === decodeURIComponent(b)); return st ? byline(st).primary : "Writer"; }
    if (a === "collections" && b && b !== "passages") return collections().find((c) => c.id === b)?.title || "Collection";
    return { collections: "Collections", activity: "Activity", library: "Activity", market: "Marketplace", me: "Profile", write: "Create" }[a] || "Back";
  }
  // a back button to the previous page on the trail, or to the given page when there's none
  const smartBack = (fallback, label, cls = "") => {
    const t = readTrail(), prev = t.length > 1 ? t[t.length - 2].h : null;
    return prev ? backLink(prev, trailLabel(prev), cls) : backLink(fallback, label, cls);
  };

  function route() {
    const backY = stepTrail();
    cleanups.forEach((f) => f()); cleanups = [];
    document.documentElement.classList.remove("reelv-on");
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, qs] = raw.split("?");
    const q = Object.fromEntries(new URLSearchParams(qs || ""));
    const parts = path.split("/").filter(Boolean);
    // switching tabs on the same profile keeps the reader where they are (no jump to the top)
    const sameProfile = lastPath === path && parts[0] === "writer", keepY = scrollY, around = document.documentElement.scrollHeight - ($("main", app)?.offsetHeight || 0);
    lastPath = path;
    let active = "home";
    const [a, b] = parts;
    if (!a) Explore(q);
    else if (a === "story" && b) { const s = storyById(b); active = s?.mine ? "me" : "home"; StoryView(b, q); }
    else if (a === "write") { active = "write"; Write(q); }
    else if (a === "market") { active = "market"; Marketplace(q); }
    else if (a === "me" && (q.tab === "saved" || q.tab === "highlights")) { active = "activity"; Library({ tab: q.tab }); }
    else if (a === "me") { active = "me"; Me(q); }
    else if (a === "library" || a === "activity") { active = "activity"; Library(q); }
    else if (a === "collections" && b === "passages") Passages();
    else if (a === "collections" && b) CollectionPage(b);
    else if (a === "collections") CollectionsIndex();
    else if (a === "writer" && b) WriterPage(decodeURIComponent(b), q);
    else NotFound();
    renderNav(active);
    if (sameProfile) {
      const main = $("main", app);
      if (main && keepY > 0) main.style.minHeight = `${Math.max(0, keepY + innerHeight - around)}px`;
      window.scrollTo(0, keepY);
    } else if (backY != null && !q.open && !q.section) { window.scrollTo(0, backY); requestAnimationFrame(() => window.scrollTo(0, backY)); }
    else if (!q.open && !q.section) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  function renderNav(active) {
    const mine = active === "me";
    const label = me(), initial = (label.trim()[0] || "·").toUpperCase();
    const cur = (on) => (on ? ' aria-current="page"' : "");
    navEl.innerHTML = `
      <nav class="tabbar" aria-label="Main">
        <a href="#/" class="brand" aria-label="Applied Teaming, home">${logo()}</a>
        <div class="navtabs">
          <a href="#/" class="navtab"${cur(active === "home")}>${I.home}<span class="navtab-label">Home</span></a>
          <a href="#/activity" class="navtab"${cur(active === "activity")}>${I.shelf}<span class="navtab-label">Activity</span></a>
          <a href="#/market" class="navtab"${cur(active === "market")}>${I.market}<span class="navtab-label">Marketplace</span></a>
          <a href="#/write" class="navtab"${cur(active === "write")}>${I.plus}<span class="navtab-label">Create</span></a>
        </div>
        <a class="acct" href="#/me" aria-label="Profile"${mine ? ' aria-current="page"' : ""}><span class="acct-sum"${mine ? " data-on" : ""}><span class="acct-av" aria-hidden="true">${esc(initial)}</span><span class="acct-name">${esc(label)}</span></span></a>
      </nav>
`;
  }
  navEl.addEventListener("click", (e) => {
    const t = e.target.closest("[data-act]");
    if (t?.dataset.act === "reset") {
      if (confirm("Reset the prototype? Everything done here is cleared.")) { localStorage.removeItem(KEY); S = fresh(); route(); }
    }
  });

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
  const shelf = (title, sub, link, cards, cls = "") => {
    const id = `shelf-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    return `<section class="shelf${cls ? ` ${cls}` : ""}" aria-labelledby="${id}"><header class="shelf-h"><div><h2 id="${id}">${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div>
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
      <div class="card-stats"><span>${readMinutes(s)} min</span>${st?.highlights ? `<span class="cs-n" aria-label="${plural(st.highlights, "highlight")}">${HL_ICON}${st.highlights}</span>` : ""}${st?.comments ? `<span class="cs-n" aria-label="${plural(st.comments, "comment")}">${CM_ICON}${st.comments}</span>` : ""}</div></a>`;
  }
  function collectionCard(c, { by = true } = {}) {
    const season = seasonLabel(c), open = canRead(c);
    return `<a href="#/collections/${c.id}" class="card ccard2${open ? "" : " xlocked"}"><div class="cover stack ${toneOf(c.id)}"><span class="cover-k">${plural(c.count, "story", "stories")}${c.example ? '<span class="cover-ex">Example</span>' : ""}${xclTag(c)}</span>${open ? `<ol>${c.entries.slice(0, 3).map((e) => `<li>${esc(e.title)}</li>`).join("")}</ol>` : `<span class="xcover">${I.lock}</span>`}</div>
      ${by && c.curator ? `<div class="card-by">${avatar(c.curator)}<span class="card-who"><span>Picked by</span><b>${esc(c.curator)}</b></span></div>` : ""}
      <h3 class="card-t">${esc(c.title)}</h3>${c.note ? `<p class="card-d">${esc(c.note)}</p>` : ""}${season ? `<div class="card-stats"><span>${esc(season)}</span></div>` : ""}</a>`;
  }
  const passageCard = (p) => `<a href="#/story/${p.storyId}?open=${p.chapter}:${p.paragraph}" class="card pcard"><blockquote>${esc(p.text)}</blockquote><div class="card-by">${avatar(p.who)}<span class="card-who"><b>${esc(p.who)}</b><span>${esc(p.title)}</span></span></div><div class="card-stats"><span>Highlighted by ${plural(p.n, "reader")}</span></div></a>`;

  // ---------------------------------------------------------------------------------------------------------------
  // Explore (src/app/page.tsx)
  // Search: every word of the query has to appear somewhere in a story (title, subtitle, topics, writer or the text),
  // in any order and in any form ("interviews" finds "interviewing"). Results are ranked: title and topic hits first.
  const Q_STOP = new Set("a an and are as at be but by for from how i in into is it me my of on or our so that the their them they this to was we were what when which who with you your about".split(" "));
  const qStem = (w) => { w = w.replace(/['’]s$/, ""); if (w.length > 7) w = w.replace(/(ement|ment)$/, ""); if (w.length > 5) w = w.replace(/(ing|ed|es|ly|er)$/, ""); else if (w.length > 4) w = w.replace(/(ed|es)$/, ""); w = w.length > 3 ? w.replace(/s$/, "") : w; return w.length > 5 ? w.replace(/e$/, "") : w; };
  const qWords = (t) => (String(t || "").toLowerCase().match(/[a-z0-9][a-z0-9'’+#-]*/g) || []);
  const qShared = (x, y) => { let i = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; return i; };
  // Ideas that go together: a search for one word also finds the others in its line (at a lower weight),
  // so "switching jobs" finds the story that says "I left the agency" and never uses either word.
  const Q_IDEAS = [
    "switch switching switched change changed changing pivot pivoted move moved moving leave leaving left quit quitting transition transitioned jump jumped shift shifted walk walked",
    "job jobs role roles work career careers position offer offers employment profession occupation",
    "major majors degree degrees field program concentration premed pre-med",
    "interview interviews interviewing recruiting recruiter recruiters hiring hire hired application applications apply applied resume resumes offer",
    "phd doctorate doctoral grad graduate advisor pi dissertation thesis lab research postdoc academia academic",
    "startup startups founder founders entrepreneurship entrepreneur company founding cofounder venture",
    "mentor mentors mentoring mentorship advisor coach sponsor guidance advice",
    "manager managers managing management boss lead leading director leadership",
    "family parents parent kids kid children daughter son dad mom father mother wife husband baby caring caregiver",
    "money salary pay paid compensation rent debt loans loan finances financial afford",
    "consulting consultant consultants case",
    "product pm apm",
    "engineer engineers engineering software developer developers coding code programmer programming swe tech",
    "data analytics statistics analyst analysis science scientist",
    "international visa immigrant immigration opt h1b abroad",
    "burnout burned tired exhausted stress stressed anxiety overwhelmed",
    "fail failed failure rejected rejection mistake mistakes fired layoff laid setback",
    "school college university undergrad undergraduate student students campus class classes",
    "first-gen firstgen first-generation generation",
    "promotion promoted raise title senior",
    "internship internships intern interns",
    "sales selling sell customers customer",
    "design designer designers ux",
    "nontraditional non-traditional unconventional unusual untraditional different",
    "doubt doubts unsure uncertain uncertainty imposter impostor confidence",
    "values purpose meaning meaningful fulfilling fulfillment happy happiness",
  ].map((line) => new Set(line.split(" ").map(qStem)));
  const qEdits = (x, y, max) => {
    if (Math.abs(x.length - y.length) > max) return max + 1;
    let prev = Array.from({ length: y.length + 1 }, (_, i) => i);
    for (let i = 1; i <= x.length; i++) {
      const cur = [i];
      for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1), i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1] ? prev[j - 2] + 1 : 99);
      prev = cur;
    }
    return prev[y.length];
  };
  let qIndex = null, qIndexN = -1, qVocab = null;
  function findStories(q) {
    const raw = qWords(q), words = raw.filter((w) => !Q_STOP.has(w)), typed = words.length ? words : raw;
    if (!typed.length) return null;
    const all = allStories();
    if (!qIndex || qIndexN !== all.length) {
      qIndexN = all.length;
      qVocab = new Map(); // stem -> a word as written, for fixing typos
      const bag = (t) => { const m = new Map(); qWords(t).forEach((w) => { const k = qStem(w); m.set(k, (m.get(k) || 0) + 1); if (!qVocab.has(k) || w.length < qVocab.get(k).length) qVocab.set(k, w); }); return m; };
      Q_IDEAS.forEach((g) => g.forEach((k) => { if (!qVocab.has(k)) qVocab.set(k, k); }));
      qIndex = all.map((st) => {
        const by = byline(st);
        return { id: st.id, title: bag(st.title), tags: bag((st.tags || []).join(" ")), who: bag([st.author_name, st.author_description, st.author_affiliation, st.author_school, by.primary, by.secondary].join(" ")), dek: bag(st.dek),
          body: bag((st.chapters || []).map((ch) => `${ch.title || ""} ${(ch.paragraphs || []).join(" ")}`).join(" ")), text: [st.title, st.dek].join(" ").toLowerCase() };
      });
    }
    // a word counts where it matches a whole word, starts one ("consult" finds "consulting"), or shares most of its start ("science", "scientist")
    const count = (m, t) => { let n = m.get(t) || 0; if (!n && t.length >= 3) m.forEach((v, k) => { if (k.startsWith(t) || (t.length >= 5 && k.length >= 5 && qShared(k, t) >= Math.max(5, Math.min(k.length, t.length) - 2))) n += v; }); return n; };
    const knows = (t) => qVocab.has(t) || [...qVocab.keys()].some((k) => k.startsWith(t) && t.length >= 3);
    // typos: a word nothing knows becomes the closest word the stories do use
    const said = [];
    const terms = typed.map((w) => {
      let t = qStem(w);
      if (!knows(t) && w.length >= 4) {
        const max = w.length > 6 ? 2 : 1;
        let best = null, bd = max + 1;
        qVocab.forEach((word, k) => { const d = Math.min(qEdits(t, k, max), qEdits(w, word, max)); if (d < bd || (d === bd && best && Math.abs(k.length - t.length) < Math.abs(best.length - t.length))) { bd = d; best = k; } });
        if (best && bd <= max) { said.push(qVocab.get(best)); t = best; } else said.push(w);
      } else said.push(w);
      const ideas = new Set();
      Q_IDEAS.forEach((g) => { if (g.has(t)) g.forEach((k) => { if (k !== t) ideas.add(k); }); });
      return { t, ideas: [...ideas] };
    });
    const fieldScore = (d, t) => 6 * Math.min(1, count(d.title, t)) + 5 * Math.min(1, count(d.tags, t)) + 4 * Math.min(1, count(d.who, t)) + 3 * Math.min(1, count(d.dek, t)) + Math.min(2, Math.log(1 + count(d.body, t)));
    // related words only count as whole words, and for less
    const near = (d, k) => 6 * Math.min(1, d.title.get(k) || 0) + 5 * Math.min(1, d.tags.get(k) || 0) + 3 * Math.min(1, d.dek.get(k) || 0) + Math.min(2, Math.log(1 + (d.body.get(k) || 0)));
    const phrase = raw.join(" "), out = new Map();
    qIndex.forEach((d) => {
      let score = 0;
      for (const { t, ideas } of terms) {
        let sc = fieldScore(d, t);
        if (ideas.length) { const alt = ideas.map((k) => near(d, k)).sort((x, y) => y - x); sc += 0.5 * (alt[0] || 0) + 0.15 * (alt[1] || 0); }
        if (sc < 0.6) return;
        score += sc;
      }
      if (raw.length > 1 && d.text.includes(phrase)) score += 6;
      out.set(d.id, score);
    });
    // drop the long tail: a result has to be at least a third as strong as the best one
    const top = Math.max(0, ...out.values());
    out.forEach((v, k) => { if (v < top * 0.34) out.delete(k); });
    out.said = said.join(" ") === typed.join(" ") ? "" : said.join(" ");
    return out;
  }

  // ---- Find similar (shared by the story reader and the Library)
  const SIM_STOP = new Set("a an and are as at be been but by can could did do does for from had has have he her his i if in into is it its just me my not of on or our out she so some than that the their them then there these they this to up was we were what when which who will with would you your about after all also am any because before being both each even few got get how more most much no only other over own same such too very while one two really still back going go went made make thing things lot time way kind didn know felt feel like supposed month year day week told said say says tell asked came come took take around again every never always something anything nothing someone maybe actually probably first second last next later since until through during well little bit sure toward towards extremely heavy super pretty quite many".split(" "));
  const SIM_SAME = { scientist: "science", scientists: "science", pm: "product", pms: "product", economics: "econ", intern: "internship", interns: "internship" };
  const simStem = (w) => { w = w.replace(/['’]s$/, ""); if (SIM_SAME[w]) return SIM_SAME[w]; if (w.length > 7) w = w.replace(/(ement|ment)$/, ""); if (w.length > 5) w = w.replace(/(ing|ed|es|ly|er)$/, ""); else if (w.length > 4) w = w.replace(/(ed|es)$/, ""); w = w.length > 3 ? w.replace(/s$/, "") : w; return w.length > 5 ? w.replace(/e$/, "") : w; };
  const simToks = (t) => (String(t).toLowerCase().match(/[a-z][a-z'’-]+/g) || []).filter((w) => !SIM_STOP.has(w) && w.length > 2).map(simStem);
  let simIdx = null;
  // words plus neighbouring pairs ("data science"), so a phrase counts for more than its parts
  const simBag = (t) => { const w = simToks(t), out = [...w]; for (let i = 0; i + 1 < w.length; i++) out.push(`${w[i]} ${w[i + 1]}`); return out; };
  function simIndex() {
    if (simIdx) return simIdx;
    const docs = [], df = new Map();
    allStories().forEach((r) => {
      if (r.mine) return;
      const by = byline(r), tf = new Map(), sents = [];
      const add = (t, k = 1) => simBag(t).forEach((w) => tf.set(w, (tf.get(w) || 0) + k));
      add(r.tags.join(". "), 4); add(`${by.secondary || ""}. ${r.title}. ${r.dek || ""}`, 2);
      (r.chapters || []).forEach((ch, c) => (ch.paragraphs || []).forEach((para, p) => sentences(para).forEach(([a, b]) => {
        const bag = simBag(para.slice(a, b));
        bag.forEach((w) => tf.set(w, (tf.get(w) || 0) + 1));
        if (bag.length >= 5) sents.push({ c, p, a, b, set: new Set(bag) });
      })));
      tf.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1));
      docs.push({ r, tf, sents, len: [...tf.values()].reduce((x, y) => x + y, 0) });
    });
    const N = docs.length || 1;
    return (simIdx = { docs, df, idf: (w) => Math.log(1 + N / (0.5 + (df.get(w) || 0))) * (w.includes(" ") ? 1.8 : 1) });
  }
  function simText(text, skip = () => false) {
    const q = [...new Set(simBag(text))];
    const none = Object.assign([], { terms: [] });
    if (!q.length) return none;
    const { docs, df, idf } = simIndex(), uni = new Set(q.filter((w) => !w.includes(" ")));
    const picked = docs.filter((d) => !skip(d.r)).map((d) => {
      let sc = 0, n = 0;
      q.forEach((w) => { const f = d.tf.get(w); if (f) { sc += idf(w) * (1 + Math.log(f)); if (!w.includes(" ")) n++; } });
      return { d, n, score: sc / Math.log(40 + d.len) };
    }).filter((v) => v.n >= Math.min(2, uni.size)).sort((x, y) => y.score - x.score)
      .filter((v, i, all) => all.findIndex((o) => byline(o.d.r).primary === byline(v.d.r).primary) === i).filter((v, i, all) => v.score >= all[0].score * 0.5).slice(0, 6);
    const res = picked.map(({ d }) => {
      let best = null, top = 0;
      d.sents.forEach((x) => { let sc = 0; q.forEach((w) => { if (x.set.has(w)) sc += idf(w); }); sc /= Math.sqrt(6 + x.set.size); if (sc > top) { top = sc; best = x; } });
      if (!best) return null;
      const para = d.r.chapters[best.c].paragraphs[best.p], sent = para.slice(best.a, best.b), by = byline(d.r);
      const quote = sent.split(/(\s+)/).map((w) => { const k = simToks(w)[0]; return k && uni.has(k) ? `<b>${esc(w)}</b>` : esc(w); }).join("");
      return { id: d.r.id, title: d.r.title, who: by.primary, more: by.secondary || "", banner: d.r.banner || null, tone: toneOf(d.r.id), quote, href: href(`/story/${d.r.id}`, { at: `${best.c}:${best.p}:${best.a}` }) };
    }).filter(Boolean);
    // what it searched on, in the reader's own words: phrases first, then single words, strongest first
    const raw = (text.toLowerCase().match(/[a-z][a-z'’-]+|[.!?]/g) || []), toks = [];
    raw.forEach((w, i) => { if (/^[a-z]/.test(w) && !SIM_STOP.has(w) && w.length > 2) toks.push({ k: simStem(w), w, i }); });
    const pool = res.length ? picked.map((v) => v.d) : docs, weight = (k) => (df.get(k) ? idf(k) * (1 + pool.filter((d) => d.tf.get(k)).length) : 0);
    const cand = [];
    toks.forEach((t, j) => { const n = toks[j + 1]; if (n && n.i === t.i + 1) cand.push({ k: `${t.k} ${n.k}`, label: `${t.w} ${n.w}`, parts: [t.k, n.k] }); cand.push({ k: t.k, label: t.w, parts: [t.k] }); });
    const terms = [], used = new Set();
    cand.map((c) => ({ ...c, sc: weight(c.k) * (c.parts.length > 1 ? 1.6 : 1) })).filter((c) => c.sc > 0).sort((x, y) => y.sc - x.sc).forEach((c) => {
      if (terms.length >= 4 || c.parts.some((p) => used.has(p))) return;
      c.parts.forEach((p) => used.add(p)); terms.push(c.label);
    });
    return Object.assign(res, { terms });
  }
  // the Find similar panel: what was highlighted, what it's searching on, then the matches as cards to swipe
  function simSheet(res, quote, shown) {
    const terms = res.terms, said = terms.map((t, i) => `<span class="sx-term" style="--i:${i}">${esc(t)}</span>`).join("");
    const cards = res.map((x, i) => `<li style="--i:${i}"><a class="sx-card" href="${x.href}"><span class="sx-cv ${x.banner ? "has-img" : x.tone}"${x.banner ? ` style="background-image:url('${esc(x.banner)}')"` : ""}></span>
        <span class="sx-t">${esc(x.title)}</span><span class="sx-w"><b>${esc(x.who)}</b>${x.more ? ` · ${esc(x.more)}` : ""}</span><span class="sx-q">${x.quote}</span></a></li>`).join("");
    return `<div class="scrim" data-peekclose></div><div class="sheet simcard simx${shown ? " done" : ""}" role="dialog" aria-modal="false" aria-label="Find similar"><div class="grab" data-peekclose><span></span></div>
      <div class="sheet-body"><section class="mpeek sim sx"><button type="button" class="x" data-peekclose aria-label="Close">×</button>
        <p class="sx-from">${esc(quote)}</p>
        <p class="sx-find" aria-live="polite">${I.spark}<span class="sx-verb"><i>Finding stories on</i><i>Stories on</i></span>${said}<span class="sx-dots" aria-hidden="true"><i></i><i></i><i></i></span></p>
        <div class="sx-res">${res.length ? `<ol class="sx-row" data-swipe>${cards}</ol>
          ${res.length > 1 ? `<div class="sx-foot"><span class="sx-n">${res.length}</span><span class="pk-nav"><button type="button" data-swipe-by="-1" aria-label="Previous">${I.chevL}</button><button type="button" data-swipe-by="1" aria-label="Next">${I.chevR}</button></span></div>` : ""}` : `<p class="sim-none">Nothing yet.</p>`}</div>
      </section></div></div>`;
  }
  const simWait = (res) => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900 + 380 * Math.max(1, res.terms.length));

  function Explore({ q = "", tag = "", view = "", feed = "", x = "", xc = "", sec = "", sub = "" }) {
    const all = allStories(), act = activity();
    const term = q.trim().toLowerCase(), browsing = !term && !tag;
    if (view !== "all") return Feed({ feed, tag, q, x, xc, sec, sub });
    const found = term ? findStories(term) : null;
    const list = all.filter((s) => (!tag || s.tags.includes(tag)) && (!found || found.has(s.id))).sort((a, b) => (found ? found.get(b.id) - found.get(a.id) : 0));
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
        colls.length ? shelf("Collections", null, "#/collections", colls.map(bookLink), "shelf-books") : "",
        shelf("New stories", null, null, all.slice(0, SHELF).map(card)),
        passages.length ? shelf("Most highlighted", null, "#/collections/passages", passages.map(passageCard)) : "",
        ...byTopic.map(({ t, list: l }) => shelf(t.tag, null, topicHref(t.tag), l.map(card))),
        `<section class="x-all" id="all" aria-labelledby="x-all-h"><header class="shelf-h"><div><h2 id="x-all-h">All stories</h2></div></header>${loadMore("card-grid", all.slice(0, 120).map(card))}</section>`,
      ].join("");
    } else {
      body = `<section class="x-all" aria-labelledby="x-res-h"><header class="shelf-h"><div><h2 id="x-res-h">${term ? `Stories about “${esc(found?.said || q)}”` : esc(tag)}</h2>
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
  // Home: catching up on the collections you can read, exclusive ones included. A row of those collections (a ring
  // means something new), then one feed in varied shapes: a story told big, a writer's note on why they added one, a
  // line readers keep highlighting, a reader's comment, a story in brief. What you haven't opened comes first, then a
  // marker, then what you've seen.
  // Small touches that make a members-only community feel like its own place: a faint wash of its colors behind the feed when you're inside it, and its own sign-off.
  // one plain line under each topic's name
  const TOPIC_SUB = {
    Recruiting: "Getting hired: applications, interviews and offers.",
    Values: "Deciding what matters to you at work.",
    PhD: "Applying to a PhD, getting through it, or leaving.",
    Research: "Working in labs and on studies.",
    "Career switch": "Moving from one field to another.",
    Entrepreneurship: "Starting a company, or joining one early.",
    Mentors: "The people who helped, and how to find them.",
    Product: "Getting into product management and doing the job.",
    Consulting: "Getting into consulting, and getting out.",
    Family: "Work alongside parents, partners and kids.",
  };
  // Subtopics inside each topic: a name and the words that put a story there (in its title or subtitle, or said
  // a few times in the text). Ones with no stories don't show.
  const SUBTOPICS = {
    Recruiting: [["Interviews", /\binterview/], ["Resumes", /\bresumes?\b/], ["Offers", /\boffers?\b/], ["Internships", /\bintern(ship)?s?\b/], ["Applications", /\bappl(y|ied|ication)/]],
    Values: [["Saying no", /\b(turn(ed|ing)? down|said no|saying no)\b/], ["Money", /\b(money|salary|pay|rent)\b/], ["Family", /\b(family|parents|daughter|son|dad|mom)\b/], ["Doubt", /\b(doubt|unsure|wasted|afraid|scared)\b/]],
    PhD: [["Advisors", /\badvisors?\b/], ["Leaving academia", /\b(leav(e|ing) academia|industry)\b/], ["Choosing a PhD", /\b(appl(y|ied|ication)|chose|choosing|offers?)\b/], ["Changing topics", /\b(change|changing|switch(ed|ing)?) topics?\b/]],
    Research: [["Labs", /\blabs?\b/], ["Reaching out", /\b(email(ed)?|professor)\b/], ["Data", /\b(data|spreadsheets?|statistics)\b/]],
    "Career switch": [["Into product", /\bproduct\b/], ["Out of consulting", /\bconsulting\b/], ["Changing majors", /\bmajors?\b/], ["Out of the lab", /\b(lab|academia|research)\b/], ["From another field", /\b(nurse|philosophy|agency|support)\b/]],
    Entrepreneurship: [["Co-founders", /\b(co-?founder|friend)s?\b/], ["Early sales", /\b(sales|customers?)\b/], ["Turning down offers", /\b(turned down|offers?)\b/]],
    Mentors: [["Managers", /\bmanagers?\b/], ["Professors and advisors", /\b(professor|advisor)s?\b/], ["Resume feedback", /\bresumes?\b/], ["Mentoring others", /\b(mentoring|students)\b/]],
    Product: [["Breaking in", /\b(interview|intern(ship)?|out of school)s?\b/], ["Saying no", /\b(saying no|said no|no to)\b/], ["From another role", /\b(support|consulting|agency|engineer)\b/]],
    Consulting: [["Case interviews", /\bcase\b/], ["Leaving", /\b(leav(e|ing)|left)\b/], ["The work itself", /\b(client|deck|engagement|project)s?\b/]],
    Family: [["Parents", /\b(parents|dad|mom|father|mother)\b/], ["Kids", /\b(daughter|son|kids?|baby)\b/], ["Caregiving", /\b(caring|caregiv)/]],
  };
  // Inside a members-only school community the subtopics are about school itself. The first six always show (an
  // empty one opens to "Nothing yet."); the rest only when a story fits.
  const SCHOOL_SUBS = [
    ["Classes", /\b(class|classes|course|courses|lecture|lectures|professor|semester|syllabus)\b/, true],
    ["Majors", /\b(majors?|declar(e|ed|ing))\b/, true],
    ["Minors", /\bminors?\b/, true],
    ["Work study", /\b(work[- ]study|part[- ]time|campus job)\b/, true],
    ["Campus life", /\b(campus|dorm|roommates?|clubs?|library|dining hall|student group)\b/, true],
    ["Internships", /\bintern(ship)?s?\b/, true],
    ["Research", /\b(labs?|research)\b/], ["Advisors", /\badvisors?\b/], ["Recruiting", /\b(recruit(ing|er|ers)?|offers?|interviews?)\b/],
    ["Grad school", /\b(phd|grad(uate)? school|masters?)\b/], ["International", /\b(visa|international)\b/],
  ];
  // Topics and subtopics. "#" always means a topic. A subtopic only exists inside a topic and is written as a path,
  // #Topic/Subtopic (a lock in place of the # for a members-only community). A story's own paths are in st.subs.
  const subsOfTopic = (t) => (SUBTOPICS[t] || []).map((x) => x[0]);
  const pathHref = (path) => { const i = path.indexOf("/"); return href("/", { tag: path.slice(0, i), sub: path.slice(i + 1) }); };
  const pathTag = (path, cls = "") => { const i = path.indexOf("/"); return `<a class="ptag${cls ? " " + cls : ""}" href="${pathHref(path)}"><span aria-hidden="true">#</span>${esc(path.slice(0, i))}<i aria-hidden="true">/</i>${esc(path.slice(i + 1))}</a>`; };
  // what someone typed, read as a topic or a path: "#recruiting", "recruiting/interviews", "berkeley/classes"
  function readPath(v) {
    const m = v.trim().match(/^#?\s*([^/#]+?)\s*(?:\/\s*(.+?))?\s*$/);
    if (!m || (!v.trim().startsWith("#") && !m[2])) return null;
    const same = (a, b) => a.toLowerCase() === b.toLowerCase(), topic = SEED.themes.find((t) => same(t, m[1]));
    if (topic) { const sb = m[2] ? subsOfTopic(topic).find((n) => same(n, m[2])) || m[2] : ""; return href("/", { tag: topic, sub: sb || undefined }); }
    const school = Object.keys(X_COLORS).find((k) => same(k, m[1]));
    if (school) { const sb = m[2] ? (SCHOOL_SUBS.find((x) => same(x[0], m[2])) || [m[2]])[0] : ""; return href("/", { x: school, sub: sb || undefined }); }
    return null;
  }
  // A story's topics as they're shown: each topic with the subtopic the story sits under, as one path. The writer's
  // own choice (st.subs) wins; otherwise it's the subtopic of that topic the story fits best, or none.
  const pathMemo = new Map();
  function topicPaths(st) {
    if (!st.mine && pathMemo.has(st.id)) return pathMemo.get(st.id);
    const head = `${st.title} ${st.dek || ""}`.toLowerCase(), body = (st.chapters || []).map((ch) => `${ch.title || ""} ${(ch.paragraphs || []).join(" ")}`).join(" ");
    const out = [];
    (st.tags || []).forEach((t) => {
      const own = (st.subs || []).filter((x) => x.startsWith(`${t}/`)).map((x) => x.slice(t.length + 1));
      if (own.length) { own.forEach((sb) => out.push({ t, sb })); return; }
      let best = null, top = 0;
      (SUBTOPICS[t] || []).forEach(([nm, re]) => { const n = (body.match(new RegExp(re.source, "gi")) || []).length, sc = (re.test(head) ? 100 : 0) + (n >= 3 ? n : 0); if (sc > top) { top = sc; best = nm; } });
      out.push({ t, sb: best });
    });
    if (!st.mine) pathMemo.set(st.id, out);
    return out;
  }
  // one pill for a topic, written as a path when the story has a subtopic there
  const pathPill = (x, cls = "") => `<a class="${cls}${x.sb ? " has-sub" : ""}" href="${href("/", { tag: x.t, sub: x.sb || undefined })}"><span aria-hidden="true">#</span>${esc(x.t)}${x.sb ? `<i aria-hidden="true">/</i><em>${esc(x.sb)}</em>` : ""}</a>`;
  const subHit = (st, re, need = 3) => {
    const g = new RegExp(re.source, "gi");
    if (re.test(`${st.title} ${st.dek || ""}`.toLowerCase())) return true;
    const body = (st.chapters || []).map((ch) => `${ch.title || ""} ${(ch.paragraphs || []).join(" ")}`).join(" ");
    return (body.match(g) || []).length >= need;
  };
  const COMM_FUN = {
    berkeley: { c1: "#003262", c2: "#fdb515", cheer: "Go Bears" },
    stanford: { c1: "#8c1515", c2: "#ffffff", cheer: "Go Card" },
  };
  function Feed({ feed = "", tag = "", q = "", x = "", xc = "", sec = "", sub: subKey = "" } = {}) {
    const act = activity(), seen = new Set(S.opened || []), following = feed === "following" && !tag && !x;
    // a topic or a search narrows the same feed: For you then covers every story that matches, not just those in collections
    // the exclusive groups you belong to are filters too, beside the topics (e.g. Berkeley Exclusive)
    const xcolls = collections().filter((c) => c.exclusive && canRead(c) && c.published && c.count && !c.mine);
    const groups = [...new Map(xcolls.map((c) => [c.exclusive.id, c.exclusive])).values()], group = groups.find((g) => g.id === x);
    // inside an exclusive community its collections are the sub-filters (xc): one at a time, or all of them
    const subs = group ? xcolls.filter((c) => c.exclusive.id === group.id) : [], sub = subs.find((c) => c.id === xc) || null;
    const inGroup = (st) => (sub ? [sub] : xcolls).find((c) => c.exclusive.id === group.id && c.entries.some((e) => e.id === st.id));
    const term = q.trim().toLowerCase(), filtering = !!(tag || term || group), found = term ? findStories(term) : null;
    const match = (st) => (!group || !!inGroup(st)) && (!tag || st.tags.includes(tag)) && (!found || found.has(st.id));
    const fhref = (o) => href("/", { feed: "feed" in o ? o.feed : feed || undefined, x: "x" in o ? o.x : group?.id, xc: "x" in o && !("xc" in o) ? undefined : "xc" in o ? o.xc : sub?.id, tag: "tag" in o ? o.tag : tag || undefined, q: "q" in o ? o.q : q || undefined });
    const fkeys = S.following || [];
    const colls = collections().filter((c) => !c.mine && c.published && c.count && canRead(c) && inSeason(c));
    // every story in those collections, once, under the collection that added it most recently (exclusive first)
    const ev = new Map();
    colls.forEach((c) => c.entries.forEach((e) => {
      const st = storyById(e.id); if (!st) return;
      const at = e.added || st.created_at, had = ev.get(st.id);
      if (!had || at > had.at || (at === had.at && c.exclusive && !had.c.exclusive)) ev.set(st.id, { st, c, e, at, why: e.why || had?.why || "" });
      else if (!had.why && e.why) had.why = e.why;
    }));
    // a writer sharing a story is a post too: every story that isn't in a collection you can open comes in on the day
    // it was shared
    allStories().filter((st) => !st.mine && !ev.has(st.id)).forEach((st) => ev.set(st.id, { st, c: null, e: null, at: st.created_at, why: "" }));
    if (following) {
      ev.clear();
      allStories().filter((st) => fkeys.includes(st.seed_author_key)).forEach((st) => {
        const inC = collections().filter((c) => c.owner === st.seed_author_key && canRead(c)).map((c) => ({ c, e: c.entries.find((e) => e.id === st.id) })).filter((x) => x.e)
          .sort((a, b) => (b.e.added || "").localeCompare(a.e.added || ""))[0];
        ev.set(st.id, { st, c: inC?.c || null, e: inC?.e || null, at: inC?.e.added || st.created_at, why: inC?.e.why || "", fw: true });
      });
    }
    if (filtering) {
      const pool = new Map(ev); ev.clear();
      (following && !term ? [...pool.values()].map((x) => x.st) : allStories().filter((st) => !st.mine || term || tag)).filter(match).forEach((st) => {
        const had = pool.get(st.id), gc = group && inGroup(st), ge = gc && gc.entries.find((e) => e.id === st.id);
        // under a group filter, show each story under the exclusive collection it's in
        ev.set(st.id, gc && had?.c !== gc ? { ...(had || {}), st, c: gc, e: ge, at: ge.added || st.created_at, why: ge.why || "", fw: had?.fw } : had || { st, c: null, e: null, at: st.created_at, why: "" });
      });
    }
    // a search lists its results best match first, as one list
    const events = [...ev.values()].sort((a, b) => (found ? (found.get(b.st.id) || 0) - (found.get(a.st.id) || 0) : 0) || b.at.localeCompare(a.at));
    const fresh = found ? events : events.filter((x) => !seen.has(x.st.id)), earlier = found ? [] : events.filter((x) => seen.has(x.st.id));
    const passages = new Map(); anthology(200).forEach((p) => { if (!passages.has(p.storyId)) passages.set(p.storyId, p); });
    const talk = (st) => SEED.comments.filter((c) => c.story_id === st.id && !c.parent_id && c.body.length > 50 && c.body.length < 230 && c.quote).sort((a, b) => b.body.length - a.body.length)[0];
    const hour = new Date().getHours(), hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

    // every entry leads with who posted it (their face, name and when, then what they did), then the thing itself,
    // then the story's highlights, comments, reading time and Share
    const stamp = (x) => postedAt(x.at.length === 10 ? `${x.at}T12:00:00Z` : x.at);
    const pill = (x) => `<a class="fd-in${x.c.exclusive ? " x" : ""}"${xAttr(x.c.exclusive)} href="${collHref(x.c)}" data-coll="${x.c.id}">${x.c.exclusive ? xclIcon(x.c) : picked(x.c) ? I.spark : COLL_ICON}<span>${esc(x.c.title)}</span></a>`;
    const writer = (st) => { const b = byline(st); return { name: b.primary, photo: b.photo, href: st.seed_author_key ? `#/writer/${encodeURIComponent(st.seed_author_key)}` : null }; };
    const curator = (c) => { const h = c.owner && allStories().find((y) => y.seed_author_key === c.owner); return { name: c.curator, photo: h?.author_photo || null, href: c.owner ? `#/writer/${encodeURIComponent(c.owner)}` : null }; };
    const head = (p, when, verb) => { const tag = (inner, cls) => (p.href ? `<a class="${cls}" href="${p.href}">${inner}</a>` : `<span class="${cls}">${inner}</span>`);
      return `<header class="fd-ph">${tag(personAv(p.name, "fd-av", false, p.photo), "fd-pa")}<div class="fd-pw"><div class="fd-pn">${tag(`<b>${esc(p.name)}</b>`, "fd-pnm")}<span class="fd-when">${when}</span></div>${verb ? `<div class="fd-pv">${verb}</div>` : ""}</div></header>`; };
    // something many readers did (a line they keep highlighting) is headed by them, not by one person: a few faces
    // and +N. The faces are readers who've taken part in that story (the prototype knows highlighters only by count).
    const crowdHead = (st, n, when, verb) => { const names = [...new Set(SEED.comments.filter((c) => c.story_id === st.id).map((c) => c.who_name || c.who))].slice(0, 3), more = Math.max(0, n - names.length);
      return `<header class="fd-ph crowd"><span class="fd-faces">${names.map((nm) => personAv(nm, "fd-av", false, null)).join("")}${more ? `<i>+${more}</i>` : ""}</span><div class="fd-pw"><div class="fd-pn"><b>${plural(n, "reader")}</b><span class="fd-when">${when}</span></div><div class="fd-pv">${verb}</div></div></header>`; };
    const did = (x) => (x.c ? `${x.fw || x.c.owner === x.st.seed_author_key ? "Shared in" : "In"} ${pill(x)}` : "Shared a story");
    const acts = (st) => { const a = act.get(st.id) || {}; return `<footer class="fd-acts">
        <a href="#/story/${st.id}" aria-label="${plural(a.highlights || 0, "highlight")}">${HL_ICON}<span>${a.highlights || 0}</span></a>
        <a href="#/story/${st.id}" aria-label="${plural(a.comments || 0, "comment")}">${CM_ICON}<span>${a.comments || 0}</span></a>
        <span class="fd-min">${readMinutes(st)} min</span>
        <button type="button" class="fd-share" data-share="${st.id}" aria-label="Share">${SHARE_ICON}</button></footer>`; };
    const bg = (st) => (st.banner ? ` style="background-image:url('${esc(st.banner)}')"` : "");
    const TINTS = ["#f5d33f", "#8cc79a", "#86b2e6", "#eb9ab0", "#b7a3e6", "#6fc2bb"];
    const KINDS = {
      big: (x) => `<article class="fd fd-big">${head(writer(x.st), stamp(x), did(x))}
          <a class="fd-t" href="#/story/${x.st.id}">${esc(x.st.title)}</a>${x.st.dek ? `<p class="fd-d">${esc(x.st.dek)}</p>` : ""}
          <a class="fd-cover ${x.st.banner ? "" : toneOf(x.st.id)}" href="#/story/${x.st.id}"${bg(x.st)} aria-label="${esc(x.st.title)}"></a>
          ${acts(x.st)}</article>`,
      note: (x) => `<article class="fd fd-note">${head(curator(x.c), stamp(x), `Added to ${pill(x)}`)}
          <p class="fd-say">${esc(x.why)}</p>
          <a class="fd-embed" href="#/story/${x.st.id}"><span class="fd-th ${x.st.banner ? "" : toneOf(x.st.id)}"${bg(x.st)}></span><span><b>${esc(x.st.title)}</b><small>${esc(writer(x.st).name)} · ${readMinutes(x.st)} min</small></span></a>
          ${acts(x.st)}</article>`,
      quote: (x, k) => { const p = passages.get(x.st.id); return `<article class="fd fd-quote" style="--tint:${TINTS[k % TINTS.length]}">${crowdHead(x.st, p.n, stamp(x), `Highlighted${x.c ? ` in ${pill(x)}` : ""}`)}
          <a class="fd-q" href="#/story/${x.st.id}?open=${p.chapter}:${p.paragraph}"><mark>${esc(p.text)}</mark></a>
          <a class="fd-src" href="#/story/${x.st.id}">${esc(x.st.title)}<span> · ${esc(writer(x.st).name)}</span></a>
          ${acts(x.st)}</article>`; },
      talk: (x) => { const c = talk(x.st), who = c.who_name || c.who; return `<article class="fd fd-talk">${head({ name: who, photo: null, href: null }, postedAt(c.created_at), `Commented on <a class="fd-on" href="#/story/${x.st.id}">${esc(x.st.title)}</a>`)}
          <a class="fd-tq" href="#/story/${x.st.id}?open=${c.chapter}:${c.paragraph}">${esc(c.quote)}</a>
          <p class="fd-say">${esc(c.body)}</p>
          <a class="fd-embed slim" href="#/story/${x.st.id}?open=${c.chapter}:${c.paragraph}"><span><b>${esc(x.st.title)}</b><small>${esc(writer(x.st).name)}</small></span></a></article>`; },
      // someone added to their collection: a band in the collection's cloth. Left, the collection (name, note, how
      // many stories, how far you are through it; opens its pop-up). Right, the one story they added, as a page.
      reel: (x) => { const c = x.c, sts = c.entries.map((e) => storyById(e.id)).filter(Boolean), mins = sts.reduce((n, st) => n + readMinutes(st), 0), st = x.st;
        return `<article class="fd fd-reelpost">${head(x.fw || c.owner === st.seed_author_key ? writer(st) : curator(c), stamp(x), `Added to ${pill(x)}`)}
          <div class="fd-add reel ${CLOTHS[hashOf(c.id) % CLOTHS.length]}">
            <a class="fd-add-c bk-open" data-coll="${c.id}" href="${collHref(c)}"><b>${esc(c.title)}</b>${c.note ? `<span class="fd-add-note">${esc(c.note)}</span>` : ""}
              <span class="fd-add-foot"><span class="reel-k">${plural(c.count, "story", "stories")} · ${mins} min</span><span class="reel-prog" aria-hidden="true">${c.entries.map((e) => `<i${seen.has(e.id) ? ' class="on"' : ""}></i>`).join("")}</span></span></a>
            <a class="fd-add-card" href="${href(`/story/${st.id}`, { c: c.id })}"><span class="fd-add-ph ${st.banner ? "has-img" : toneOf(st.id)}"${st.banner ? ` style="background-image:url('${esc(st.banner)}')"` : ""}></span>
              <span class="fd-add-b"><small>${esc(st.tags[0] || "")}${st.tags[0] ? " · " : ""}${readMinutes(st)} min</small><b>${esc(st.title)}</b></span></a>
          </div>
          ${acts(st)}</article>`; },
      brief: (x) => `<article class="fd fd-brief">${head(writer(x.st), stamp(x), did(x))}
          <a class="fd-row" href="#/story/${x.st.id}"><span><b>${esc(x.st.title)}</b>${x.st.dek ? `<small>${esc(x.st.dek)}</small>` : ""}</span><span class="fd-th ${x.st.banner ? "" : toneOf(x.st.id)}"${bg(x.st)}></span></a>
          ${acts(x.st)}</article>`,
    };
    // the rhythm: a big story, then whatever fits next of note / quote / brief / comment, so no two in a row look alike
    const ORDER = ["big", "note", "quote", "brief", "talk", "note", "brief", "quote", "big", "talk", "brief"];
    const fits = { big: () => true, brief: () => true, note: (x) => !!x.why && !!x.c?.curator, quote: (x) => passages.has(x.st.id), talk: (x) => !!talk(x.st) };
    // a tag's shade of orange says how big the topic is: the busiest third darkest, the quietest lightest
    const tagN = new Map();
    allStories().forEach((st) => st.tags.forEach((t) => tagN.set(t, (tagN.get(t) || 0) + 1)));
    const tagMax = Math.max(1, ...tagN.values()), shade = (t) => { const r = (tagN.get(t) || 0) / tagMax; return r > 0.66 ? "wt-3" : r > 0.33 ? "wt-2" : "wt-1"; };
    // a collection someone added to shows as its band once per feed, the first time it comes up
    const reeled = new Set(), reelFits = (x) => !!x.c && x.c.owner && x.c.count >= 2 && canRead(x.c) && (x.fw || x.c.owner === x.st.seed_author_key) && !reeled.has(x.c.id);
    const render = (list, start = 0) => { let last = ""; return list.map((x, i) => {
      let want = [...ORDER.slice((start + i) % ORDER.length), ...ORDER].find((k) => k !== last && fits[k](x)) || "brief";
      if (reelFits(x) && last !== "reel") { want = "reel"; reeled.add(x.c.id); }
      else if (!x.c) want = last === "big" ? "brief" : "big"; // a shared story is always shown as the story itself
      last = want; const html = KINDS[want](x, start + i), g = x.c?.exclusive, fun = g && COMM_FUN[g.id];
      // the top line of every entry: its topics as the orange # tags stories carry; a members-only entry first gets a
      // strip in its community's own colors
      const strip = g && !group ? `<a class="fd-band x" href="${fhref({ x: g.id, tag: undefined })}"${xAttr(g)}>${I.lock}<b>${esc(g.label.replace(/ Exclusive$/i, ""))}</b><span>Members only</span></a>` : "";
      const tags = x.st.tags.length ? `<nav class="fd-tags" aria-label="Topics">${[...topicPaths(x.st)].sort((p, q) => (tagN.get(q.t) || 0) - (tagN.get(p.t) || 0)).map((pp) => pathPill(pp, shade(pp.t))).join("")}</nav>` : "";
      // the tags sit by the story's title: under the title and dek of a big story, else under the story line, above the actions
      const at = ['<a class="fd-cover', '<footer class="fd-acts">', "</article>"].find((m) => html.includes(m));
      const body = tags ? html.slice(0, html.lastIndexOf(at)) + tags + html.slice(html.lastIndexOf(at)) : html;
      return strip ? body.replace(/^(<article class="fd )([^>]*>)/, `$1fdb $2${strip}`) : body;
    }).join(""); };
    // Communities. A topic is a community of thought anyone can read; an exclusive one (e.g. Berkeley) is for verified
    // members. The ones you belong to get a pass at the top of the side column: who it's for, what's inside, who's
    // writing there, how much is new. Picking a community (topic or exclusive) heads the feed with its own banner.
    const commOf = (g) => { const cs = xcolls.filter((c) => c.exclusive.id === g.id), ids = [...new Set(cs.flatMap((c) => c.entries.map((e) => e.id)))], sts = ids.map(storyById).filter(Boolean);
      const people = [...new Map(sts.map((st) => [st.seed_author_key || st.id, byline(st)])).values()];
      return { g, name: g.label.replace(/ Exclusive$/i, ""), cs, sts, people, fresh: sts.filter((st) => !seen.has(st.id)).length }; };
    const faces = (people, n = 5) => `<span class="xp-faces">${people.slice(0, n).map((b) => avatar(b.primary, "sm", b.photo)).join("")}${people.length > n ? `<i>+${people.length - n}</i>` : ""}</span>`;
    const passes = groups.map(commOf).map((m) => `<a class="xpass${group === m.g ? " on" : ""}"${xAttr(m.g)} href="${fhref({ x: group === m.g ? undefined : m.g.id, tag: undefined })}">
        <span class="xp-k">Members only</span><b>${I.lock}${esc(m.name)}</b><small>${esc(m.g.who)}</small>
        <span class="xp-foot">${faces(m.people)}<span class="xp-n">${plural(m.people.length, "member")}${m.fresh ? `<em>${m.fresh} new</em>` : ""}</span></span></a>`).join("");
    const leanTo = (() => { const lean = new Map(); [...new Set([...(S.opened || []), ...(S.saved || []), ...(S.hl || []).map((h) => h.story_id)])].map(storyById).filter(Boolean).forEach((st) => st.tags.forEach((t) => lean.set(t, (lean.get(t) || 0) + 1))); return [...lean.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t); })();
    const pinKeys = () => (S.pinned || [...groups.map((g) => `x:${g.id}`), ...leanTo.map((t) => `tag:${t}`)]).filter((k) => (k.startsWith("x:") ? groups.some((g) => g.id === k.slice(2)) : SEED.themes.includes(k.slice(4))));
    const PIN_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6l-1 6 3 3v2H7v-2l3-3Z"/><path d="M12 15v5"/></svg>';
    const banner = (() => {
      if (tag) { const sts = allStories().filter((st) => !st.mine && st.tags.includes(tag)), people = [...new Map(sts.map((st) => [st.seed_author_key || st.id, byline(st)])).values()];
        return `<header class="cm-head"><h2><span aria-hidden="true">#</span>${esc(tag)}</h2><span class="xp-foot">${faces(people, 8)}<span class="xp-n">${plural(sts.length, "story", "stories")} · ${plural(people.length, "writer")}</span></span></header>`; }
      return "";
    })();

    const topics = trendingTopics(allStories(), act);
    const writerOf = (k) => allStories().find((x) => x.seed_author_key === k);
    const person = (k) => { const h = writerOf(k); const b = h && byline(h); return h && { k, name: b.primary, photo: b.photo, role: b.secondary, isNew: allStories().some((x) => x.seed_author_key === k && !seen.has(x.id)) }; };
    // writers to follow: the most-read people you don't follow yet
    const allKeys = [...new Set(allStories().map((x) => x.seed_author_key).filter(Boolean))];
    const reach = (k) => allStories().filter((x) => x.seed_author_key === k).reduce((n, x) => n + (act.get(x.id)?.highlights || 0) + 3 * (act.get(x.id)?.comments || 0), 0);
    const suggest = allKeys.filter((k) => !fkeys.includes(k)).sort((a, b) => reach(b) - reach(a)).slice(0, 4).map(person).filter(Boolean);
    const whoToFollow = suggest.length ? `<section><h2>Writers to follow</h2><ul class="fd-wtf">${suggest.map((w) => `<li><a href="#/writer/${encodeURIComponent(w.k)}">${avatar(w.name, "sm", w.photo)}<span><b>${esc(w.name)}</b>${w.role ? `<small>${esc(w.role)}</small>` : ""}</span></a>${followBtn(w.k)}</li>`).join("")}</ul></section>` : "";
    // what readers are highlighting and talking about most right now
    const heat = (x) => (act.get(x.id)?.highlights || 0) + 3 * (act.get(x.id)?.comments || 0);
    const trending = allStories().filter((x) => heat(x) > 0 && (!(tag || group) || ((!group || !!inGroup(x)) && (!tag || x.tags.includes(tag))))).sort((a, b) => heat(b) - heat(a)).slice(0, 5);

    // Trending: the title leads; under it the writer's face (their name is its label) and the story's topics (top level only)
    const trendList = `<ol class="fd-trend">${trending.map((st) => { const b = byline(st), paths = (st.tags || []).slice(0, 3).map((t) => ({ t, sb: null }));
      return `<li><a class="tr-t" href="#/story/${st.id}"><b>${esc(st.title)}</b></a>
        <div class="tr-m">${st.seed_author_key ? `<a class="tr-av" href="#/writer/${encodeURIComponent(st.seed_author_key)}" aria-label="${esc(b.primary)}" title="${esc(b.primary)}">${avatar(b.primary, "sm", b.photo)}</a>` : `<span class="tr-av" title="${esc(b.primary)}">${avatar(b.primary, "sm", b.photo)}</span>`}
          <nav class="tr-tags" aria-label="Topics">${paths.map((pp) => pathPill(pp)).join("")}</nav></div></li>`; }).join("")}</ol>`;
    // one search, never swapped: on wide screens it heads the side column with Trending, and the column stays put while the
    // feed scrolls beside it; on narrow ones it sits under the greeting and sticks to the top on its own
    cleanups.push(() => {});
    const searchForm = (cls) => `<form class="x-search ${cls}" role="search"><input name="q" value="${esc(q)}" placeholder="Search" aria-label="Search stories"><button type="submit" class="x-go" aria-label="Search">${I.search}</button></form>`;
    const inFun = group && COMM_FUN[group.id];
    // A topic (or a members-only community) is its own place, not a filter on Home: a way back, a header that says
    // what it is and who's in it, and its stories, collections and offerings in place of For you / Following.
    if (tag || group) {
      const comm = group ? commOf(group) : null;
      const tSts = group ? comm.sts : allStories().filter((st) => st.tags.includes(tag));
      const tPeople = [...new Map(tSts.map((st) => [st.seed_author_key || st.id, byline(st)])).values()];
      const tIds = new Set(tSts.map((st) => st.id)), tKeys = new Set(tSts.map((st) => st.seed_author_key).filter(Boolean));
      const tColls = group ? comm.cs : collections().filter((c) => c.published && c.count && c.entries.some((e) => tIds.has(e.id)));
      const tOffers = marketItems().filter((o) => tKeys.has(o.key));
      const at = sec === "collections" ? "collections" : "stories";
      const thref = (k, sb) => href("/", { tag: tag || undefined, x: group?.id, sec: k === "stories" ? undefined : k, sub: sb || undefined });
      // subtopics: for a topic, its own list; for a community, the topics its stories are about
      const tSubs = group
        ? SCHOOL_SUBS.map(([nm, re, always]) => ({ name: nm, always, ids: new Set(tSts.filter((st) => subHit(st, re, 2)).map((st) => st.id)) })).filter((x) => x.always || x.ids.size)
        : [...(SUBTOPICS[tag] || []).map(([nm, re]) => ({ name: nm, ids: new Set(tSts.filter((st) => subHit(st, re) || (st.subs || []).includes(`${tag}/${nm}`)).map((st) => st.id)) })),
            // subtopics writers made themselves under this topic
            ...[...new Set(tSts.flatMap((st) => (st.subs || []).filter((x) => x.startsWith(`${tag}/`)).map((x) => x.slice(tag.length + 1))))].filter((nm) => !subsOfTopic(tag).includes(nm)).map((nm) => ({ name: nm, ids: new Set(tSts.filter((st) => (st.subs || []).includes(`${tag}/${nm}`)).map((st) => st.id)) })),
          ].filter((x) => x.ids.size).sort((a, b) => b.ids.size - a.ids.size).slice(0, 8);
      const tSub = tSubs.find((x) => x.name === subKey) || null;
      const shown = tSub ? events.filter((x) => tSub.ids.has(x.st.id)) : events;
      const name = group ? comm.name : tag;
      const none = '<p class="note wp-empty">Nothing yet.</p>';
      const panel = at === "collections" ? (tColls.length ? `<div class="tp-books">${tColls.map(bookLink).join("")}</div>` : none)
        : at === "offerings" ? (tOffers.length ? `<div class="card-grid mk-list tp-offers">${tOffers.map(gigCard).join("")}</div>` : none)
        : `${term ? `<p class="fd-found">${events.length ? `Results for “${esc(found?.said || q)}”` : `Nothing for “${esc(q)}”.`} <a href="${fhref({ q: undefined })}">Clear</a></p>` : ""}${shown.length ? render(shown) : term ? "" : none}`;
      app.innerHTML = `<main class="home topicpage${inFun ? " in-x" : ""}"${group ? xAttr(group) : ""}>
        <div class="topbar tp-top">${smartBack("#/", "Home")}</div>
        <header class="cm-head tp-head${group ? " x" : ""}">
          <button type="button" class="tp-pin" data-pin="${group ? `x:${group.id}` : `tag:${esc(tag)}`}" aria-pressed="${pinKeys().includes(group ? `x:${group.id}` : `tag:${tag}`)}">${PIN_ICON}<span>${pinKeys().includes(group ? `x:${group.id}` : `tag:${tag}`) ? "Pinned" : "Pin"}</span></button>
          ${group ? `<span class="xp-k">Members only</span>` : ""}
          <h1>${group ? I.lock : '<span aria-hidden="true">#</span>'}${esc(name)}${tSub ? `<span class="tp-path"><i aria-hidden="true">/</i>${esc(tSub.name)}</span>` : ""}</h1>
          ${group ? `<small>${esc(group.who)}</small>` : TOPIC_SUB[tag] ? `<small>${esc(TOPIC_SUB[tag])}</small>` : ""}
          <span class="xp-foot">${faces(tPeople, 8)}<span class="xp-n">${plural(tPeople.length, "member")}</span></span>
          ${tSubs.length ? `<nav class="tp-subs" aria-label="Subtopics">${tSubs.map((x) => `<a class="tp-sub${x.ids.size ? "" : " none"}" href="${thref("stories", tSub === x ? "" : x.name)}"${tSub === x ? ' aria-current="true"' : ""}><b>${esc(x.name)}</b></a>`).join("")}</nav>` : ""}
        </header>
        <nav class="ptabs fd-tabs" aria-label="${esc(name)}">${[["stories", "Stories", tSts.length], ["collections", "Collections", tColls.length]].map(([k, label, n]) => `<a href="${thref(k)}"${at === k ? ' aria-current="page"' : ""}>${label}<i>${n}</i></a>`).join("")}</nav>
        <div class="fd-feed">${panel}</div>
        <aside class="fd-side">
          ${searchForm("fd-search")}
          <section class="fd-trendsec"${trending.length ? "" : " hidden"}><h2>Trending${tag ? ` in ${esc(tag)}` : group ? ` in ${esc(group.label.replace(/ Exclusive$/i, ""))}` : ""}</h2>${trendList}</section>
        </aside></main>`;
      $(".fd-search", app).addEventListener("submit", (e) => { e.preventDefault(); go(fhref({ q: e.target.q.value.trim() || undefined })); });
      mountRows(app); wireFeed();
      $("[data-pin]", app).addEventListener("click", (e) => {
        const k = e.currentTarget.dataset.pin, cur = pinKeys();
        S.pinned = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
        save(); const y = scrollY; route(); scrollTo(0, y);
      });
      return;
    }
    // Topics of interest: what this reader's own reading, saving and highlighting leans toward, as cards beside the feed
    const passCard = (g) => { const m = commOf(g); return `<a class="xpass"${xAttr(m.g)} href="${fhref({ x: m.g.id, tag: undefined })}">
        <span class="xp-k">Members only</span><b>${I.lock}${esc(m.name)}</b><small>${esc(m.g.who)}</small>
        <span class="xp-foot">${faces(m.people)}<span class="xp-n">${plural(m.people.length, "member")}${m.fresh ? `<em>${m.fresh} new</em>` : ""}</span></span></a>`; };
    const topicCard = (t) => {
      const sts = allStories().filter((st) => !st.mine && st.tags.includes(t)), people = [...new Map(sts.map((st) => [st.seed_author_key || st.id, byline(st)])).values()], fresh = sts.filter((st) => !seen.has(st.id)).length;
      return `<a class="tcard" href="${fhref({ tag: t, x: undefined })}"><b><span aria-hidden="true">#</span>${esc(t)}</b>${TOPIC_SUB[t] ? `<small>${esc(TOPIC_SUB[t])}</small>` : ""}<span class="xp-foot">${faces(people, 4)}<span class="xp-n">${plural(people.length, "member")}${fresh ? `<em>${fresh} new</em>` : ""}</span></span></a>`;
    };
    const pinned = pinKeys().map((k) => (k.startsWith("x:") ? passCard(groups.find((g) => g.id === k.slice(2))) : topicCard(k.slice(4)))).join("");
    app.innerHTML = `<main class="home home2" aria-label="Home">
      <header class="fd-top">${searchForm("fd-search")}</header>
      <div class="trail chips fd-topicrow"><button type="button" class="trail-btn l" aria-label="Scroll topics left" tabindex="-1" hidden>${I.chevL}</button>
        <nav class="feed-topics" aria-label="Topics"><a href="${fhref({ tag: undefined, x: undefined })}"${!tag && !group ? ' aria-current="page"' : ""}>All</a>${groups.map((g) => `<a class="fd-xchip"${xAttr(g)} href="${fhref({ x: g.id, tag: undefined })}"${group === g ? ' aria-current="page"' : ""}>${I.lock}${esc(g.label.replace(/ Exclusive$/i, ""))}</a>`).join("")}${topics.map((t) => `<a href="${fhref({ tag: t.tag, x: undefined })}"${tag === t.tag ? ' aria-current="page"' : ""}><span class="fd-hash" aria-hidden="true">#</span>${esc(t.tag)}</a>`).join("")}</nav>
        <button type="button" class="trail-btn r" aria-label="Scroll topics right" tabindex="-1" hidden>${I.chevR}</button></div>
      <nav class="ptabs fd-tabs" aria-label="Feed"><a href="${fhref({ feed: undefined })}"${!following ? ' aria-current="page"' : ""}>For you</a><a href="${fhref({ feed: "following" })}"${following ? ' aria-current="page"' : ""}>Following</a></nav>
        <div class="fd-feed">
          ${banner}
          ${term ? `<p class="fd-found">${events.length ? `Results for “${esc(found?.said || q)}”` : `Nothing for “${esc(q)}”.`} <a href="${fhref({ q: undefined })}">Clear</a></p>` : ""}
          ${!events.length ? `${term ? "" : '<p class="note wp-empty">Nothing yet.</p>'}${following && suggest.length ? `<div class="fd fd-wtf-card">${whoToFollow}</div>` : ""}` : `${render(fresh)}
          ${fresh.length ? `<div class="fd-caught" role="separator"><span>${CHECK_SM}You're all caught up${inFun ? `<b class="fd-cheer">${esc(inFun.cheer)}</b>` : ""}</span></div>` : ""}
          ${render(earlier, fresh.length)}`}
          <a class="fd-more" href="${href("/", { view: "all" })}">All stories</a>
        </div>
        <aside class="fd-side">
          ${pinned ? `<section class="fd-passes fd-stack" aria-label="Pinned"><h2 class="fd-pin-h">Pinned</h2>${pinned}</section>` : ""}
          <section class="fd-trendsec"${trending.length ? "" : " hidden"}><h2>Trending${tag ? ` in ${esc(tag)}` : group ? ` in ${esc(group.label.replace(/ Exclusive$/i, ""))}` : ""}</h2>${trendList}</section>
        </aside></main>`;
    $(".fd-search", app).addEventListener("submit", (e) => { e.preventDefault(); const v = e.target.q.value.trim(); go(readPath(v) || fhref({ q: v || undefined })); });
    mountRows(app); wireFeed();
    // The card stack opens by where the pointer is in the stack's own layout, not by what happens to be under it
    // mid-animation: every point in the stack belongs to exactly one card (no gaps), so nothing flickers.
    const stack = $(".fd-stack", app), trend = $(".fd-trendsec", app);
    if (stack && matchMedia("(min-width: 961px) and (hover: hover)").matches) {
      const cards = $$(":scope > a", stack), last = cards.length - 1, FULL = 58;
      let active = -1, raf = 0, py = 0, strip = FULL, squeeze = 0, lastH = 0, sizeT = 0;
      stack.classList.add("js");
      const full = cards.map((c) => c.offsetHeight); // each card's whole height, measured before anything is squeezed
      // how much the cards in front (and Trending) move down to show card i whole
      const extraOf = (i) => (i < 0 ? 0 : i < last ? Math.max(0, full[i] - strip + 10) : Math.max(0, full[last] - lastH));
      const lay = () => {
        const e = extraOf(active);
        // no card shows below the bottom of the stack unless it's the one being looked at
        cards.forEach((c, i) => { c.style.transform = `translate3d(0,${i > active ? e : 0}px,0)`; c.classList.toggle("up", i === active); c.style.maxHeight = `${(i === active ? full[i] : (last - i) * strip + lastH).toFixed(1)}px`; });
        // the front card is exactly as tall as the room kept for it, so nothing behind it can show underneath
        cards[last].style.minHeight = squeeze > 0 && active !== last ? `${lastH.toFixed(1)}px` : "";
        if (trend) trend.style.transform = `translate3d(0,${e}px,0)`;
      };
      // As the page scrolls, the stack closes up so Trending is never cut off: every strip gets shorter and the front
      // card folds down to a strip too, as far as it takes for the stack and all of Trending to fit in the window.
      const fit = () => {
        // it starts once the For you / Following row has scrolled off the top, then closes over the next 160px
        const tabsEl = $(".fd-tabs", app), from = tabsEl ? tabsEl.getBoundingClientRect().bottom + scrollY : 0;
        const p = Math.min(1, Math.max(0, (scrollY - from) / 160));
        const top = parseFloat(getComputedStyle(stack.closest(".fd-side")).top) || 48, room = innerHeight - top - (trend ? trend.offsetHeight : 0) - 72 - 24;
        const FOOT = 36;                                                                 // the front card keeps this much below its title, so it still reads as a card
        const want = Math.max(28, Math.min(44, Math.floor((room - FOOT) / cards.length))); // the strip height that fits
        const need = FULL * last + full[last] > room;                                    // only squeeze when it doesn't fit as is
        squeeze = need ? p : 0;
        strip = FULL - (FULL - want) * squeeze;
        lastH = full[last] - (full[last] - (strip + FOOT)) * squeeze;
        stack.classList.add("sizing"); clearTimeout(sizeT); sizeT = setTimeout(() => stack.classList.remove("sizing"), 140);
        stack.classList.toggle("tight", squeeze > 0);
        stack.style.setProperty("--strip", `${strip.toFixed(1)}px`);
        stack.style.setProperty("--last-h", `${lastH.toFixed(1)}px`);
        stack.style.setProperty("--pad", `${Math.max(0, lastH - strip).toFixed(1)}px`);
        lay();
      };
      // which card the pointer is over, in the layout as it stands
      const under = () => { const e = extraOf(active), top = (i) => i * strip + (i > active ? e : 0); for (let i = 0; i < last; i++) if (py < top(i + 1)) return i; return last; };
      // Going down, each open card is tall, so the next change is a long way off and it reads as smooth. Going up, the
      // cards above are only thin strips, so crossing them would open and close a card every few pixels. So an upward
      // change waits for the pointer to settle on a strip; sweeping up past several opens only the one you stop on.
      let upT = 0, upTo = -1;
      const pick = () => {
        raf = 0;
        const idx = under();
        if (idx === active) { clearTimeout(upT); upT = 0; upTo = -1; return; }
        if (active < 0 || idx > active) { clearTimeout(upT); upT = 0; upTo = -1; active = idx; lay(); return; }
        if (idx === upTo && upT) return;        // still on the same strip: let its wait run out
        clearTimeout(upT); upTo = idx;
        upT = setTimeout(() => { upT = 0; upTo = -1; const now = under(); if (now !== active) { active = now; lay(); } }, 110);
      };
      stack.addEventListener("mousemove", (ev) => { py = ev.clientY - stack.getBoundingClientRect().top; if (!raf) raf = requestAnimationFrame(pick); });
      stack.addEventListener("mouseleave", () => { cancelAnimationFrame(raf); raf = 0; clearTimeout(upT); upT = 0; upTo = -1; active = -1; lay(); });
      stack.addEventListener("focusin", (ev) => { const i = cards.indexOf(ev.target.closest("a")); if (i >= 0 && i !== active) { active = i; lay(); } });
      stack.addEventListener("focusout", (ev) => { if (!stack.contains(ev.relatedTarget) && !stack.matches(":hover")) { active = -1; lay(); } });
      listen(window, "scroll", fit, { passive: true });
      listen(window, "resize", fit);
      fit();
    }
    function wireFeed() {
    $$(".fd-in[data-coll]", app).forEach((a) => a.classList.add("bk-open"));
    $$("[data-share]", app).forEach((b) => b.addEventListener("click", () => {
      const url = `${location.origin}${location.pathname}#/story/${b.dataset.share}`;
      (navigator.clipboard?.writeText ? navigator.clipboard.writeText(url) : Promise.reject()).catch(() => {});
      b.innerHTML = CHECK_SM; b.setAttribute("aria-label", "Link copied"); b.classList.add("done");
      setTimeout(() => { if (b.isConnected) { b.innerHTML = SHARE_ICON; b.setAttribute("aria-label", "Share"); b.classList.remove("done"); } }, 1600);
    }));
    }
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
    if (!opened().includes(id)) { S.opened = [...opened(), id]; save(); }
    const inColl = query.c ? collections().find((c) => c.id === query.c && canRead(c) && c.entries.some((e) => e.id === id)) : null;
    const mine = !!s.mine, by = byline(s);
    const writerHref = s.seed_author_key ? `#/writer/${encodeURIComponent(s.seed_author_key)}` : null;
    const related = s.moment ? allStories().filter((r) => r.id !== s.id && r.moment === s.moment && highlightText(r)).map((r) => ({ id: r.id, title: r.title, who: byline(r).primary, quote: highlightText(r) })) : [];
    const more = s.seed_author_key ? allStories().filter((r) => r.id !== s.id && r.seed_author_key === s.seed_author_key) : [];
    // the story's ending: its topics (biggest first, in their shade of orange) each lead to three more stories on them
    const relN = new Map();
    allStories().forEach((r) => r.tags.forEach((g) => relN.set(g, (relN.get(g) || 0) + 1)));
    const relMax = Math.max(1, ...relN.values()), relShade = (g) => { const k = (relN.get(g) || 0) / relMax; return k > 0.66 ? "wt-3" : k > 0.33 ? "wt-2" : "wt-1"; };
    const relTags = [...s.tags].sort((a, b) => (relN.get(b) || 0) - (relN.get(a) || 0));
    const relAct = activity(), relFor = (g) => allStories().filter((r) => r.id !== s.id && !r.mine && r.tags.includes(g)).sort((a, b) => (relAct.get(b.id)?.highlights || 0) - (relAct.get(a.id)?.highlights || 0)).slice(0, 3);
    const sugPool = (SEED.themes || []).filter((g) => !s.tags.includes(g)).slice(0, 8);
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
        <div class="topbar">${mine ? smartBack("#/me", "Profile") : smartBack("#/", "Home")}</div>
        ${mine ? `<div class="proto-owner"><span>Published ${fmtDate(s.created_at, true)} · ${esc({ description: "Description only", named: "Named", anonymous: "Anonymous" }[s.visibility])}</span><span class="fill"></span><button type="button" class="link" data-unpublish>Unpublish</button></div>` : ""}
        ${s.banner ? `<figure class="sbanner"><img src="${esc(s.banner)}" alt=""></figure>` : ""}
        <h1 class="st">${esc(s.title)}</h1>
        <p class="dek">${esc(s.dek)}</p>
        ${s.tags.length || inColls.length ? `<div class="stagrow">${s.tags.length ? `<nav class="stags" aria-label="Topics">${topicPaths(s).map((pp) => pathPill(pp)).join("")}</nav>` : ""}${inColls.map((c) => { const i = c.entries.findIndex((e) => e.id === s.id); return `<a class="scoll${picked(c) ? " picked" : ""}" href="${collHref(c)}" aria-label="Collection: ${esc(c.title)}, story ${i + 1} of ${c.entries.length}${picked(c) ? ", Spotlight" : ""}${c.exclusive ? `, ${esc(c.exclusive.label)}` : ""}">${c.exclusive ? xclIcon(c) : picked(c) ? I.spark : COLL_ICON}<span class="scoll-t">${esc(c.title)}</span><span class="scoll-n">${i + 1}/${c.entries.length}</span></a>`; }).join("")}</div>` : ""}
        <div class="sact">
          <span class="sact-n" role="img" aria-label="${plural(act.highlights, "highlight")}">${HL_ICON}${act.highlights ? `<span>${act.highlights.toLocaleString()}</span>` : ""}</span>
          <span class="sact-n" role="img" aria-label="${plural(act.comments, "comment")}">${CM_ICON}${act.comments ? `<span>${act.comments.toLocaleString()}</span>` : ""}</span>
          <div class="share"><button type="button" class="share-btn" data-share aria-label="Share" aria-haspopup="menu" aria-expanded="false">${SHARE_ICON}</button></div>
          <time class="sact-t" datetime="${s.created_at}">${postedAt(s.created_at)}</time>
        </div>
        <div class="postmeta">${writerHref ? `<a href="${writerHref}" class="byline sbyline">${bylineHtml}</a>` : `<div class="byline sbyline">${bylineHtml}</div>`}${writerHref && s.seed_author_key ? followBtn(s.seed_author_key) : ""}</div>
        ${s.chapters.length > 1 && s.chapters.some((c) => c.title.trim()) ? `<nav class="toc" aria-label="Contents"><ol>${s.chapters.map((ch, c) => (hasOpening(s.chapters) && c === 0 ? "" : `<li><a href="#" data-goto="${c}"><span>${secNum(s.chapters, c)}</span>${esc(ch.title || `Part ${c + 1}`)}</a></li>`)).join("")}</ol></nav>` : ""}
      </header>
      <aside class="ctoc" aria-label="About this story"><div class="ctoc-in">
        <div class="wcard">
          <div class="wc-top">${writerHref ? `<a class="wc-who" href="${writerHref}">` : `<div class="wc-who">`}${personAv(by.primary, "sav", anon, by.photo)}<span class="wc-id"><b>${esc(by.primary)}${s.author_school ? `<span class="wc-school">${esc(s.author_school)}</span>` : ""}${by.example ? '<span class="example">Example</span>' : ""}</b>${by.secondary ? `<span class="wc-m">${esc(by.secondary)}</span>` : ""}</span>${writerHref ? "</a>" : "</div>"}${writerHref && s.seed_author_key ? followBtn(s.seed_author_key, "wc-fol") : ""}</div>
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
      // no exact phrase? then every word, in any order: in one sentence here, anywhere in another story
      const ws = q.split(/\s+/).filter((w) => w.length > 1);
      if (ws.length > 1) {
        if (!here.length) s.chapters.forEach((ch, c) => ch.paragraphs.forEach((t, p) => sentences(t).forEach(([a, b]) => {
          const seg = t.slice(a, b), low = seg.toLowerCase();
          if (ws.every((w) => low.includes(w))) { const w = [...ws].sort((x, y) => y.length - x.length)[0]; here.push({ c, p, a, html: snip(seg, low.indexOf(w), w.length) }); }
        })));
        if (!there.length) {
          const found = findStories(q) || new Map();
          allStories().filter((r) => r.id !== s.id && found.has(r.id)).sort((x, y) => found.get(y.id) - found.get(x.id)).slice(0, 6).forEach((r) => {
            const w = [...ws].sort((x, y) => y.length - x.length)[0];
            let hit = null;
            r.chapters.some((ch, c) => ch.paragraphs.some((t, p) => { const i = t.toLowerCase().indexOf(w); if (i >= 0) { const [a] = sentences(t).find(([x, y]) => i >= x && i < y) || [0]; hit = { c, p, a, html: snip(t, i, w.length) }; return true; } return false; }));
            there.push({ id: r.id, title: r.title, hit });
          });
        }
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
        [[lo(h), a], [b, hi(h, len)]].forEach(([x, y]) => { [x, y] = trim(x, y); if (y - x > 1 && (text.slice(x, y).match(/\S+/g) || []).length >= 3) out.push({ c, p, start: x, end: y, n: 1, mine: true, color: h.color }); });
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
    let pillAt = null;
    function layout() {
      const p = $(".rtext p[data-k]", rd);
      if (!p) return { rail: false, side: false };
      const left = p.getBoundingClientRect().right + (R.wide ? 56 + 76 : 48);
      const room = window.innerWidth - left - 20;
      // with the margin showing, the edge dock also has to clear the margin's widest item (else it sits at the bottom)
      const need = marginThreads() ? p.getBoundingClientRect().right + 40 + 236 : left - 24;
      // the pill picks its place (side or bottom) once per window width and keeps it: opening a thread, a preview
      // or the highlight bar must never move it mid-read
      if (!pillAt || pillAt.w !== window.innerWidth) pillAt = { w: window.innerWidth, rail: window.innerWidth - 16 - 52 >= need };
      return { rail: pillAt.rail, side: room >= 250, left: Math.round(left), width: Math.round(Math.min(room, 340)) };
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
      // your highlights on this story, counted per color
      const tallyBy = new Map();
      const tallyRuns = [];
      order.forEach(({ c, p }) => myColored(c, p, lenOf(c, p)).forEach((x) => { tallyBy.set(x.color, (tallyBy.get(x.color) || 0) + x.runs.length); x.runs.forEach((r) => tallyRuns.push({ c, p, color: x.color, start: r.start, end: r.end })); }));
      if (!tallyRuns.length) R.hlList = false;
      R.allRuns = tallyRuns;
      const tallied = colors().filter((c) => tallyBy.get(c.key));
      const sig = [mode, colors().map((c) => c.key + c.swatch + c.name).join(","), cur.key, R.tool, R.pal, R.adding, R.renaming, tallied.map((c) => c.key + tallyBy.get(c.key)).join(","), R.hlList, R.hlList ? tallyRuns.map((r) => `${r.c}.${r.p}.${r.start}.${r.end}`).join(",") : ""].join("|");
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
        // Your highlights on this story: a bar across the top of the pill, split by color. Click it to look them over.
        const bar = tallied.length ? `<button type="button" class="an-bar" data-hlbar aria-expanded="${!!R.hlList}" aria-label="Highlights">${tallied.map((c) => `<i style="flex:${tallyBy.get(c.key)};background:${c.swatch}"></i>`).join("")}</button>` : "";
        const over = R.hlList && tallied.length ? `<div class="an-over" role="dialog" aria-label="Highlights"><button type="button" class="an-simall" data-simall>${I.spark}<span>Find similar</span><b class="simn">${simCount(tallyRuns)}</b></button>${tallied.map((c) => `<section><h4><i style="background:${c.swatch}"></i>${esc(c.name)}</h4>
            ${tallyRuns.filter((r) => r.color === c.key).map((r) => `<button type="button" class="an-hl" data-hljump="${r.c}:${r.p}:${r.start}" style="--sw:${c.swatch}">${esc(chapters[r.c].paragraphs[r.p].slice(r.start, r.end))}</button>`).join("")}</section>`).join("")}</div>` : "";
        host.innerHTML = mode === "rail"
          ? `<aside class="annot rail${S.railOpen ? " open" : ""}${bar ? " has-bar" : ""}" role="toolbar" aria-label="Annotate">${bar}${over}
              <button type="button" class="an-i an-tog" data-railtog aria-expanded="${!!S.railOpen}" aria-label="Expand"><span class="an-ic">${I.chevL}</span><span class="an-lb"></span></button>${tools}${pal}</aside>`
          : `<div class="annot dock${bar ? " has-bar" : ""}" role="toolbar" aria-label="Annotate">${bar}${over}${tools}${pal}</div>`;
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
    // Similar stories for what you just highlighted: a small chip by the highlight, which opens a short list.
    // Find similar itself lives at the top level (simText, simSheet), shared with the Library
    const simFor = (segs) => simText(segs.map((g) => chapters[g.c].paragraphs[g.p].slice(g.start, g.end)).join(". "), (r) => r.id === s.id || (!!s.seed_author_key && r.seed_author_key === s.seed_author_key));
    // where a highlight ends on the page
    function simRect(g) {
      const el = $(`.rtext p[data-k="${g.c}:${g.p}"]`, rd);
      if (!el) return null;
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n, at = 0;
      const want = Math.max(g.start + 1, g.end);
      while ((n = tw.nextNode())) {
        if (at + n.length >= want) { const r = document.createRange(); r.setStart(n, Math.max(0, want - at - 1)); r.setEnd(n, want - at); const rs = r.getClientRects(); return rs[rs.length - 1] || null; }
        at += n.length;
      }
      return null;
    }
    let simT = 0;
    // Find similar gathers every sentence you highlight on this visit, and searches on all of them together.
    let simSegs = [];
    const simAdd = (segs) => { simSegs = [...simSegs.filter((g) => !segs.some((x) => x.c === g.c && x.p === g.p && x.start < g.end && x.end > g.start)), ...segs]; R.sim = { segs: simSegs.slice(), t: Date.now() }; };
    const simDrop = (c, p, a, b) => { simSegs = simSegs.filter((g) => !(g.c === c && g.p === p && a < g.end && b > g.start)); R.sim = simSegs.length ? { segs: simSegs.slice(), t: Date.now(), seen: true } : null; };
    const simCount = (segs) => segs.reduce((n, g) => n + Math.max(1, sentences(chapters[g.c].paragraphs[g.p]).filter(([a, b]) => a < g.end && b > g.start).length), 0);
    function simStick() {
      const chip = $(".simchip:not(.dock)", rd), box = $(".rtext", rd);
      if (!chip || !box) return;
      const top = box.getBoundingClientRect().top, y = Math.min(Math.max(top + Number(chip.dataset.y), 92), innerHeight - 150);
      chip.style.top = `${y - top}px`;
    }
    listen(window, "scroll", simStick, { passive: true });
    function paintSim() {
      clearTimeout(simT);
      $$(".simchip, .simcard", rd).forEach((el) => el.remove());
      const m = R.sim, box = $(".rtext", rd);
      if (!m || !box) return;
      if (m.open && R.peek !== -1) { m.open = false; m.shown = false; }
      if (R.focus || (R.peek != null && !m.open)) return;
      if (!m.open) {
        const g = m.segs[m.segs.length - 1], r = simRect(g);
        if (!r) return;
        const bx = box.getBoundingClientRect();
        const chip = document.createElement("button");
        chip.type = "button"; chip.className = `simchip${m.seen ? " still" : ""}`; chip.dataset.sim = "1";
        chip.innerHTML = `${I.spark}<span>Find similar</span><b class="simn">${simCount(m.segs)}</b>`;
        box.appendChild(chip);
        m.seen = true;
        const w = chip.offsetWidth;
        // beside the text where there's a margin, above the toolbar where there isn't: never over the words.
        // It stays: in the margin it rides along as you scroll, so it's there when you want it later.
        const pr = $(`.rtext p[data-k="${g.c}:${g.p}"]`, rd).getBoundingClientRect();
        if (innerWidth >= 900 && innerWidth - pr.right > w + 60) { chip.dataset.y = r.top + r.height / 2 - 14 - bx.top; chip.style.left = `${pr.right + 44 - bx.left}px`; simStick(); }
        else chip.classList.add("dock");
        return;
      }
      m.res = m.res || simFor(m.segs);
      const quote = m.segs.map((g) => chapters[g.c].paragraphs[g.p].slice(g.start, g.end)).join(" … ");
      $(".sheet-host", rd).innerHTML = simSheet(m.res, quote, m.shown);
      if (!m.shown) simT = setTimeout(() => { m.shown = true; $(".sheet.simx", rd)?.classList.add("done"); }, simWait(m.res));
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
        ${inColl ? (() => {
          const k = inColl.entries.findIndex((e) => e.id === s.id), nx = inColl.entries[k + 1];
          return nx ? `<a class="nextup" href="${href(`/story/${nx.id}`, { c: inColl.id })}"><span class="nextup-k">${esc(inColl.title)} · ${k + 2} of ${inColl.count}</span><span class="nextup-t">${esc(nx.title)}</span>${nx.dek ? `<span class="nextup-d">${esc(nx.dek)}</span>` : ""}<span class="nextup-go">Keep reading${BACK_CHEV}</span></a>`
            : `<a class="nextup done" href="${collHref(inColl)}"><span class="nextup-k">${esc(inColl.title)}</span><span class="nextup-t">End of the collection</span><span class="nextup-go">Back to the collection${BACK_CHEV}</span></a>`;
        })() : ""}
        <section class="endsec endwriter" aria-label="About the writer">
          <div class="wcard end">
            <div class="wc-top">${writerHref ? `<a class="wc-who" href="${writerHref}">` : `<div class="wc-who">`}${personAv(by.primary, "sav", false, by.photo)}<span class="wc-id"><b>${esc(by.primary)}${s.author_school ? `<span class="wc-school">${esc(s.author_school)}</span>` : ""}${by.example ? '<span class="example">Example</span>' : ""}</b>${by.secondary ? `<span class="wc-m">${esc(by.secondary)}</span>` : ""}</span>${writerHref ? "</a>" : "</div>"}${writerHref && s.seed_author_key ? followBtn(s.seed_author_key, "wc-fol") : ""}</div>
            <dl class="wc-dl">
              ${wTopics.length ? `<dt>Topics</dt><dd class="wc-topics">${wTopics.map((x) => `<a class="${x.cls}" href="${href("/", { tag: x.t })}" aria-label="${esc(x.t)}, ${plural(x.n, "story", "stories")}">${esc(x.t)}</a>`).join("")}</dd>` : ""}
              ${offers.length ? `<dt>Offerings</dt><dd class="wc-services">${writerHref ? `<a href="${writerHref}?tab=offerings">${offers.map(esc).join(", ")}</a>` : offers.map(esc).join(", ")}</dd>` : ""}
            </dl>
          </div>
        </section>
        ${relTags.length ? (() => { const cur = relTags.includes(R.relTag) ? R.relTag : relTags[0], sug = new Set(S.tagSuggest?.[s.id] || []);
          return `<section class="endsec relsec" id="related" aria-labelledby="related-h"><h2 id="related-h">Related</h2>
            <div class="rel-tags" role="tablist">${relTags.map((g) => `<button type="button" role="tab" class="${relShade(g)}" data-reltag="${esc(g)}" aria-selected="${g === cur}"><span aria-hidden="true">#</span>${esc(g)}</button>`).join("")}
              ${sugPool.length ? `<details class="rel-sug"><summary>${I.plus}Suggest a tag</summary><div>${sugPool.map((g) => `<button type="button" data-sugtag="${esc(g)}" aria-pressed="${sug.has(g)}"><span aria-hidden="true">#</span>${esc(g)}</button>`).join("")}</div></details>` : ""}</div>
            ${relTags.map((g) => { const rs = relFor(g); return `<div class="rel-panel" role="tabpanel" data-relpanel="${esc(g)}"${g === cur ? "" : " hidden"}>
              ${rs.length ? rs.map((r) => `<a class="rel-row" href="#/story/${r.id}"><span class="rel-cv ${r.banner ? "has-img" : toneOf(r.id)}"${r.banner ? ` style="background-image:url('${esc(r.banner)}')"` : ""}></span><span><b>${esc(r.title)}</b><small>${esc(byline(r).primary)} · ${readMinutes(r)} min</small></span></a>`).join("") : '<p class="note">Nothing yet.</p>'}
              <a class="rel-all" href="${href("/", { tag: g })}">All in #${esc(g)}</a></div>`; }).join("")}</section>`; })() : ""}`;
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
      paintSim();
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
      // a story nobody has highlighted yet keeps its rail: the hairline and your place on it, with no swells
      if (!ps.length) { sv.style.display = "none"; railAt = null; $$(".hf-pos, .hf-read", rd).forEach((x) => { x.style.cssText = "opacity:0"; }); placeRail(); placeThread(); tieNear(); return; }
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
        if (!el.offsetParent || el.classList.contains("mlook") || (el.dataset.moment && !el.querySelector(".mo-cm"))) return;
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
      surface();
      if (key === tied && (!best || best.el.classList.contains("tie"))) return; // a redraw drops the classes
      tied = key;
      const keep = new Set(best ? [...best.spans, best.el] : []);
      // the old one fades out the way the new one fades in
      $$(".rtext .tie", rd).forEach((x) => { if (keep.has(x)) return; x.classList.remove("tie"); x.classList.add("untie"); setTimeout(() => x.classList.remove("untie"), 500); });
      keep.forEach((x) => { x.classList.remove("untie"); x.classList.add("tie"); });
    }
    // Leaning in: as a passage with comments comes toward the reading line, its lead comment surfaces with it, a little
    // more with every line you scroll: first a faint card with who said it, then the words. The passage and its pill
    // warm up in step, so the conversation is hard to miss and never pops in. Past the line it recedes the same way.
    // In the margin it hangs under the pill; with no margin, it's a slim card above the dock. Click to open it all.
    let lookKey = "";
    function lookHtml(el) {
      const [c, p, a, b] = el.dataset.moment.split(":").map(Number), byId = cmById();
      const roots = R.comments.filter((m) => !m.parent_id && m.c === c && m.p === p).filter((m) => { const at = anchorOf(m, lastSt); return at && at[0] >= a && at[0] < b; });
      if (!roots.length) return "";
      const size = new Map(roots.map((r) => [r.id, 0]));
      R.comments.forEach((m) => { const r = rootOf(m, byId); if (size.has(r.id)) size.set(r.id, size.get(r.id) + 1); });
      const lead = [...roots].sort((x, y) => (x.mine === y.mine ? size.get(y.id) - size.get(x.id) : x.mine ? 1 : -1))[0];
      const total = [...size.values()].reduce((x, y) => x + y, 0);
      return `<button type="button" class="mlook" data-moment="${el.dataset.moment}" aria-label="Open conversation">
        <span class="ml-who"><span class="av" style="background:hsl(${lead.hue} 32% 86%);color:hsl(${lead.hue} 35% 26%)" aria-hidden="true">${esc(lead.initials)}</span><b>${esc(lead.mine ? "You" : lead.who)}</b><small>${esc(lead.when)}</small><span class="ml-open">${I.chevR}</span></span>
        <span class="ml-rest"><span class="ml-body">${esc(lead.body)}</span>${total > 1 ? `<span class="ml-foot">${total - 1} more</span>` : ""}</span></button>`;
    }
    const sentRects = (el) => {
      const [c, p, a, b] = el.dataset.moment.split(":").map(Number), para = $(`#p-${c}-${p} p[data-k]`, rd), text = chapters[c]?.paragraphs[p];
      if (!para || text == null) return null;
      const sis = sentences(text).map(([x], i) => (x >= a && x < b ? i : -1)).filter((i) => i >= 0);
      const spans = sis.flatMap((si) => $$(`.s[data-si="${si}"]`, para)), rects = spans.flatMap((x) => [...x.getClientRects()]);
      return rects.length ? { spans, top: Math.min(...rects.map((r) => r.top)), bot: Math.max(...rects.map((r) => r.bottom)) } : null;
    };
    const unlean = () => {
      $$(".rtext .lean", rd).forEach((x) => { x.classList.remove("lean"); x.style.removeProperty("--lean"); });
      $$(".rtext .rail .under-look", rd).forEach((x) => x.classList.remove("under-look"));
    };
    function surface() {
      const cur = $(".mlook:not(.out)", rd);
      if (cur && cur.matches(":hover")) return; // hold still while the pointer is on it
      const quiet = R.focus || R.peek != null || $(".annot.pal", rd);
      const readY = innerHeight * 0.4, reach = innerHeight * 0.34;
      let best = null;
      if (!quiet) $$(".rtext [data-moment]", rd).forEach((el) => {
        if (!el.offsetParent || el.classList.contains("mlook") || !el.querySelector(".mo-cm")) return;
        const g = sentRects(el);
        if (!g) return;
        const d = readY < g.top ? g.top - readY : readY > g.bot ? readY - g.bot : 0;
        if (d < reach && (!best || d < best.d)) best = { d, el, spans: g.spans };
      });
      const fade = (x) => { if (!x) return; x.classList.add("out"); x.classList.remove("live"); setTimeout(() => x.remove(), 260); };
      if (!best) { fade(cur); lookKey = ""; unlean(); return; }
      const t = 1 - best.d / reach, e = t * t * (3 - 2 * t); // eased: slow at the edges of the approach
      const key = best.el.dataset.moment;
      let n = cur;
      if (key !== lookKey || !n) {
        fade(n); unlean(); lookKey = key;
        const html = lookHtml(best.el);
        if (!html) return;
        const box = marginThreads() ? $(".rtext", rd) : rd;
        box.insertAdjacentHTML("beforeend", html);
        n = box.lastElementChild;
        n.classList.toggle("dock", !marginThreads());
        n.style.setProperty("--lean", "0"); placeLook(best.el, 0);
        requestAnimationFrame(() => requestAnimationFrame(() => { if (lookKey === key) surface(); }));
        return;
      }
      n.style.setProperty("--lean", e.toFixed(3));
      n.classList.toggle("live", e > 0.3);
      best.spans.forEach((x) => { x.classList.add("lean"); x.style.setProperty("--lean", e.toFixed(3)); });
      best.el.classList.add("lean"); best.el.style.setProperty("--lean", e.toFixed(3));
      placeLook(best.el, e);
    }
    function placeLook(pill, e) {
      const n = $(".mlook:not(.out)", rd);
      if (!n || !pill) return;
      if (n.classList.contains("dock")) {
        const dock = $(".annot", rd)?.getBoundingClientRect(), bar = document.querySelector(".tabbar")?.getBoundingClientRect();
        const floor = Math.min(dock && dock.height ? dock.top : innerHeight, bar && bar.top > innerHeight / 2 ? bar.top : innerHeight);
        n.style.bottom = `${innerHeight - floor + 10}px`; return;
      }
      const box = $(".rtext", rd), bx = box.getBoundingClientRect(), r = pill.getBoundingClientRect();
      const width = Math.max(220, Math.min(300, innerWidth - r.left - (R.rail ? 84 : 40)));
      Object.assign(n.style, { left: `${r.left - bx.left}px`, top: `${r.bottom + 6 - bx.top}px`, width: `${width}px` });
      const nr = n.getBoundingClientRect();
      $$(".rtext .rail .moment, .rtext .rail .rel", rd).forEach((b) => { if (b === pill) return; const q = b.getBoundingClientRect(); b.classList.toggle("under-look", e > 0.25 && q.bottom > nr.top - 6 && q.top < nr.bottom + 6); });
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
      // never a stray word or two: a tiny selection becomes its whole sentence, and a tiny spill into the next paragraph is dropped
      const wordsIn = (g) => (chapters[g.c].paragraphs[g.p].slice(g.start, g.end).match(/\S+/g) || []).length;
      if (segs.length === 1 && wordsIn(segs[0]) < 3) { const g = segs[0], [a, b] = sentenceAt(chapters[g.c].paragraphs[g.p], Math.floor((g.start + g.end) / 2)); g.start = a; g.end = b; }
      else if (segs.length > 1) { const keep = segs.filter((g) => wordsIn(g) >= 3); segs.length = 0; segs.push(...keep); }
      if (!segs.length) return;
      R.justSelected = true; setTimeout(() => { R.justSelected = false; }, 0);
      sel.removeAllRanges();
      if (R.tool === "cm") { R.tool = "hl"; threadOn(segs, "comment"); return; }
      highlight(segs, true);
      simAdd(segs);
      draw();
    }
    const hover = matchMedia("(hover: none)");
    let tipEl = null;
    const dropTip = () => { tipEl?.remove(); tipEl = null; };

    // Clicking anywhere outside an open thread closes it. That click only closes: it doesn't also highlight a sentence.
    let dismissing = false;
    listen(document, "pointerdown", (e) => {
      if ((!R.focus && R.peek == null) || e.button > 0) return;
      if (e.target.closest(".mthread, .mpeek, .simchip, .thread, .sheet, .annot, [data-moment], [data-open], .rel, .ctoc, .proto-flag")) return;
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
      if (t.closest("[data-simall]") && R.allRuns?.length) { simSegs = R.allRuns.map(({ c, p, start, end }) => ({ c, p, start, end })); R.sim = { segs: simSegs.slice(), t: Date.now(), seen: true, open: true }; R.hlList = false; R.focus = null; R.peek = -1; draw(); return; }
      if (t.closest("[data-hlbar]")) { R.hlList = !R.hlList; R.pal = false; R.adding = false; panel(lastSt, lastByPara); return; }
      const hj = t.closest("[data-hljump]");
      if (hj) {
        const [c, p, a] = hj.dataset.hljump.split(":").map(Number), row = $(`#p-${c}-${p}`, rd), r = simRect({ c, p, start: a, end: a + 1 });
        if (row) { window.scrollTo({ top: scrollY + (r ? r.top : row.getBoundingClientRect().top) - innerHeight * 0.35, behavior: "smooth" }); row.classList.remove("jumped"); void row.offsetWidth; row.classList.add("jumped"); }
        if (!R.rail) { R.hlList = false; panel(lastSt, lastByPara); }
        return;
      }
      if (t.closest("[data-sim]") && R.sim) { e.preventDefault(); e.stopPropagation(); R.sim.open = true; R.peek = -1; R.focus = null; draw(); return; }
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
      const rtag = t.closest("[data-reltag]");
      if (rtag) { R.relTag = rtag.dataset.reltag; $$("[data-reltag]", rd).forEach((b) => b.setAttribute("aria-selected", String(b === rtag))); $$("[data-relpanel]", rd).forEach((pn) => { pn.hidden = pn.dataset.relpanel !== R.relTag; }); return; }
      const sg = t.closest("[data-sugtag]");
      if (sg) { const cur = new Set(S.tagSuggest?.[s.id] || []); if (cur.has(sg.dataset.sugtag)) cur.delete(sg.dataset.sugtag); else cur.add(sg.dataset.sugtag); S.tagSuggest = { ...(S.tagSuggest || {}), [s.id]: [...cur] }; save(); sg.setAttribute("aria-pressed", String(cur.has(sg.dataset.sugtag))); return; }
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
      if (own) { unhighlight(c, p, a, b); simDrop(c, p, a, b); } else { highlight([{ c, p, start: a, end: b }], true); simAdd([{ c, p, start: a, end: b }]); }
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
      else if (R.hlList) { R.hlList = false; panel(lastSt, lastByPara); }
      else if (R.peek != null) { R.peek = null; draw(); }
      else if (R.focus) { R.focus = null; draw(); }
      else if (R.tool === "cm") { R.tool = "hl"; draw(); }
    });
    rd.addEventListener("focusout", (e) => { const f = e.target.closest?.("[data-renameform]"); if (f && R.renaming) f.requestSubmit(); });
    // the color list closes when you click anywhere else
    listen(document, "mousedown", (e) => { if (R.hlList && !e.target.closest(".annot")) { R.hlList = false; panel(lastSt, lastByPara); } });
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

  // ---------------------------------------------------------------------------------------------------------------
  // Create (the + in the sidebar): tell a story or make a collection. A story is never typed: you pick a template,
  // then answer its prompts out loud, one at a time, and the recording becomes the story. Prototype stand-ins: the
  // browser's speech recognition supplies the words where it's available and allowed; where it isn't, each prompt has
  // an example answer that is used instead, so the whole flow can be walked through without a microphone.
  const CREATE = [
    { group: "Personal reflection", items: [
      { key: "class", pic: "c-class", name: "A class", line: "One course that changed how you think.", tint: "#e6efe2", ink: "#3f6b46", art: "page", tags: ["Mentors"], titles: ["The class I still think about", "What one class changed for me"], prompts: [
        { head: "The class", q: "What was the class, and why did you take it?", eg: "so it was a statistics class in my second year and honestly I took it because it fit my schedule, I had no plan for it. um the professor ran it like a workshop, every week we brought our own messy data." },
        { head: "The moment", q: "What's one moment from it you still think about?", eg: "there was a week where my whole analysis was wrong and she put it on the projector, with my permission, and we fixed it together as a class. I remember thinking oh, being wrong in public is survivable." },
        { head: "What changed", q: "What did you do differently afterwards?", eg: "I started showing people my work earlier. like before it was finished. that one habit is probably why my internship went well." },
        { head: "For someone choosing", q: "Who should take it, and who shouldn't?", eg: "take it if you want to get comfortable being wrong. don't take it if you need a clean syllabus, because there isn't one." }] },
      { key: "internship", pic: "internships", name: "An internship", line: "What the summer was really like.", tint: "#e3ecf5", ink: "#335f8f", art: "split", tags: ["Recruiting"], titles: ["What my internship was really like", "The summer I found out what I didn't want"], prompts: [
        { head: "Getting it", q: "How did you end up with this internship?", eg: "I applied to like thirty places and this was the one that called back. a friend had interned there the year before and told me what the interview was actually about." },
        { head: "A normal day", q: "Walk through an ordinary day there.", eg: "I got in around nine, we had a fifteen minute standup, and then most of my day was pulling numbers for a deck somebody else presented. lunch was the best part because that's when people actually talked." },
        { head: "The surprise", q: "What surprised you most?", eg: "how much of the job was waiting. waiting for access, waiting for a reply. nobody tells you that. I learned to keep a second small task going so I wasn't stuck." },
        { head: "Looking back", q: "Would you do it again? What would you ask for?", eg: "yes, but I'd ask for one project that was mine from start to end. I'd ask in the first week, not the eighth." }] },
      { key: "work", pic: "c-work", name: "Work experience", line: "A job, and what it taught you.", tint: "#f3e9dc", ink: "#8a5a22", art: "steps", tags: ["Career switch"], titles: ["What the job taught me", "Two years in, honestly"], prompts: [
        { head: "The job", q: "What was the job, in your own words?", eg: "officially I was an analyst. really I was the person who made sure three teams were using the same numbers. um it took me a year to be able to say that." },
        { head: "The hard part", q: "What was hard about it that you didn't expect?", eg: "saying I don't know in a meeting. everyone around me sounded so sure. it turned out most of them were guessing too." },
        { head: "Someone who helped", q: "Who helped you, and what did they do?", eg: "my manager read my first report line by line with me. she didn't fix it, she asked why after every sentence until I fixed it myself." },
        { head: "What you'd tell a new hire", q: "What would you tell someone starting there tomorrow?", eg: "write down every question for the first month and ask them all. after that people assume you know." }] },
      { key: "accomplishment", pic: "c-medal", name: "An accomplishment", line: "Something you're proud of, and what it took.", tint: "#f5e6ea", ink: "#9a4460", art: "medal", tags: ["Values"], titles: ["The thing I'm proud of", "What it actually took"], prompts: [
        { head: "What you did", q: "What did you do that you're proud of?", eg: "I got our student group's mentoring program funded for three years. it had been running on leftover budget and favors." },
        { head: "What it took", q: "What did it take that people didn't see?", eg: "about forty emails and a spreadsheet of every student we'd helped. I rewrote the one page pitch eleven times. nobody saw that part." },
        { head: "The low point", q: "When did you almost give up?", eg: "the second rejection. I remember sitting on the library steps thinking maybe this isn't mine to fix. a friend told me to send one more email." },
        { head: "What it changed", q: "What's different now because of it?", eg: "the program has a coordinator now, a real one who gets paid. and I know I can carry something boring for a long time, which I didn't know before." }] },
      { key: "decision", pic: "c-fork", name: "A decision", line: "A fork in the road, and how you chose.", tint: "#ebe6f3", ink: "#5a4a8a", art: "fork", tags: ["Values"], titles: ["The decision I almost didn't make", "How I chose"], prompts: [
        { head: "The choice", q: "What were you choosing between?", eg: "a return offer from my internship and a research job that paid about half. everyone told me it wasn't a real choice." },
        { head: "The pull each way", q: "What pulled you each way?", eg: "the offer meant I could stop worrying about rent. the research job was the only thing I'd done where I lost track of time." },
        { head: "How you decided", q: "How did you actually decide?", eg: "I made a list and then ignored it. what did it was imagining telling my younger sister about each one. I could only explain one of them without apologizing." },
        { head: "Since then", q: "How do you feel about it now?", eg: "mostly good. some months the money is tight and I do the math again. I'd still choose the same." }] },
    ] },
    { group: "Group conversation", items: [
      { key: "podcast", pic: "c-pod", name: "Podcast", line: "You ask, a guest answers.", tint: "#1f2440", ink: "#ffffff", dark: true, art: "podcast", tags: ["Mentors"], speakers: ["Sam"], titles: ["A conversation about getting started", "Asking Sam how it really went"], prompts: [
        { head: "Introductions", q: "Introduce your guest. How do you two know each other?", eg: [[0, "so I'm here with Sam, we met in a study group our first year and Sam is the reason I passed that class."], [1, "that's generous. I'm Sam, I work in operations now, and I mostly remember us eating a lot of vending machine food."]] },
        { head: "The path", q: "Ask them: how did you get to where you are?", eg: [[0, "okay so how did you actually end up in operations?"], [1, "sideways. I took a temp job scheduling deliveries and I liked fixing the schedule more than anything I'd studied. I asked to stay."]] },
        { head: "The hard year", q: "Ask them: what was the hardest stretch?", eg: [[1, "the first year after school. I thought everyone else had a plan. um they did not, I found out later."], [0, "I thought you had a plan."], [1, "see, that's what I mean."]] },
        { head: "One piece of advice", q: "Ask them: what would you tell someone a year behind you?", eg: [[1, "take the job that lets you see how the whole thing works, even if the title is worse."]] }] },
      { key: "groupchat", pic: "c-chat", name: "Group chat", line: "A few friends, quick takes.", tint: "#e4f0ea", ink: "#2f6b55", art: "chat", tags: ["Recruiting"], speakers: ["Jo", "Ari"], titles: ["What we wish we'd known about recruiting", "Three friends compare notes"], prompts: [
        { head: "Where everyone is", q: "Go around: where is each of you right now?", eg: [[0, "I'm in my second year, no offer yet, trying not to check my email."], [1, "I signed an offer in October and I already have doubts."], [2, "I'm applying to grad school so I'm watching you two like it's a show."]] },
        { head: "The worst advice", q: "What's the worst advice each of you got?", eg: [[1, "apply everywhere. I did sixty applications and remember none of them."], [2, "follow your passion. I have four."], [0, "just network. nobody said what to actually say."]] },
        { head: "What worked", q: "What actually worked?", eg: [[1, "one honest conversation with someone two years ahead. that was worth all sixty applications."], [0, "asking a recruiter what the team does all day. she told me."]] },
        { head: "For next year's class", q: "One line each for next year's class.", eg: [[2, "start later than you think, but ask earlier."], [1, "an offer is not a verdict."], [0, "compare notes with your friends. like this."]] }] },
      { key: "roundtable", pic: "c-round", name: "Roundtable", line: "One question, several points of view.", tint: "#f3ecd9", ink: "#7a6320", art: "round", tags: ["Values"], speakers: ["Jo", "Ari"], titles: ["What we each mean by a good job", "One question, three answers"], prompts: [
        { head: "The question", q: "Say the question you're all here to answer.", eg: [[0, "okay, the question is, what does a good job actually mean to each of us right now."]] },
        { head: "First answers", q: "Each of you: your honest first answer.", eg: [[1, "one where I'm not dreading Sunday night."], [2, "one that pays enough that I can help my parents."], [0, "one where I'm learning from the person next to me."]] },
        { head: "Where you disagree", q: "Where do you disagree with each other?", eg: [[2, "I think learning is a luxury you get after the rent is covered."], [0, "I think if you stop learning the rent gets harder to cover later."], [1, "you're both describing the same fear."]] },
        { head: "What changed", q: "Did anyone change their mind?", eg: [[0, "a little. I hadn't thought about who gets to say learning comes first."], [2, "and I'll admit I want both."]] }] },
    ] },
  ];
  const tplOf = (key) => CREATE.flatMap((g) => g.items.map((t) => ({ ...t, group: g.group }))).find((t) => t.key === key);
  // a small picture of what each template turns into
  function tplArt(t) {
    if (t.art === "podcast") return `<span class="ta ta-pod"><i></i><span class="ta-wave">${Array.from({ length: 13 }, (_, i) => `<b style="--h:${[30, 55, 80, 45, 95, 60, 35, 70, 100, 50, 75, 40, 60][i]}%"></b>`).join("")}</span><i></i></span>`;
    if (t.art === "chat") return `<span class="ta ta-chat"><b class="l" style="--w:62%"></b><b class="r" style="--w:44%"></b><b class="l" style="--w:50%"></b><b class="r" style="--w:68%"></b></span>`;
    if (t.art === "round") return `<span class="ta ta-round"><i></i><i></i><i></i><i></i><b></b></span>`;
    if (t.art === "split") return `<span class="ta ta-page ta-split"><i></i><span><b style="--w:90%"></b><b class="s" style="--w:100%"></b><b class="s" style="--w:80%"></b><b class="s" style="--w:92%"></b></span></span>`;
    if (t.art === "steps") return `<span class="ta ta-page ta-steps"><b style="--w:64%"></b><span><i></i><b class="s" style="--w:78%"></b></span><span><i></i><b class="s" style="--w:90%"></b></span><span><i></i><b class="s" style="--w:66%"></b></span></span>`;
    if (t.art === "medal") return `<span class="ta ta-page ta-medal"><i></i><b style="--w:80%"></b><b class="s" style="--w:60%"></b></span>`;
    if (t.art === "fork") return `<span class="ta ta-page ta-fork"><b style="--w:70%"></b><span><i></i><i></i></span><b class="s" style="--w:88%"></b></span>`;
    return `<span class="ta ta-page"><i></i><b style="--w:70%"></b><b class="s" style="--w:92%"></b><b class="s" style="--w:86%"></b><b class="s" style="--w:60%"></b></span>`;
  }
  const CR_REDO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h10a6 6 0 0 1 0 12H8"/><path d="m8 5-4 4 4 4"/></svg>';
  let CR = null; // the take in progress: { key, i, answers: [ [ { who, text } ] ], who, on, t0, title }
  // Create uses the Marketplace's page: the same centered title, the same wall of illustrated tiles with a name under
  // each, and illustrations drawn in the same style (ART).
  function Create(q) {
    const tpl = q.tpl ? tplOf(q.tpl) : null;
    if (tpl) return Studio(tpl, q);
    // No pictures: the same plain cards as the Marketplace. A template card says what kind of story it is, its
    // name and one line on it, then how many prompts (and voices) it has.
    if (q.kind === "story") {
      const tcard = (t, g) => `<a class="ofr tplc" href="${href("/write", { tpl: t.key })}">
          <span class="ofr-t">${esc(t.name)}</span>
          <span class="tplc-l">${esc(t.line)}</span>
          <span class="ofr-f"><span>${plural(t.prompts.length, "prompt")}${t.speakers ? ` · ${plural(t.speakers.length + 1, "voice")}` : ""}</span><b>${I.mic}</b></span></a>`;
      app.innerHTML = `<main class="wide market crp"><div class="topbar">${backLink("#/write", "Create")}</div>
        <h1 class="crp-h">Tell a story</h1>
        ${CREATE.map((g) => `<h2 class="crp-g">${esc(g.group)}</h2><div class="ofr-grid">${g.items.map((t) => tcard(t, g.group)).join("")}</div>`).join("")}</main>`;
      return;
    }
    app.innerHTML = `<main class="wide market crp"><h1 class="crp-h">Create</h1>
      <div class="ofr-grid crp-two">
        <a class="ofr tplc" href="${href("/write", { kind: "story" })}"><span class="ofr-k">Story</span><span class="ofr-t">Tell a story</span><span class="tplc-l">Answer a few prompts out loud.</span><span class="ofr-f"><span>${plural(CREATE.reduce((n, g) => n + g.items.length, 0), "template")}</span><b>${I.mic}</b></span></a>
        <a class="ofr tplc" href="#/write" data-newcoll><span class="ofr-k">Collection</span><span class="ofr-t">Create a collection</span><span class="tplc-l">Group stories that belong together.</span><span class="ofr-f"><span>${plural(collections().filter((c) => c.mine).length, "collection")}</span><b>${I.plus}</b></span></a>
      </div></main>`;
    $("[data-newcoll]", app).addEventListener("click", (e) => { e.preventDefault(); newCollection(); });
  }

  // The studio: one prompt at a time, answered out loud.
  function Studio(tpl, q) {
    if (!CR || CR.key !== tpl.key) CR = { key: tpl.key, i: 0, answers: tpl.prompts.map(() => []), who: 0, on: false, t0: 0, title: 0, tags: [...tpl.tags], subs: [] };
    const C = CR, group = !!tpl.speakers, people = group ? [S.profile.name || "You", ...tpl.speakers] : [S.profile.name || "You"];
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    let rec = null, heard = "", tick = 0, shownI = -1;
    const clock = () => { const s = Math.floor((Date.now() - C.t0) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
    const stopRec = () => { clearInterval(tick); tick = 0; try { rec?.stop(); } catch { /* not running */ } rec = null; };
    cleanups.push(() => { stopRec(); if (CR) CR.on = false; });
    const say = (text) => (text.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || []).map((x) => tidySpoken(x.trim().replace(/^((so|okay|ok|well|and|um|like)\b[,\s]*)+/i, ""))).filter(Boolean).join(" ");
    const done = () => C.answers.every((a) => a.length);

    function start() {
      heard = ""; C.on = true; C.t0 = Date.now();
      if (Speech) {
        try {
          rec = new Speech(); rec.continuous = true; rec.interimResults = true;
          rec.onresult = (e) => { heard = [...e.results].map((r) => r[0].transcript).join(" "); const el = $(".st-live", app); if (el) el.textContent = heard.split(/\s+/).slice(-14).join(" "); };
          rec.onerror = () => {};
          rec.start();
        } catch { rec = null; }
      }
      draw();
      tick = setInterval(() => { const el = $(".st-time", app); if (el) el.textContent = clock(); }, 250);
    }
    function stop() {
      stopRec(); C.on = false;
      const p = tpl.prompts[C.i], takes = C.answers[C.i];
      // the words: what the browser heard, or this prompt's example when there's no microphone to hear with
      let text = heard.trim(), who = C.who;
      if (!text) {
        if (group) { const eg = p.eg[takes.length % p.eg.length]; text = eg[1]; who = eg[0]; }
        else text = p.eg;
      }
      if (group) takes.push({ who, text }); else C.answers[C.i] = [{ who: 0, text }];
      if (group) { const eg = p.eg[takes.length % p.eg.length]; C.who = takes.length < p.eg.length ? eg[0] : (who + 1) % people.length; }
      draw();
    }
    function story() {
      const chapters = tpl.prompts.map((p, i) => ({ title: p.head, paragraphs: group
        ? C.answers[i].map((t) => `${people[t.who]}: ${say(t.text)}`)
        : [say(C.answers[i].map((t) => t.text).join(" "))].filter(Boolean) })).filter((c) => c.paragraphs.length);
      const lead = say(C.answers[0].map((t) => t.text).join(" ")).split(/[.!?,]/)[0].split(/\s+/).slice(0, 9);
      while (lead.length > 3 && /^(in|of|the|a|an|and|to|at|for|my|was|it|that|on|with|but|i)$/i.test(lead[lead.length - 1])) lead.pop();
      const first = group ? "" : lead.join(" ");
      const titles = [...tpl.titles, first].filter(Boolean);
      const second = say((C.answers[1] || C.answers[0]).map((t) => t.text).join(" ")), dek = (second.match(/^[^.!?]+[.!?]/) || [second])[0].slice(0, 140);
      return { chapters, titles, dek };
    }

    function draw() {
      const reviewing = q.review === "1" && done();
      if (reviewing) {
        const { chapters, titles, dek } = story();
        app.innerHTML = `<main class="wide crpage st-review" style="--tint:${tpl.tint};--tink:${tpl.ink}"><div class="topbar">${backLink(href("/write", { tpl: tpl.key }), tpl.name)}</div>
          <div class="rv">
            <article class="rv-story"><div class="rv-titles" role="radiogroup" aria-label="Title">${titles.map((t, i) => `<button type="button" role="radio" aria-checked="${C.title === i}" data-title="${i}">${esc(t)}</button>`).join("")}</div>
              <p class="rv-dek">${esc(dek)}</p>
              ${chapters.map((c, i) => `<section><header><h3>${esc(c.title)}</h3><button type="button" class="link" data-redo="${i}">Redo</button></header>${c.paragraphs.map((p) => { const m = group && p.match(/^([^:]{1,24}): (.*)$/); return m ? `<p><b>${esc(m[1])}</b> ${esc(m[2])}</p>` : `<p>${esc(p)}</p>`; }).join("")}</section>`).join("")}
            </article>
            <aside class="rv-side"><h2>Topics</h2><div class="rv-tags">${SEED.themes.map((t) => `<button type="button" aria-pressed="${C.tags.includes(t)}" data-tag="${esc(t)}"><span aria-hidden="true">#</span>${esc(t)}</button>`).join("")}</div>
              ${C.tags.map((t) => { const mineS = C.subs.filter((x) => x.startsWith(`${t}/`)).map((x) => x.slice(t.length + 1)), names = [...new Set([...subsOfTopic(t), ...mineS])];
                return `<div class="rv-path"><h3><span aria-hidden="true">#</span>${esc(t)}<i aria-hidden="true">/</i></h3><div class="rv-subs">${names.map((n) => `<button type="button" aria-pressed="${mineS.includes(n)}" data-subp="${esc(`${t}/${n}`)}">${esc(n)}</button>`).join("")}
                  <form data-newsub="${esc(t)}"><input name="n" placeholder="e.g. Networking" aria-label="New subtopic under ${esc(t)}" maxlength="28" autocomplete="off"></form></div></div>`; }).join("")}
              <button type="button" class="btn rv-pub" data-publishtake>Publish</button></aside>
          </div></main>`;
        return;
      }
      const p = tpl.prompts[C.i], takes = C.answers[C.i], has = takes.length > 0, last = C.i === tpl.prompts.length - 1;
      setTimeout(() => { shownI = C.i; }, 0); // the prompt slides in once, when it changes, not on every redraw
      app.innerHTML = `<main class="studio${tpl.dark ? " dark" : ""}${C.on ? " on" : ""}" style="--tint:${tpl.tint};--tink:${tpl.ink}">
        <header class="st-top">${backLink(href("/write", { kind: "story" }), "Templates")}<span class="st-name">${esc(tpl.name)}</span>
          <ol class="st-steps" aria-label="Prompts">${tpl.prompts.map((x, i) => `<li><button type="button" data-step="${i}" aria-label="${esc(x.head)}"${i === C.i ? ' aria-current="step"' : ""} class="${C.answers[i].length ? "done" : ""}"></button></li>`).join("")}</ol></header>
        <section class="st-stage" aria-live="polite">
          <p class="st-kick">${esc(p.head)}</p>
          <h1 class="st-q${shownI === C.i ? "" : " in"}">${esc(p.q)}</h1>
          ${group ? `<div class="st-people" role="radiogroup" aria-label="Speaking">${people.map((n, i) => `<button type="button" role="radio" aria-checked="${C.who === i}" data-who="${i}">${avatar(n, "sm")}<span>${esc(n)}</span></button>`).join("")}</div>` : ""}
          <div class="st-meter"><span class="ta-wave xl" aria-hidden="true">${Array.from({ length: 31 }, (_, i) => `<b style="--h:${20 + ((i * 37) % 80)}%;--d:${(i * 53) % 900}ms"></b>`).join("")}</span></div>
          <p class="st-live">${C.on ? "" : has ? esc(say(takes[takes.length - 1].text)) : ""}</p>
          ${group && has ? `<ol class="st-takes">${takes.map((t) => `<li>${avatar(people[t.who], "sm")}<span>${esc(say(t.text))}</span></li>`).join("")}</ol>` : ""}
        </section>
        <footer class="st-bar">
          <button type="button" class="st-side" data-redo-here${has && !C.on ? "" : " disabled"}>${CR_REDO}<span>Redo</span></button>
          <button type="button" class="st-rec" data-rec aria-pressed="${C.on}" aria-label="${C.on ? "Stop" : "Record"}"><span class="st-ring"></span>${C.on ? '<i class="sq"></i>' : I.mic}</button>
          <span class="st-time" aria-hidden="${!C.on}">${C.on ? clock() : ""}</span>
          ${last ? `<a class="st-side go${done() && !C.on ? "" : " off"}" href="${href("/write", { tpl: tpl.key, review: "1" })}"><span>Finish</span>${I.chevR}</a>`
            : `<button type="button" class="st-side go" data-next${has && !C.on ? "" : " disabled"}><span>Next</span>${I.chevR}</button>`}
        </footer></main>`;
    }
    app.onclick = null;
    const onClick = (e) => {
      const t = e.target;
      if (t.closest("[data-rec]")) { if (C.on) stop(); else start(); return; }
      if (t.closest("[data-next]")) { C.i = Math.min(tpl.prompts.length - 1, C.i + 1); C.who = 0; draw(); return; }
      if (t.closest("[data-redo-here]")) { C.answers[C.i] = []; C.who = 0; draw(); return; }
      const st = t.closest("[data-step]"); if (st && !C.on) { C.i = Number(st.dataset.step); C.who = 0; draw(); return; }
      const wh = t.closest("[data-who]"); if (wh) { C.who = Number(wh.dataset.who); draw(); return; }
      const ti = t.closest("[data-title]"); if (ti) { C.title = Number(ti.dataset.title); draw(); return; }
      const tg = t.closest("[data-tag]"); if (tg) { const v = tg.dataset.tag; C.tags = C.tags.includes(v) ? C.tags.filter((x) => x !== v) : [...C.tags, v].slice(0, 3); C.subs = C.subs.filter((x) => C.tags.includes(x.slice(0, x.indexOf("/")))); draw(); return; }
      const sp = t.closest("[data-subp]"); if (sp) { const v = sp.dataset.subp; C.subs = C.subs.includes(v) ? C.subs.filter((x) => x !== v) : [...C.subs, v]; draw(); return; }
      const rd = t.closest("[data-redo]"); if (rd) { C.i = Number(rd.dataset.redo); C.answers[C.i] = []; C.who = 0; go(href("/write", { tpl: tpl.key })); return; }
      if (t.closest("[data-publishtake]")) {
        const { chapters, titles, dek } = story(), id = newId("story");
        S.stories.push({ id, title: titles[C.title] || titles[0], dek, tags: C.tags, subs: C.subs, chapters, visibility: "named", look: "classic", accent: "gold", banner: null, template: tpl.key,
          highlight: { chapter: 0, paragraph: 0 }, moment: null, linked_story_id: null, created_at: new Date().toISOString() });
        CR = null; save(); go(`#/story/${id}`);
      }
    };
    // a new subtopic is typed under the topic it belongs to; it can't be made anywhere else
    const onSubmit = (e) => {
      const f = e.target.closest("[data-newsub]");
      if (!f) return;
      e.preventDefault();
      const n = f.n.value.trim().replace(/[\/#]/g, "").slice(0, 28), topic = f.dataset.newsub;
      if (!n) return;
      const known = subsOfTopic(topic).find((x) => x.toLowerCase() === n.toLowerCase()), path = `${topic}/${known || n[0].toUpperCase() + n.slice(1)}`;
      if (!C.subs.includes(path)) C.subs = [...C.subs, path];
      draw();
    };
    app.addEventListener("click", onClick);
    app.addEventListener("submit", onSubmit);
    cleanups.push(() => { app.removeEventListener("click", onClick); app.removeEventListener("submit", onSubmit); });
    draw();
  }

  function Write(q) {
    // everything new starts in Create; this editor is only for changing a story you've already published
    if (!q.edit) return Create(q);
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
  // The reader's own profile, laid out like a writer's: who they are, the topics they write about, then tabs
  function Me({ tab = "published" }) {
    const p = S.profile, act = activity();
    const published = S.stories.map(feedOf).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const mine = collections().filter((c) => c.mine);
    const name = p.name || p.description || "You", meta = [p.name ? p.description : null, p.affiliation].filter(Boolean).join(" · ");
    const topics = writerTopics(published, 6);
    const tabs = [["published", "Stories"], ["collections", "Collections"]];
    const t = tabs.some(([k]) => k === tab) ? tab : "published", view = S.storyView === "list" ? "list" : "cards";
    const empty = '<p class="note wp-empty">Nothing yet.</p>';
    const body = t === "published" ? (published.length ? storiesView(published, act, view) : empty)
      : t === "collections" ? `<div class="books">${mine.map((c) => `<article class="bk-item">${bookLink(c)}</article>`).join("")}
</div>${mine.length ? "" : empty}`
      : "";
    app.innerHTML = `<main class="wide wprof mepage">
      <header class="wp-head">${personAv(name, "wpav")}
        <h1>${esc(name)}</h1>
        ${meta ? `<p class="wp-meta">${esc(meta)}</p>` : ""}${p.bio ? `<p class="wp-bio">${esc(p.bio)}</p>` : ""}
        ${topics.length ? `<nav class="wp-topics" aria-label="Topics">${topics.map((x) => `<a class="${x.cls}" href="${href("/", { tag: x.t })}" aria-label="${esc(x.t)}, ${plural(x.n, "story", "stories")}">${esc(x.t)}</a>`).join("")}</nav>` : ""}
        <div class="wp-acts"><button type="button" class="btn line sm wp-edit" data-editprofile>Edit profile</button><button type="button" class="btn line sm wp-edit" data-resetproto>Reset</button></div>
      </header>
      <nav class="ptabs wp-tabs">${tabs.map(([k, label]) => `<a href="${href("/me", { tab: k === "published" ? undefined : k })}"${k === t ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
      ${body}</main>`;
    $("[data-editprofile]", app).addEventListener("click", editProfile);
    $("[data-resetproto]", app).addEventListener("click", () => { if (confirm("Reset the prototype? Everything done here is cleared.")) { localStorage.removeItem(KEY); S = fresh(); route(); } });
    $("[data-newcoll]", app)?.addEventListener("click", newCollection);
    $$("[data-view]", app).forEach((b) => b.addEventListener("click", () => { if (S.storyView === b.dataset.view) return; S.storyView = b.dataset.view; save(); Me({ tab: t }); $(`[data-view="${b.dataset.view}"]`, app)?.focus(); }));
  }

  // Library: where the reader sits with what they've highlighted. Highlights opens on every color (each a lens they
  // read with) with its two latest lines under its name, so the page shows what they've been keeping; the name opens
  // the color. A color's page: the name (rename in place), one quiet page of notes, then its lines newest first
  // under the month they were kept, six showing and the rest behind "N more". The # topics of the stories those lines
  // came from (the same topics stories carry) narrow the list. A highlight can be checked off (done ones fade) and
  // moved to another color by its dots. At the foot, "More on <topic>" for the chosen topic (or the color's biggest):
  // two stories on it they haven't read and a matching service, once the topic has three highlights. Then Saved, Read.
  let namingLens = false; // a color just made from the Library opens with its name ready to type
  const libOpen = new Set(); // which folded groups are open, kept across redraws
  function Library({ tab = "highlights", color = "", topic = "", q = "", week = "" }) {
    const act = activity(), pal = colors();
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean), found = words.length ? findStories(q) : null;
    const inQ = (st) => !found || found.has(st.id);
    const saved = S.saved.map(storyById).filter(Boolean).filter(inQ);
    const read = [...(S.opened || [])].reverse().map(storyById).filter(Boolean).filter(inQ);
    // the Library is highlights only now (Saved and Read are gone; their old addresses land here)
    const tabs = [["highlights", "Highlights"]];
    const t = "highlights";
    const empty = '<p class="note wp-empty">Nothing yet.</p>';
    // Saved and Read use the same Cards / List switch as profiles (one preference, S.storyView)
    const cards = (list) => (list.length ? storiesView(list, act, S.storyView === "list" ? "list" : "cards") : empty);
    const KIND = { same: "Same here", question: "Question", different: "A different view" };
    const term = q.trim(), qw = term.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = (...texts) => { const hay = texts.join(" ").toLowerCase(); return qw.every((w) => hay.includes(w)); };
    // a week is named by its Monday (YYYY-MM-DD); picking one on the heatmap narrows the list to that week
    const weekOf = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
    const weekKey = (t) => { const d = weekOf(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    const wkSel = /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : "";
    const lhref = (c, g, w = wkSel) => href("/activity", { color: c || undefined, topic: g || undefined, q: term || undefined, week: w || undefined });
    let simSrc = null; // what Find similar would search on: the highlights in view
    const searchForm = `<form class="x-search lib-search" role="search"><input name="q" value="${esc(term)}" placeholder="Search" aria-label="Search activity"><button type="submit" class="x-go" aria-label="Search">${I.search}</button></form>`;
    let sideSearch = false; // true once the side column has taken the search
    let moreDays = null; // days not yet drawn: added as the page scrolls near the end
    let heat = null; // the band across the top: every color's highlights over time, stacked
    const mineC = S.comments.filter((c) => !c.parent_id);
    const items = S.hl.map((h) => { const st = storyById(h.story_id); const text = st?.chapters[h.c]?.paragraphs[h.p]?.slice(h.start ?? 0, h.end ?? undefined) || ""; return { h, st, text, color: colorOf(h.color), id: `${h.story_id}:${h.c}:${h.p}:${h.start}` }; })
      .filter((x) => x.st && x.text).filter((x) => !qw.length || hit(x.text, x.st.title, (x.st.tags || []).join(" "))).sort((a, b) => (b.h.at || "").localeCompare(a.h.at || ""));
    const used = new Set();
    items.forEach((x) => { x.notes = mineC.filter((c) => c.story_id === x.h.story_id && c.chapter === x.h.c && c.paragraph === x.h.p && (c.start_offset == null || (c.start_offset < (x.h.end ?? 1e9) && (c.end_offset ?? 1e9) > (x.h.start ?? 0)))); x.notes.forEach((c) => used.add(c.id)); x.done = !!S.hlDone?.[x.id]; });
    const loose = mineC.filter((c) => !used.has(c.id) && storyById(c.story_id)).sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
    const COMMENTS = { key: "comments", name: "Comments", swatch: "#c9c6d6" };
    // the switcher: All, then each color, always in the same place, so moving between them is one click
    const TRASH = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
    const switcher = (cur, g = "") => `<div class="trail chips lsw"><button type="button" class="trail-btn l" aria-label="Scroll colors left" tabindex="-1" hidden>${I.chevL}</button>
        <nav class="feed-topics" aria-label="Colors"><a href="${lhref("", g)}"${cur === "" ? ' aria-current="page"' : ""}>All</a>${pal.map((c) => `<a href="${lhref(c.key, g)}" style="--sw:${c.swatch}"${cur === c.key ? ' aria-current="page"' : ""}><i></i>${esc(c.name)}</a>`).join("")}${loose.length ? `<a href="${lhref("comments")}"${cur === "comments" ? ' aria-current="page"' : ""}>Comments</a>` : ""}<button type="button" class="lsw-new" data-newlens>${I.plus}New color</button></nav>
        <button type="button" class="trail-btn r" aria-label="Scroll colors right" tabindex="-1" hidden>${I.chevR}</button></div>`;
    let body = "";
    if (t === "saved") body = cards(saved);
    else if (t === "read") body = cards(read);
    else if (color === "comments" && loose.length) {
      const one = (c) => { const st = storyById(c.story_id); return `<li class="lg-i"><div class="lg-b">${c.quote ? `<a class="lg-q quiet" href="#/story/${st.id}${c.chapter == null ? "" : `?open=${c.chapter}:${c.paragraph}`}">${esc(c.quote)}</a>` : ""}<p class="lg-cm"><b>${(c.kind && KIND[c.kind]) || "Comment"}</b>${esc(c.body)}</p><span class="lg-src"><a href="#/story/${st.id}">${esc(st.title)}</a> · ${esc(byline(st).primary)}</span></div></li>`; };
      body = `<div class="lg wide2">${switcher("comments")}<section class="lg-g"><ol class="lg-l">${loose.map(one).join("")}</ol></section></div>`;
    } else {
      // a color's page, in two columns. Left: its lines gathered under the story they came from (photo, title,
      // writer), most recently kept story first, five stories showing. Right, the pattern: topics as bars (click one to
      // narrow the page), when the lines were kept, the writers and collections they came from, and what to read next.
      const lens = pal.find((c) => c.key === color) || null, all = lens ? items.filter((x) => x.color.key === lens.key) : items, lk = lens ? lens.key : "";
      const n = new Map();
      all.forEach((x) => (x.st.tags || []).forEach((g) => n.set(g, (n.get(g) || 0) + 1)));
      const topics = [...n].sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0])).slice(0, 6);
      const on = topics.some(([g]) => g === topic) ? topic : "", list = (on ? all.filter((x) => (x.st.tags || []).includes(on)) : all).filter((x) => !wkSel || weekKey(Date.parse(x.h.at || "") || Date.now()) === wkSel);
      const moveTo = (x) => `<span class="lg-move" role="group" aria-label="Color">${pal.map((c) => `<button type="button" data-recolor="${x.id}" data-to="${c.key}" aria-label="${esc(c.name)}" aria-pressed="${c.key === x.color.key}" style="--sw:${c.swatch}"></button>`).join("")}</span>`;
      // Activity: what the reader did, newest first, under the day it happened. One entry per story per day: its cover
      // and title, then the lines in story order as plain text with a small dot of their color, and any comment
      // under the line it was made on. Three lines show; the rest open under "N more".
      const cover = (st, cls) => `<span class="${cls} ${st.banner ? "has-img" : toneOf(st.id)}"${st.banner ? ` style="background-image:url('${esc(st.banner)}')"` : ""}></span>`;
      const cm = (c) => `<p class="act-cm">${avatar(S.profile.name || "You", "sm")}<span>${esc(c.body)}</span></p>`;
      const line = (x) => `<li style="--sw:${x.color.swatch}"><a class="act-q" href="#/story/${x.st.id}?open=${x.h.c}:${x.h.p}">${esc(x.text)}</a>${x.notes.map(cm).join("")}</li>`;
      const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
      const dayName = (t) => { const d = new Date(t), k = dayKey(t), y = new Date(Date.now() - 864e5);
        return k === dayKey(Date.now()) ? "Today" : k === dayKey(y.getTime()) ? "Yesterday" : d.toLocaleString("en-US", d.getFullYear() === new Date().getFullYear() ? { weekday: "short", month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" }); };
      const tsOf = (x) => Date.parse(x.h.at || "") || Date.now();
      const days = new Map();
      list.forEach((x) => { const k = dayKey(tsOf(x)); if (!days.has(k)) days.set(k, { t: tsOf(x), by: new Map() }); const g = days.get(k).by; if (!g.has(x.st.id)) g.set(x.st.id, []); g.get(x.st.id).push(x); });
      const entry = (xs) => { const st = xs[0].st, o = [...xs].sort((p, q) => p.h.c - q.h.c || p.h.p - q.h.p || (p.h.start ?? 0) - (q.h.start ?? 0)), SHOW = 3;
        return `<li class="act"><a href="#/story/${st.id}" class="act-cvl" tabindex="-1" aria-hidden="true">${cover(st, "act-cv")}</a><div class="act-b">
          <a class="act-t" href="#/story/${st.id}">${esc(st.title)}</a>
          <ol class="act-l">${o.slice(0, SHOW).map(line).join("")}</ol>
          ${o.length > SHOW ? `<details class="act-more"><summary><span class="act-n">${o.length - SHOW} more</span><span class="act-less">Less</span></summary><ol class="act-l">${o.slice(SHOW).map(line).join("")}</ol></details>` : ""}</div></li>`; };
      const dayList = [...days.values()].sort((p, q) => q.t - p.t), FIRST = 6, key = `${lk}:${on}`;
      moreDays = { rest: dayList.slice(FIRST), html: (dd) => dayHtml(dd) };
      const dayHtml = (dd) => `<section class="act-day"><h3>${esc(dayName(dd.t))}</h3><ol class="act-list">${[...dd.by.values()].map(entry).join("")}</ol></section>`;
      // the pattern
      const maxN = Math.max(1, ...topics.map(([, k]) => k));
      const yr = new Date().getFullYear(), months = new Map();
      [...all].reverse().forEach((x) => { const d = new Date(x.h.at || Date.now()), k = d.toLocaleString("en-US", d.getFullYear() === yr ? { month: "short" } : { month: "short", year: "2-digit" }); months.set(k, (months.get(k) || 0) + 1); });
      const maxM = Math.max(1, ...months.values());
      const writers = new Map();
      all.forEach((x) => { const k = x.st.seed_author_key || x.st.id; if (!writers.has(k)) writers.set(k, { st: x.st, n: 0 }); writers.get(k).n++; });
      const ids = new Set(all.map((x) => x.st.id));
      const colls = collections().filter((c) => !c.mine && c.published && canRead(c) && c.entries.some((e) => ids.has(e.id))).map((c) => ({ c, n: c.entries.filter((e) => ids.has(e.id)).length })).sort((p, q) => q.n - p.n).slice(0, 4);
      const about = on || topics[0]?.[0], opened = new Set(S.opened || []);
      const sts = about ? allStories().filter((st) => !st.mine && (st.tags || []).includes(about) && !opened.has(st.id)).sort((p, q) => (act.get(q.id)?.highlights || 0) - (act.get(p.id)?.highlights || 0)).slice(0, 3) : [];
      heat = { cur: lk, on, layers: pal.map((c) => ({ key: c.key, name: c.name, sw: c.swatch, href: lhref(lk === c.key ? "" : c.key, on), ts: items.filter((x) => x.color.key === c.key && (!on || (x.st.tags || []).includes(on))).map((x) => Date.parse(x.h.at || "") || Date.now()) })).filter((d) => d.ts.length) };
      sideSearch = true;
      simSrc = list.length ? { text: list.slice(0, 14).map((x) => x.text).join(". "), quote: list.slice(0, 2).map((x) => x.text).join(" … "), skip: (r) => ids.has(r.id) || opened.has(r.id), n: Math.min(14, list.length) } : null;
      const side = `<aside class="lp">
          <section class="lp-simsec">${searchForm}${simSrc ? `<button type="button" class="an-simall lp-sim" data-libsim>${I.spark}<span>Find similar</span></button>` : ""}</section>
          ${topics.length ? `<section><h3>Topics</h3><div class="lp-bars">${topics.map(([g, k]) => `<a href="${lhref(lk, on === g ? "" : g)}"${on === g ? ' aria-current="true"' : ""} style="--w:${Math.round((k / maxN) * 100)}%;--o:${(0.3 + 0.55 * (k / maxN)).toFixed(2)}"><span>${esc(g)}</span><b>${k}</b></a>`).join("")}</div></section>` : ""}
          ${colls.length ? `<section><h3>Collections</h3><div class="lp-books">${colls.map(({ c }) => bookLink(c)).join("")}</div></section>` : ""}
        </aside>`;
      body = `<div class="lg wide2" style="--sw:${lens ? lens.swatch : "#b9b7c9"}">${switcher(lk, on)}
        ${lens ? `<header class="lg-h"><input class="lg-title" value="${esc(lens.name)}" data-rename="${lens.key}" aria-label="Color name" spellcheck="false">${lens.key === IMPORTANT.key ? "" : `<button type="button" class="lg-del" data-dellens="${lens.key}" aria-label="Delete ${esc(lens.name)}">${TRASH}</button>`}</header>` : ""}
        ${all.length ? `<div class="lg-cols"><div class="lg-main">${on ? `<p class="lg-on"><span aria-hidden="true">#</span>${esc(on)}<a href="${lhref(lk, "")}">Clear</a></p>` : ""}${wkSel ? `<p class="lg-on">Week of ${esc(new Date(`${wkSel}T00:00:00`).toLocaleString("en-US", { month: "short", day: "numeric" }))}<a href="${lhref(lk, on, "")}">Clear</a></p>` : ""}
          <div class="act-feed">${dayList.length ? "" : empty}${dayList.slice(0, FIRST).map(dayHtml).join("")}
</div></div>${side}</div>` : empty}</div>`;
    }
    app.innerHTML = `<main class="wide wprof library">
      <h1 class="vh">Activity</h1>
      ${heat?.layers.length ? `<section class="lh hm" aria-label="Highlights over time"><h2 class="lh-h">Highlights</h2><div class="hm-grid"></div></section>` : ""}
      ${sideSearch ? "" : `<div class="lib-bar">${searchForm}</div>`}
      ${term ? `<p class="fd-found">Results for “${esc(term)}” <a href="${href("/activity", { tab: t === "highlights" ? undefined : t, color: color || undefined, topic: topic || undefined })}">Clear</a></p>` : ""}
      ${body}<div class="sheet-host"></div></main>`;
    const again = () => { const y = scrollY; Library({ tab: t, color, topic, q, week }); scrollTo(0, y); };
    $(".lib-search", app).addEventListener("submit", (e) => { e.preventDefault(); go(href("/activity", { tab: t === "highlights" ? undefined : t, color: color || undefined, topic: topic || undefined, q: e.target.q.value.trim() || undefined })); });
    // The band: a heatmap. A row for each color, a square for each week (Monday to Sunday); the more highlights in
    // that color that week, the deeper the square. Months are marked along the bottom. In a color, its row keeps its
    // color and the rest go grey. Clicking a square picks its week: the column is outlined and the list below
    // narrows to that week; clicking it again clears it. Only a picked week is ever outlined.
    (function drawHeat() {
      const el = $(".hm-grid", app);
      if (!el || !heat?.layers.length) return;
      const WEEK = 7 * 864e5, flat = heat.layers.flatMap((d) => d.ts), d0 = weekOf(Math.min(...flat)), n = Math.max(1, Math.round((weekOf(Date.now()).getTime() - d0.getTime()) / WEEK) + 1);
      // each column is a real calendar week, counted from the first Monday (dates, not milliseconds, so clock changes can't shift a column)
      const cols = Array.from({ length: n }, (_, i) => { const d = new Date(d0); d.setDate(d.getDate() + 7 * i); return d; }), keys = cols.map((d) => weekKey(d.getTime())), idx = new Map(keys.map((k, i) => [k, i]));
      const counts = heat.layers.map((d) => { const c = new Array(n).fill(0); d.ts.forEach((t) => { const i = idx.get(weekKey(t)); if (i != null) c[i]++; }); return c; });
      const max = Math.max(1, ...counts.flat());
      const fmt = (d) => d.toLocaleString("en-US", { month: "short", day: "numeric" });
      el.style.setProperty("--n", n);
      el.innerHTML = heat.layers.map((d, k) => `<div class="hm-row${heat.cur && heat.cur !== d.key ? " dim" : ""}" style="--sw:${d.sw}">${counts[k].map((c, i) => `<a data-i="${i}" href="${lhref(heat.cur, heat.on, keys[i] === wkSel ? "" : keys[i])}" class="${c ? "" : "z"}${keys[i] === wkSel ? " at" : ""}"${c ? ` style="--a:${(0.28 + 0.72 * (c / max)).toFixed(2)}"` : ""} aria-label="${esc(d.name)}, week of ${fmt(cols[i])}: ${c}" title="${esc(d.name)}, week of ${fmt(cols[i])}: ${c}"${keys[i] === wkSel ? ' aria-current="true"' : ""}></a>`).join("")}</div>`).join("")
        + `<div class="hm-row hm-axis">${cols.map((d, i) => { const e = new Date(d); e.setDate(e.getDate() + 6); const range = `${fmt(d)} – ${e.getMonth() === d.getMonth() ? e.getDate() : fmt(e)}`;
            return `<a data-i="${i}" class="hm-wk${keys[i] === wkSel ? " at" : ""}" href="${lhref(heat.cur, heat.on, keys[i] === wkSel ? "" : keys[i])}" aria-label="Week of ${range}"><em>${i === 0 || d.getDate() <= 7 ? d.toLocaleString("en-US", { month: "short" }) : ""}</em><span>${range}</span></a>`; }).join("")}</div>`;
      // pointing at a date in the bottom row lights its whole column and shows the week's dates (the squares don't do this)
      const light = (i) => { $$(".hov", el).forEach((c) => c.classList.remove("hov")); if (i != null) $$(`[data-i="${i}"]`, el).forEach((c) => c.classList.add("hov")); };
      el.addEventListener("mouseover", (e) => { const c = e.target.closest(".hm-wk"); light(c ? c.dataset.i : null); });
      el.addEventListener("mouseleave", () => light(null));
      el.addEventListener("focusin", (e) => { const c = e.target.closest(".hm-wk"); light(c ? c.dataset.i : null); });
      el.addEventListener("focusout", () => light(null));
    })();
    // the timeline keeps going: when the end comes near, the next days are added
    if (moreDays?.rest.length) {
      const feed = $(".act-feed", app), end = document.createElement("div");
      end.className = "act-end"; feed.after(end);
      const io = new IntersectionObserver((es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        feed.insertAdjacentHTML("beforeend", moreDays.rest.splice(0, 6).map(moreDays.html).join(""));
        if (!moreDays.rest.length) { io.disconnect(); end.remove(); }
      }, { rootMargin: "600px 0px" });
      io.observe(end); cleanups.push(() => io.disconnect());
    }
    // Find similar, from the highlights in view: the same panel the reader opens
    let simTimer = 0;
    const closeSim = () => { clearTimeout(simTimer); const h = $(".sheet-host", app); if (h) h.innerHTML = ""; };
    cleanups.push(closeSim);
    $("main", app).addEventListener("click", (e) => {
      if (e.target.closest("[data-libsim]") && simSrc) {
        const res = simText(simSrc.text, simSrc.skip);
        $(".sheet-host", app).innerHTML = simSheet(res, simSrc.quote, false);
        simTimer = setTimeout(() => $(".sheet.simx", app)?.classList.add("done"), simWait(res));
        return;
      }
      if (e.target.closest("[data-peekclose]")) { closeSim(); return; }
      const sb = e.target.closest("[data-swipe-by]");
      if (sb) { const row = $("[data-swipe]", app), card = row?.querySelector("li"); if (row && card) row.scrollBy({ left: Number(sb.dataset.swipeBy) * (card.offsetWidth + 12), behavior: "smooth" }); }
    });
    listen(document, "keydown", (e) => { if (e.key === "Escape") closeSim(); });
    $$(".vtog [data-view]", app).forEach((b) => b.addEventListener("click", () => { if (S.storyView === b.dataset.view) return; S.storyView = b.dataset.view; save(); again(); $(`.vtog [data-view="${b.dataset.view}"]`, app)?.focus(); }));
    $$("[data-recolor]", app).forEach((b) => b.addEventListener("click", () => {
      const h = S.hl.find((y) => `${y.story_id}:${y.c}:${y.p}:${y.start}` === b.dataset.recolor);
      if (!h || h.color === b.dataset.to) return;
      h.color = b.dataset.to; save(); again();
    }));
    $$("[data-done]", app).forEach((b) => b.addEventListener("click", () => {
      const d = { ...(S.hlDone || {}) };
      if (d[b.dataset.done]) delete d[b.dataset.done]; else d[b.dataset.done] = true;
      S.hlDone = d; save(); again();
    }));
    // The timeline, drawn like the reader's heatmap but laid along real dates: from the first line kept to today,
    // one continuous wave that swells where lines were kept close together and thins to a hairline through quiet
    // stretches (each line adds a soft bump a few days wide, so a busy week reads as one tall swell and a lone line as
    // a small one). Months are marked where they actually fall. A dot per story sits at the day it was last marked and
    // jumps to it; a marker follows the story you're scrolled to.
    function drawStrip() {
      const el = $(".lts", app);
      if (!el) return;
      const bs = $$(".lt .ls", app), DAY = 864e5, now = Date.now();
      const ts = bs.flatMap((b) => b.dataset.ts.split(",").map(Number));
      if (!ts.length) { el.hidden = true; return; }
      const t0 = Math.min(...ts) - 4 * DAY, t1 = now + 1 * DAY, X = (t) => (t - t0) / (t1 - t0);
      const N = 240, sig = Math.max(1.6 * DAY, (t1 - t0) / 45), dens = [];
      for (let i = 0; i <= N; i++) { const t = t0 + ((t1 - t0) * i) / N; dens.push(ts.reduce((v, u) => v + Math.exp(-((t - u) ** 2) / (2 * sig * sig)), 0)); }
      const max = Math.max(...dens) || 1, mid = 28, amp = 25;
      const up = dens.map((d, i) => `${((i / N) * 1000).toFixed(1)} ${(mid - 0.6 - (d / max) * amp).toFixed(2)}`), down = dens.map((d, i) => `${((i / N) * 1000).toFixed(1)} ${(mid + 0.6 + (d / max) * amp).toFixed(2)}`).reverse();
      $(".lts-wave", el).innerHTML = `<path class="lts-fill" d="M${up.join(" L")} L${down.join(" L")} Z"/>`;
      // months: a tick where each begins, its name centred in the part of it that shows
      const starts = []; const d = new Date(t0); d.setDate(1); d.setHours(0, 0, 0, 0);
      while (d.getTime() < t1) { starts.push(d.getTime()); d.setMonth(d.getMonth() + 1); }
      $(".lts-months", el).innerHTML = starts.map((m, i) => { const a0 = Math.max(X(m), 0), a1 = Math.min(X(starts[i + 1] ?? t1), 1), wide = a1 - a0;
        return `${X(m) > 0 ? `<i style="left:${(X(m) * 100).toFixed(2)}%"></i>` : ""}${wide > 0.09 ? `<span style="left:${(((a0 + a1) / 2) * 100).toFixed(2)}%">${new Date(m).toLocaleString("en-US", { month: "short" })}</span>` : ""}`; }).join("");
      // clicking the wave goes to the story kept nearest that day
      const last = (b) => Math.max(...b.dataset.ts.split(",").map(Number));
      el.onclick = (e) => {
        const r = el.getBoundingClientRect(), t = t0 + ((e.clientX - r.left) / r.width) * (t1 - t0);
        const to = [...bs].sort((p, q) => Math.abs(last(p) - t) - Math.abs(last(q) - t))[0], fold = to?.closest("details");
        if (fold && !fold.open) fold.open = true;
        to?.scrollIntoView({ behavior: "smooth", block: "center" }); to?.classList.add("flash"); setTimeout(() => to?.classList.remove("flash"), 1200);
      };
      const mark = () => {
        const seen = bs.filter((b) => b.offsetParent), atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4, at = (atEnd ? null : seen.find((b) => b.getBoundingClientRect().bottom > innerHeight * 0.4)) || seen[seen.length - 1], pos = $(".lts-pos", el);
        if (!at || !pos) return;
        pos.style.left = `${(X(last(at)) * 100).toFixed(2)}%`;
      };
      mark(); stripMark = mark;
    }
    // The landing's lanes: each color's wave along the same dates and on the same scale, so a busy color stands taller
    // and you can see which lens you were reading with when.
    function drawLanes() {
      const ls = $$(".la-lane[data-ts]", app);
      if (!ls.length) return;
      const DAY = 864e5, now = Date.now(), all = ls.map((l) => l.dataset.ts.split(",").filter(Boolean).map(Number));
      if (!all.flat().length) return;
      const t0 = Math.min(...all.flat()) - 4 * DAY, t1 = now + DAY, X = (t) => (t - t0) / (t1 - t0), N = 240, sig = Math.max(1.6 * DAY, (t1 - t0) / 45);
      const dens = all.map((ts) => { const d = []; for (let i = 0; i <= N; i++) { const t = t0 + ((t1 - t0) * i) / N; d.push(ts.reduce((v, u) => v + Math.exp(-((t - u) ** 2) / (2 * sig * sig)), 0)); } return d; });
      const max = Math.max(...dens.flat()) || 1, mid = 22, amp = 20;
      ls.forEach((l, k) => {
        const up = dens[k].map((d, i) => `${((i / N) * 1000).toFixed(1)} ${(mid - 0.5 - (d / max) * amp).toFixed(2)}`), down = dens[k].map((d, i) => `${((i / N) * 1000).toFixed(1)} ${(mid + 0.5 + (d / max) * amp).toFixed(2)}`).reverse();
        $("svg", l).innerHTML = `<path class="lts-fill" d="M${up.join(" L")} L${down.join(" L")} Z"/>`;
      });
      const starts = []; const d = new Date(t0); d.setDate(1); d.setHours(0, 0, 0, 0);
      while (d.getTime() < t1) { starts.push(d.getTime()); d.setMonth(d.getMonth() + 1); }
      const midOf = (m, i) => { const a0 = Math.max(X(m), 0), a1 = Math.min(X(starts[i + 1] ?? t1), 1); return a1 - a0 > 0.06 ? (a0 + a1) / 2 : null; };
      $(".la-ticks", app).innerHTML = starts.filter((m) => X(m) > 0).map((m) => `<i style="left:${(X(m) * 100).toFixed(2)}%"></i>`).join("");
      $(".la-axis .lts-months", app).innerHTML = starts.map((m, i) => (midOf(m, i) == null ? "" : `<span style="left:${(midOf(m, i) * 100).toFixed(2)}%">${new Date(m).toLocaleString("en-US", { month: "short" })}</span>`)).join("");
    }
    drawLanes();
    if ($(".lsw", app)) mountRows(app);
    // a lane's name is edited in place; a deleted color's lines go back to Important
    $$("[data-editlens]", app).forEach((b) => b.addEventListener("click", () => {
      const key = b.dataset.editlens, row = b.closest(".la-row"), nm = $("[data-lensname]", row);
      if (!nm || $(".la-edit", row)) return;
      const inp = document.createElement("input");
      inp.className = "la-edit"; inp.value = colorOf(key).name; inp.setAttribute("aria-label", "Color name"); inp.spellcheck = false;
      row.classList.add("editing"); row.appendChild(inp); inp.focus(); inp.select();
      let done = false;
      const end = (keep) => { if (done) return; done = true; const name = inp.value.trim(); if (keep && name && name !== colorOf(key).name) { S.renames = { ...(S.renames || {}), [key]: name }; save(); } again(); };
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); end(true); } if (e.key === "Escape") end(false); });
      inp.addEventListener("blur", () => end(true));
    }));
    $$("[data-dellens]", app).forEach((b) => b.addEventListener("click", () => {
      if (!b.classList.contains("sure")) { b.classList.add("sure"); b.innerHTML = "Delete"; setTimeout(() => { if (b.isConnected) again(); }, 4000); return; }
      const key = b.dataset.dellens;
      S.palette = (S.palette || []).filter((c) => c.key !== key);
      S.hl = S.hl.map((h) => (h.color === key ? { ...h, color: IMPORTANT.key } : h));
      if (S.activeColor === key) S.activeColor = IMPORTANT.key;
      save(); syncColorStyles(); again();
    }));
    let stripMark = null;
    drawStrip();
    if ($(".lts", app)) { let raf = 0; const onS = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => stripMark?.()); }; window.addEventListener("scroll", onS, { passive: true }); cleanups.push(() => window.removeEventListener("scroll", onS)); }
    $$("[data-fold]", app).forEach((d) => d.addEventListener("toggle", () => { if (d.open) libOpen.add(d.dataset.fold); else libOpen.delete(d.dataset.fold); }));
    // the notes page grows with its text and keeps as you type; a color's name changes when you leave the field
    const pad = $(".lg-pad", app);
    if (pad) { const grow = () => { pad.style.height = "auto"; pad.style.height = `${pad.scrollHeight}px`; }; grow();
      pad.addEventListener("input", () => { grow(); S.lensNotes = { ...(S.lensNotes || {}), [pad.dataset.lensnote]: pad.value }; save(); }); }
    const ttl = $(".lg-title", app);
    if (ttl && namingLens) { namingLens = false; ttl.focus(); ttl.select(); }
    if (ttl) {
      const commit = () => { const name = ttl.value.trim(); if (!name) { ttl.value = colorOf(ttl.dataset.rename).name; return; } if (name === colorOf(ttl.dataset.rename).name) return; S.renames = { ...(S.renames || {}), [ttl.dataset.rename]: name }; save(); again(); };
      ttl.addEventListener("change", commit);
      ttl.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); ttl.blur(); } if (e.key === "Escape") { ttl.value = colorOf(ttl.dataset.rename).name; ttl.blur(); } });
    }
    $("[data-newlens]", app)?.addEventListener("click", () => {
      const usedSw = new Set(colors().map((x) => x.swatch)), c = { key: `c${Date.now().toString(36)}`, name: "New color", swatch: NEW_SWATCHES.find((x) => !usedSw.has(x)) || NEW_SWATCHES[(S.palette || []).length % NEW_SWATCHES.length] };
      S.palette = [...(S.palette || []), c]; save(); syncColorStyles();
      namingLens = true; go(lhref(c.key));
    });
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
    const d = document.createElement("dialog");
    d.className = "pubdlg";
    d.innerHTML = `<form method="dialog"><h2>Collection</h2>
      <label class="fld"><span>Name</span><input name="cname" maxlength="120" placeholder="e.g. My first year in product" autocomplete="off"></label>
      <div class="wbar"><button type="button" class="link" data-cancel>Cancel</button><button class="btn">Create</button></div></form>`;
    document.body.appendChild(d);
    d.addEventListener("close", () => d.remove());
    $("[data-cancel]", d).addEventListener("click", () => d.close());
    $("form", d).addEventListener("submit", (e) => {
      const t = e.target.cname.value.trim();
      if (!t) { e.preventDefault(); e.target.cname.focus(); return; }
      const id = newId("col");
      S.collections.unshift({ id, title: t.slice(0, 120), note: "", published: false, created_at: new Date().toISOString(), entries: [] });
      save(); go(`#/collections/${id}`);
    });
    d.showModal();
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
</header>
      <div class="books cbooks">${list.map(bookLink).join("")}</div>
      ${list.length === 0 ? '<p class="note">No collections yet.</p>' : ""}
      ${passage ? `<a href="#/collections/passages" class="ed-close"><span class="kicker">Most highlighted</span><blockquote class="post-q">${esc(passage.text)}</blockquote><span class="post-meta">${plural(passage.n, "reader")} highlighted this · ${esc(passage.title)}</span></a>` : ""}
    </main>`;

  }

  function CollectionPage(id) {
    const all = collections(), c = all.find((x) => x.id === id);
    if (!c) return NotFound();
    if (!c.mine) {
      if (c.owner) return WriterPage(c.owner, { tab: "collections", open: c.id });
      CollectionsIndex();
      openReel(c, $(`a.bk-open[data-coll="${c.id}"]`, app), () => history.replaceState(null, "", "#/collections"));
      return;
    }
    const season = seasonLabel(c), themes = [...new Set(c.entries.flatMap((e) => e.tags))], open = canRead(c);
    const more = [...all.filter((o) => c.owner && o.owner === c.owner && o.id !== c.id && o.count > 0), ...forExplore(all.filter((o) => o.id !== c.id))].slice(0, 3);
    app.innerHTML = `<main class="wide"><article class="cview ${tintOf(c.id)}">
      ${c.owner ? smartBack(`#/writer/${encodeURIComponent(c.owner)}?tab=collections`, c.curator, "cback") : smartBack("#/collections", "Collections", "cback")}
      ${c.mine ? `<div class="cowner">
        ${ptog(c)}
        <button type="button" class="btn line sm" data-rename>Rename</button><button type="button" class="link" data-del>Delete</button></div>` : ""}
      <header class="chead enter">${I.ribbon}<span class="ckick">${season ? `${esc(season)} · ` : ""}${plural(c.count, "story", "stories")}${c.example ? '<span class="example">Example</span>' : ""}</span>${xclTag(c)}
        <h1>${esc(c.title)}</h1>${c.note ? `<p class="cnote">${esc(c.note)}</p>` : ""}${c.curator ? `<p class="ccur">Picked by <b>${esc(c.curator)}</b></p>` : ""}</header>
      ${!open ? `<div class="xgate">${I.lock}<p>For ${esc(c.exclusive.who)}</p><button type="button" class="btn sm" data-verify>Verify ${esc(c.exclusive.domain)} email</button></div>` : ""}
      <div class="cbody"${open ? "" : " hidden"}><ol class="centries">${c.entries.map((e, i) => `<li><span class="cnum" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><div>${e.why ? `<p class="cwhy">${esc(e.why)}</p>` : ""}
          <a href="#/story/${e.id}" class="cstory"><span class="ct">${esc(e.title)}</span><span class="cd">${esc(e.dek)}</span><span class="byline"><b>${esc(e.who)}${e.example ? '<span class="example">Example</span>' : ""}</b>${esc(e.whoMore || "")}</span></a>
          ${c.mine ? `<button type="button" class="link sm" data-rm="${e.id}">Remove</button>` : ""}</div></li>`).join("")}</ol>
        <aside class="crail">${themes.length ? `<section><span class="lbl">Themes</span><div class="crail-tags">${themes.map((t) => `<span>${esc(t)}</span>`).join("")}</div></section>` : ""}
          ${more.length ? `<section><span class="lbl">More collections</span>${more.map((o) => `<a href="#/collections/${o.id}">${esc(o.title)}<small>${plural(o.count, "story", "stories")}</small></a>`).join("")}</section>` : ""}
          <section><a href="#/collections/passages" class="crail-anth">Most highlighted →</a></section></aside></div>
      ${!c.entries.length ? `<p class="note">No stories yet.</p>` : ""}
    </article></main>`;
    $("[data-verify]", app)?.addEventListener("click", () => { S.verified = [...new Set([...(S.verified || []), c.exclusive.id])]; save(); CollectionPage(id); });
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
  // Collections as photo albums: a mosaic of the pictures in it; open it to swipe through the stories by title.
  // A story with no picture gets a soft colored print with its initial.
  const PRINTS = ["ph-a", "ph-b", "ph-c", "ph-d", "ph-e"];
  const albumPics = (c) => c.entries.map((e) => { const st = allStories().find((x) => x.id === e.id) || {}; return { e, st, img: st.banner || null, print: PRINTS[hashOf(e.id) % PRINTS.length] }; });
  const photo = (x, cls) => x.img
    ? `<span class="${cls}" style="background-image:url('${esc(x.img)}')"></span>`
    : `<span class="${cls} ${x.print}"><b aria-hidden="true">${esc((x.e.title.match(/[A-Za-z]/) || [""])[0])}</b></span>`;

  // A collection as a clothbound book: spine, page edges, the title set on the cover, the first picture as a tipped-in plate
  const CLOTHS = ["bk-navy", "bk-forest", "bk-oxblood", "bk-ochre", "bk-plum"];
  const picked = (c) => !c.owner && !c.mine;
  const spot = (cls) => `<span class="${cls}">${I.spark}Spotlight</span>`;
  const bookLink = (c) => `<a class="bk-open" data-coll="${c.id}" href="${collHref(c)}" aria-label="${esc(c.title)}, ${plural(c.count, "story", "stories")}${picked(c) ? ", Spotlight" : ""}${c.exclusive ? `, ${esc(c.exclusive.label)}` : ""}">${bookCover(c)}</a>`;
  function bookCover(c) {
    const open = canRead(c), pic = albumPics(c).find((x) => x.img);
    return `<span class="book ${CLOTHS[hashOf(c.id) % CLOTHS.length]}${open ? "" : " sealed"}">
      <span class="book-face">
        ${picked(c) ? spot("book-spot") : ""}
        ${c.exclusive && open ? `<span class="book-x"${xAttr(c.exclusive)}>${I.unlock}${esc(c.exclusive.label)}</span>` : ""}
        ${pic ? `<span class="book-plate"><span style="background-image:url('${esc(pic.img)}')"></span></span>` : `<span class="book-orn" aria-hidden="true"></span>`}
        <span class="book-t">${esc(c.title)}</span>
        <span class="book-n">${plural(c.count, "story", "stories")}</span>
      </span>${open ? "" : `<span class="book-frost"><span class="book-xl"${xAttr(c.exclusive)}>${I.lock}${esc(c.exclusive.label)}</span></span>`}</span>`;
  }



  // Where a collection opens: a writer's opens in place on their profile; a Spotlight one on its own page
  const collHref = (c) => (c.owner ? href(`/writer/${encodeURIComponent(c.owner)}`, { tab: "collections", open: c.id }) : `#/collections/${c.id}`);
  const opened = () => S.opened || [];
  function progressIn(c) {
    const read = c.entries.filter((e) => opened().includes(e.id)), next = c.entries.find((e) => !opened().includes(e.id));
    return { read: read.length, next, done: !next };
  }
  // A collection opened in place: the book lies open as a two-page spread. Left, its title page (note, progress);
  // right, its contents. Every story link carries the collection, so the reader can go on to the next one.
  // A collection opened: one band in the collection's colour that scrolls sideways. The title and note open it; the stories
  // follow on the same band as numbered pages joined by a rail (a check once read); each leads straight into that story.
  function openBook(c) {
    const open = canRead(c), pics = albumPics(c), pr = progressIn(c), mins = pics.reduce((n, x) => n + (x.st.chapters ? readMinutes(x.st) : 0), 0);
    const to = (e) => href(`/story/${e.id}`, { c: c.id });
    const pic = pics.find((x) => x.img), read = (e) => opened().includes(e.id);
    return `<div class="reel ${CLOTHS[hashOf(c.id) % CLOTHS.length]}${open ? "" : " sealed"}">
      <div class="reel-top">
        <div class="reel-nav"><button type="button" data-reel="-1" aria-label="Previous">${I.chevL}</button><button type="button" data-reel="1" aria-label="Next">${I.chevR}</button></div>
        <button type="button" class="reel-x" data-x aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <div class="reel-track" data-reel-track>
        <section class="reel-hero" aria-label="${esc(c.title)}">
          ${pic && open ? `<span class="reel-bg" style="background-image:url('${esc(pic.img)}')" aria-hidden="true"></span>` : ""}
          <div class="reel-tags">${picked(c) ? spot("reel-spot") : ""}${c.exclusive ? `<span class="xcl${open ? "" : " locked"}"${xAttr(c.exclusive)}>${xclIcon(c)}${esc(c.exclusive.label)}</span>` : ""}</div>
          <h2>${esc(c.title)}</h2>
          ${c.note ? `<p class="reel-note">${esc(c.note)}</p>` : ""}
          <div class="reel-foot">
            <span class="reel-k">${plural(c.count, "story", "stories")} · ${mins} min${seasonLabel(c) ? ` · ${esc(seasonLabel(c))}` : ""}</span>
            ${open ? `<span class="reel-prog" aria-label="${pr.read} of ${c.count} read">${c.entries.map((e) => `<i${read(e) ? ' class="on"' : ""}></i>`).join("")}</span>`
              : `<span class="reel-who">For ${esc(c.exclusive.who)}</span><button type="button" class="btn reel-go" data-verify="${c.exclusive.id}" aria-label="Verify ${esc(c.exclusive.domain)} email">Verify email</button>`}
          </div>
        </section>
        ${pics.map((x, k) => {
          const d = c.owner ? x.e.dek : x.e.why || x.e.dek;
          const inner = `<span class="reel-step${read(x.e) ? " on" : ""}"><i>${read(x.e) ? CHECK_SM : k + 1}</i><span class="sr-only">Story ${k + 1} of ${c.count}${read(x.e) ? ", read" : ""}</span></span>
            <span class="reel-sheet">${photo(x, "reel-ph")}
            <span class="reel-b"><span class="reel-ck">${esc(x.e.tags[0] || "")}${x.st.chapters ? `<span>${readMinutes(x.st)} min</span>` : ""}</span>
              <span class="reel-t">${esc(x.e.title)}</span>${d ? `<span class="reel-d">${esc(d)}</span>` : ""}${c.owner ? "" : `<span class="reel-w">${esc(x.e.who)}</span>`}</span></span>`;
          return open ? `<a class="reel-card${read(x.e) ? " read" : ""}" href="${to(x.e)}">${inner}</a>` : `<div class="reel-card" aria-hidden="true">${inner}</div>`;
        }).join("")}
      </div>
    </div>`;
  }
  // A collection pops up over the page: the strip in a sheet. Esc, the backdrop or Close shut it; focus returns to the book.
  function openReel(c, from = null, onClose = null) {
    if (!c) return;
    $(".reelv", app)?.remove();
    const v = document.createElement("div");
    v.className = "reelv"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", c.title);
    v.innerHTML = `<div class="reelv-box">${openBook(c)}</div>`;
    app.appendChild(v);
    document.documentElement.classList.add("reelv-on");
    const close = () => { v.remove(); document.documentElement.classList.remove("reelv-on"); removeEventListener("keydown", onKey); onClose?.(); from?.isConnected && from.focus(); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", onKey);
    $("[data-x]", v).addEventListener("click", close);
    v.addEventListener("click", (e) => { if (e.target === v) close(); });
    $$("a", v).forEach((a) => a.addEventListener("click", () => { document.documentElement.classList.remove("reelv-on"); removeEventListener("keydown", onKey); }));
    $("[data-verify]", v)?.addEventListener("click", () => {
      S.verified = [...new Set([...(S.verified || []), c.exclusive.id])]; save();
      const fresh = collections().find((x) => x.id === c.id);
      $$(`a.bk-open[data-coll="${c.id}"]`, app).forEach((a) => { a.outerHTML = bookLink(fresh); });
      v.remove(); removeEventListener("keydown", onKey);
      openReel(fresh, $(`a.bk-open[data-coll="${c.id}"]`, app), onClose);
    });
    wireReel(v);
    $("[data-x]", v).focus();
  }
  // Follow a writer: one button wherever they appear; Home's Following feed is made of who you follow
  const follows = (key) => (S.following || []).includes(key);
  const followBtn = (key, cls = "") => (key ? `<button type="button" class="btn ${follows(key) ? "line" : ""} sm fol${cls ? ` ${cls}` : ""}" data-follow="${esc(key)}" aria-pressed="${follows(key)}">${follows(key) ? "Following" : "Follow"}</button>` : "");
  app.addEventListener("click", (e) => {
    const b = e.target.closest("[data-follow]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const key = b.dataset.follow, on = !follows(key);
    S.following = on ? [...(S.following || []), key] : (S.following || []).filter((k) => k !== key); save();
    if ($("main.home", app)) { const y = scrollY; route(); scrollTo(0, y); return; }
    $$(`[data-follow="${CSS.escape(key)}"]`, app).forEach((x) => { x.setAttribute("aria-pressed", String(on)); x.textContent = on ? "Following" : "Follow"; x.classList.toggle("line", on); });
  });
  // any book opens its pop-up (a modified click still follows the link)
  app.addEventListener("click", (e) => {
    const a = e.target.closest("a.bk-open[data-coll]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (collections().find((c) => c.id === a.dataset.coll)?.mine) return;
    e.preventDefault();
    openReel(collections().find((c) => c.id === a.dataset.coll), a);
  });

  function wireReel(root) {
    const track = $("[data-reel-track]", root);
    if (!track) return;
    const btns = $$("[data-reel]", root);
    const mark = () => { const max = track.scrollWidth - track.clientWidth - 2; btns.forEach((b) => { b.disabled = b.dataset.reel === "-1" ? track.scrollLeft <= 2 : track.scrollLeft >= max; }); };
    btns.forEach((b) => b.addEventListener("click", () => track.scrollBy({ left: Number(b.dataset.reel) * Math.max(320, track.clientWidth * 0.7), behavior: "smooth" })));
    track.addEventListener("scroll", () => requestAnimationFrame(mark), { passive: true });
    track.addEventListener("keydown", (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); track.scrollBy({ left: (e.key === "ArrowRight" ? 1 : -1) * 340, behavior: "smooth" }); } });
    mark();
  }

  // An offering as a service card; on the marketplace it leads with who offers it
  function offerCard(o, key, i, by = null) {
          const asked = S.requests.includes(`${key}:${i}`);
          const mentor = /mentor/i.test(o.name), done = mentor ? "Applied" : "Requested";
          const themes = (o.reviews || []).map((t) => (typeof t === "string" ? { theme: t } : t));
          return `<article class="svc">
            ${by ? `<a class="svc-by" href="${href(`/writer/${encodeURIComponent(key)}`, { tab: "offerings" })}">${personAv(by.author_name || by.author_description, "svc-av", false, by.author_name ? by.author_photo : null)}<span><b>${esc(by.author_name || by.author_description)}</b>${by.author_name && by.author_description ? `<small>${esc(by.author_description)}</small>` : ""}</span></a>` : ""}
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
            <footer class="svc-foot"><span>${esc(o.availability || "")}</span><button type="button" class="btn sm${asked ? " line" : ""} wo-req" data-request="${key}:${i}" data-done="${done}"${asked ? " disabled" : ""}>${asked ? `${CHECK_SM}${done}` : mentor ? "Apply" : "Book"}</button></footer>
          </article>`;
  }
  function wireOffers() {
    $$(".svc-sw", app).forEach((sw) => {
      const strip = $("[data-svc-strip]", sw), tabsEls = $$("[data-svc-go]", sw);
      const mark = () => { const k = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)); tabsEls.forEach((t, n) => t.setAttribute("aria-selected", String(n === k))); };
      strip.addEventListener("scroll", () => requestAnimationFrame(mark), { passive: true });
      tabsEls.forEach((t) => t.addEventListener("click", () => strip.scrollTo({ left: Number(t.dataset.svcGo) * strip.clientWidth, behavior: "smooth" })));
    });
    $$("[data-request]", app).forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.request;
      if (!S.requests.includes(k)) { S.requests.push(k); save(); }
      b.disabled = true; b.classList.add("line"); b.innerHTML = `${CHECK_SM}${b.dataset.done}`;
    }));
  }

  // Marketplace, organised like a services market: categories, each split into subcategories, and in each the people
  // offering it. Each subcategory has an abstract illustration of its own (ART, below).
  const MARKET = [
    { key: "interviews", name: "Interview coaching", subs: [
      { key: "product", name: "Product interviews", test: (o) => /interview/i.test(o.name) && /product/i.test(o.area) },
      { key: "engineering", name: "Engineering interviews", test: (o) => /interview/i.test(o.name) && /engineer/i.test(o.area) },
      { key: "consulting", name: "Consulting cases", test: (o) => /case/i.test(o.name) } ] },
    { key: "reviews", name: "Resumes and portfolios", subs: [
      { key: "resumes", name: "Resume reviews", test: (o) => /resume/i.test(o.name) },
      { key: "portfolios", name: "Portfolio reviews", test: (o) => /portfolio/i.test(o.name) } ] },
    { key: "applications", name: "Applications", subs: [
      { key: "internships", name: "Internships on a visa", test: (o) => /application review/i.test(o.name) },
      { key: "phd-apps", name: "PhD applications", test: (o) => /grad school/i.test(o.name) } ] },
    { key: "mentorship", name: "Mentorship", subs: [
      { key: "ongoing", name: "Ongoing mentorship", test: (o) => /mentor/i.test(o.name) && !/phd/i.test(o.area) },
      { key: "first-year", name: "The first year of a PhD", test: (o) => /mentor/i.test(o.name) && /phd/i.test(o.area) } ] },
    { key: "change", name: "Career change", subs: [
      { key: "switch", name: "Career switch chats", test: (o) => /career chat/i.test(o.name) },
      { key: "into-product", name: "Moving into product", test: (o) => /interview/i.test(o.name) && /b2b/i.test(o.area) } ] },
  ];
  function marketItems() {
    const keys = [...new Set(allStories().map((s) => s.seed_author_key).filter(Boolean))];
    return keys.flatMap((key) => {
      const mine = allStories().filter((s) => s.seed_author_key === key), head = mine[0];
      return (head.author_offerings || []).map((o, i) => {
        const all = MARKET.flatMap((c) => c.subs.map((x) => ({ c, x }))), hit = all.find(({ x }) => x.key === "into-product" && x.test(o)) || all.find(({ x }) => x.test(o));
        const cat = hit?.c, sub = hit?.x;
        return { o, i, key, head, cat, sub };
      });
    }).filter((x) => x.cat);
  }
  // One illustration per subcategory, all in one style: a soft field of colour, a glow, and a few floating white
  // cards and shapes with one shared shadow. Drawn on a 400 square and cropped from the middle to fit each frame.
  const INK = "#1d1a3a", PALE = "#e4e1ee";
  const aCard = (x, y, w, h, fill = "#fff", r = 16, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${extra}/>`;
  const aLines = (x, y, w, n, color = PALE, gap = 18) => Array.from({ length: n }, (_, k) => `<rect x="${x}" y="${y + k * gap}" width="${Math.round(w * [1, 0.78, 0.9, 0.6, 0.84][k % 5])}" height="7" rx="3.5" fill="${color}"/>`).join("");
  const aPhoto = (x, y, rot, color) => `<g transform="rotate(${rot} ${x + 80} ${y + 62})">${aCard(x, y, 160, 125, "#fff", 14)}<rect x="${x + 10}" y="${y + 10}" width="140" height="80" rx="8" fill="${color}"/><circle cx="${x + 112}" cy="${y + 34}" r="11" fill="#fff" opacity=".85"/><path d="M${x + 10} ${y + 90} L${x + 58} ${y + 48} L${x + 92} ${y + 76} L${x + 112} ${y + 60} L${x + 150} ${y + 90} Z" fill="${INK}" opacity=".22"/>${aLines(x + 12, y + 101, 90, 1)}</g>`;
  const ART = {
    product: { bg: ["#fde7ee", "#eb9ab0"], draw:
      aCard(62, 104, 200, 112, "#fff", 24) + `<path d="M96 214 L90 244 L124 214 Z" fill="#fff"/>` + aLines(88, 132, 148, 3)
      + aCard(176, 222, 162, 82, INK, 24) + `<circle cx="222" cy="263" r="8" fill="#fff"/><circle cx="257" cy="263" r="8" fill="#fff" opacity=".7"/><circle cx="292" cy="263" r="8" fill="#f5d33f"/>`
      + `<rect x="276" y="86" width="62" height="62" rx="10" fill="#f5d33f" transform="rotate(9 307 117)"/>` + aLines(288, 104, 36, 2, "#c9a51c", 14).replace(/<rect /g, `<rect transform="rotate(9 307 117)" `) },
    engineering: { bg: ["#25684f", "#0e3627"], shadow: "#000", draw:
      aCard(64, 92, 262, 196, "#f4f7f2", 18) + `<circle cx="88" cy="114" r="5.5" fill="#eb9ab0"/><circle cx="105" cy="114" r="5.5" fill="#f5d33f"/><circle cx="122" cy="114" r="5.5" fill="#8cc79a"/>`
      + [[88, 146, 90, "#86b2e6"], [108, 166, 120, "#8cc79a"], [108, 186, 70, "#b7a3e6"], [128, 206, 110, "#f5d33f"], [108, 226, 84, "#86b2e6"], [88, 246, 60, "#eb9ab0"]].map(([x, y, w, c]) => `<rect x="${x}" y="${y}" width="${w}" height="9" rx="4.5" fill="${c}"/>`).join("")
      + aCard(246, 266, 104, 38, "#f2a97e", 19) + `<path d="M232 236 L262 258 L247 261 L255 278 L247 282 L239 265 L228 275 Z" fill="#fff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` },
    consulting: { bg: ["#fff3c9", "#f5c94a"], draw:
      aCard(62, 86, 178, 178) + `<path d="M151 104 V246 M80 175 H222" stroke="${PALE}" stroke-width="3" stroke-linecap="round"/><circle cx="114" cy="138" r="13" fill="#86b2e6"/><circle cx="190" cy="132" r="17" fill="#eb9ab0"/><circle cx="118" cy="212" r="9" fill="#b7a3e6"/><circle cx="196" cy="208" r="21" fill="#8cc79a"/>`
      + aCard(196, 182, 146, 128, INK, 18) + [[218, 30, "#86b2e6"], [246, 52, "#8cc79a"], [274, 70, "#f5d33f"], [302, 90, "#eb9ab0"]].map(([x, h, c]) => `<rect x="${x}" y="${292 - h}" width="20" height="${h}" rx="5" fill="${c}"/>`).join("") },
    resumes: { bg: ["#f8f3ea", "#e3d6bd"], draw:
      aCard(108, 68, 184, 256, "#fff", 14) + `<rect x="130" y="92" width="76" height="12" rx="6" fill="${INK}"/>` + aLines(130, 120, 120, 2)
      + `<rect x="126" y="160" width="128" height="14" rx="4" fill="#eb9ab0" opacity=".55"/>` + aLines(130, 163, 120, 1)
      + aLines(130, 186, 140, 2) + `<rect x="126" y="222" width="98" height="14" rx="4" fill="#f5d33f" opacity=".75"/>` + aLines(130, 225, 92, 1) + aLines(130, 248, 130, 3)
      + `<circle cx="292" cy="280" r="36" fill="#8cc79a"/><path d="M275 281 L288 294 L311 267" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` },
    portfolios: { bg: ["#efe9fc", "#b7a3e6"], draw: aPhoto(70, 150, -11, "#86b2e6") + aPhoto(122, 96, 3, "#f5d33f") + aPhoto(178, 162, 11, "#8cc79a") },
    internships: { bg: ["#d9f4f0", "#6fc2bb"], draw:
      `<path d="M50 330 Q 200 372 350 300" stroke="#fff" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round" fill="none"/>`
      + aCard(104, 84, 154, 206, INK, 16) + `<circle cx="181" cy="160" r="32" fill="none" stroke="#f5d33f" stroke-width="4"/><circle cx="181" cy="160" r="12" fill="#f5d33f"/>` + aLines(138, 222, 86, 2, "#4a4670")
      + `<g transform="rotate(9 280 232)">${aCard(220, 186, 124, 92, "#fff", 14)}<circle cx="258" cy="232" r="25" fill="none" stroke="#eb9ab0" stroke-width="4" stroke-dasharray="7 5"/>${aLines(294, 218, 36, 2)}</g>`
      + `<path d="M300 92 L352 70 L330 128 L318 106 Z" fill="#fff"/><path d="M318 106 L352 70" stroke="${PALE}" stroke-width="2"/>` },
    "phd-apps": { bg: ["#e3eefb", "#86b2e6"], draw:
      aCard(124, 94, 170, 216, "#fff", 14, ` transform="rotate(-7 209 202)" opacity=".75"`) + aCard(110, 84, 170, 216, "#fff", 14)
      + `<rect x="132" y="108" width="70" height="12" rx="6" fill="${INK}"/>` + aLines(132, 136, 120, 5)
      + `<path d="M236 270 L226 316 L246 302 L262 318 L262 270 Z" fill="#b7a3e6"/><circle cx="246" cy="262" r="30" fill="#eb9ab0"/><circle cx="246" cy="262" r="19" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/>`
      + `<path d="M292 104 L352 78 L326 146 L312 120 Z" fill="#fff"/><path d="M312 120 L352 78" stroke="${PALE}" stroke-width="2"/>` },
    ongoing: { bg: ["#e6f5e9", "#8cc79a"], draw:
      aCard(84, 92, 232, 196, "#fff", 18) + `<path d="M84 128 V110 a18 18 0 0 1 18 -18 H298 a18 18 0 0 1 18 18 V128 Z" fill="${INK}"/><rect x="120" y="80" width="8" height="24" rx="4" fill="#f5d33f"/><rect x="272" y="80" width="8" height="24" rx="4" fill="#f5d33f"/>`
      + Array.from({ length: 15 }, (_, k) => { const cx = 120 + (k % 5) * 40, cy = 160 + Math.floor(k / 5) * 40; return `<circle cx="${cx}" cy="${cy}" r="10" fill="${k % 5 === 1 ? "#8cc79a" : k === 13 ? "#f5d33f" : "#efeef5"}"/>`; }).join("")
      + `<circle cx="258" cy="290" r="30" fill="#86b2e6" stroke="#fff" stroke-width="6"/><circle cx="302" cy="280" r="30" fill="#f2a97e" stroke="#fff" stroke-width="6"/>` },
    "first-year": { bg: ["#2e2a5c", "#14112f"], shadow: "#000", draw:
      `<circle cx="296" cy="112" r="56" fill="#f5d33f" opacity=".14"/><circle cx="296" cy="112" r="32" fill="#f5d33f"/>`
      + `<circle cx="96" cy="104" r="3" fill="#fff"/><circle cx="140" cy="70" r="2" fill="#fff" opacity=".7"/><circle cx="214" cy="96" r="2.5" fill="#fff" opacity=".8"/><circle cx="72" cy="182" r="2" fill="#fff" opacity=".6"/>`
      + [[104, 262, 196, "#86b2e6"], [122, 226, 172, "#eb9ab0"], [96, 190, 186, "#8cc79a"]].map(([x, y, w, c]) => `${aCard(x, y, w, 36, c, 6)}<rect x="${x + 14}" y="${y + 8}" width="5" height="20" rx="2.5" fill="#fff" opacity=".55"/><rect x="${x + w - 40}" y="${y + 15}" width="26" height="6" rx="3" fill="#fff" opacity=".55"/>`).join("")
      + `<path d="M190 190 C190 170 190 156 192 136" stroke="#8cc79a" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="174" cy="150" rx="17" ry="9" fill="#8cc79a" transform="rotate(28 174 150)"/><ellipse cx="208" cy="140" rx="19" ry="10" fill="#b5e0bf" transform="rotate(-30 208 140)"/>` },
    switch: { bg: ["#fee9db", "#f2a97e"], draw:
      aCard(58, 98, 172, 92, "#fff", 24) + aLines(82, 124, 120, 3) + `<path d="M92 188 L86 214 L118 188 Z" fill="#fff"/>`
      + aCard(142, 214, 168, 86, INK, 24) + aLines(166, 238, 118, 3, "#4a4670")
      + `<rect x="316" y="92" width="8" height="156" rx="4" fill="${INK}"/><path d="M262 100 H346 L362 118 L346 136 H262 Z" fill="#f5d33f"/><path d="M362 148 H282 L266 166 L282 184 H362 Z" fill="#fff"/>` },
    "into-product": { bg: ["#58193a", "#240a1b"], shadow: "#000", draw:
      `<g>${aCard(62, 104, 148, 94, "#fff", 14)}<circle cx="62" cy="151" r="11" fill="#3e1129"/><circle cx="210" cy="151" r="11" fill="#3e1129"/>${aLines(86, 128, 96, 3)}</g>`
      + `<path d="M214 160 C 262 160 252 232 288 236" stroke="#f5d33f" stroke-width="4" stroke-dasharray="3 10" stroke-linecap="round" fill="none"/>`
      + aCard(186, 208, 156, 104, "#fde7ee", 16) + `<rect x="204" y="230" width="62" height="13" rx="6.5" fill="#eb9ab0"/><rect x="236" y="254" width="86" height="13" rx="6.5" fill="#b7a3e6"/><rect x="214" y="278" width="70" height="13" rx="6.5" fill="#f5d33f"/>`
      + `<path d="M300 112 L334 134 L317 137 L326 156 L317 160 L308 142 L296 152 Z" fill="#fff"/><path d="M262 92 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 Z" fill="#f5d33f"/>` },
  };
  Object.assign(ART, {
    "c-story": { bg: ["#fee9db", "#f2a97e"], draw:
      aCard(84, 86, 176, 214, "#fff", 26) + `<rect x="148" y="118" width="48" height="84" rx="24" fill="${INK}"/><path d="M128 190 a44 44 0 0 0 88 0" stroke="${INK}" stroke-width="8" fill="none" stroke-linecap="round"/><rect x="168" y="234" width="8" height="26" rx="4" fill="${INK}"/><rect x="146" y="258" width="52" height="8" rx="4" fill="${INK}"/>`
      + aCard(206, 214, 136, 92, INK, 22) + [[226, 24, "#86b2e6"], [244, 44, "#8cc79a"], [262, 60, "#f5d33f"], [280, 36, "#eb9ab0"], [298, 52, "#b7a3e6"], [316, 22, "#fff"]].map(([x, h, c]) => `<rect x="${x}" y="${260 - h / 2}" width="9" height="${h}" rx="4.5" fill="${c}"/>`).join("") },
    "c-coll": { bg: ["#e3eefb", "#86b2e6"], draw:
      aCard(86, 104, 138, 196, "#b7a3e6", 12, ` transform="rotate(-11 155 202)"`) + aCard(130, 94, 138, 196, "#f5d33f", 12, ` transform="rotate(-2 199 192)"`)
      + `<g transform="rotate(8 245 204)">${aCard(176, 106, 138, 196, INK, 12)}<rect x="196" y="130" width="98" height="70" rx="8" fill="#fff" opacity=".92"/>${aLines(196, 222, 90, 3, "#4a4670")}</g>` },
    "c-class": { bg: ["#e6f5e9", "#8cc79a"], draw:
      aCard(62, 84, 276, 172, INK, 18) + aLines(90, 116, 150, 3, "#4a4670") + `<circle cx="282" cy="140" r="26" fill="none" stroke="#f5d33f" stroke-width="5"/><path d="M90 214 Q 130 180 170 208 T 250 204" stroke="#eb9ab0" stroke-width="5" fill="none" stroke-linecap="round"/>`
      + aCard(96, 270, 208, 50, "#fff", 14) + aLines(118, 284, 120, 2) + `<rect x="300" y="236" width="12" height="78" rx="6" fill="#f5d33f" transform="rotate(24 306 275)"/>` },
    "c-work": { bg: ["#f8f3ea", "#e3d6bd"], draw:
      `<path d="M170 40 L200 96 L230 40" stroke="${INK}" stroke-width="8" fill="none" stroke-linejoin="round"/>` + aCard(108, 92, 184, 236, "#fff", 18) + `<rect x="178" y="106" width="44" height="10" rx="5" fill="${PALE}"/>`
      + `<circle cx="200" cy="176" r="38" fill="#86b2e6"/><circle cx="200" cy="164" r="14" fill="#fff"/><path d="M174 202 a26 22 0 0 1 52 0 Z" fill="#fff"/>`
      + `<rect x="140" y="236" width="120" height="14" rx="7" fill="${INK}"/>` + aLines(140, 264, 120, 2) + `<circle cx="304" cy="300" r="30" fill="#8cc79a"/><path d="M290 301 L300 311 L319 290" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` },
    "c-medal": { bg: ["#fff3c9", "#f5c94a"], draw:
      `<path d="M150 70 L186 190 L214 190 L250 70 L222 70 L200 136 L178 70 Z" fill="#b7a3e6"/><path d="M150 70 L178 70 L200 136 L186 190 Z" fill="${INK}" opacity=".85"/>`
      + `<circle cx="200" cy="238" r="78" fill="#fff"/><circle cx="200" cy="238" r="58" fill="#eb9ab0"/><path d="M200 200 l11 24 l26 3 l-19 18 l5 26 l-23 -13 l-23 13 l5 -26 l-19 -18 l26 -3 Z" fill="#fff"/>`
      + `<path d="M306 104 l5 12 l12 5 l-12 5 l-5 12 l-5 -12 l-12 -5 l12 -5 Z" fill="#fff"/>` },
    "c-fork": { bg: ["#efe9fc", "#b7a3e6"], draw:
      `<path d="M200 330 C200 250 120 250 96 170" stroke="#fff" stroke-width="5" stroke-dasharray="3 12" stroke-linecap="round" fill="none"/><path d="M200 330 C200 250 280 250 304 170" stroke="#fff" stroke-width="5" stroke-dasharray="3 12" stroke-linecap="round" fill="none"/>`
      + `<rect x="196" y="96" width="8" height="216" rx="4" fill="${INK}"/><path d="M92 106 H196 V150 H92 L74 128 Z" fill="#f5d33f"/><path d="M204 164 H308 L326 186 L308 208 H204 Z" fill="#fff"/>` + aLines(104, 124, 70, 1, "#c9a51c") + aLines(222, 182, 70, 1) },
    "c-pod": { bg: ["#2e2a5c", "#14112f"], shadow: "#000", draw:
      `<circle cx="112" cy="170" r="46" fill="#86b2e6" stroke="#fff" stroke-width="7"/><circle cx="288" cy="170" r="46" fill="#f2a97e" stroke="#fff" stroke-width="7"/>`
      + `<rect x="178" y="108" width="44" height="80" rx="22" fill="#fff"/><path d="M160 176 a40 40 0 0 0 80 0" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="196" y="216" width="8" height="24" rx="4" fill="#fff"/>`
      + Array.from({ length: 17 }, (_, k) => { const h = [18, 34, 52, 28, 64, 40, 22, 48, 70, 44, 26, 58, 36, 50, 24, 38, 16][k]; return `<rect x="${78 + k * 15}" y="${296 - h / 2}" width="7" height="${h}" rx="3.5" fill="${["#f5d33f", "#eb9ab0", "#8cc79a", "#86b2e6"][k % 4]}"/>`; }).join("") },
    "c-chat": { bg: ["#d9f4f0", "#6fc2bb"], draw:
      aCard(58, 82, 196, 78, "#fff", 24) + aLines(82, 106, 140, 2) + `<path d="M88 158 L80 184 L114 158 Z" fill="#fff"/>`
      + aCard(150, 178, 192, 78, INK, 24) + aLines(174, 202, 140, 2, "#4a4670") + `<path d="M312 254 L322 280 L286 254 Z" fill="${INK}"/>`
      + aCard(70, 272, 150, 60, "#f5d33f", 22) + aLines(92, 290, 100, 2, "#c9a51c", 14) },
    "c-round": { bg: ["#fde7ee", "#eb9ab0"], draw:
      `<circle cx="200" cy="204" r="78" fill="#fff"/>` + aLines(160, 190, 80, 2)
      + [[200, 92, "#86b2e6"], [312, 204, "#f5d33f"], [200, 316, "#8cc79a"], [88, 204, "#b7a3e6"]].map(([cx, cy, c]) => `<circle cx="${cx}" cy="${cy}" r="36" fill="${c}" stroke="#fff" stroke-width="7"/>`).join("") },
  });
  const art = (key, wide) => { const a = ART[key]; if (!a) return ""; const id = `a-${key}`;
    return `<svg class="mk-art" viewBox="${wide ? "-90 0 580 400" : "0 0 400 400"}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a.bg[0]}"/><stop offset="1" stop-color="${a.bg[1]}"/></linearGradient><radialGradient id="${id}-l" cx=".78" cy=".2" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><filter id="${id}-s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="${a.shadow || INK}" flood-opacity="${a.shadow ? ".45" : ".2"}"/></filter></defs><rect x="-100" width="600" height="400" fill="url(#${id}-g)"/><rect x="-100" width="600" height="400" fill="url(#${id}-l)"/><g filter="url(#${id}-s)">${a.draw}</g></svg>`; };
  // a listing: the provider's picture, who they are, what they offer, one thing people said, format and price
  function gigCard(x) {
    const nm = x.head.author_name || x.head.author_description, good = (x.o.reviews || []).map((t) => (typeof t === "string" ? { theme: t } : t)).find((t) => t.good !== false);
    return `<a class="card gig" href="${href(`/writer/${encodeURIComponent(x.key)}`, { tab: "offerings" })}" data-gig="${x.key}:${x.i}">
      <div class="gig-ph">${art(x.sub.key, true)}</div>
      <div class="gig-b">
        <span class="gig-by">${personAv(nm, "svc-av", false, x.head.author_name ? x.head.author_photo : null)}<span><b>${esc(nm)}</b><small>${esc(x.head.author_description || "")}</small></span></span>
        <span class="gig-t">${esc(x.o.name)} <span>for ${esc(x.o.area.charAt(0).toLowerCase() + x.o.area.slice(1))}</span></span>
        ${good ? `<span class="gig-r">${CHECK_SM}${esc(good.theme)}</span>` : ""}
      </div>
      <div class="gig-f"><span>${esc(x.o.format)}</span><b>${/^\$/.test(x.o.price || "") ? `From ${esc(x.o.price)}` : esc(x.o.price || "")}</b></div>
    </a>`;
  }
  // a listing opens over the page: the full offering (who it's for, best for, reviews, Book / Apply)
  function openGig(x, from) {
    $(".gigv", app)?.remove();
    const v = document.createElement("div");
    v.className = "reelv gigv"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", x.o.name);
    v.innerHTML = `<div class="reelv-box gigv-box"><div class="reel-top"><button type="button" class="reel-x" data-x aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>${offerCard(x.o, x.key, x.i, x.head)}</div>`;
    app.appendChild(v); document.documentElement.classList.add("reelv-on");
    const close = () => { v.remove(); document.documentElement.classList.remove("reelv-on"); removeEventListener("keydown", onKey); from?.isConnected && from.focus(); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", onKey);
    $("[data-x]", v).addEventListener("click", close);
    v.addEventListener("click", (e) => { if (e.target === v) close(); });
    $$("a", v).forEach((a) => a.addEventListener("click", () => { document.documentElement.classList.remove("reelv-on"); removeEventListener("keydown", onKey); }));
    wireOffers(); $("[data-x]", v).focus();
  }
  // Marketplace: the offerings as a moving wall. No pictures: each offering is a plain card that leads with the person
  // (face, name, what they do), then what they offer and who it's for, then the format and price. With nothing chosen,
  // the cards drift past in three rows, alternating direction, slowly and without stopping; pointing at a row holds
  // it still. Choosing a type (the chips), a topic or a search lays the matches out as a still grid instead.
  function Marketplace(q = {}) {
    const items = marketItems(), term = (q.q || "").trim(), tl = term.toLowerCase();
    const live = MARKET.map((c) => ({ ...c, subs: c.subs.filter((x) => items.some((y) => y.sub === x)) })).filter((c) => c.subs.length);
    const cat = live.find((c) => c.key === (q.cat || "").split(",")[0]) || null;
    const sub = (cat ? cat.subs : []).find((x) => x.key === q.sub) || null;
    // every link from here lands on the grid (browse=1); only the bare #/market address shows the opening screen
    const mhref = (o = {}) => href("/market", { browse: 1, cat: ("cat" in o ? o.cat : cat?.key) || undefined, sub: ("sub" in o ? o.sub : sub?.key) || undefined, q: ("q" in o ? o.q : term) || undefined });
    const hay = (x) => [x.o.name, x.o.area, x.o.for, x.o.format, ...(x.o.best || []), ...(x.o.reviews || []).map((t) => (typeof t === "string" ? t : t.theme)), x.head.author_name, x.head.author_description, x.cat.name, x.sub.name].join(" ").toLowerCase();
    const words = tl.split(/\s+/).filter(Boolean);
    const list = items.filter((x) => (!cat || x.cat.key === cat.key) && (!sub || x.sub === sub) && words.every((w) => hay(x).includes(w)));
    const card = (x, ghost = false) => { const nm = x.head.author_name || x.head.author_description, price = /^\$/.test(x.o.price || "") ? `From ${x.o.price}` : x.o.price || "";
      return `<a class="ofr" href="${href(`/writer/${encodeURIComponent(x.key)}`, { tab: "offerings" })}" data-gig="${x.key}:${x.i}"${ghost ? ' tabindex="-1" aria-hidden="true"' : ""}>
        <span class="ofr-by">${personAv(nm, "svc-av", false, x.head.author_name ? x.head.author_photo : null)}<span><b>${esc(nm)}</b>${x.head.author_name && x.head.author_description ? `<small>${esc(x.head.author_description)}</small>` : ""}</span></span>
        <span class="ofr-k">${esc(x.sub.name)}</span>
        <span class="ofr-t">${esc(x.o.name)} <span>for ${esc(x.o.area.charAt(0).toLowerCase() + x.o.area.slice(1))}</span></span>
        <span class="ofr-f"><span>${esc(x.o.format)}</span>${price ? `<b>${esc(price)}</b>` : ""}</span></a>`; };
    const moving = !cat && !term && !q.browse;
    const glide = (h) => { if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { go(h); return; } document.startViewTransition(() => { history.pushState(null, "", h); route(); }); };
    // the opening screen: one search bar in the middle with a few ways to start, over the offerings drifting past
    // out of focus behind it (four rows, dealt out in turn so neighbours differ, each laid out to loop without a seam)
    const STARTS = [["Practice a product interview", "product interviews"], ["Get my resume reviewed", "resume review"], ["Apply to a PhD", "phd applications"], ["Find a mentor", "mentorship"], ["Switch careers", "career switch"], ["Review my portfolio", "portfolio"]];
    const rows = [[], [], [], []];
    if (moving) list.forEach((x, k) => rows[k % 4].push(x));
    const wall = rows.filter((r) => r.length).map((r, k) => `<div class="mq${k % 2 ? " rev" : ""}" style="--t:${70 + k * 14}s"><div class="mq-track">${r.map((x) => card(x)).join("")}${[1, 2, 3].map(() => r.map((x) => card(x, true)).join("")).join("")}</div></div>`).join("");
    if (moving) {
      app.innerHTML = `<main class="wide market mk3 mk-open"><h1 class="vh">Marketplace</h1>
        <div class="mq-wall" aria-hidden="true" inert>${wall}</div>
        <div class="mk-ask">
          <form class="x-search mk-search" role="search"><input name="q" placeholder="Search" aria-label="Search services" autocomplete="off"><button type="submit" class="x-go" aria-label="Search">${I.search}</button></form>
          <nav class="mk-starts" aria-label="Start with">${STARTS.map(([label, qq]) => `<a href="${mhref({ q: qq })}">${esc(label)}</a>`).join("")}</nav>
          <a class="mk-all" href="${mhref()}">Browse everything</a>
        </div></main>`;
      $(".mk-search", app).addEventListener("submit", (e) => { e.preventDefault(); const v = e.target.q.value.trim(); if (v) glide(mhref({ q: v })); });
      $$(".mk-starts a, .mk-all", app).forEach((el) => el.addEventListener("click", (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); glide(el.getAttribute("href")); }));
      return;
    }
    app.innerHTML = `<main class="wide market mk3"><h1 class="vh">Marketplace</h1>
      <header class="mk3-head">
        <form class="x-search mk-search" role="search"><input name="q" value="${esc(term)}" placeholder="Search" aria-label="Search services"><button type="submit" class="x-go" aria-label="Search">${I.search}</button></form>
        <nav class="feed-topics mk3-types" aria-label="Type"><a href="${mhref({ cat: "", sub: "" })}"${cat ? "" : ' aria-current="page"'}>All</a>${live.map((c) => `<a href="${mhref({ cat: c.key, sub: "" })}"${cat === c ? ' aria-current="page"' : ""}>${esc(c.name)}</a>`).join("")}</nav>
        ${cat && cat.subs.length > 1 ? `<nav class="mk3-subs" aria-label="Topic"><a href="${mhref({ sub: "" })}"${sub ? "" : ' aria-current="true"'}>All</a>${cat.subs.map((x) => `<a href="${mhref({ sub: x.key })}"${sub === x ? ' aria-current="true"' : ""}>${esc(x.name)}</a>`).join("")}</nav>` : ""}
      </header>
      ${term || cat ? `<p class="mk-crit" aria-label="Searching on">${I.spark}<span class="mk-crit-n">${plural(list.length, "match", "matches")}</span>
          ${words.map((w, k) => `<a class="mk-chip" href="${mhref({ q: words.filter((_, j) => j !== k).join(" ") })}" aria-label="Remove ${esc(w)}">${esc(w)}<i aria-hidden="true">×</i></a>`).join("")}
          ${cat ? `<a class="mk-chip" href="${mhref({ cat: "", sub: "" })}" aria-label="Remove ${esc(cat.name)}">${esc(cat.name)}<i aria-hidden="true">×</i></a>` : ""}
          ${sub ? `<a class="mk-chip" href="${mhref({ sub: "" })}" aria-label="Remove ${esc(sub.name)}">${esc(sub.name)}<i aria-hidden="true">×</i></a>` : ""}
          <a class="mk-crit-x" href="#/market">Clear</a></p>` : ""}
      ${list.length ? `<div class="ofr-grid">${list.map((x, k) => card(x).replace('class="ofr"', `class="ofr" style="--i:${Math.min(k, 11)}"`)).join("")}</div>` : '<p class="note wp-empty">Nothing yet.</p>'}
      </main>`;
    $(".mk-search", app).addEventListener("submit", (e) => { e.preventDefault(); go(mhref({ q: e.target.q.value.trim() })); });
    $$("[data-gig]", app).forEach((el) => el.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); const x = items.find((y) => `${y.key}:${y.i}` === el.dataset.gig); if (x) openGig(x, el);
    }));
  }

  // Stories on a profile: a Cards / List switch, then the cards or a plain list
  function storiesView(stories, act, view) {
    return `<div class="wp-bar"><div class="vtog" role="group" aria-label="View">${[["cards", "Cards", '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'], ["list", "List", '<path d="M4 6h16M4 12h16M4 18h16"/>']].map(([k, label, d]) => `<button type="button" data-view="${k}" aria-label="${label}" aria-pressed="${view === k}"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></button>`).join("")}</div></div>
        ${view === "list"
          ? `<ul class="slist">${stories.map((s) => {
              const pic = s.banner ? { img: s.banner } : { print: PRINTS[hashOf(s.id) % PRINTS.length], e: { title: s.title } };
              return `<li><a href="#/story/${s.id}">
                <div class="slist-b"><span class="slist-k">${s.tags.map(esc).join(" · ")}</span><span class="slist-t">${esc(s.title)}</span>${s.dek ? `<span class="slist-d">${esc(s.dek)}</span>` : ""}
                  <span class="slist-m"><time datetime="${s.created_at}">${postedAt(s.created_at)}</time><span>${readMinutes(s)} min read</span></span></div>
                ${photo(pic, "slist-ph")}</a></li>`;
            }).join("")}</ul>`
          : `<div class="card-grid">${stories.map((s) => storyCard(s, act.get(s.id), { by: false })).join("")}</div>`}`;
  }

  function WriterPage(key, q = {}) {
    const stories = allStories().filter((s) => s.seed_author_key === key);
    if (!stories.length) return NotFound();
    const head = stories[0], act = activity();
    const name = head.author_name || head.author_description;
    const meta = [head.author_name ? head.author_description : null, head.author_affiliation].filter(Boolean).join(" · ");
    const topics = writerTopics(stories, 6);
    const wcolls = collections().filter((c) => c.owner === key && c.count > 0);
    const offerings = head.author_offerings || [];
    const tabs = [["stories", "Stories"], wcolls.length ? ["collections", "Collections"] : null, offerings.length ? ["offerings", "Offerings"] : null].filter(Boolean);
    const tab = tabs.some(([k]) => k === q.tab) ? q.tab : "stories", view = S.storyView === "list" ? "list" : "cards";
    S.requests = S.requests || [];
    const body = tab === "collections"
      ? (`<div class="books">${wcolls.map((c) => {
          const open = canRead(c);
          return `<article class="bk-item">
            ${bookLink(c)}
          </article>`;
        }).join("")}</div>`)
      : tab === "offerings"
      ? `<div class="wp-offers">${offerings.map((o, i) => offerCard(o, key, i)).join("")}</div>`
      : storiesView(stories, act, view);
    app.innerHTML = `<main class="wide wprof"><div class="topbar">${smartBack("#/", "Home")}</div>
      <header class="wp-head">${personAv(name, "wpav", false, head.author_name ? head.author_photo : null)}
        <h1>${esc(name)}${head.author_school ? `<span class="wc-school">${esc(head.author_school)}</span>` : ""}${head.example ? '<span class="example">Example</span>' : ""}</h1>
        ${meta ? `<p class="wp-meta">${esc(meta)}</p>` : ""}${head.author_bio ? `<p class="wp-bio">${esc(head.author_bio)}</p>` : ""}
        ${topics.length ? `<nav class="wp-topics" aria-label="Topics">${topics.map((x) => `<a class="${x.cls}" href="${href("/", { tag: x.t })}" aria-label="${esc(x.t)}, ${plural(x.n, "story", "stories")}">${esc(x.t)}</a>`).join("")}</nav>` : ""}
        ${followBtn(key, "wp-fol")}
      </header>
      ${tabs.length > 1 ? `<nav class="ptabs wp-tabs">${tabs.map(([k, label]) => `<a href="${href(`/writer/${encodeURIComponent(key)}`, { tab: k === "stories" ? undefined : k })}"${k === tab ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>` : ""}
      ${body}</main>`;
    wireOffers();
    if (tab === "collections" && wcolls.some((c) => c.id === q.open)) openReel(wcolls.find((c) => c.id === q.open), $(`a.bk-open[data-coll="${q.open}"]`, app), () => history.replaceState(null, "", href(`/writer/${encodeURIComponent(key)}`, { tab: "collections" })));
    $$("[data-verify]", app).forEach((b) => b.addEventListener("click", () => { S.verified = [...new Set([...(S.verified || []), b.dataset.verify])]; save(); WriterPage(key, q); }));
    $$("[data-view]", app).forEach((b) => b.addEventListener("click", () => { if (S.storyView === b.dataset.view) return; S.storyView = b.dataset.view; save(); WriterPage(key, q); $(`[data-view="${b.dataset.view}"]`, app)?.focus(); }));
  }

  function NotFound() {
    app.innerHTML = `<main class="wide"><div class="topbar">${backLink("#/", "Home")}</div><h1 class="st">Not found</h1></main>`;
  }

  route();
})();

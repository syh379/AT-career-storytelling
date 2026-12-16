// Builds prototype/data.js: the app's seed data (stories, comments, highlights, notes, collections) as plain JSON,
// for the frontend-only prototype in prototype/. Reads the same files `supabase db push --include-seed` runs, so the
// prototype shows exactly what a freshly seeded database would.
// Usage: node scripts/build-prototype-data.js
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

// One fixed "now", so relative times (now() - interval '3 days 6 hours') come out the same on every build.
const NOW = Date.parse("2026-12-14T12:00:00Z");

// --- a small reader for the SQL these seed files use ------------------------------------------------------------
// Reads a parenthesized, comma-separated list starting at s[i] === "(", returning raw value expressions and the index after ")".
function tuple(s, i) {
  if (s[i] !== "(") throw new Error("expected ( at " + i + ": " + s.slice(i, i + 40));
  const vals = [];
  let j = i + 1, start = j, depth = 0;
  for (; j < s.length; j++) {
    const ch = s[j];
    if (ch === "'") { j++; while (j < s.length && !(s[j] === "'" && s[j + 1] !== "'")) j += s[j] === "'" ? 2 : 1; continue; }
    if (ch === "(") depth++;
    else if (ch === ")") { if (depth === 0) { vals.push(s.slice(start, j).trim()); return { vals, end: j + 1 }; } depth--; }
    else if (ch === "," && depth === 0) { vals.push(s.slice(start, j).trim()); start = j + 1; }
  }
  throw new Error("unclosed tuple");
}
// Reads "(...),(...),(...)" from s[i].
function tuples(s, i) {
  const out = [];
  for (;;) {
    while (/\s/.test(s[i])) i++;
    const t = tuple(s, i); out.push(t.vals); i = t.end;
    while (/\s/.test(s[i])) i++;
    if (s[i] !== ",") return { rows: out, end: i };
    i++;
  }
}
const unq = (x) => x.slice(1, -1).replace(/''/g, "'");
function interval(txt) {
  let ms = 0;
  for (const [, n, u] of txt.matchAll(/(\d+)\s*(day|hour|minute)s?/g)) ms += Number(n) * { day: 864e5, hour: 36e5, minute: 6e4 }[u];
  return ms;
}
// Turns one value expression into JS.
function value(x) {
  if (/^null$/i.test(x)) return null;
  if (/^(true|false)$/i.test(x)) return x.toLowerCase() === "true";
  if (/^-?\d+(\.\d+)?$/.test(x)) return Number(x);
  // now() followed by any number of "± interval '...'" or "± make_interval(hours => n)"
  if (/^now\(\)/i.test(x)) {
    let t = NOW, rest = x.slice(5).trim(), m;
    while (rest && (m = /^([-+])\s*(?:interval\s*'([^']*)'|make_interval\(hours\s*=>\s*(\d+)\))\s*/i.exec(rest))) {
      t += (m[1] === "-" ? -1 : 1) * (m[2] != null ? interval(m[2]) : Number(m[3]) * 36e5);
      rest = rest.slice(m[0].length);
    }
    if (!rest) return new Date(t).toISOString();
  }
  let m;
  m = x.match(/^('(?:[^']|'')*')(?:::([a-z_\[\]]+))?$/is);
  if (m) {
    const str = unq(m[1]), type = (m[2] || "").toLowerCase();
    if (type === "jsonb" || type === "json") return JSON.parse(str);
    if (type === "text[]") return str === "{}" ? [] : str.slice(1, -1).match(/"(?:[^"\\]|\\.)*"|[^,]+/g).map((t) => (t[0] === '"' ? JSON.parse(t) : t));
    return str;
  }
  throw new Error("unknown value: " + x.slice(0, 80));
}

const stories = new Map(), comments = new Map(), highlights = [], notes = [];
let order = 0;

function run(file) {
  const sql = read(file);
  // Statements in these files start at the beginning of a line.
  const starts = [...sql.matchAll(/^(insert into public\.(\w+)|update public\.stories)/gm)];
  for (const st of starts) {
    const at = st.index, table = st[2];
    if (!table) { // update public.stories set chapters = '...'::jsonb[, highlight = '...'::jsonb] where id = '...' (never the founder's)
      const m = /^update public\.stories set chapters = ('(?:[^']|'')*')::jsonb(?:, highlight = (?:('(?:[^']|'')*')::jsonb|(null)))? where id = '([0-9a-f-]{36})'/.exec(sql.slice(at));
      if (!m) throw new Error("unreadable update in " + file);
      const s = stories.get(m[4]);
      if (s && s.seed_author_key !== "teller") { s.chapters = JSON.parse(unq(m[1])); if (m[2]) s.highlight = JSON.parse(unq(m[2])); else if (m[3]) s.highlight = null; }
      continue;
    }
    const head = /^insert into public\.\w+ \(([^)]*)\)\s*/.exec(sql.slice(at));
    const cols = head[1].split(",").map((c) => c.trim());
    let i = at + head[0].length;
    if (sql.startsWith("values", i)) {
      i += "values".length;
      while (/\s/.test(sql[i])) i++;
      for (const raw of tuples(sql, i).rows) {
        const row = Object.fromEntries(cols.map((c, k) => [c, value(raw[k])]));
        add(table, row);
      }
    } else if (sql.startsWith("with pp", i)) { // highlights: readers' seed_author by key, then (id, c, p, key, hours, s0, s1) rows
      const pp = tuples(sql, sql.indexOf("(values", i) + "(values".length);
      const people = new Map(pp.rows.map((r) => [value(r[0]), value(r[1])]));
      const sel = /select v\.id::uuid, '([0-9a-f-]{36})'::uuid/.exec(sql.slice(pp.end));
      const from = sql.indexOf("from (values", pp.end) + "from (values".length;
      for (const r of tuples(sql, from).rows) {
        const [id, c, p, k, h, s0, s1] = r.map(value);
        add("highlights", { id, story_id: sel[1], chapter: c, paragraph: p, seed_author: people.get(k), created_at: new Date(NOW - h * 36e5).toISOString(), start_offset: s0, end_offset: s1 });
      }
    } else throw new Error("unknown insert shape in " + file + " at " + sql.slice(i, i + 40));
  }
}

// Prototype only: first names for seeded readers, by description (scripts/data/prototype_people.json).
const READER_NAMES = JSON.parse(read("scripts/data/prototype_people.json")).names;
const nameOf = (a) => READER_NAMES[a.description] || null;
// Prototype only: seeded writers get a first name and a first-person bio, and their stories show as named.
const WRITERS = JSON.parse(read("scripts/data/prototype_people.json")).writers || {};
// Prototype only: an Unsplash photo per story for its key idea (scripts/data/prototype_photos.json), the banner unless one is set.
const PHOTOS = JSON.parse(read("scripts/data/prototype_photos.json")).photos || {};

function add(table, r) {
  if (table === "stories") {
    if (stories.has(r.id)) return; // on conflict (id) do nothing
    const a0 = r.seed_author || {}, w = WRITERS[a0.key];
    const a = w ? { ...a0, name: a0.name || w.name, bio: w.bio || a0.bio } : a0;
    if (w && (r.visibility || "description") === "description") r = { ...r, visibility: "named" };
    stories.set(r.id, {
      id: r.id, title: r.title, dek: r.dek || "", tags: r.tags || [], chapters: r.chapters, highlight: r.highlight || null,
      visibility: r.visibility || "description", moment: r.moment || null, is_seed: true,
      created_at: r.created_at || new Date(NOW - 36e5 * 24 * 40 - order++ * 6e4).toISOString(),
      seed_author_key: a.key || null, author_description: a.description || "", author_affiliation: a.affiliation || null,
      author_bio: a.bio || null, author_name: a.name || null, author_photo: a.photo || null, author_school: a.school || null, example: !!a.example,
      author_offerings: (w && w.offerings) || [], author_services: ((w && w.offerings) || []).map((o) => o.name),
      look: r.look || null, accent: r.accent || null, banner: r.banner || PHOTOS[r.id]?.url || null, banner_credit: !r.banner && PHOTOS[r.id] ? { by: PHOTOS[r.id].by, page: PHOTOS[r.id].page } : null,
    });
  } else if (table === "comments") {
    const prev = comments.get(r.id) || {};
    const a = r.seed_author || prev.seed_author || {};
    comments.set(r.id, {
      ...prev, id: r.id, story_id: r.story_id, parent_id: r.parent_id ?? prev.parent_id ?? null, body: r.body ?? prev.body,
      created_at: r.created_at || prev.created_at || new Date(NOW - 864e5 * 30).toISOString(),
      chapter: r.chapter ?? prev.chapter ?? null, paragraph: r.paragraph ?? prev.paragraph ?? null,
      start_offset: r.start_offset ?? null, end_offset: r.end_offset ?? null, quote: r.quote ?? null, kind: r.kind ?? null,
      who: a.description || "A reader", who_name: nameOf(a), example: !!a.example,
    });
  } else if (table === "highlights") {
    highlights.push({ story_id: r.story_id, chapter: r.chapter, paragraph: r.paragraph, start_offset: r.start_offset ?? null, end_offset: r.end_offset ?? null });
  } else if (table === "notes") {
    const a = r.seed_author || {};
    notes.push({ id: r.id, story_id: r.story_id, chapter: r.chapter, paragraph: r.paragraph, body: r.body, question: r.question || null, created_at: r.created_at, who: a.description || "A reader", who_name: nameOf(a) });
  }
}

["supabase/seed.sql", "supabase/seed_examples.sql", "supabase/seed_activity.sql"].forEach(run);

// Stories for the prototype only (never in Supabase): scripts/data/prototype_stories.json.
for (const p of JSON.parse(read("scripts/data/prototype_stories.json")).stories) {
  add("stories", { ...p, created_at: new Date(NOW - (p.hoursAgo ?? 0) * 36e5).toISOString() });
  // demo reader activity: n anonymous readers highlighted this exact sentence
  for (const r of p.reader_highlights || []) {
    const at = p.chapters.flatMap((ch, c) => ch.paragraphs.map((t, pp) => ({ c, pp, i: t.indexOf(r.text) }))).find((x) => x.i >= 0);
    if (!at) throw new Error(`reader_highlights: not in ${p.id}: ${r.text.slice(0, 50)}`);
    for (let k = 0; k < r.n; k++) add("highlights", { story_id: p.id, chapter: at.c, paragraph: at.pp, start_offset: at.i, end_offset: at.i + r.text.length });
  }
  // demo comments: each anchored to a sentence, with replies; shown with the Example tag like the other seeded comments
  (p.reader_comments || []).forEach((r, n) => {
    const at = p.chapters.flatMap((ch, c) => ch.paragraphs.map((t, pp) => ({ c, pp, i: t.indexOf(r.text) }))).find((x) => x.i >= 0);
    if (!at) throw new Error(`reader_comments: not in ${p.id}: ${r.text.slice(0, 50)}`);
    const id = `${p.id.slice(0, 8)}-c${n}`, when = (h) => new Date(NOW - h * 36e5).toISOString();
    add("comments", { id, story_id: p.id, chapter: at.c, paragraph: at.pp, start_offset: at.i, end_offset: at.i + r.text.length, quote: r.text, kind: r.kind || null,
      body: r.body, created_at: when(r.hoursAgo), seed_author: { description: r.who, example: true } });
    (r.replies || []).forEach((x, m) => add("comments", { id: `${id}-r${m}`, story_id: p.id, parent_id: id, chapter: at.c, paragraph: at.pp,
      body: x.body, created_at: when(x.hoursAgo), seed_author: { description: x.who, example: true } }));
  });
}

// Highlights are stored one row per reader; the app counts readers per range, so group identical ranges.
const hlCount = new Map();
for (const h of highlights) {
  const k = [h.story_id, h.chapter, h.paragraph, h.start_offset, h.end_offset].join("|");
  const had = hlCount.get(k);
  if (had) had.n++; else hlCount.set(k, { ...h, n: 1 });
}

// Collections: the three Example collections migration 0008 seeds (mirrored for the dev previews).
const ex = JSON.parse(read("src/app/dev/collections/examples.json"));
const collections = ex.collections.map((c) => ({
  id: c.id, title: c.title, note: c.note, curator: null, example: c.is_seed, // Spotlight: credited to no one published: c.published,
  seasonStart: c.season_start, seasonEnd: c.season_end,
  entries: ex.items.filter((e) => e.collection_id === c.id && stories.has(e.story_id)).sort((a, b) => a.position - b.position).map((e) => ({ id: e.story_id, why: e.why })),
}));

// Writers' own collections (scripts/data/prototype_people.json writers[key].collections); exclusive ones open only to
// verified members of a school.
const PEOPLE = JSON.parse(read("scripts/data/prototype_people.json"));
for (const [key, w] of Object.entries(PEOPLE.writers)) {
  (w.collections || []).forEach((c, i) => {
    const mine = [...stories.values()].filter((s) => (s.seed_author || {}).key === key || s.seed_author_key === key);
    // an entry is a story title, or { title, why, added } with the writer's note on it and the day it went in
    const entries = c.stories.map((e) => {
      const t = typeof e === "string" ? e : e.title, s = mine.find((x) => x.title.startsWith(t));
      if (!s) throw new Error(`collections: ${key} has no story titled ${t}`);
      return { id: s.id, why: (typeof e === "object" && e.why) || "", added: (typeof e === "object" && e.added) || null };
    });
    const x = c.exclusive ? PEOPLE.exclusives[c.exclusive] : null;
    if (c.exclusive && !x) throw new Error(`collections: no exclusive ${c.exclusive}`);
    collections.push({ id: `wc-${key}-${i + 1}`, title: c.title, note: c.note, curator: w.name || mine[0].author_name, owner: key, example: false, published: true,
      seasonStart: null, seasonEnd: null, exclusive: x ? { id: c.exclusive, ...x } : null, entries });
  });
}

// Connections: hand-picked topics, passages and conversations shown in the reader's margin (scripts/data/prototype_connections.json).
const findIn = (st, text) => st.chapters.flatMap((ch, c) => ch.paragraphs.map((t, pp) => ({ c, pp, i: t.indexOf(text) }))).find((x) => x.i >= 0);
const connections = JSON.parse(read("scripts/data/prototype_connections.json")).connections.map((x) => {
  const me = stories.get(x.story);
  if (!me) throw new Error(`connections: no story ${x.story}`);
  const at = findIn(me, x.at);
  if (!at) throw new Error(`connections: not in ${x.story}: ${x.at}`);
  const base = { story_id: me.id, chapter: at.c, paragraph: at.pp, start_offset: at.i };
  if (x.topic) return { ...base, kind: "topic", tag: x.topic };
  const to = [...stories.values()].find((s) => s.title.startsWith(x.to));
  if (!to) throw new Error(`connections: no story titled ${x.to}`);
  if (x.thread) {
    const cm = [...comments.values()].find((m) => m.story_id === to.id && !m.parent_id && m.body.startsWith(x.thread));
    if (!cm) throw new Error(`connections: no comment on ${x.to}: ${x.thread}`);
    return { ...base, kind: "thread", target_id: to.id, comment_id: cm.id };
  }
  const q = findIn(to, x.quote);
  if (!q) throw new Error(`connections: not in ${x.to}: ${x.quote}`);
  return { ...base, kind: "story", target_id: to.id, target_chapter: q.c, target_paragraph: q.pp, target_start: q.i, quote: x.quote };
});

const data = {
  builtFrom: "supabase/seed.sql, seed_examples.sql, seed_activity.sql, src/app/dev/collections/examples.json, scripts/data/prototype_stories.json, scripts/data/prototype_connections.json",
  now: new Date(NOW).toISOString(),
  themes: ["Recruiting", "Values", "PhD", "Research", "Career switch", "Entrepreneurship", "Mentors", "Product", "Consulting", "Family"],
  stories: [...stories.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  comments: [...comments.values()],
  highlights: [...hlCount.values()],
  notes,
  collections,
  connections,
};
const out = path.join(root, "prototype", "data.js");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, "// Generated by scripts/build-prototype-data.js from the Supabase seed files. Do not edit by hand.\nwindow.SEED = " + JSON.stringify(data) + ";\n");
console.log(`prototype/data.js: ${data.stories.length} stories, ${data.comments.length} comments, ${data.highlights.length} highlight ranges (${highlights.length} rows), ${notes.length} notes, ${collections.length} collections, ${connections.length} connections`);

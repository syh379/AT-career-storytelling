/* Prototype 2: the answer to a search, said from the people in it rather than about the topic.
   It never says anything the perspectives don't: who answered (what they do, where they work), how they seem to feel
   about it (from their own words), and a few lines quoted exactly, each from someone different, from different places
   where it can. What it can tell about each perspective (industry, stage, feeling) also becomes a way to narrow them:
   only healthcare, only the uneasy ones. A real version would write this with a model, grounded in the same pieces and
   quoting them; this one is assembled from them, so every sentence can be traced to someone. */
(() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const textOf = (v) => v.segs.map((s) => s.text).join(" ");
  const about = (v) => `${v.industry || ""} ${v.role || ""} ${v.aff || ""}`.toLowerCase();

  // ---- where they work, how far along they are, how they feel
  const INDUSTRY = [
    ["Healthcare", /hospital|health|nurs|clinic|medical/], ["Fintech", /fintech/], ["Banking", /\bbank/], ["Finance", /financ|economic consultancy|pricing/],
    ["Government", /government|agency|public sector|city budget|public policy/], ["Games", /game studio|gaming/], ["Consumer apps", /consumer/],
    ["B2B software", /b2b|saas|enterprise|developer tools|cloud infrastructure/], ["Consulting", /consult/], ["Big tech", /large tech|big tech/],
    ["AI", /ai startup|machine learning|msaii/], ["Education", /education|teach/], ["Startups", /startup|founder|marketplace|logistics/],
    ["Research", /phd|postdoc|lab\b|human-computer|computational|research(?!er)/], ["Adtech", /adtech/],
  ];
  const STAGE = [["Students", /student|undergrad|sophomore|freshman|\bsenior$|junior$|econ senior/], ["Early career", /new grad|first job|intern|graduated|out of (college|school)|two years in|three years in|four months|six months|first sales hire|two years out/],
    ["Senior", /staff|lead|head|director|principal|group product|engineering manager|founder|\bvp\b/]];
  const UP = /\b(love[ds]?|best|enjoy\w*|excit\w*|glad|hopeful|interesting|worth it|fun|favorite|kindest|proud|sav(e|es|ed)|faster|easier|calm\w*|trust|better)\b/g;
  const DOWN = /\b(worr\w*|scared|afraid|uneasy|frustrat\w*|hate[ds]?|dread\w*|harder|behind|lazy|lonel\w*|awful|terrified|stress\w*|anxi\w*|tired|guilt\w*|embarrass\w*|humble|blocked|off limits|wrong|careful)\b/g;
  const pick = (list, s) => list.find(([, re]) => re.test(s))?.[0] || "";
  const facetsOf = (v) => {
    if (v._f) return v._f;
    const t = textOf(v).toLowerCase(), up = (t.match(UP) || []).length, down = (t.match(DOWN) || []).length;
    const feel = up && down ? (up - down >= 2 ? "Hopeful" : down - up >= 2 ? "Uneasy" : "Mixed") : up ? "Hopeful" : down ? "Uneasy" : "";
    return (v._f = { industry: v.industry || pick(INDUSTRY, about(v)), stage: pick(STAGE, (v.role || "").toLowerCase()), feel });
  };

  // ---- the line from each that speaks most to the question: their own experience, specific, close to what was asked
  const FIRST = /\b(i|i'm|i've|i'd|my|me|we|our|us)\b/i, SPECIFIC = /\d|\b(two|three|four|five|six|ten|twelve|forty|hundred|thousand|every|half)\b/i;
  function lineOf(v, stems, tokens, focus = []) {
    let best = null;
    // each line on its own, and a short one with the next (one thought: "What I hire for is the call. Which customer…"),
    // which has to say more than either alone to be picked
    const cands = v.segs.flatMap((s0, k) => { const next = v.segs[k + 1];
      return s0.text.split(/\s+/).length < 10 && next && (next.who || "") === (s0.who || "") && (s0.text + next.text).split(/\s+/).length <= 30 ? [[s0, k, 0], [{ ...s0, text: `${s0.text} ${next.text}` }, k, 1]] : [[s0, k, 0]]; });
    cands.forEach(([s, k, joined]) => {
      const words = s.text.split(/\s+/), mine = tokens(s.text), hits = stems.filter((w) => mine.includes(w)).length + focus.filter((w) => mine.includes(w)).length * 2;
      let sc = hits * 3 + (FIRST.test(s.text) ? 1.5 : 0) + (SPECIFIC.test(s.text) ? 1 : 0) + ((s.text.toLowerCase().match(UP) || []).length + (s.text.toLowerCase().match(DOWN) || []).length ? 1 : 0)
        - joined * 1.5 - (stems.length >= 3 && stems.filter((w) => mine.includes(w)).length >= stems.length * 0.75 ? hits * 3 + 1 : 0) /* only says the question back */ + (/\b(honestly|actually|i'll be honest|the part|the real)\b/i.test(s.text) ? 1 : 0) - (/^(that|this|it|they|so|and|but|then|which)\b|\b(had that|did that|that's why)\b/i.test(s.text) ? 2 : 0) - (/\?\s*$/.test(s.text) ? 4 : 0) - (words.length < 7 ? 2 : 0) - (k === 0 && v.kind !== "conversation" ? 0.5 : 0);
      if (!best || sc > best.sc) best = { sc, s, k, hits };
    });
    if (!best) return null;
    let words = best.s.text.split(/\s+/), text = best.s.text;
    if (words.length > 30) { const cut = words.slice(0, 26).join(" "), at = Math.max(cut.lastIndexOf(","), cut.lastIndexOf(";")); text = (at > 60 ? cut.slice(0, at) : cut).replace(/[,;:]$/, "") + "…"; }
    // someone whose role is what was asked about (a staff PM, for "staff PMs") speaks to it first
    const fit = stems.filter((w) => tokens(`${v.role || ""} ${v.industry || ""}`).includes(w)).length;
    return { text, who: best.s.who || v.who, sc: best.sc + fit * 2, hits: best.hits };
  }

  // ---- the people, named the way they'd be introduced
  const NOUNS = [["PMs", /\b(pm|product (manager|lead)|group product)/], ["engineers", /engineer/], ["students", /student|undergrad|senior$/], ["designers", /designer/], ["nurses", /nurse/],
    ["founders", /founder/], ["potters", /potter|ceramicist/]];
  const PLACE = { Healthcare: "healthcare", Fintech: "fintech", Banking: "banking", Finance: "finance", Government: "government", Games: "games", "Consumer apps": "consumer apps",
    "B2B software": "B2B software", Consulting: "consulting", "Big tech": "big tech", AI: "AI", Education: "education", Startups: "startups", Research: "research", Adtech: "adtech" };
  const and = (l) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
  const shortRole = (v) => (v.kind === "conversation" ? "" : (v.role || "").split(/[,.;]/)[0]).slice(0, 44);
  const peopleIn = (list) => [...new Set(list.flatMap((v) => v.people || [v.who]))];

  function summary(query, list, tokens, partsOf, at = (v) => list.indexOf(v), focus = "", foot = "") {
    if (!list.length) return "";
    const stems = [...new Set(partsOf ? partsOf(query).flatMap((p) => p.terms) : tokens(query))], people = peopleIn(list), n = people.length;
    const roles = list.map((v) => (v.role || "").toLowerCase()), noun = NOUNS.find(([, re]) => roles.filter((r) => re.test(r)).length >= Math.max(2, list.length * 0.6))?.[0];
    const tally = Object.entries(list.reduce((m, v) => { const i = facetsOf(v).industry; if (i) m[i] = (m[i] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
    const placed = tally.reduce((t, [, c]) => t + c, 0), places = placed * 2 >= list.length ? tally.map(([i]) => PLACE[i] || i.toLowerCase()) : []; // only when most say where they work
    const count = n === 1 ? "One person" : `${n} ${noun || "people"}`;
    let who = n === 1 ? `${count} answered.` // the quote says who
      : `${count} answered${places.length > 4 ? `, from ${esc(places.slice(0, 4).join(", "))} and more` : places.length > 1 ? `, from ${esc(and(places))}` : places.length && tally[0][1] === list.length ? `, all in ${esc(places[0])}` : ""}.`;
    // then what they said, told rather than quoted: each person's point in a clause, with the number of its source in
    // the list. The most relevant come first, gathered by how they feel, so it reads as one account with its turns
    const toward = focus ? [...new Set(partsOf ? partsOf(focus).flatMap((p) => p.terms) : tokens(focus))] : []; // what a follow-up added
    // who to tell about first: whose point (and title, and role) is about the question, then whose words are
    const near = (t) => { const mine = tokens(t); return stems.filter((w) => mine.includes(w)).length + toward.filter((w) => mine.includes(w)).length * 2; };
    let ranked = list.map((v) => { const on = near(pointOf(v)) * 4 + near(`${v.title} ${v.role || ""}`) * 2; return { v, on, sc: on + (lineOf(v, stems, tokens, toward)?.sc || 0) * 0.3 }; }).sort((a, b) => b.sc - a.sc);
    if (ranked.filter((x) => x.on).length >= 2) ranked = ranked.filter((x) => x.on); // only those it's about, when there are enough
    const picked = [], seen = new Set();
    // no one twice: a conversation counts as everyone in it
    for (const x of ranked) { const ppl = x.v.people || [x.v.who]; if (picked.length < 4 && !ppl.some((p) => seen.has(p))) { picked.push(x); ppl.forEach((p) => seen.add(p)); } }
    const ORDER = { Hopeful: 0, "": 1, Mixed: 2, Uneasy: 3 }, groups = [];
    picked.forEach((x) => { const f = facetsOf(x.v).feel, g = groups.find((y) => (ORDER[y.feel] < 2) === (ORDER[f] < 2) && (y.feel === f || ORDER[f] < 2)); if (g) g.items.push(x); else groups.push({ feel: f, items: [x] }); });
    groups.sort((a, b) => b.items.length - a.items.length || ORDER[a.feel] - ORDER[b.feel]);
    const cite = (v) => `<button type="button" class="cite" data-play="${at(v)}" aria-label="Source ${at(v) + 1}, ${esc(v.title)}">${at(v) + 1}</button>`;
    // each by who they are, never by name: "a staff PM at a bank", and "another" for the second of a kind; someone
    // whose point says it all ("joined a run club…") is just "one person", then "another"
    let plain = 0; const used = new Set();
    const intro = (v) => {
      let w = whoOf(v);
      if (!w) return ["one person", "another", "someone else"][plain++] || "another";
      if (used.has(w)) w = w.replace(/^an? /, "another "); used.add(w); return w;
    };
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    // each claim is underlined, and carries the pieces it comes from (shown when it's pointed at or tapped)
    const src = (vs, html) => `<span class="src" tabindex="0" role="button" data-src="${vs.map(at).sort((a, b) => a - b).join(",")}">${html}</span>`;
    const clause = ({ v }, first) => { const w = intro(v); return src([v], `${esc(first ? cap(w) : w)} ${esc(pointOf(v))}`); };
    const LEAD = { Uneasy: "More warily, ", Mixed: "", Hopeful: "", "": "" }; // the one turn worth marking
    // first, what they say together: the patterns (themes.js) their pieces share, each told once with all its sources,
    // most relevant first, each adding someone not yet covered; then one person's own turn, if there's room for it
    const cites = (vs) => `<span class="cites">${vs.sort((a, b) => at(a) - at(b)).map(cite).join("")}</span>`;
    const weight = new Map(ranked.map((x, i) => [x.v, 1 / (1 + i)]));
    const inTheme = (t) => list.filter((v) => t.of.some((id) => v.id === id || v.id.startsWith(id)));
    const themes = (window.THEMES || []).map((t) => { const vs = inTheme(t); return { t, vs, sc: vs.reduce((s, v) => s + (weight.get(v) || 0.05), 0) + near(t.says) * 1.5 }; })
      .filter((x) => x.vs.length > 1 && x.vs.some((v) => weight.has(v))) // a pattern needs two people.sort((a, b) => b.sc - a.sc);
    const said = [], covered = new Set();
    for (const x of themes) {
      if (said.length >= 3 || (said.length && x.sc < said[0].sc * 0.4)) break;
      if (x.vs.some((v) => !covered.has(v))) { said.push(x); x.vs.forEach((v) => covered.add(v)); }
    }
    if (said.length) {
      // one person's own turn: someone not yet covered, or when a single pattern said it all, the most relevant voice in it
      // and only someone whose own point is about what was asked (and about the follow-up, when there is one)
      const about = (v) => { const mine = tokens(`${pointOf(v)} ${v.title}`); return toward.length ? toward.some((w) => mine.includes(w)) : near(pointOf(v)) > 0; };
      const own = ranked.find((x) => x.on && !covered.has(x.v) && about(x.v)) || (said.length < 2 && ranked[0] && about(ranked[0].v) ? ranked[0] : null), feel = own && facetsOf(own.v).feel;
      let text = said.map((x) => `${src(x.vs, esc(cap(x.t.says)))}.`).join(" ");
      if (own && said.length < 3) { const lead = feel === "Uneasy" ? "More warily, " : "", w = intro(own.v); text += ` ${lead}${src([own.v], `${esc(lead ? w : cap(w))} ${esc(pointOf(own.v))}`)}.`; }
      return `<div class="brief-sum">${MARK}<p>${text}</p><small class="drawn">${foot || `— ${list.length} perspective${list.length === 1 ? "" : "s"}`}</small></div>`;
    }
    const told = groups.map((g, k) => {
      const lead = k ? LEAD[g.feel] : "", parts = g.items.map((x, j) => clause(x, j === 0 && !lead));
      const body = parts.length > 2 ? `${parts.slice(0, -1).join("; ")}; and ${parts[parts.length - 1]}` : parts.join(", and ");
      return `${lead}${body}.`; }).join(" ");
    // where it came from, once, at the foot: the narrowing under it says where they work
    return `<div class="brief-sum">${MARK}<p>${told}</p><small class="drawn">${foot || `— ${list.length} perspective${list.length === 1 ? "" : "s"}`}</small></div>`;
  }
  // who someone is, for a summary: written where the role doesn't read well (points.js), else the role with an article;
  // nothing when the role is what they did (their point will say it)
  const DID = /^(joined|moved|stopped|ran|built|picked|went|deleted|switched|fixed|hosts|uses|journals|started|collects|paid|in |birding|knitting|baking|junk|first solo|two years out|apartment|open studio|caregiver|back at)/i;
  const lowerFirst = (t) => (/^([A-Z0-9]{2,}|PhD|MS\b|B2B)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
  function whoOf(v) {
    if (window.WHO && v.id in window.WHO) return window.WHO[v.id];
    const r = (v.role || "").trim(); if (window.WHO_ROLE?.[r]) return window.WHO_ROLE[r];
    if (!r || DID.test(r)) return "";
    const l = lowerFirst(r); return v.kind === "conversation" ? l : `${/^[aeiou]/i.test(l) && !/^(uni|one|use)/i.test(l) ? "an" : "a"} ${l}`;
  }
  // what a piece says, as a phrase after its speaker's name: written for it (points.js), or from its title
  const SWAP = [[/\bI'm\b/g, "they're"], [/\bI've\b/g, "they've"], [/\bI'd\b/g, "they'd"], [/\bI\b/g, "they"], [/\bmy\b/gi, "their"], [/\bme\b/g, "them"], [/\bmyself\b/g, "themselves"]];
  function pointOf(v) {
    if (window.POINTS?.[v.id]) return window.POINTS[v.id];
    let t = v.title; SWAP.forEach(([re, to]) => { t = t.replace(re, to); });
    if (/^they\b/.test(t)) return `writes that ${t}`;
    return `writes about ${/^[A-Z]{2,}|^PhD/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)}`;
  }

  // ---- ways to narrow: where they work, how far along, how they feel; only what splits this set of answers
  function narrowers(list) {
    const groups = [["industry", list.map((v) => facetsOf(v).industry)], ["stage", list.map((v) => facetsOf(v).stage)], ["feel", list.map((v) => facetsOf(v).feel)]];
    // one way to narrow, not three: where they work when that splits them, else how they feel, else how far along
    for (const [key, vals] of groups) {
      const counts = vals.reduce((m, x) => (x ? ((m[x] = (m[x] || 0) + 1), m) : m), {}), keys = Object.keys(counts);
      if (keys.length >= 2) return keys.sort((a, b) => counts[b] - counts[a]).slice(0, 5).map((x) => ({ key, val: x, n: counts[x] }));
    }
    return [];
  }
  // the mark for "said in short": the orb's colours as three sparks, amande into honey, sage, and a fleck of fern
  const MARK = `<svg class="bs-mark" viewBox="0 0 28 28" width="30" height="30" role="img" aria-label="Summary"><defs><linearGradient id="bs-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e39a5c"/><stop offset="1" stop-color="#e5b345"/></linearGradient></defs>
    <path d="M11.5 3C12.3 10.2 14.3 12.6 21.5 13.6C14.3 14.6 12.3 17 11.5 24.2C10.7 17 8.7 14.6 1.5 13.6C8.7 12.6 10.7 10.2 11.5 3Z" fill="url(#bs-g)"/>
    <path d="M22.5 1.5C22.9 4.6 23.9 5.6 27 6C23.9 6.4 22.9 7.4 22.5 10.5C22.1 7.4 21.1 6.4 18 6C21.1 5.6 22.1 4.6 22.5 1.5Z" fill="#8fb97f"/>
    <circle cx="23" cy="22.5" r="2.2" fill="#6fa56f"/></svg>`;
  // who you can choose to hear from, by background: where they work, then how far along, each only when it splits them
  function backgrounds(list) {
    return [["industry", 6], ["stage", 3]].map(([key, most]) => {
      const counts = list.reduce((m, v) => { const x = facetsOf(v)[key]; if (x) m[x] = (m[x] || 0) + 1; return m; }, {}), keys = Object.keys(counts);
      return { key, items: keys.length >= 2 ? keys.sort((a, b) => counts[b] - counts[a]).slice(0, most).map((val) => ({ val, n: counts[val] })) : [] };
    }).filter((g) => g.items.length);
  }
  // picked: background → the values chosen. Any of them within a background, and every background that has a pick
  const fits = (v, picked) => !picked || [...picked].every(([key, vals]) => !vals.size || vals.has(facetsOf(v)[key]));
  window.BRIEF = { summary, narrowers, backgrounds, fits, facetsOf };
})();

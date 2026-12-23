/* Prototype 2: search that only answers with what's actually about the question.
   A question is broken into the things it's about: a known phrase (one of the concepts listen.js recognizes, such as
   "grad school" or "laid off") or a single meaningful word, with a few close words that mean the same ("women" also
   finds "woman", "female"). A piece counts as being about one of those when it's in its title, summary, tags or the
   speaker's role, or said in its body at least a few times. Rarer words matter more. A piece is kept only when it's
   about the question as a whole: for a short question, everything in it; for a longer one, most of it, weighed by how
   rare each part is. If nothing is, the answer is nothing, never the same few pieces as every other search. */
(() => {
  const STOP = new Set(("a an the and or but nor in on at to for of with about from by into onto over under after before as " +
    "is are was were be been being am do does did doing done have has had having i im ive id me my mine myself you youre your yours we our " +
    "us they them their theirs he she him her his it its this that these those there here what whats how why when where who whom which " +
    "so if then than just really actually still even also like want wanted know think thought people person someone anyone anybody " +
    "anything something everyone everything get gets got getting go goes going went gone more most much many very can could should would " +
    "will wont not dont doesnt didnt isnt arent wasnt no yes any some all other else way ways find tell look looking lot lots kind sort thing " +
    "things now right say said says feel felt out up one two too ever own same each few let lets make made need needs maybe please hear " +
    "talk talking story stories advice tips through while being because since until again back off only well good bad best worst next last today use using used werent wouldnt couldnt shouldnt havent hasnt hadnt youve theyre youll ill thats theres whos hows wasnt youd theyd theyve theyll wed weve hed").split(" "));
  // stems: plurals and the common endings, so "interviews", "interviewing" and "interview" are one word
  const IRREG = { running: "running", runner: "running", runners: "running", women: "woman", men: "man", children: "child", people: "person", feet: "foot", lives: "life", wives: "wife" };
  const stem = (w) => {
    w = w.toLowerCase().replace(/['’]s$/, "").replace(/['’]/g, "");
    if (IRREG[w]) return IRREG[w];
    if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
    if (w.length > 4 && w.endsWith("sses")) return w.slice(0, -2);
    if (w.length > 2 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
    if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3).replace(/(.)\1$/, "$1");
    else if (w.length > 5 && w.endsWith("ed")) w = w.slice(0, -2).replace(/(.)\1$/, "$1");
    return w.length > 3 ? w.replace(/e$/, "") : w; // change, changed, changing: one word
  };
  const words = (t) => (t.toLowerCase().match(/[a-z][a-z'’]+/g) || []).map((w) => w.replace(/['’]s$/, "").replace(/['’]/g, ""));
  const tokens = (t) => words(t).map(stem);
  // a few words that mean the same thing here; each group is searched as one
  const SAME = [
    ["woman", "female", "gender", "sexism"], ["tech", "technology", "software", "engineer", "engineering", "developer", "coding", "programmer"],
    ["friend", "friendship"], ["parent", "mom", "dad", "mother", "father"], ["money", "salary", "pay", "paid", "income", "paycheck"],
    ["college", "university", "undergrad", "campus"], ["layoff", "laid", "fired"], ["intern", "internship"],
    ["anxiety", "anxious", "scared", "worried", "afraid", "nervous", "fear"], ["ai", "chatgpt", "llm", "automation"],
    ["mentor", "advisor", "adviser", "mentorship"], ["burnout", "burn", "exhausted", "exhaustion"], ["quit", "leave", "left", "leaving"],
    ["boss", "manager"], ["pm", "product"], ["pottery", "ceramic", "clay", "wheel", "potter"], ["hobby", "hobbie", "craft"], ["startup", "founder"],
    ["dating", "date", "relationship", "partner"], ["visa", "opt", "immigration", "international"], ["phd", "doctorate", "grad"],
  ].map((g) => g.map(stem));
  const sameAs = (s) => SAME.find((g) => g.includes(s)) || [s];

  // each piece, read once: its words by field, and how often each word comes up in its body
  function index(lib) {
    const docs = lib.map((v) => {
      const head = (t) => new Set(tokens(t || ""));
      const body = new Map(); tokens(v.segs.map((s) => s.text).join(" ")).forEach((w) => body.set(w, (body.get(w) || 0) + 1));
      return { v, title: head(v.title), gist: head(v.gist), tags: head([...(v.tags || []), ...(v.on || [])].join(" ")), role: head(`${v.role || ""} ${v.who || ""}`), body };
    });
    const df = new Map();
    docs.forEach((d) => new Set([...d.title, ...d.gist, ...d.tags, ...d.role, ...d.body.keys()]).forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
    return { docs, df, n: docs.length };
  }
  // how much a piece is about one word: where it shows up, and how often it's said
  const about = (d, w) => (d.title.has(w) ? 3 : 0) + (d.gist.has(w) ? 2 : 0) + (d.tags.has(w) ? 2.5 : 0) + (d.role.has(w) ? 1.5 : 0) + Math.min(1.5, (d.body.get(w) || 0) / 3);
  // the parts of a question: known phrases first (they hold together), then the words left over
  function partsOf(text, spansIn) {
    const t = text.toLowerCase(), parts = [], used = [];
    (spansIn ? spansIn(text) : []).forEach((s) => {
      const groups = [...new Set(tokens(t.slice(s.a, s.b)).filter((w) => !STOP.has(w)))].map(sameAs);
      parts.push({ concept: s.key, groups, terms: groups.flat() }); used.push([s.a, s.b]);
    });
    const re = /[a-z][a-z'’]+/g; let m;
    while ((m = re.exec(t))) {
      if (used.some(([a, b]) => m.index >= a && m.index < b)) continue;
      const w = stem(m[0]); if (STOP.has(w) || STOP.has(m[0]) || w.length < 2) continue;
      if (!parts.some((p) => !p.concept && p.terms.includes(w))) parts.push({ terms: sameAs(w) });
    }
    return parts;
  }
  function search(idx, text, { context = "", spansIn, conceptsIn, weight = () => 0, must = "" } = {}) {
    // a phrase with no words of its own ("what is it like") only says how it's asked: it adds, but isn't needed
    const all = partsOf(text, spansIn), parts = all.filter((p) => p.terms.length), how = all.filter((p) => !p.terms.length);
    if (!parts.length) return [];
    const idf = (w) => Math.log(1 + idx.n / (1 + (idx.df.get(w) || 0)));
    // what the question is about counts double when it's a known phrase
    parts.forEach((p) => { p.idf = Math.max(...p.terms.map(idf), p.concept ? Math.log(1 + idx.n / 4) : 0) * (p.concept ? 2 : 1); });
    const mass = parts.reduce((n, p) => n + p.idf, 0);
    const near = context && conceptsIn ? conceptsIn(context) : [];
    // how much a piece is about one part: a known phrase is there when it's tagged with it, if it's specific enough to
    // trust the tag, or when all of its words are; a word when it (or one meaning the same) is
    const partIn = (d, p) => {
      const of = (g) => Math.max(0, ...g.map((w) => about(d, w))), tagged = p.concept && (d.v.on || []).includes(p.concept);
      return !p.concept ? of(p.terms) : tagged && weight(p.concept) >= 3 ? 3 : p.groups.length && p.groups.every((g) => of(g) >= 1) ? Math.min(...p.groups.map(of)) + (tagged ? 1 : 0) : 0;
    };
    // a follow-up narrows: what it adds has to be there too
    const musts = must ? partsOf(must, spansIn).filter((p) => p.terms.length || p.concept) : [];
    const scored = idx.docs.map((d) => {
      let got = 0, hit = 0, s = 0, strong = 0;
      if (musts.some((p) => partIn(d, p) < 1)) return { v: d.v, s: 0, fits: false };
      musts.forEach((p) => { s += partIn(d, p) * 2; });
      parts.forEach((p) => {
        const a = partIn(d, p);
        if (a >= 1) { got += p.idf; hit++; s += a * p.idf; if (p.concept && weight(p.concept) >= 4) strong++; }
      });
      // a specific phrase found (a forward deployed engineer, being laid off) carries a question on its own a little further
      // two plain words ("run clubs", "women in tech") are one idea: both have to be there
      const sure = strong > 0 && strong === parts.filter((p) => p.concept && weight(p.concept) >= 4).length; // every specific phrase asked about is there
      const fits = got >= mass * (sure ? 0.4 : 0.6) && (parts.length < 3 || hit >= 2 || sure) && (parts.length > 2 || parts.some((p) => p.concept) || hit === parts.length);
      s += how.filter((p) => (d.v.on || []).includes(p.concept)).length;
      // what the conversation (or the topic it came from) is about breaks ties among the ones that fit
      s += near.filter((k) => (d.v.on || []).includes(k)).length * 0.6;
      return { v: d.v, s, fits };
    }).filter((r) => r.fits).sort((p, q) => q.s - p.s || q.v.hot - p.v.hot);
    const top = scored[0]?.s || 0;
    return scored.filter((r) => r.s >= top * 0.4).slice(0, 7).map((r) => r.v);
  }
  window.SEARCH = { index, search, partsOf, tokens };
})();

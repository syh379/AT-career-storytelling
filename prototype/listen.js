// Prototype 2. One page: say what you want to hear, watch it written down as you talk (with the things it recognizes
// picked out), then listen to the people it finds. Frontend only: speech comes in through the browser's speech
// recognition where there is one (typing works everywhere), matching is a keyword score over the seed stories and
// voices.js, and listening is the browser's speech synthesis reading the text (a timer keeps the place where there is none).
(() => {
  const app = document.getElementById("app");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

  // What it listens for: [key, the words shown when it hears it, how it's said, how much it narrows a search]
  const CONCEPTS = [
    ["econometrics", "Econometrics", /\beconometrics\b/, 6],
    ["fde", "Forward deployed engineer", /\bforward[- ]deploy(ed)? engineers?\b/, 6],
    ["layoff", "Laid off", /\b(laid off|lay-?offs?|lost my job|let go)\b/, 6],
    ["note", "Note to a younger self", /\b(note|letter) to (a |my )?younger self\b/, 6],
    ["alt", "Other paths", /\b(what else is out there|what else|other (paths|options|careers|jobs))\b/, 5],
    ["ai", "AI", /\b(a\.?i\.?|artificial intelligence)\b/, 5],
    ["time", "The next two months", /\bnext (two|2|few|couple of|three|3) months\b/, 3],
    ["day", "Day to day", /\b(all day|day[- ]to[- ]day|typical day|what is it like|what's it like)\b/, 3],
    ["startup", "Startups", /\b((big|large|small|early) )?start-?ups?\b/, 4],
    ["swe", "Software engineering", /\b(software engineer(ing|s)?|swe|backend)\b/, 4],
    ["intern", "Internships", /\bintern(ship)?s?\b/, 4],
    ["ds", "Data science", /\bdata scien(ce|tists?)\b/, 4],
    ["econ", "Economics", /\b(econ(omics)?( major)?|economists?)\b/, 4],
    ["classes", "Classes", /\b(register(ing)? for classes|classes|class|courses?)\b/, 3],
    ["major", "Majors", /\bmajor(s|ing)?\b/, 2],
    ["freshman", "Freshman", /\b(freshman|first[- ]year)\b/, 2],
    ["junior", "Junior", /\bjunior\b/, 2],
    ["recruiting", "Recruiting", /\b(recruiting|applying|applications?|interviews?|job hunt|offers?|resumes?)\b/, 2],
    ["phd", "Grad school", /\b(ph\.?d|grad(uate)? school|advisors?)\b/, 4],
    ["product", "Product", /\bproduct( manage(rs?|ment))?\b/, 3],
    ["consulting", "Consulting", /\bconsult(ing|ants?)\b/, 4],
    ["mentors", "Mentors", /\bmentor(s|ing|ship)?\b/, 3],
    ["family", "Family", /\b(parents|family|mom|dad)\b/, 3],
    ["switch", "Changing direction", /\b(career (switch|change)|switch(ing)? (careers|majors)|chang(e|ing) (careers|majors))\b/, 3],
    ["future", "The future", /\b(the future|scared|worried|afraid)\b/, 2],
    ["values", "What matters", /\b(what matters|worth it|support)\b/, 1],
    ["pottery", "Pottery", /\b(pottery|ceramics?|ceramicists?|clay|the wheel|glazes?|potters?)\b/, 6],
    ["hobby", "Free time", /\b(free time|hobby|hobbies|for fun|weekends?)\b/, 3],
    ["better", "Getting better", /\b(get(ting)? better|improv(e|ing)|practi(c|s)e)\b/, 2],
    ["industries", "Industries", /\b(industr(y|ies)|healthcare|fintech|retail|hospitals?)\b/, 3],
  ];
  const conceptsIn = (text) => { const t = text.toLowerCase(); return CONCEPTS.filter(([, , re]) => re.test(t)).map(([k]) => k); };
  // where the recognized phrases are in what was said, longest first, never overlapping
  function spansIn(text) {
    const t = text.toLowerCase(), out = [];
    CONCEPTS.forEach(([key, label, re]) => { const g = new RegExp(re.source, "g"); let m; while ((m = g.exec(t))) { out.push({ a: m.index, b: m.index + m[0].length, key, label }); if (!m[0].length) g.lastIndex++; } });
    out.sort((p, q) => q.b - q.a - (p.b - p.a));
    const kept = [];
    out.forEach((s) => { if (!kept.some((k) => s.a < k.b && k.a < s.b)) kept.push(s); });
    return kept.sort((p, q) => p.a - q.a);
  }

  // Everything there is to listen to: the short voices, then the seed stories read aloud
  const wordsOf = (segs) => segs.reduce((n, s) => n + s.text.split(/\s+/).length, 0);
  const sentences = (p) => p.match(/[^.!?]+[.!?]+["')\]]*|\S[^.!?]*$/g)?.map((s) => s.trim()).filter(Boolean) || [p];
  const LIB = [
    ...window.VOICES.map((v) => { const segs = v.turns ? v.turns.map(([who, text]) => ({ who, text })) : v.text.flatMap((p) => sentences(p).map((text) => ({ text })));
      return { ...v, on: v.on || [], segs, people: v.turns ? [...new Set(v.turns.map((t) => t[0]))] : [v.who], hot: 40 }; }),
    ...window.SEED.stories.map((s) => { const paras = s.chapters.flatMap((c) => c.paragraphs).slice(0, 12), body = paras.join(" ").toLowerCase(), head = `${s.title} ${s.dek || ""} ${(s.tags || []).join(" ")} ${s.author_description || ""}`.toLowerCase();
      const on = CONCEPTS.filter(([, , re]) => re.test(head) || (body.match(new RegExp(re.source, "g")) || []).length >= 3).map(([k]) => k);
      return { id: s.id, aff: s.author_affiliation || "", who: s.author_name || s.author_description, role: s.author_name ? s.author_description : "", kind: "story", title: s.title, gist: s.dek || "", on,
        segs: paras.flatMap((p) => sentences(p).map((text) => ({ text }))), people: [s.author_name || s.author_description], hot: window.SEED.highlights.filter((h) => h.story_id === s.id).length }; }),
  ];
  LIB.forEach((v) => { v.secs = Math.max(30, Math.round(wordsOf(v.segs) / 2.6)); });
  const mins = (secs) => Math.max(1, Math.round(secs / 60));
  const clock = (secs) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  // Every piece is heard as recordings of at most 90 seconds. A longer one is a fuller story told in parts that lead into
  // each other: split where a chapter or paragraph starts when it can, mid-paragraph only when it must
  const CAP = 90, WPS = 2.6;
  LIB.forEach((v) => {
    const seed = v.kind === "story" && window.SEED.stories.find((s) => s.id === v.id);
    // where each paragraph (or turn) starts in segs, and the chapter title there, if any
    const starts = new Map();
    if (seed) { let k = 0, n = 0; seed.chapters.forEach((c) => c.paragraphs.forEach((p, j) => { if (n++ >= 12) return; starts.set(k, j === 0 ? c.title || "" : ""); k += sentences(p).length; })); }
    else if (v.turns) v.segs.forEach((x, k) => starts.set(k, ""));
    else { let k = 0; (v.text || []).forEach((p) => { starts.set(k, ""); k += sentences(p).length; }); }
    const words = v.segs.map((x) => x.text.split(/\s+/).length), total = words.reduce((a, b) => a + b, 0), cap = CAP * WPS;
    const n = Math.max(1, Math.ceil(total / cap)), target = total / n;
    const clips = []; let a = 0, w = 0, label = starts.get(0) || "";
    v.segs.forEach((x, k) => {
      if (n > 1 && k > a && (w + words[k] > cap || (starts.has(k) && w >= target * 0.8))) { clips.push({ a, b: k, w, label }); a = k; w = 0; label = starts.get(k) || ""; }
      w += words[k];
    });
    clips.push({ a, b: v.segs.length, w, label });
    // no stub at the end: a short last part joins the one before when they fit in 90 seconds together
    for (let j = clips.length - 1; j > 0; j--) { const x = clips[j], y = clips[j - 1]; if (x.w < cap * 0.35 && x.w + y.w <= cap) { y.b = x.b; y.w += x.w; clips.splice(j, 1); } }
    v.clips = clips.map((c) => ({ ...c, secs: Math.min(CAP, Math.max(8, Math.round(c.w / WPS))), label: c.label || v.segs[c.a].text.replace(/^(.{0,48}\S*).*$/, "$1").replace(/[,;:.]$/, "") + (v.segs[c.a].text.length > 50 ? "…" : "") }));
  });

  // what to listen to for a question: only what's about it (search.js), and nothing when nothing is
  const SEARCHED = window.SEARCH?.index(LIB), weightOf = new Map(CONCEPTS.map(([k, , , w]) => [k, w]));
  const match = (text, context, must) => SEARCHED ? window.SEARCH.search(SEARCHED, text, { context, must, spansIn, conceptsIn, weight: (k) => weightOf.get(k) || 0 }) : nearby(text, context);
  // who's near a topic, loosely, for the faces on its card
  function nearby(text, context) {
    const keys = conceptsIn(text), weight = new Map(CONCEPTS.map(([k, , , w]) => [k, w]));
    const also = context ? conceptsIn(context).filter((k) => !keys.includes(k)) : [];
    const words = text.toLowerCase().match(/[a-z]{4,}/g) || [];
    const score = (v) => keys.reduce((n, k) => n + (v.on.includes(k) ? weight.get(k) : 0), 0) + also.reduce((n, k) => n + (v.on.includes(k) ? weight.get(k) * 0.6 : 0), 0) + words.filter((w) => `${v.title} ${v.gist}`.toLowerCase().includes(w)).length * 0.5 + (v.kind === "story" ? 0 : 0.5);
    const ranked = LIB.map((v) => ({ v, s: score(v) })).sort((p, q) => q.s - p.s || q.v.hot - p.v.hot);
    const top = ranked[0]?.s || 0, cut = Math.max(3, top * 0.4);
    const hits = ranked.filter((r) => r.s >= cut).slice(0, 7).map((r) => r.v);
    return hits.length ? hits : [...LIB].sort((p, q) => q.hot - p.hot).slice(0, 5);
  }

  // What other people asked, shown one at a time under the mic; choosing one says it for you
  const ASKED = [
    "I'm a freshman thinking about econ, and everyone takes econometrics. Is it that important?",
    "I'm applying to software internships and I'm scared of what AI means for them. What do people really think?",
    "I study econ and data science but don't want to be a data scientist or an economist. What else is there?",
    "I just got laid off. How do people spend their next two months?",
    "Find me a note to a younger self.",
    "What does a forward deployed engineer do all day?",
    "What is it like to work at a big startup?",
  ];

  // Topics, sized by how many people ask about them; each opens onto the topics inside it, and those hold questions.
  // ★ in the taxonomy marks what's rising: it doubles a topic's count. Counts are made up but steady (from the name).
  const TAXONOMY = [["Job Search", false, [["Resumes", false], ["Cover letters", false], ["Applicant tracking systems", false], ["Behavioral interviews", false], ["Technical interviews", false], ["Case interviews", false], ["Networking", false], ["Cold outreach", false], ["Referrals", false], ["AI-assisted applications", true], ["Mass applying", true], ["Application strategy", true], ["Salary negotiation", false], ["Offer evaluation", false], ["Rejection", false], ["Ghosting", false], ["Job scams", false]]], ["Early Career", false, [["Internships", true], ["Freshman internships", true], ["Return offers", false], ["Apprenticeships", false], ["Fellowships", false], ["Rotational programs", false], ["Co-ops", false], ["Gap years", false], ["First 90 days", false], ["Entry-level skill inflation", true]]], ["Tech Careers", false, [["Software engineering", false], ["Data analysis", false], ["Data science", false], ["Data engineering", false], ["Databases", false], ["Machine learning", true], ["AI engineering", true], ["Cybersecurity", false], ["Product management", false], ["UX design", false], ["UI design", false], ["IT support", false], ["Cloud computing", false], ["DevOps", false], ["Game development", false], ["Quality assurance", false]]], ["Engineering Careers", false, [["Mechanical engineering", false], ["Civil engineering", false], ["Electrical engineering", false], ["Chemical engineering", false], ["Aerospace engineering", false], ["Biomedical engineering", false]]], ["Business Careers", false, [["Investment banking", false], ["Corporate finance", false], ["Accounting", false], ["Consulting", false], ["Marketing", false], ["Sales", false], ["Operations", false], ["Supply chain", false], ["Human resources", false], ["Recruiting", false], ["Project management", false], ["Real estate", false]]], ["Healthcare Careers", false, [["Nursing", false], ["Pre-med", false], ["Physician assistant", false], ["Physical therapy", false], ["Radiology technology", false], ["Pharmacy", false], ["Dental hygiene", false], ["Medical assisting", false], ["Emergency medical services", false], ["Mental health counseling", false], ["Public health", false]]], ["Skilled Trades", true, [["Electrical", false], ["Plumbing", false], ["HVAC", false], ["Welding", false], ["Carpentry", false], ["Construction", false], ["Automotive repair", false], ["Trucking", false], ["Lineworking", false], ["Elevator mechanics", false], ["Trade business ownership", true]]], ["Science Careers", false, [["Lab research", false], ["PhD programs", false], ["Biotech", false], ["Environmental science", false], ["Data-driven research", false]]], ["Climate Careers", false, [["Solar installation", false], ["Wind energy", false], ["Energy efficiency", false], ["Sustainability consulting", false], ["Climate tech", false]]], ["Law Careers", false, [["Law school", false], ["LSAT", false], ["Paralegal work", false], ["Corporate law", false], ["Public interest law", false]]], ["Public Service Careers", false, [["Federal government", false], ["State government", false], ["Local government", false], ["Policy", false], ["Nonprofits", false], ["Teaching", false], ["Military", false], ["Law enforcement", false], ["Firefighting", false], ["Foreign service", false]]], ["Creative Careers", false, [["Acting", false], ["Music performance", false], ["Music production", false], ["Ceramics", false], ["Woodworking", false], ["Graphic design", false], ["Illustration", false], ["Animation", false], ["Writing", false], ["Filmmaking", false], ["Video editing", false], ["Photography", false], ["Fashion design", false], ["Architecture", false], ["Interior design", false]]], ["Media Careers", false, [["Journalism", false], ["Public relations", false], ["Podcasting", false], ["Broadcasting", false], ["Social media management", false]]], ["Hospitality Careers", false, [["Culinary arts", false], ["Restaurant management", false], ["Hotel management", false], ["Event planning", false], ["Travel industry", false]]], ["Fitness Careers", false, [["Personal training", false], ["Athletic coaching", false], ["Sports management", false], ["Yoga instruction", false]]], ["Entrepreneurship", true, [["Small business", false], ["Startups", false], ["Fundraising", false], ["Side hustles", true], ["Gig stacking", true], ["Freelancing", false], ["Solo consulting", false], ["Content creation", false], ["Creator economy", false], ["E-commerce", false], ["Dropshipping", false], ["Franchising", false]]], ["Personal Brand", false, [["LinkedIn profile", false], ["Portfolio", false], ["Personal website", false], ["Thought leadership", false], ["Online presence", false]]], ["Skill Building", false, [["AI literacy", true], ["Certifications", false], ["Bootcamps", false], ["Online courses", false], ["Microcredentials", false], ["Public speaking", false], ["Business writing", false], ["Critical thinking", false], ["Excel", false], ["Coding fundamentals", false], ["Foreign languages", false]]], ["Higher Education", false, [["College ROI", true], ["Choosing a major", false], ["Graduate school", false], ["MBA", false], ["Community college", false], ["Trade school", false], ["Scholarships", false], ["Study abroad", false]]], ["Leadership", false, [["First-time management", false], ["People management", false], ["Delegation", false], ["Giving feedback", false], ["Executive communication", false], ["Stakeholder management", false], ["Mentoring others", false], ["Cross-functional collaboration", false]]], ["Workplace Life", false, [["Office etiquette", false], ["Managing up", false], ["Remote work", false], ["Hybrid work", false], ["Return to office", false], ["Performance reviews", false], ["Promotions", false], ["Layoffs", true], ["Job security", true], ["Job hopping", true], ["Job hugging", true], ["Workplace slang", true], ["Coworker conflict", false], ["Generational differences", false]]], ["Wellbeing", false, [["Burnout", true], ["Boundaries", false], ["Work-life balance", false], ["Imposter syndrome", false], ["Career anxiety", true], ["AI anxiety", true], ["Quiet quitting", false], ["Loneliness at work", false]]], ["Identity at Work", false, [["First-generation professionals", false], ["Women in tech", false], ["Neurodiversity", false], ["Disability accommodations", false], ["LGBTQ+ professionals", false], ["Immigrant professionals", false], ["Code-switching", false]]], ["Working Abroad", false, [["Work visas", false], ["H-1B", false], ["OPT", false], ["Digital nomad visas", false], ["Teaching English abroad", false], ["International relocation", false]]], ["Personal Finance", false, [["Salary", false], ["Benefits", false], ["Retirement saving", false], ["Budgeting", false], ["Student loan repayment", false], ["Cost of living", false], ["Housing", true], ["Relocation", false], ["Delayed milestones", true]]], ["Career Direction", false, [["Choosing a career", false], ["Career switching", false], ["Finding purpose", false], ["Mentorship", false], ["Informational interviews", false], ["Career assessments", false], ["AI career coaching", true], ["Social media career advice", true], ["Parental involvement", true]]]];
  const ASKED_IN = {"Case interviews": ["What was the case interview really testing?","How do you prepare for a case interview?"],"Networking": ["What jobs never show up at the career fair?","How do you recruit when nobody in your family has done it before?"],"Cold outreach": ["How do you email a professor you've never met?"],"Resumes": ["What does an engineering manager look for in a new grad's resume?"],"Offer evaluation": ["Should I do a PhD or take the offer?","Was the offer everyone wanted worth it?","Should I take the first offer after a layoff?"],"AI-assisted applications": ["Is it okay to use AI tools during an internship?"],"Internships": ["I'm applying to software internships and I'm scared of what AI means for them. What do people really think?","What do managers look for in interns now?","Is it still worth applying to big tech?","What did your first internship actually look like day to day?"],"Freshman internships": ["What can a freshman realistically get for a first internship?"],"Software engineering": ["Is software engineering still a safe bet?","What does a forward deployed engineer do all day?"],"Data science": ["I study econ and data science but don't want to be a data scientist or an economist. What else is there?"],"Product management": ["What does a product manager do in a normal week?","How did people get into product out of school?","How do you go from support tickets to product manager?","What changed for PMs this year?","What does product look like in healthcare right now?"],"UX design": ["What does a UX researcher do all day?","How did you get hired without screenshots in your portfolio?"],"Consulting": ["What is consulting actually like for the first two years?","How did you leave consulting without a plan?"],"Sales": ["How did a philosophy major end up in startup sales?","What does a first sales hire at a startup actually do?"],"Operations": ["What does strategy and operations actually mean?"],"Nursing": ["How did a nurse become a UX researcher?"],"Lab research": ["How do you pick a lab?","What's it like to spend three years in a lab and then leave?"],"PhD programs": ["Should I do a PhD or take the offer?","Is a PhD worth it if I'm not sure I want to be a professor?","How do you ask your advisor to change topics?","How did you decide to leave academia?"],"Ceramics": ["What should I make next on the wheel?","How did you get better at pottery without a teacher?","Is a weekend pottery class worth it?"],"Startups": ["What is it like to work at a big startup?","What is it like to start a company with your best friend?","What did the first year of a startup really look like?"],"Side hustles": ["How do people make time for a hobby with a full-time job?"],"Choosing a major": ["I'm a freshman thinking about econ, and everyone takes econometrics. Is it that important?","Should I take statistics before econometrics?","Should I change my major after one year?","Did changing your major feel like wasting a year?"],"Graduate school": ["What was it like to step out of recruiting to apply to grad school?","How do you explain a PhD to family who wanted you working?"],"Mentoring others": ["What have you learned from mentoring students?","What would you tell someone one year behind you?"],"Layoffs": ["I just got laid off. How do people spend their next two months?","Should I rest first or start applying right away?","How do you tell people you were laid off?"],"Promotions": ["What would you tell yourself before turning down a promotion?"],"AI anxiety": ["I'm applying to software internships and I'm scared of what AI means for them. What do people really think?","Is software engineering still a safe bet?"],"Career anxiety": ["What do you wish you had known when you felt behind?"],"First-generation professionals": ["How do you recruit when nobody in your family has done it before?","How did you explain an internship to parents who wanted something else for you?"],"Work visas": ["What paperwork should international students sort out before a first internship?"],"OPT": ["What paperwork should international students sort out before a first internship?","How do you pick a major when your visa depends on it?"],"Budgeting": ["How do you budget after a layoff?","How many months should I plan for?"],"Career switching": ["What is it like to switch careers at thirty?","How did you know it was time to switch?"],"Finding purpose": ["What would you tell yourself at twenty-two?","Find me a note to a younger self."],"Mentorship": ["How did you find a mentor in college?","What did a mentor say that changed how you work?","What's the best advice an advisor ever gave you?"],"Parental involvement": ["How did you tell your parents you weren't taking the job?","How did you explain an internship to parents who wanted something else for you?"]};
  // where nobody's question has been written yet, a few in the shape people ask them
  const KEEP_CASE = /^(?:BookTok|DJ|[A-Z]{2,}|[A-Z]-|LinkedIn|Excel|E-commerce|H-1B|LGBTQ|UX |UI |IT |AI |MBA|OPT|LSAT|HVAC|PhD)/;
  const lc = (x) => (KEEP_CASE.test(x) ? x : x[0].toLowerCase() + x.slice(1));
  const AS_WORK = { Electrical: "electrical work", Construction: "construction work", Lineworking: "line work", Military: "the military", Teaching: "teaching", Writing: "writing for a living" };
  function askFor(cat, x) {
    const t = AS_WORK[x] || lc(x);
    if (/Careers$|Trades$/.test(cat)) return [`What is ${t} like day to day?`, `How did you get into ${t}?`, `What do you wish you'd known before going into ${t}?`];
    return [`What's actually worked for people with ${t}?`, `What do people wish they'd known about ${t}?`, `How are people thinking about ${t} right now?`];
  }
  // the third level: written-out angles where we have them, otherwise the category's kit with the name filled in
  function anglesFor(cat, x) {
    const t = AS_WORK[x] || lc(x), list = (window.ANGLES || {})[x] || ((window.ANGLE_KITS || {})[cat] || []).map(([a, q, hot]) => [a, q.replace(/\{x\}/g, t), hot]);
    return list.map(([a, q, hot]) => ({ name: a, hot: !!hot || /AI|freez/i.test(a), n: Math.max(2, Math.round(countOf(a + x, false) * 0.6)) * (hot || /AI|freez/i.test(a) ? 2 : 1), qs: [q] })).sort((p, q) => q.n - p.n);
  }
  const countOf = (name, hot) => { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (4 + (h % 11)) * (hot ? 2 : 1); };
  // popular tiles stay deep pine; past the middle they turn to light sage pastels (no muddy greys in between)
  const liftOf = (i, n) => { const f = i / Math.max(1, n - 1); return Math.round(f <= 0.5 ? f * 30 : 78 + (f - 0.5) * 30); };
  const TINTS = ["#a4c795", "#e9b27f", "#8b9be0", "#f0cb7c", "#7fb27f"]; // the orb's sage, amande, periwinkle, honey, fern
  const topicsOf = (tax) => tax.map(([name, hot, subs]) => {
    const kids = subs.map(([x, star]) => ({ name: x, hot: star, n: countOf(x, star), qs: [...(ASKED_IN[x] || []), ...askFor(name, x)], subs: anglesFor(name, x) })).sort((p, q) => q.n - p.n);
    return { name, hot, subs: kids, n: Math.min(99, Math.round(kids.reduce((m, k) => m + k.n, 0) * (hot ? 1.3 : 1) / 2.2)) };
  }).sort((p, q) => q.n - p.n);
  // two sides to Explore: work, where it opens, and life; the topics shown are the side chosen
  const SIDES = { work: topicsOf(TAXONOMY), life: topicsOf(window.LIFE_TAXONOMY || []) }, ALL_TOPICS = [...SIDES.work, ...SIDES.life];
  let side = "work", TOPICS = SIDES.work;
  const qsOf = (t) => t.subs.flatMap((x) => x.qs);
  let open = -1, mid = -1, sub = -1; // the topic opened, the sub-topic opened inside it, and the angle chosen in that

  // A small bird perches on the mic: it is the context you're asking with. Each context picks one of eight birds (from
  // characters/birds, drawn as vectors and sorted here into the parts that move: feet, sound marks, tail, body, wing, eyes and
  // a drawn pair of shut eyes; their gradients sit in the shared defs). Each bird keeps its own colours, and the page takes its tint from them. With no context it sleeps
  // [what it's called, how it looks, its colours: body, belly, wing]
  const KINDS = {
    bird: ["Bird", `<svg class="b" data-k="bird" viewBox="-5 0 56 52" width="62" height="58" aria-hidden="true"><g class="b-note"><g transform="translate(-4.23 -0.63) scale(0.1378)"><g fill="none" stroke="#739d84" stroke-width="10.8" stroke-linecap="round" stroke-linejoin="round"><path d="M41 96L63.5 114"/><path d="M70 75.5L81.5 98"/></g></g></g><g class="b-legs"><g transform="translate(-4.23 -0.63) scale(0.1378)"><g><path fill="#e67941" d="M180.5 309L168.9 348.9L181.3 352.9L197.7 311ZM168.6 345.7C159.8 345.2 151.3 348.5 145.4 353.2C140.3 357.4 139.8 363.3 144.2 364.3C148.3 365.1 151.7 361.6 155.7 359.9C153 364.1 152.4 368.7 156.8 369.3C163.2 370.2 166.6 361.6 174.7 360.6C180.2 359.9 180.5 364.6 185.9 364.6C190.7 364.5 192.4 359.1 189.6 354.9C187.6 351.9 184.9 350.5 181.5 349.4Z"/><path fill="#e67941" d="M227.8 310L224.9 353L238.7 356L245.7 307ZM224 350C215.9 350.2 208.5 353.9 202.9 359.1C198 363.9 198 370.4 202.3 371.2C206.2 371.7 208.5 368 212.2 365.6C210.5 370.2 210.8 374.8 215.8 375.3C222.5 375.5 225 364.2 233.2 363.5C238.1 363.2 238.1 368.3 243.4 368.1C248.7 367.6 250.3 362.2 247.7 358C245.1 354.6 241.8 352.6 237.5 351.5Z"/><path fill="#cf6238" d="M180.5 309L197.7 311L189.1 333Q181.3 334.2 173.5 333ZM227.8 310L245.7 307L242 333Q234.1 334.2 226.2 333Z"/></g></g></g><g class="b-body"><g class="b-head"><g class="b-tail"><g transform="translate(-4.23 -0.63) scale(0.1378)"><g><path fill="#adc8ae" d="M304 213C309.1 210.1 314.4 207.7 320 206C325.5 204.3 331.2 203.2 337 203.5C342.2 203.8 347.5 205.5 350 210C353.7 216.4 349.8 223.9 345 230C339.9 236.5 334.2 242.5 328 248L300 240L304 213Z"/></g></g></g><g class="b-wing2"></g><g transform="translate(-4.23 -0.63) scale(0.1378)"><g><path fill="url(#bird-crest)" d="M191 83C189.6 75.4 189.9 67.5 192 60C194.3 51.9 198.5 44.4 205 39C210.9 34.1 218.3 31.3 226 31.5C233 31.7 239.7 34.5 245 39C249.9 43.1 253.5 48.7 254 55C254.4 59.7 253 64.3 250 68C247.3 71.4 243.3 73.7 239 74C234.7 74.3 230.5 72.5 228 69C226.2 66.4 225.6 63.2 226 60C226.3 57.9 226.9 55.8 228 54C223.8 54 219.7 55.8 217 59C214.4 62 213.2 66 213 70C212.7 75.3 214.1 80.5 217 85L200 95L191 83Z"/></g><g><path fill="url(#bird-body)" d="M305 215C304.2 203.2 302.5 191.5 300 180C296.8 165.4 292.1 151.1 285 138C278.6 126.2 270.3 115.6 260 107C251.6 99.9 242.1 94.4 232 90C220.3 84.9 207.8 81.4 195 81C183.1 80.6 171.2 82.9 160 87C147.1 91.8 135.3 98.9 125 108C114.7 117 106.2 127.8 100 140C93.7 152.5 90.1 166.2 88 180C86.2 191.6 85.5 203.3 86 215C86.6 228.7 88.8 242.3 94 255C98.9 266.9 106.3 277.5 115 287C125 298 136.7 307.4 150 314C162.5 320.1 176.1 323.5 190 325C198.3 325.9 206.7 326 215 325.5C225.2 324.8 235.3 323.1 245 320C255.6 316.6 265.5 311.7 275 306C285.7 299.6 295.7 292.2 305 284L300 250L305 215Z"/><path fill="#7fae95" d="M200 258C204.5 268.1 211.4 277.1 220 284C227.5 290 236.1 294.4 245 298C256.3 302.6 268 305.9 280 308L320 280L200 258Z" clip-path="url(#bird-clip)" fill-opacity=".3"/></g></g><g class="b-wing"><g transform="translate(-4.23 -0.63) scale(0.1378)"><g><path fill="#82a88c" d="M341 259C341.5 260.6 341.5 262.4 341 264C340.2 266.5 338.2 268.4 336 270C332.6 272.5 328.8 274.3 325 276C316.9 279.6 308.5 282.6 300 285C291.8 287.3 283.5 289.2 275 289.5C264.8 289.9 254.7 288 245 285C236.3 282.3 227.8 278.8 220 274C214.5 270.6 209.4 266.7 205 262C200.7 257.5 197.1 252.4 194 247C189.3 238.7 185.8 229.6 185.5 220C185.2 211.5 187.4 203.1 192 196C195.7 190.1 200.9 185.4 207 182C214 178.1 222 176.2 230 176C240.4 175.7 250.8 178.1 260 183C269.5 188 277.5 195.3 285 203C293.6 211.8 301.6 221 310 230C315.8 236.2 321.7 242.3 328 248C332.2 251.8 336.5 255.5 341 259Z"/><path fill="#5e8d72" d="M195 249C202.4 255.7 210.8 261.1 220 265C228 268.4 236.4 270.7 245 272C253.3 273.3 261.7 273.7 270 273C276.8 272.4 283.5 271.1 290 269C286.7 267.9 283.7 266.2 281 264C277.6 261.3 274.9 257.9 273 254C279.9 257.6 287.3 260.3 295 262C302.5 263.7 310.3 264.3 318 264C325.8 263.7 333.5 262.3 341 260C341.4 261.3 341.4 262.7 341 264C340.2 266.6 338.2 268.4 336 270C332.6 272.4 328.8 274.3 325 276C316.9 279.6 308.5 282.6 300 285C291.8 287.3 283.5 289.2 275 289.5C264.8 289.9 254.7 288 245 285C236.3 282.3 227.8 278.8 220 274C214.5 270.6 209.5 266.6 205 262C201.2 258.1 197.8 253.7 195 249Z"/></g></g></g><g class="b-eye"><g transform="translate(-4.23 -0.63) scale(0.1378)"><g><ellipse cx="152.7" cy="148.5" rx="15.7" ry="17.7" fill="#151a1a"/><circle cx="147" cy="140.5" r="4.8" fill="#fff"/></g></g></g><g transform="translate(-4.23 -0.63) scale(0.1378)"><g><path fill="#ef8a4a" d="M69 156.7Q83.1 148.7 99 143.3Q104 141 105 146.4Q107.3 156.4 108.6 167Q109 169 107.9 170.7Q104.4 177.1 100.2 182.6Q98 186 94.9 183.5Q79 174.9 68.3 162.4Q64 159 69 156.7Z"/><path fill="#e2733f" d="M66.3 159.3Q87.5 166.1 108.6 168.9Q108.5 169.8 107.9 170.7Q104.4 177.1 100.2 182.6Q98 186 94.9 183.5Q79 174.9 68.3 162.4Q66.2 160.7 66.3 159.3Z"/></g></g><g class="b-shut"><g transform="translate(-4.23 -0.63) scale(0.1378)"><path d="M139 146Q152.7 160 166 146" fill="none" stroke="#151a1a" stroke-width="5" stroke-linecap="round"/></g></g></g></g></svg>`, ["#c5d9c1", "#c5d9c1", "#8db296"]],
    peng: ["Penguin", `<svg class="b" data-k="peng" viewBox="-5 0 56 52" width="62" height="58" aria-hidden="true"><g class="b-note"><g transform="translate(0.12 -0.64) scale(0.1411)"><g fill="none" stroke="#f7b662" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><path d="M38 53L58.5 70.5"/><path d="M71 29L80 53.5"/></g></g></g><g class="b-legs"><g transform="translate(0.12 -0.64) scale(0.1411)"><g><path fill="#dc6d40" d="M112 325L135 325L138 345L118 345L112 325Z"/><path fill="#e07a44" d="M121.4 336.2C112.6 335.7 104.2 338.9 98.4 343.4C93.3 347.4 92.8 353 97.2 354C101.2 354.8 104.6 351.4 108.6 349.8C105.9 353.9 105.2 358.2 109.6 358.8C116 359.6 119.3 351.4 127.4 350.5C132.8 349.8 133.1 354.3 138.5 354.3C143.2 354.2 144.8 349 142.2 345C140.1 342.1 137.5 340.8 134.1 339.7Z"/><path fill="#d2653b" d="M188 325L215 320L218 348L199 347L188 325Z"/><path fill="#e57a43" d="M204 343C196.4 343.2 189.5 346.8 184.2 351.7C179.6 356.3 179.6 362.6 183.6 363.4C187.3 363.9 189.5 360.3 192.9 358C191.3 362.4 191.6 366.8 196.3 367.3C202.6 367.5 204.9 356.6 212.7 356C217.3 355.7 217.3 360.6 222.2 360.4C227.2 359.9 228.7 354.7 226.3 350.7C223.8 347.4 220.7 345.5 216.7 344.5Z"/></g></g></g><g class="b-body"><g class="b-head"><g class="b-fin"><g transform="translate(0.12 -0.64) scale(0.1411)"><g><path fill="#354050" d="M55 151C51.4 148 48 144.6 45 141C41.8 137.2 39 133 35 130C31.8 127.6 28 126 24 126.5C18.2 127.2 13.8 131.8 11 137C6.9 144.6 5.5 153.4 6 162C6.5 170.6 9 178.9 12 187C15.3 195.8 19.4 204.4 25 212C28.5 216.8 32.5 221.1 37 225L60 190L55 151Z"/></g></g></g><g transform="translate(0.12 -0.64) scale(0.1411)"><g><path fill="url(#peng-tail)" d="M283 257.5C288.4 259.7 294.3 260.2 300 259C304.1 258.1 308.6 256.5 312 259C313.9 260.4 314.8 262.7 315 265C315.6 272.2 310.3 278 305 283C297.1 290.5 289 297.9 280 304C270.7 310.3 260.5 315.2 250 319C239 323 227.6 325.8 216 327.5L250 280L283 257.5Z"/></g><g><path fill="#4b576f" d="M163 61C166 54.4 170.1 48.3 175 43C180.4 37.1 187.1 32.2 195 31C200.2 30.2 205.7 31.5 208 36C210 39.9 208.5 44.4 206 48C203.3 52 199.4 55.1 195 57C201 50.8 209.4 47.4 218 47.5C223.9 47.6 229.8 49.7 232 55C233.8 59.4 232.1 64.3 229 68C225 72.8 219.2 75.7 213 76L190 80L163 61Z"/></g><g><path fill="url(#peng-body)" d="M54 151C58.7 137.4 64.7 124.4 72 112C78.3 101.3 85.6 91.1 95 83C103.8 75.4 114.1 69.9 125 66C136.2 62 148.1 59.6 160 60C170.3 60.3 180.3 62.7 190 66C197.9 68.7 205.6 72 213 76C225 82.5 236 90.9 244 102C250.1 110.5 254.2 120.2 258 130C261.2 138.2 264.1 146.4 266 155C267.6 162.3 268.4 169.7 270 177C272.9 190 278.4 202.2 282 215C285.2 226.4 286.8 238.2 286 250C285.4 258.9 283.5 267.8 280 276C275.8 285.8 269.5 294.5 262 302C249.3 314.7 233.4 323.6 216 328L150 250L54 151Z"/><path fill="url(#peng-belly)" d="M113 128C108.1 125.5 102.5 124.3 97 124.5C89.1 124.8 81.7 127.9 75 132C67.3 136.7 60.4 142.7 55 150C52.2 153.7 49.9 157.8 48 162C44.8 169 42.6 176.5 41 184C38.4 195.8 37.1 207.9 37 220C36.9 232.8 38.3 245.7 42 258C45.8 270.7 51.9 282.5 60 293C70.7 306.9 84.5 318 100 326C111 331.7 122.8 335.8 135 338C144.9 339.8 155 340.4 165 340C176.9 339.5 188.7 337.7 200 334C205.8 332.1 211.5 329.7 217 327C224.6 323.3 232 319 238 313C243.2 307.9 247.1 301.7 250 295C253.2 287.7 255.1 279.9 255 272C255 266.9 254.1 261.9 253 257C250.2 244.2 245.9 231.7 240 220C234.2 208.4 226.9 197.6 221 186C216 176.1 212 165.6 205 157C198.9 149.5 190.9 143.7 182 140C173.5 136.4 164.3 134.7 155 135L113 128Z"/></g></g><g class="b-tail"><g transform="translate(0.12 -0.64) scale(0.1411)"><g><path fill="url(#peng-wing)" d="M221 186C228.9 183.9 236.9 182.2 245 181C253.4 179.8 261.8 179.1 270 177C277.3 175.1 284.5 172.2 290 167C297 160.5 302.3 150.5 312 151C317.8 151.3 322.4 155.7 325 161C327.9 166.9 328.5 173.5 328 180C327.3 187.9 324.9 195.6 322 203C318.2 212.6 313.4 221.9 307 230C300.8 237.8 293.3 244.5 285 250C276 256 265.8 260.7 255 260C247.7 259.5 240.8 256.5 235 252C227.1 245.9 221.6 237.3 218 228C215.5 221.6 213.9 214.9 214 208C214.1 200.1 216.6 192.5 221 186Z"/></g></g></g><g class="b-eye"><g transform="translate(0.12 -0.64) scale(0.1411)"><g fill="none" stroke="#1b2126" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"><path d="M91.5 107C92.3 104 94.3 101.5 97 100C99.4 98.7 102.3 98.3 105 99C107.3 99.6 109.4 100.8 111 102.5C112.7 104.3 114 106.6 114.5 109"/><path d="M169.5 118C171.1 114.9 173.7 112.4 177 111C179.8 109.8 183 109.5 186 110C189.8 110.6 193.3 112.3 196 115C198.8 117.8 200.6 121.5 201 125.5"/></g></g></g><g transform="translate(0.12 -0.64) scale(0.1411)"><g><path fill="#f89d4f" d="M111 124C113.3 120.7 116.4 117.9 120 116C124.3 113.7 129.2 112.7 134 113.5C138.6 114.3 142.7 116.7 146 120C149.7 123.8 152.2 128.7 153 134C150.2 136.6 147.2 138.9 144 141C140.1 143.5 135.6 145.7 131 145C127 144.4 123.8 141.9 121 139C116.8 134.7 113.4 129.6 111 124Z"/><path fill="#ed7b41" d="M111 124C115.5 126 120.2 127.7 125 129C133.8 131.4 142.9 132.6 152 132.5L153 134C150.2 136.6 147.2 138.9 144 141C140.1 143.5 135.6 145.7 131 145C127 144.4 123.8 141.9 121 139C116.8 134.7 113.4 129.6 111 124Z"/></g></g><g class="b-shut"><g transform="translate(0.12 -0.64) scale(0.1411)"><path d="M91 102Q103 110 115 104M169 113Q185 124 201 119" fill="none" stroke="#151a1a" stroke-width="6.5" stroke-linecap="round"/></g></g></g></g></svg>`, ["#536076", "#f6e9db", "#313f53"]],
    chick: ["Chick", `<svg class="b" data-k="chick" viewBox="-5 0 56 52" width="62" height="58" aria-hidden="true"><g class="b-note"><g transform="translate(-5.74 -1.49) scale(0.1360)"><g fill="none" stroke="#f9b55f" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"><path d="M37.5 99L58 114.5"/><path d="M68.5 80.5L78 99.5"/></g></g></g><g class="b-legs"><g transform="translate(-5.74 -1.49) scale(0.1360)"><g><path fill="#e57941" d="M190 325L207 325L181.3 375L175 377L172.5 366L190 325Z"/><path fill="#e57941" d="M173 367C169.6 364.3 165.9 362 162 360C159.5 358.7 156.8 357.6 154 358C150.8 358.4 148.1 360.8 148 364C147.9 367.8 151.5 370.2 155 372C160.5 374.7 166.2 377.1 172 379C172.8 381.3 174.2 383.4 176 385C177.4 386.3 179.1 387.3 181 387C184 386.5 185.5 383.2 185 380C184.6 377.5 183.1 375.3 181 374L173 367Z"/><path fill="#df7945" d="M232 322L247 320L260 339L249 346L232 322Z"/><path fill="#df7945" d="M259 339C261.9 337.6 265.3 337.8 268 339.5C269.9 340.7 271.3 342.8 271 345C270.7 347.5 268.4 349.1 266 350C264.4 350.6 262.7 350.9 261 351C259.1 352.6 257.7 354.7 257 357C255.7 361 256.4 365.5 254 369C252.8 370.7 251 371.8 249 372C246.6 372.2 244.4 371 243 369C241 366.1 241.2 362.4 242 359C243.2 353.8 245.6 349.1 249 345L259 339Z"/><path fill="#d0663b" d="M190 325L207 325L195 349L182.5 345L190 325Z"/><path fill="#d1663b" d="M232 322L247 320L256 333L243 339L232 322Z"/></g></g></g><g class="b-body"><g class="b-head"><g class="b-tail"><g transform="translate(-5.74 -1.49) scale(0.1360)"><g><path fill="#f8b962" d="M328 243C332.7 242.8 337.4 242.3 342 241.5C347.1 240.6 352 239.4 357 238C359.3 237.4 361.7 236.7 364 237.5C366 238.2 367.5 239.9 368 242C369 246 366.4 249.6 364 253C358.7 260.4 354 268.2 348 275C341.4 282.5 333.3 288.4 325 294C316.4 299.8 307.5 305.3 298 309.5C288.4 313.8 278.3 316.8 268 318.5L270 260L328 243Z"/><path fill="#f1a54e" d="M328 243C332.7 242.8 337.4 242.3 342 241.5C347.1 240.6 352 239.4 357 238C359.3 237.4 361.7 236.7 364 237.5C366 238.2 367.5 239.9 368 242C369 246 366.5 249.7 364 253C357.9 261.2 351.9 269.6 346 278C337.9 277.9 329.9 276.9 322 275C314.4 273.2 307 270.5 300 267L328 243Z"/></g></g></g><g class="b-wing2"></g><g transform="translate(-5.74 -1.49) scale(0.1360)"><g><path fill="#f3a952" d="M134 98C139.1 93 144.4 88.4 150 84C156.4 79 163.2 74.5 170 70C179.9 63.5 189.9 57.3 200 51C206 47.3 211.9 43.6 218 40C220.5 38.5 223.1 37.1 226 37.5C228.1 37.8 229.9 39.2 231 41C232.6 43.7 232.4 46.9 232 50C231.3 55.5 230.1 60.9 228 66C225.5 72.3 221.7 78.1 217 83C222.1 81.6 227.1 79.9 232 78C237.3 75.9 242.4 73.6 248 72.5C250 72.1 252.2 71.9 254 73C256 74.2 256.9 76.6 257 79C257.2 83.3 255.2 87.3 253 91C250.1 95.7 246.8 100 243 104C238.5 108.6 233.5 112.7 228 116L190 110L134 98Z"/></g><g><path fill="url(#chick-body)" d="M292 207C284.4 199.8 277.7 191.8 272 183C266.2 174.1 261.6 164.5 257 155C253.4 147.5 249.7 139.9 245 133C240.5 126.3 235 120.4 229 115C221.8 108.5 213.9 102.9 205 99C193.4 93.9 180.7 91.9 168 92C156.4 92.1 144.9 93.9 134 98C124.4 101.6 115.4 106.9 108 114C100.5 121.2 94.9 129.9 90 139C83.8 150.4 78.8 162.4 76 175C73.9 184.8 73.1 194.9 73.5 205C73.9 217.9 76.1 230.7 80 243C84.4 257 91 270.3 100 282C110.8 296 124.6 307.3 140 316C151 322.2 162.8 327 175 330C184.8 332.4 194.9 333.8 205 334C216.8 334.3 228.6 333.1 240 330C250.6 327.1 260.6 322.6 270 317C279.4 311.4 288.1 304.6 295 296C301.1 288.3 305.5 279.5 308 270L300 240L292 207Z"/><path fill="#f3a94f" d="M185 275C191.5 283.9 200.1 291.1 210 296C220.9 301.3 232.9 303.6 245 304C256.8 304.4 268.6 302.9 280 300C294.1 296.4 307.6 290.7 320 283L320 255L185 275Z" clip-path="url(#chick-clip)" fill-opacity=".18"/></g></g><g class="b-wing"><g transform="translate(-5.74 -1.49) scale(0.1360)"><g><path fill="#f2a851" d="M318 240C320.1 236.1 325.8 236.8 327 241C328.1 245 323.9 247.7 320 250C312.2 254.6 306.7 262 300 268C291.3 275.7 280.8 280.9 270 285C259.7 288.9 249 291.8 238 292.5C230.3 293 222.6 292.4 215 291C209.8 290.1 204.7 288.8 200 286.5C195.6 284.4 191.6 281.4 188 278C183.3 273.6 179.4 268.4 176 263C171.6 256 168 248.3 167.5 240C166.9 231.1 170 222.4 175 215C180 207.6 186.9 201.8 195 198C203.4 194.1 212.7 192.7 222 193C231.5 193.3 240.8 195.5 250 198C260 200.8 269.8 204 280 206C289.9 207.9 299.9 208.7 310 208.5C316.7 208.4 323.5 207.9 330 206C334.3 204.8 338.6 202.9 343 204C344.7 204.4 346.3 205.4 347 207C348 209.4 346.5 211.8 345 214C342.1 218.4 339.4 223 336 227C331.2 232.7 325 237.2 318 240Z"/><path fill="#e38c42" d="M174 262C180.1 267.6 187.2 272 195 275C204.6 278.7 214.8 280 225 280C233.4 280 241.8 279 250 277C257.3 275.2 264.3 272.5 271 269C269 267.9 267 266.9 265 266C261.7 264.5 258.4 263.2 255 262C261.5 263.5 268.3 264.2 275 264C283.6 263.7 292 262 300 259C309.6 255.4 318.4 250 326 243C323.5 246.5 320.9 249.8 318 253C312.6 259 306.5 264.3 300 269C290.7 275.6 280.6 280.9 270 285C259.7 289 249 291.8 238 292.5C230.3 293 222.6 292.4 215 291C209.8 290.1 204.7 288.8 200 286.5C195.6 284.3 191.6 281.3 188 278C182.7 273.2 178 267.9 174 262Z"/></g></g></g><g class="b-eye"><g transform="translate(-5.74 -1.49) scale(0.1360)"><g fill="none" stroke="#151a1a" stroke-width="7.2" stroke-linecap="round" stroke-linejoin="round"><path d="M133.5 156.5C133.8 152.4 135.8 148.6 139 146C142.6 143.1 147.4 142 152 142.5C156.5 143 160.8 144.8 164 148C167 150.9 169 154.8 169.5 159"/></g></g></g><g transform="translate(-5.74 -1.49) scale(0.1360)"><g><path fill="#f08b4b" d="M59.1 153.9Q74.1 146.2 90.9 141.1Q96 139 97.1 144.4Q99.9 155 101.6 166Q102 168 100.7 169.5Q96 175.7 90.6 181Q88 184 84.9 181.5Q68.9 172.2 58.2 159.5Q54 156 59.1 153.9Z"/><path fill="#de713f" d="M56.3 156.4Q79 164.1 101.6 167.9Q101.3 168.8 100.7 169.5Q96 175.7 90.6 181Q88 184 84.9 181.5Q68.9 172.2 58.2 159.5Q56.1 157.7 56.3 156.4Z"/></g></g><g class="b-shut"><g transform="translate(-5.74 -1.49) scale(0.1360)"><path d="M133 151Q152 163 170 152" fill="none" stroke="#151a1a" stroke-width="7" stroke-linecap="round"/></g></g></g></g></svg>`, ["#fed792", "#fed792", "#f5ab4f"]],
    prof: ["Professor", `<svg class="b" data-k="prof" viewBox="-5 0 56 52" width="62" height="58" aria-hidden="true"><g class="b-note"><g transform="translate(-2.14 -3.51) scale(0.1447)"><g fill="none" stroke="#5a958f" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><path d="M44 66.5L55.5 90"/><path d="M12.5 96L35 109.5"/></g></g></g><g class="b-legs"><g transform="translate(-2.14 -3.51) scale(0.1447)"><g><path fill="#e67941" d="M151.2 322L142.5 354.9L153.8 357.9L166.7 325ZM141.6 351.7C133.6 351.2 125.9 354.2 120.5 358.4C115.9 362.2 115.4 367.4 119.4 368.3C123.1 369.1 126.2 365.9 129.9 364.4C127.5 368.2 126.8 372.2 130.8 372.8C136.7 373.6 139.8 365.9 147.2 365C152.1 364.4 152.4 368.6 157.4 368.6C161.7 368.5 163.2 363.7 160.8 359.9C158.9 357.2 156.4 356 153.4 355Z"/><path fill="#e67941" d="M205.7 323L206.5 360L218.9 362L221.9 321ZM204.8 355.5C197.3 355.7 190.4 359.1 185.2 363.7C180.6 368 180.6 373.9 184.6 374.6C188.2 375.1 190.4 371.7 193.7 369.5C192.2 373.7 192.5 377.9 197.1 378.3C203.4 378.5 205.7 368.3 213.3 367.7C217.9 367.4 217.9 372 222.8 371.9C227.7 371.4 229.2 366.5 226.8 362.8C224.3 359.7 221.3 357.8 217.3 356.9Z"/><path fill="#cf6238" d="M151.2 322L166.7 325L159.2 344Q152.3 345.2 145.4 344ZM205.7 323L221.9 321L220.2 344Q213.2 345.2 206.2 344Z"/></g></g></g><g class="b-body"><g class="b-head"><g class="b-tail"><g transform="translate(-2.14 -3.51) scale(0.1447)"><g><path fill="#5c9495" d="M279 234C285.7 229.2 292.7 224.8 300 221C307 217.3 314.4 214.2 322 212C327.9 210.3 333.9 209.3 340 209C343.2 208.8 346.6 209 349 211C351 212.7 351.9 215.3 352 218C352.1 222.6 350 226.9 348 231C344.9 237.2 341.9 243.3 338 249C334.4 254.3 330 259 325 263C320.4 266.7 315.4 269.7 310 272L280 262L279 234Z"/></g></g></g><g class="b-wing2"></g><g transform="translate(-2.14 -3.51) scale(0.1447)"><g><path fill="#6fa3a2" d="M136 89C143.5 84.4 151.6 80.7 160 78C173.1 73.8 186.9 72.2 200 68C207 65.8 213.7 62.8 220 59C224.7 56.2 229.1 52.9 234 50.5C236.2 49.4 238.6 48.5 241 49C243.2 49.4 245 51 246 53C247.7 56.4 246.8 60.3 246 64C244.5 70.4 243.2 76.8 241 83C238.6 89.8 235.2 96.2 231 102C235.7 102 240.4 101.5 245 100.5C250.8 99.3 256.4 97.3 262 95.5C264.3 94.8 266.8 94.1 269 95C271.4 96 272.6 98.4 273 101C273.5 104.8 272.3 108.5 271 112C268.9 117.6 266.4 123.1 263 128C259.3 133.3 254.5 137.7 249 141L200 130L136 89Z"/></g><g><path fill="url(#prof-body)" d="M268 222C265.8 208 263.5 194 261 180C259.5 171.5 258 163.1 255 155C253.1 149.8 250.6 144.9 248 140C241.7 128.4 234.5 117.2 225 108C216.4 99.7 206.2 93.2 195 89C183.8 84.8 171.9 83.1 160 84C147.9 85 136.3 88.7 125 93C117.3 95.9 109.7 99.2 103 104C96.2 108.8 90.6 115.1 86 122C81 129.5 77.3 137.7 74 146C68.9 158.7 64.7 171.6 62 185C59.7 196.5 58.5 208.3 59 220C59.5 232.9 61.9 245.7 66 258C70.4 271.3 76.6 283.8 85 295C93.2 305.9 103.3 315.2 115 322C125.8 328.3 137.8 332.4 150 335C161.5 337.5 173.2 338.6 185 338.5C198.5 338.3 211.9 336.5 225 333C240.1 329 254.6 322.9 268 315L280 270L268 222Z"/><path fill="url(#prof-belly)" d="M65 256C67.8 250.7 71.9 246.2 77 243C83.9 238.7 91.9 237.1 100 237C110.4 236.9 120.7 239.4 130 244C139.7 248.8 148 255.8 155 264C162.2 272.6 167.9 282.3 175 291C180.7 298 187.4 304.1 195 309C202.7 313.9 211.2 317.4 220 320C229.8 322.8 239.8 324.5 250 325L225 345L100 345L50 300L65 256Z" clip-path="url(#prof-clip)"/></g></g><g class="b-wing"><g transform="translate(-2.14 -3.51) scale(0.1447)"><g><path fill="#558c8e" d="M326 288C326.9 289.1 327.2 290.6 327 292C326.5 295.4 323.1 297.4 320 299C315 301.6 310.1 304.2 305 306.5C298.6 309.3 291.9 311.5 285 313C278.4 314.5 271.7 315.4 265 315.5C254.8 315.7 244.7 314.1 235 311C224.1 307.5 213.9 302.2 205 295C195.9 287.6 188.3 278.5 183 268C178.6 259.3 175.9 249.8 176 240C176.1 231.2 178.5 222.6 183 215C186.7 208.8 191.8 203.6 198 200C204.7 196.2 212.3 194.6 220 195C228.9 195.5 237.2 198.7 245 203C253.6 207.7 261.4 213.8 268 221C276.2 229.9 282.5 240.4 290 250C296.1 257.8 303 264.9 310 272C315.3 277.4 320.6 282.7 326 288Z"/><path fill="#396368" d="M176 240C176.6 247.8 179 255.3 183 262C187.3 269.1 193.3 275 200 280C207.6 285.7 216 290.1 225 293C234.7 296.1 244.8 297.2 255 297C263.4 296.9 271.8 295.9 280 294C275.9 292.7 271.8 291 268 289C263.3 286.5 259 283.5 255 280C261.3 284.4 268 288.1 275 291C283 294.3 291.4 296.7 300 297C309.2 297.3 318.3 295.2 326.5 291C324.9 294.1 322.7 296.8 320 299C315.6 302.6 310.3 304.6 305 306.5C298.4 308.9 291.8 311.4 285 313C278.4 314.6 271.7 315.4 265 315.5C254.8 315.6 244.7 314.1 235 311C224.1 307.5 213.9 302.1 205 295C195.8 287.7 188.1 278.6 183 268C178.7 259.3 176.4 249.7 176 240Z"/></g></g></g><g class="b-eye"><g transform="translate(-2.14 -3.51) scale(0.1447)"><g><ellipse cx="141.5" cy="158" rx="15.3" ry="17.3" fill="#151a1a"/><circle cx="135.5" cy="150.5" r="4.4" fill="#fff"/></g></g></g><g transform="translate(-2.14 -3.51) scale(0.1447)"><g fill="none" stroke="#263c42" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="69" cy="157" rx="12.5" ry="35" transform="rotate(13 69 157)" stroke-width="6"/><path d="M50.5 153L57 152"/><path d="M105.6 154.5C100 151 96.5 147.5 91.5 144.9C89 143.6 86.5 143.4 83.8 143.8"/><path d="M180 160L204 162.3C206.2 162.3 208.3 163.1 210 164.5C211.8 166 213 168.2 213.3 170.5"/><path d="M105.2 160a37.3 37.3 0 1 0 74.6 0a37.3 37.3 0 1 0 -74.6 0Z"/></g><g><path fill="#f28f49" d="M53.9 160.6Q68.5 151.7 85.1 145.4Q90 143 91.3 148.3Q94.4 158.9 96.5 170.1Q97 172 95.7 173.5Q91 179.7 85.6 185Q83 188 79.8 185.6Q64 177.8 53.4 166.3Q49 163 53.9 160.6Z"/><path fill="#e2773f" d="M51.3 163.2Q73.9 169.6 96.6 171.9Q96.3 172.8 95.7 173.5Q91 179.7 85.6 185Q83 188 79.8 185.6Q64 177.8 53.4 166.3Q51.2 164.6 51.3 163.2Z"/></g></g><g class="b-shut"><g transform="translate(-2.14 -3.51) scale(0.1447)"><path d="M128 156Q141.5 169 155 156" fill="none" stroke="#151a1a" stroke-width="5" stroke-linecap="round"/></g></g></g></g></svg>`, ["#5e9698", "#8dbebc", "#2b4548"]],
    sleepy: ["Sleepy", `<svg class="b" data-k="sleepy" viewBox="-5 0 56 52" width="62" height="58" aria-hidden="true"><g class="b-note"><g transform="translate(-0.38 -2.66) scale(0.1414)"><g fill="none" stroke="#c3b0cf" stroke-width="7.3" stroke-linecap="round" stroke-linejoin="round"><path d="M46 39H62.5L46 62H63"/><path d="M16 83L33.5 80L20 104.5L37 102"/></g></g></g><g class="b-legs"><g transform="translate(-0.38 -2.66) scale(0.1414)"><g><path fill="#e67941" d="M144 326L136.5 355.9L149.3 358.9L160.2 328ZM137 353.2C128.7 352.7 120.7 355.8 115.1 360.1C110.4 363.9 109.9 369.3 114 370.2C117.9 371 121 367.8 124.9 366.2C122.3 370.1 121.7 374.2 125.8 374.8C131.9 375.6 135.1 367.8 142.7 366.8C147.8 366.2 148.1 370.5 153.2 370.5C157.7 370.4 159.3 365.5 156.7 361.6C154.8 358.8 152.3 357.6 149.1 356.5Z"/><path fill="#e67941" d="M198.5 327L194.3 361L207.6 363L215.4 324ZM192.5 358C184.8 358.2 177.7 361.6 172.3 366.2C167.6 370.5 167.6 376.4 171.7 377.1C175.4 377.6 177.7 374.2 181.1 372C179.6 376.2 179.9 380.4 184.6 380.8C191.1 381 193.4 370.8 201.3 370.2C206.1 369.9 206.1 374.5 211.1 374.4C216.2 373.9 217.8 369 215.2 365.3C212.7 362.2 209.6 360.3 205.4 359.4Z"/><path fill="#cf6238" d="M144 326L160.2 328L153.9 346Q146.4 347.2 139 346ZM198.5 327L215.4 324L211 346Q203.6 347.2 196.1 346Z"/></g></g></g><g class="b-body"><g class="b-head"><g class="b-tail"><g transform="translate(-0.38 -2.66) scale(0.1414)"><g><path fill="#9985ae" d="M299 248C302.2 242.7 305.9 237.6 310 233C314.4 228 319.3 223.5 325 220C329.6 217.2 334.6 215.1 340 215C343.8 214.9 347.7 216 350 219C351.7 221.3 352.2 224.2 352 227C351.8 231 350.4 234.8 348 238C349.6 238.4 350.8 239.5 351.5 241C352.8 243.9 351.5 247.1 350 250C347.8 254.3 345.2 258.4 342 262C338 266.4 333.1 269.9 328 273C322.9 276.1 317.5 278.7 312 281L300 280L299 248Z"/><path fill="#796599" d="M300 262C308.6 260.9 317.1 258.6 325 255C330.3 252.6 335.4 249.7 340 246C342.9 243.6 345.6 240.9 348 238C349.6 238.4 350.8 239.5 351.5 241C352.8 243.9 351.5 247.1 350 250C347.8 254.3 345.2 258.4 342 262C338 266.4 333.1 269.9 328 273C322.9 276.1 317.5 278.7 312 281L305 272L300 262Z"/></g></g></g><g class="b-wing2"></g><g transform="translate(-0.38 -2.66) scale(0.1414)"><g><path fill="#9b86b4" d="M173 83C176 75.3 180.4 68.1 186 62C191.4 56.1 197.7 51.2 205 48C209.7 45.9 214.9 44.6 220 45.5C224.8 46.4 229.1 49.3 230 54C230.9 58.5 228.2 62.6 225 66C222 69.1 218.7 71.8 215 74C219.9 70.5 226 69.1 232 70C237.3 70.8 242.3 73.9 243 79C243.6 83.4 240.5 87.2 237 90C231 94.8 223.7 97.6 216 98L190 100L173 83Z"/></g><g><path fill="url(#sleepy-body)" d="M308 276C305.1 266.6 302.1 257.3 299 248C294.5 234.6 289.9 221.3 285 208C279 191.7 272.7 175.5 265 160C259.3 148.5 252.8 137.3 245 127C237.3 116.8 228.4 107.5 218 100C209.5 93.9 200.1 89 190 86C180.3 83.1 170.1 82 160 82C149.9 82 139.7 83.2 130 86C119.2 89.2 109.1 94.4 100 101C90.4 108 82.1 116.5 75 126C66.6 137.3 60.2 149.9 55 163C50.3 175 46.6 187.4 44 200C41.7 211.5 40.3 223.3 41 235C41.7 246.3 44.3 257.3 48 268C52 279.5 57.3 290.6 65 300C74.3 311.4 86.6 319.9 100 326C112.7 331.8 126.3 335.5 140 338C153.2 340.4 166.6 341.8 180 341.5C191.8 341.3 203.5 339.8 215 337C225.3 334.5 235.3 331.1 245 327C255.3 322.7 265.3 317.7 275 312L290 280L308 276Z"/><path fill="#a78fc0" d="M60 293C75.3 302.5 92.3 309 110 312C129.8 315.4 150 314.4 170 312C190.3 309.5 210.3 305.5 230 300L300 360L60 360L60 293Z" clip-path="url(#sleepy-clip)" fill-opacity=".16"/></g></g><g class="b-wing"><g transform="translate(-0.38 -2.66) scale(0.1414)"><g><path fill="#9d86b2" d="M322 296C322.3 297.4 322.1 298.8 321.5 300C320.3 302.5 317.6 303.9 315 305C310.1 307.1 305.1 308.7 300 310C291.8 312.1 283.4 313.3 275 313.5C263.2 313.8 251.4 312.1 240 309C227.7 305.7 215.8 300.8 205 294C199.6 290.6 194.5 286.6 190 282C185.4 277.2 181.5 271.7 178 266C172.2 256.5 167.2 246.2 167 235C166.8 226.9 169.2 219.1 173 212C177.1 204.4 182.8 197.8 190 193C197.4 188.1 206.1 185.3 215 185.5C223.8 185.7 232.3 188.8 240 193C248.2 197.5 255.6 203.2 262 210C271.2 219.8 277.9 231.6 285 243C291.3 253.2 298 263.2 305 273C310.5 280.8 316.2 288.4 322 296Z"/><path fill="#786498" d="M174 258C180 265 187.1 271.1 195 276C204.3 281.8 214.5 285.8 225 289C233.2 291.5 241.5 293.4 250 294C258.4 294.6 266.8 293.9 275 292C272.2 291 269.5 289.6 267 288C264 286 261.3 283.7 259 281C265.3 285.8 272.4 289.5 280 292C286.5 294.1 293.2 295.3 300 296C307.3 296.8 314.7 297.1 322 297C322.1 298 321.9 299.1 321.5 300C320.3 302.6 317.6 303.9 315 305C310.1 307 305.1 308.7 300 310C291.8 312.1 283.4 313.3 275 313.5C263.2 313.8 251.4 312.1 240 309C227.7 305.7 215.8 300.8 205 294C199.6 290.6 194.5 286.6 190 282C186.2 278.1 182.9 273.6 180 269C177.8 265.5 175.8 261.8 174 258Z"/></g></g></g><g class="b-eye"><g transform="translate(-0.38 -2.66) scale(0.1414)"><g fill="none" stroke="#151a1a" stroke-width="7.4" stroke-linecap="round" stroke-linejoin="round"><path d="M116.5 158C116.5 162.4 118.1 166.7 121 170C124.3 173.7 129 175.9 134 176C138.3 176.1 142.5 174.6 146 172C148.5 170.1 150.5 167.7 152 165"/></g></g></g><g transform="translate(-0.38 -2.66) scale(0.1414)"><g><path fill="#f99950" d="M37 163.7Q53.1 154.7 71 148.3Q76 146 77.3 151.3Q81 163.4 83.5 176.1Q84 178 82.7 179.5Q76.5 187.2 69.7 194Q67 197 64 194.3Q47.4 183.8 36.1 169.6Q32 166 37 163.7Z"/><path fill="#ec8443" d="M34.3 166.3Q58.9 174.1 83.5 177.9Q83.3 178.7 82.7 179.5Q76.5 187.2 69.7 194Q67 197 64 194.3Q47.4 183.8 36.1 169.6Q34.1 167.8 34.3 166.3Z"/></g></g><g class="b-shut"><g transform="translate(-0.38 -2.66) scale(0.1414)"><path d="M116.5 158C117 163.5 118 167 121 170C124.5 174 129 176 134 176C141 176 148 172 152 165" fill="none" stroke="#151a1a" stroke-width="7.4" stroke-linecap="round"/></g></g></g></g></svg>`, ["#d3c3db", "#d3c3db", "#a693bd"]],
    shy: ["Shy", `<svg class="b" data-k="shy" viewBox="-5 0 56 52" width="62" height="58" aria-hidden="true"><g class="b-note"><g transform="translate(-1.0 -0.5) scale(0.145)"><g fill="none" stroke="#739b81" stroke-width="9.7" stroke-linecap="round"><path d="M44.7 79.6L58 99.6"/><path d="M20.3 113.6L41.3 120.9"/></g></g></g><g class="b-legs"><g transform="translate(-1.0 -0.5) scale(0.145)"><g><path fill="#e67941" d="M140.3 302.9 L134.3 332.1 L144.9 335.7 L156.9 302.9 ZM134.6 330.7 C127.1 330.3 120 333.1 115 337.1 C110.7 340.7 110.3 345.7 114 346.6 C117.4 347.3 120.3 344.3 123.7 342.9 C121.4 346.4 120.9 350.3 124.6 350.9 C130 351.6 132.9 344.3 139.7 343.4 C144.3 342.9 144.6 346.9 149.1 346.9 C153.1 346.7 154.6 342.1 152.3 338.6 C150.6 336 148.3 334.9 145.4 333.9 Z"/><path fill="#e67941" d="M189.7 302.9 L192 335 L203.7 336.4 L205.4 302.9 ZM192 333.9 C185 334 178.6 337.1 173.7 341.4 C169.4 345.4 169.4 350.9 173.1 351.6 C176.6 352 178.6 348.9 181.7 346.9 C180.3 350.7 180.6 354.6 184.9 355 C190.7 355.1 192.9 345.7 200 345.1 C204.3 344.9 204.3 349.1 208.9 349 C213.4 348.6 214.9 344 212.6 340.6 C210.3 337.7 207.4 336 203.7 335.1 Z"/><path fill="#cf6238" d="M140.3 302.9 L136.3 321.1 Q142.9 323.4 149.7 322.3 L156.9 302.9 ZM189.7 302.9 L191 321.7 Q198.6 322.3 204.7 319.4 L205.4 302.9 Z"/></g></g></g><g class="b-body"><g class="b-head"><g class="b-tail"><g transform="translate(-1.0 -0.5) scale(0.145)"><path fill="url(#shy-tail-fill)" d="M250 196.4 C264.3 178.6 284.3 167.1 300 167.1 C308.6 167.9 311.1 174.3 310.9 182.9 C310 201.4 297.1 221.4 280 230.3 Z"/></g></g><g class="b-wing2"><g transform="translate(-1.0 -0.5) scale(0.145)"><path fill="url(#shy-far-wing-fill)" d="M66.1 197.4 C58.6 206.4 55.4 217.1 55.7 230 C56.6 252.9 71.4 274.3 91.4 281.1 L97.1 260 L75.7 202.9 Z"/></g></g><g transform="translate(-1.0 -0.5) scale(0.145)"><path fill="#ede5d2" d="M160 77.1 C169.3 74.6 174.6 67.4 174.6 60.7 C174.3 56.4 171.7 54 168.6 54.1 C164.6 54.6 163.1 58.6 160.6 59.9 C158 60.3 156 56.4 156.6 51.4 C158 43.6 166.4 38.6 175.7 38.6 C187.9 38.9 196.9 48.6 196.9 60.7 C196.9 69.3 192.9 76.4 186.4 81.7 L174.3 87.1 Z"/><g><path fill="url(#shy-body-fill)" d="M158.6 76.9C199 76.9 230 106 243.5 158C251 193 268 214 268 243C268 288 215 314 168.5 314C105 314 66 268 66 203C66 140 98 76.9 158.6 76.9Z"/><path clip-path="url(#shy-body-clip)" fill="#b8a98c" fill-opacity=".2" d="M178.6 251.4 C192.9 274.3 214.3 287.1 242.1 287.1 L278.6 287.1 L278.6 245.7 Z"/><circle cx="149" cy="166" r="20" fill="url(#shy-cheek-fill)"/></g></g><g class="b-wing"><g transform="translate(-1.0 -0.5) scale(0.145)"><g><path fill="#7da183" d="M202.1 168.6 C220 168.6 237.1 180 252.9 195 C265.7 208.6 275.7 224.3 296.4 242.1 Q299.3 245.4 296.9 248.9 C284.3 263.6 260 272.9 235.7 272.9 C194.3 272.9 160.9 242.9 160.9 210 C160.9 185.7 177.1 168.6 202.1 168.6 Z"/><path fill="#648d71" d="M168 235.7 C181.4 251.4 202.9 257.7 227.1 257.7 Q240 257.1 251.4 253.1 Q245.7 247.1 238 241.4 C252.9 249.4 274.3 252.1 297.7 245.1 Q298.3 247.1 296.9 248.9 C284.3 263.6 260 272.9 235.7 272.9 C205.7 272.9 180 257.1 168 235.7 Z"/></g></g></g><g class="b-eye"><g transform="translate(-1.0 -0.5) scale(0.145)"><g><path fill="#14191a" d="M124.6 140 C124.9 131.7 131.4 125.7 140 125.7 C148.1 126 154 132.9 154.1 140.7 Q153.9 144.7 151.1 144.7 C143.6 143.9 137.4 146 132.1 150.7 Q129.3 152.9 126.7 150.7 Q124.4 147.9 124.6 140 Z"/><circle cx="132.6" cy="134.3" r="3.1" fill="#fff"/></g></g></g><g transform="translate(-1.0 -0.5) scale(0.145)"><g><path fill="#f9994e" d="M87.1 130.3 Q90.9 129.7 92.9 133.6 Q96.9 143.6 98.7 157.1 L77.1 157.1 L57.4 149.4 Q56 147.4 58.3 145.1 C65.7 138.6 75.7 133.1 87.1 130.3 Z"/><path fill="#ef8742" d="M57.1 148.9 C70 153.1 84.3 155.7 98.7 156.9 Q98.9 157.9 97.7 159.4 Q93.6 166.4 88.6 172.6 Q86.9 174.3 84.6 173.3 C74.3 168.6 64.3 159.3 57.1 148.9 Z"/></g></g><g class="b-shut"><g transform="translate(-1.0 -0.5) scale(0.145)"><path d="M126.5 140.5 Q139.5 151 152.5 140.5" fill="none" stroke="#14191a" stroke-width="5.5" stroke-linecap="round"/></g></g></g></g></svg>`, ["#f2e9d8", "#f2e9d8", "#7da183"]],
    heart: ["Heart", `<svg class="b" data-k="heart" viewBox="-5 0 56 52" width="62" height="58" aria-hidden="true"><g class="b-note"><g transform="translate(1.22 -0.69) scale(0.1362)"><g fill="none" stroke="#ee8372" stroke-width="10.8" stroke-linecap="round" stroke-linejoin="round"><path d="M35 59L50 79.5"/><path d="M8.5 78.5L31.5 96"/></g></g></g><g class="b-legs"><g transform="translate(1.22 -0.69) scale(0.1362)"><g><path fill="#e67941" d="M138.5 318L130.6 356L142.3 358.9L156.3 320ZM130.2 352.7C122 352.2 114.1 355.2 108.6 359.4C103.9 363.2 103.4 368.4 107.5 369.3C111.3 370.1 114.4 366.9 118.2 365.4C115.7 369.2 115.1 373.2 119.2 373.8C125.1 374.6 128.3 366.9 135.9 366C140.9 365.4 141.2 369.6 146.3 369.6C150.7 369.5 152.3 364.7 149.7 360.9C147.8 358.2 145.3 357 142.2 356Z"/><path fill="#e67941" d="M193.1 318L189.3 360L201.6 362L211.4 313ZM187.2 357C179.6 357.2 172.6 360.6 167.2 365.2C162.6 369.5 162.6 375.4 166.6 376.1C170.4 376.6 172.6 373.2 176 371C174.4 375.2 174.8 379.4 179.4 379.8C185.8 380 188.2 369.8 196 369.2C200.7 368.9 200.7 373.5 205.7 373.4C210.7 372.9 212.2 368 209.8 364.3C207.2 361.2 204.1 359.3 200.1 358.4Z"/><path fill="#cf6238" d="M138.5 318L156.3 320L148.4 342Q140.9 343.2 133.5 342ZM193.1 318L211.4 313L205.6 342Q198.3 343.2 190.9 342Z"/></g></g></g><g class="b-body"><g class="b-head"><g class="b-tail"><g transform="translate(1.22 -0.69) scale(0.1362)"><g><path fill="#d06151" d="M263 222C269.5 214.5 276.9 207.8 285 202C292.2 196.9 299.9 192.5 308 189C314.4 186.2 321.1 184 328 183C331.2 182.6 334.6 182.5 337 184.5C339.2 186.3 339.9 189.2 340 192C340.3 198.2 338.4 204.3 336 210C333.3 216.3 330 222.4 326 228C322 233.6 317.4 238.7 312 243C306.9 247.1 301.1 250.5 295 253L270 245L254 224L263 222Z"/><path fill="#c25543" d="M273 234C282.1 234.8 291.3 233.8 300 231C310.7 227.6 320.3 221.6 330 216C331.2 215.3 332.3 214.7 333.5 214C331.5 218.9 329 223.6 326 228C322.1 233.7 317.4 238.7 312 243C306.8 247.1 301.1 250.5 295 253L273 234Z"/></g></g></g><g class="b-wing2"></g><g transform="translate(1.22 -0.69) scale(0.1362)"><g><path fill="#ef7f70" d="M156 75C153.4 68.7 152.2 61.8 152.5 55C152.8 48.9 154.3 42.9 158 38C161.2 33.8 165.9 30.8 171 31.5C175.6 32.1 179.2 35.6 181 40C182.7 44.2 182.7 48.8 181 53C184.5 50.4 188.1 48 192 46C196.1 43.9 200.5 42.1 205 43C209.5 43.9 213 47.5 214 52C215.5 59 210.8 65.4 205 70C198.6 75.1 191 78.5 183 80L165 90L156 75Z"/></g><g><path fill="#f58d7b" d="M262 222C257.4 209.9 253.4 197.5 250 185C246.8 173.3 244.2 161.4 240 150C236.1 139.5 231 129.4 225 120C218.2 109.4 210.2 99.5 200 92C193.8 87.5 187 84 180 81C170.4 76.9 160.4 73.7 150 73C139.8 72.3 129.7 74.1 120 77C109.4 80.2 99.2 84.7 90 91C83.3 95.5 77.3 100.9 72 107C65.7 114.1 60.5 122.1 57 131C53.6 139.7 52 148.9 50 158C47.6 168.7 44.5 179.2 43 190C41.6 199.9 41.6 210 42.5 220C43.5 231.9 45.9 243.8 50 255C54.7 267.7 61.6 279.4 70 290C78.4 300.6 88.3 310.1 100 317C110.8 323.4 122.8 327.3 135 330C146.5 332.5 158.2 334 170 333.5C183.7 332.9 197.1 329.6 210 325C220.4 321.3 230.5 316.7 240 311C244.5 308.3 248.9 305.3 253 302C256.1 299.5 259.1 296.8 262 294L262 250L262 222Z"/><path fill="url(#heart-belly)" d="M38 207C44.6 212.3 52 216.3 60 219C68.1 221.7 76.5 223 85 223C95.1 223 105.1 221.3 115 219C125.2 216.6 135.2 213.6 145 210L200 215L255 265L300 340L38 340L38 207Z" clip-path="url(#heart-clip)"/><path fill="#e8806f" d="M155 262C161.6 275.6 172 287.1 185 295C194.2 300.6 204.4 304.2 215 306C230.1 308.5 245.6 307.1 260 302L262 280L155 262Z" clip-path="url(#heart-clip)" fill-opacity=".22"/></g></g><g class="b-wing"><g transform="translate(1.22 -0.69) scale(0.1362)"><g><path fill="#ce5e4f" d="M307 266C306.9 267.4 306.6 268.7 306 270C304.4 273.5 301.2 275.9 298 278C292.3 281.8 286.3 285.2 280 288C272 291.6 263.6 294.1 255 296C246.8 297.8 238.4 298.9 230 299C219.8 299.1 209.7 297.7 200 294.5C194.8 292.8 189.8 290.6 185 288C180.4 285.5 176 282.8 172 279.5C167.5 275.9 163.5 271.6 160 267C155.6 261.1 152.1 254.7 149 248C144.9 239.1 141.4 229.8 141 220C140.6 212 142.3 204.1 146 197C149.7 190 155.2 184.1 162 180C169.5 175.5 178.2 173.4 187 173.5C196.8 173.6 206.3 176.5 215 181C226.4 187 236.1 195.7 245 205C255.1 215.6 264.2 227.1 275 237C281.5 242.9 288.5 248.2 295 254C299.2 257.8 303.2 261.8 307 266Z"/><path fill="#a64334" d="M150 254C156.9 262 165.4 268.5 175 273C184.4 277.5 194.6 279.9 205 281C215 282 225.1 281.7 235 280C242.2 278.7 249.2 276.7 256 274C252.3 272.3 248.7 270.6 245 269C239.7 266.6 234.4 264.3 229 262C237.1 266.5 245.9 269.5 255 271C264.9 272.6 275 272.4 285 271C292.5 270 299.8 268.3 307 266C306.9 267.4 306.6 268.7 306 270C304.4 273.5 301.2 275.9 298 278C292.3 281.8 286.3 285.2 280 288C272 291.6 263.6 294.1 255 296C246.8 297.8 238.4 298.9 230 299C219.8 299.1 209.7 297.7 200 294.5C194.8 292.8 189.8 290.6 185 288C180.4 285.6 176 282.8 172 279.5C167.5 275.8 163.7 271.5 160 267C156.5 262.8 153.2 258.4 150 254Z"/></g></g></g><g class="b-eye"><g transform="translate(1.22 -0.69) scale(0.1362)"><g><ellipse cx="113.5" cy="140" rx="15.2" ry="17.6" fill="#151a1a"/><circle cx="107.7" cy="132.5" r="4.5" fill="#fff"/></g></g></g><g transform="translate(1.22 -0.69) scale(0.1362)"><g><path fill="#f3924c" d="M28.1 143.9Q43.6 135.7 60.9 130.1Q66 128 66.6 133.5Q68.2 144 68.8 155Q69 157 67.9 158.6Q64.4 164.7 60.3 169.7Q58 173 54.8 170.6Q38.5 161.8 27.4 149.4Q23 146 28.1 143.9Z"/><path fill="#e67b40" d="M25.4 146.3Q47 153.6 68.7 156.9Q68.4 157.8 67.9 158.6Q64.4 164.7 60.3 169.7Q58 173 54.8 170.6Q38.5 161.8 27.4 149.4Q25.2 147.7 25.4 146.3Z"/></g></g><g class="b-shut"><g transform="translate(1.22 -0.69) scale(0.1362)"><path d="M100 138Q113.5 151 127 138" fill="none" stroke="#151a1a" stroke-width="5" stroke-linecap="round"/></g></g></g></g></svg>`, ["#f79282", "#febaaa", "#d56555"]],
    grump: ["Grump", `<svg class="b" data-k="grump" viewBox="-5 0 56 52" width="62" height="58" aria-hidden="true"><g class="b-note"><g transform="translate(0.54 0.18) scale(0.1434)"><g fill="none" stroke="#3d5649" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><path d="M48.5 53L59 75.5"/><path d="M14.5 79L37 94.5"/></g></g></g><g class="b-legs"><g transform="translate(0.54 0.18) scale(0.1434)"><g><path fill="#e67941" d="M139 300L130.5 333.9L142.9 336.9L153.7 302ZM130.8 330.7C123.1 330.2 115.6 333.2 110.4 337.4C105.9 341.2 105.5 346.4 109.3 347.3C112.9 348.1 115.9 344.9 119.5 343.4C117.1 347.2 116.5 351.2 120.4 351.8C126 352.6 129 344.9 136.2 344C141 343.4 141.3 347.6 146 347.6C150.2 347.5 151.7 342.7 149.3 338.9C147.5 336.2 145.1 335 142.1 334Z"/><path fill="#e67941" d="M185.9 302L181.8 337L193.5 338.9L202.9 300ZM179.8 334C172.4 334.1 165.7 337.3 160.6 341.6C156.1 345.7 156.1 351.2 160 351.9C163.6 352.3 165.7 349.2 169 347.1C167.5 351 167.8 354.9 172.3 355.4C178.4 355.5 180.6 346 188.1 345.4C192.6 345.1 192.6 349.4 197.4 349.3C202.2 348.9 203.7 344.2 201.3 340.8C198.9 337.9 195.9 336.2 192 335.3Z"/><path fill="#cf6238" d="M139 300L153.7 302L147.2 323Q140.2 324.2 133.2 323ZM185.9 302L202.9 300L197.4 323Q190.4 324.2 183.4 323Z"/></g></g></g><g class="b-body"><g class="b-head"><g class="b-tail"><g transform="translate(0.54 0.18) scale(0.1434)"><g><path fill="#3a5042" d="M283 226C287.9 220.8 293.7 216.4 300 213C305.7 209.9 311.8 207.7 318 206C322.2 204.8 326.6 203.9 331 204.5C334.2 205 337.3 206.3 339 209C340.9 211.9 340.7 215.6 340 219C338.8 224.7 336.2 230.1 333 235C328.2 242.4 322.1 248.8 315 254L280 250L283 226Z"/></g></g></g><g class="b-wing2"></g><g transform="translate(0.54 0.18) scale(0.1434)"><g><path fill="#3e5246" d="M145 62C151.7 58.3 158.3 54.7 165 51C176.4 44.7 187.8 38.5 200 34C206.6 31.6 213.5 29.7 220 27C223.2 25.7 226.6 24.2 230 25C232.9 25.7 235.2 28.1 236 31C237 34.7 235.6 38.5 234 42C230.5 49.8 226.1 57.2 221 64C224.9 61.6 229.8 61.2 234 63C237.1 64.3 239.6 66.7 240 70C240.5 74.8 236.3 78.4 232 81C226.9 84.1 221.5 86.8 216 89L190 100L145 62Z"/></g><g><path fill="url(#grump-body)" d="M279 222C274 211.5 269.3 200.8 265 190C259.8 176.8 255.1 163.3 250 150C247.7 144 245.3 138 243 132C239.8 123.8 236.7 115.5 232 108C227.4 100.8 221.5 94.6 215 89C206 81.2 195.9 74.8 185 70C173.9 65.2 162.1 62.2 150 62C138 61.8 126.1 64.3 115 69C103.8 73.7 93.6 80.5 85 89C75.9 98 68.8 108.7 63 120C56.5 132.7 51.7 146.2 48 160C44.5 173.1 42.1 186.5 41.5 200C41 210.7 41.6 221.5 44 232C46.9 244.9 52.4 257.1 60 268C68 279.5 78.2 289.4 90 297C102.2 304.8 115.9 309.9 130 313C143.1 315.8 156.6 316.9 170 316.5C183.5 316.1 196.9 314.3 210 311C220.2 308.4 230.2 305 240 301C248.5 297.5 256.9 293.5 265 289L260 240L279 222Z"/><path fill="#8d9a7f" d="M38 219C43.3 216.2 49.1 214.1 55 213C59.9 212.1 65 211.7 70 212C78.6 212.4 87.1 214.6 95 218C104.1 221.9 112.5 227.5 120 234C129.5 242.2 137.5 251.9 145 262C151.4 270.6 157.4 279.5 165 287C172.2 294.1 180.7 299.8 190 304C197.6 307.4 205.7 309.8 214 311L200 330L38 330L38 219Z" clip-path="url(#grump-clip)"/></g></g><g class="b-wing"><g transform="translate(0.54 0.18) scale(0.1434)"><g><path fill="#3a5042" d="M324 262C324.4 263.3 324.4 264.7 324 266C323.2 268.6 321.2 270.4 319 272C313.3 276.1 306.6 278.6 300 281C290.2 284.6 280.3 288 270 290C261.8 291.6 253.4 292.3 245 292C233 291.6 221.3 289.1 210 285C199.1 281 188.8 275.6 180 268C172.6 261.6 166.5 253.8 162 245C158.8 238.7 156.5 232 156 225C155.4 216.3 157.7 207.6 162 200C166.2 192.4 172.3 186 180 182C187.7 178 196.4 176.8 205 177C215.4 177.2 225.7 179.4 235 184C245.3 189.1 253.8 197 262 205C269.1 211.9 275.9 219.1 283 226C290.1 233 297.3 239.7 305 246C308.3 248.7 311.7 251.3 315 254C318.1 256.6 321.1 259.2 324 262Z"/><path fill="#2d4036" d="M160 243C167.3 250.6 175.7 257 185 262C194.4 267 204.6 270.5 215 273C223.2 275 231.6 276.3 240 276C246.8 275.7 253.6 274.4 260 272C257.1 271.1 254.4 269.8 252 268C248.7 265.6 246 262.5 244 259C250.6 262.7 257.7 265.4 265 267C273.2 268.8 281.6 269.3 290 269C301.6 268.5 313 266.5 324 263C324.2 264 324.2 265 324 266C323.4 268.6 321.2 270.5 319 272C313.2 276 306.6 278.6 300 281C290.2 284.6 280.3 288 270 290C261.8 291.6 253.4 292.3 245 292C233 291.6 221.2 289.1 210 285C199.1 281 188.8 275.5 180 268C171.8 261 165 252.6 160 243Z"/></g></g></g><g class="b-eye"><g transform="translate(0.54 0.18) scale(0.1434)"><g><path fill="#151a1a" d="M111 118C109 124.2 109.4 131 112 137C113.9 141.4 117 145.3 121 148C124.6 150.4 128.7 151.9 133 152C138.1 152.1 143.1 150.3 147 147C150.8 143.9 153.4 139.6 155 135C156.6 130.5 157.3 125.8 157 121L111 118Z"/><path fill="#fff" d="M135 122C136.7 124.7 137.5 127.8 137.5 131C137.5 134.6 136.3 138.2 134 141C132 143.5 129.1 145.3 126 146C128.5 147.1 131.3 147.6 134 147.5C138.1 147.3 141.9 145.7 145 143C147.8 140.6 149.8 137.5 151 134C152.2 130.5 152.6 126.7 152 123L135 122Z"/><path d="M111 117L157 120.5" stroke="#151a1a" stroke-width="8.2" stroke-linecap="round"/></g></g></g><g transform="translate(0.54 0.18) scale(0.1434)"><g><path fill="#f6914c" d="M45 127.8Q57.1 120.7 71 116.2Q76 114 77.4 119.3Q80.5 128.4 82.5 138.1Q83 140 81.7 141.5Q77 148.2 71.5 153.9Q69 157 66.1 154.3Q52.5 145.9 44 133.7Q40 130 45 127.8Z"/><path fill="#e67a41" d="M42.3 130.4Q62.4 137.1 82.6 139.9Q82.4 140.8 81.7 141.5Q77 148.2 71.5 153.9Q69 157 66.1 154.3Q52.5 145.9 44 133.7Q42 131.9 42.3 130.4Z"/></g></g><g class="b-shut"><g transform="translate(0.54 0.18) scale(0.1434)"><path d="M113 130Q134 146 156 131" fill="none" stroke="#151a1a" stroke-width="8" stroke-linecap="round"/></g></g></g></g></svg>`, ["#506a5a", "#97a38a", "#34493d"]],
  };
  const BIRD = KINDS.bird[1];
  const NO_BIRD = "--b-main:#d4d4da;--b-belly:#ececef;--b-wing:#b3b3bd";
  const OLD_KINDS = { owl: "sleepy", tou: "chick" }; // characters that have since gone
  const kindOf = (c) => { if (!c) return "bird"; const k = OLD_KINDS[c.kind] || c.kind; return KINDS[k] ? k : Object.keys(KINDS)[Math.max(0, ctx.list.indexOf(c)) % Object.keys(KINDS).length]; }; // chosen on its page; until then they take turns
  const svgFor = (c) => KINDS[kindOf(c)][1];
  const varsOf = (k) => { const [m, b, w] = KINDS[k][2]; return `--b-main:${m};--b-belly:${b};--b-wing:${w}`; };
  const birdVars = (c) => (c ? varsOf(kindOf(c)) : NO_BIRD);
  const BIRDS = [["#e9b27f", "#f6dcc0", "#b9783f"], ["#a4c795", "#dcebd4", "#5f8a52"], ["#8b9be0", "#d5dcf5", "#5361a8"], ["#f0cb7c", "#f8e6bd", "#b78d34"], ["#7fb27f", "#cfe3cf", "#4f7f52"]];
  const I = {
    send: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>',
    reply: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4v7a4 4 0 0 0 4 4h9"/><path d="m15 11 4 4-4 4"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    tri: '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>',
    camera: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    keyboard: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 9.6h.01M10 9.6h.01M13.5 9.6h.01M17 9.6h.01M6.5 12.6h.01M17 12.6h.01M10 12.6h4M8 15.2h8"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.5l1.7 4.8 4.8 1.7-4.8 1.7L11 17.5l-1.7-4.8L4.500 11l4.800-1.700zM18.500 3v4M20.500 5h-4M18.500 17v4M20.500 19h-4"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9.5 7V4.6h5V7M6.4 7l.9 12.4h9.4L17.6 7M10.2 10.8v5.2M13.8 10.8v5.2"/></svg>',
    gear: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>',
    sun: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6.5" y="5.5" width="4" height="13" rx="1" fill="currentColor"/><rect x="13.5" y="5.5" width="4" height="13" rx="1" fill="currentColor"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M18 6v12L9 12zM6 6h2v12H6z" fill="currentColor"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6v12l9-6zM16 6h2v12h-2z" fill="currentColor"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3.5c2 0 3.2.9 4.3 2.6l2.4 4.8c1.1 1.7 2.3 2.6 4.3 2.6H21M3 17h3.5c1.4 0 2.4-.4 3.2-1.3M14.3 8.3c.8-.9 1.8-1.3 3.2-1.3H21M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    logo: '<svg viewBox="320 230 600 600" width="22" height="22" aria-hidden="true"><polygon points="360,410 712,245 712,597 360,752" fill="currentColor"/><polygon points="538,465 881,311 881,662 538,816" fill="none" stroke="currentColor" stroke-width="18"/></svg>',
  };

  // ---- state
  let phase = "idle"; // idle, listening, matching, results
  let said = "", interim = "", results = [];
  let rec = null, quiet = 0, saying = 0, askAt = 0, askTimer = 0;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  const ME = "Alex"; // whose profile this is
  app.innerHTML = `
    <header class="top"><a class="brand" href="./" aria-label="unnamed, home">${I.logo}<span>unnamed</span></a><nav class="tabs"><button type="button" data-tab="ex">Explore</button><button type="button" data-tab="air">Messages<span class="waiting"></span></button></nav><button type="button" class="air-go"><i></i><span></span></button><a class="me" href="#profile" aria-label="Profile"><img src="img/alex.jpg" alt=""></a></header>
    <svg class="defs" width="0" height="0" aria-hidden="true" style="position:absolute"><defs><linearGradient id="shy-body-fill" x1="90" y1="230" x2="250" y2="120" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f7ecdc"/><stop offset="1" stop-color="#ece4d0"/></linearGradient><linearGradient id="shy-tail-fill" x1="300" y1="170" x2="270" y2="228" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#d8d8c0"/><stop offset="1" stop-color="#c5cdb2"/></linearGradient><linearGradient id="shy-far-wing-fill" x1="60" y1="215" x2="85" y2="280" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6d977b"/><stop offset="1" stop-color="#628b70"/></linearGradient><radialGradient id="shy-cheek-fill"><stop offset="0" stop-color="#fbdcc0" stop-opacity=".4"/><stop offset="1" stop-color="#fbdcc0" stop-opacity="0"/></radialGradient><clipPath id="shy-body-clip"><path d="M158.6 76.9C199 76.9 230 106 243.5 158C251 193 268 214 268 243C268 288 215 314 168.5 314C105 314 66 268 66 203C66 140 98 76.9 158.6 76.9Z"/></clipPath><radialGradient id="b-hi" cx=".3" cy=".22" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".6" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="b-lo" cx=".78" cy=".92" r=".75"><stop offset="0" stop-color="#0b2014" stop-opacity=".24"/><stop offset=".7" stop-color="#0b2014" stop-opacity=".04"/><stop offset="1" stop-color="#0b2014" stop-opacity="0"/></radialGradient><linearGradient id="b-wingtone" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b2014" stop-opacity=".24"/></linearGradient><filter id="b-tex" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .42 -.17"/><feComposite in2="SourceAlpha" operator="in"/></filter><filter id="b-tex2" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="11"/><feColorMatrix type="matrix" values="0 0 0 0 .05  0 0 0 0 .12  0 0 0 0 .08  0 0 0 .36 -.15"/><feComposite in2="SourceAlpha" operator="in"/></filter><filter id="b-grain" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="2"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .16 -.06"/><feComposite in2="SourceAlpha" operator="in"/></filter><linearGradient id="b-shade" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b2014" stop-opacity=".12"/></linearGradient>
      <radialGradient id="b2-light" gradientUnits="userSpaceOnUse" cx="17" cy="8" r="30"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="b2-shade" gradientUnits="userSpaceOnUse" cx="36" cy="45" r="25"><stop offset="0" stop-color="#0b2014" stop-opacity=".24"/><stop offset="1" stop-color="#0b2014" stop-opacity="0"/></radialGradient><radialGradient id="b2-bellyfade" gradientUnits="userSpaceOnUse" cx="12.5" cy="37" r="20"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="b2-wingfade" gradientUnits="userSpaceOnUse" x1="22.5" y1="26" x2="35" y2="31"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="b2-belly" maskUnits="userSpaceOnUse" x="-10" y="-2" width="66" height="56"><rect x="-10" y="-2" width="66" height="56" fill="url(#b2-bellyfade)"/></mask><mask id="b2-wingmask" maskUnits="userSpaceOnUse" x="-10" y="-2" width="66" height="56"><rect x="-10" y="-2" width="66" height="56" fill="url(#b2-wingfade)"/></mask><clipPath id="p2-body"><path d="M27.2 8.4 C20.2 8.3 15 12.6 13 19.2 C11.8 23.2 11.6 26.4 10.9 29.6 C9.8 35 12.2 40.4 17.4 42.8 C20.4 44.2 24 44.6 27.8 44.5 C32 44.4 36.2 43.8 39.4 41.8 C44.2 38.8 45.6 33.6 44.6 28.4 C44 25.4 43 22.6 42.2 19.6 C40.2 12.6 34.8 8.5 27.2 8.4 Z"/></clipPath><radialGradient id="o2-bellyfade" gradientUnits="userSpaceOnUse" cx="27.6" cy="39" r="16"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="o2-belly" maskUnits="userSpaceOnUse" x="0" y="0" width="56" height="51"><rect width="56" height="51" fill="url(#o2-bellyfade)"/></mask><linearGradient id="o2-wingfadeL" gradientUnits="userSpaceOnUse" x1="11.5" y1="0" x2="17.5" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="o2-wingL" maskUnits="userSpaceOnUse" x="0" y="0" width="56" height="51"><rect width="56" height="51" fill="url(#o2-wingfadeL)"/></mask><linearGradient id="o2-wingfadeR" gradientUnits="userSpaceOnUse" x1="43.7" y1="0" x2="37.7" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="o2-wingR" maskUnits="userSpaceOnUse" x="0" y="0" width="56" height="51"><rect width="56" height="51" fill="url(#o2-wingfadeR)"/></mask><radialGradient id="o2-light" gradientUnits="userSpaceOnUse" cx="21" cy="9" r="34"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="o2-shade" gradientUnits="userSpaceOnUse" cx="38" cy="45" r="26"><stop offset="0" stop-color="#0b2014" stop-opacity=".22"/><stop offset="1" stop-color="#0b2014" stop-opacity="0"/></radialGradient><clipPath id="t2-body"><path d="M18.6 8.6 C12.6 8.5 8.1 12.6 7.5 18.2 C7.2 20.8 7.3 22.2 6.8 24.4 C5.9 28.2 6.3 33.4 9.6 37.4 C12.9 41.3 18 43 23.4 42.8 C30.6 42.5 36.6 39.6 40.4 34.6 C42 32.4 42.6 30.6 41.8 28.8 C39.2 24 34.2 21.4 31.4 16.4 C28.8 11.8 25 8.7 18.6 8.6 Z"/></clipPath><linearGradient id="t2-bib" gradientUnits="userSpaceOnUse" x1="0" y1="13" x2="0" y2="34"><stop offset="0" stop-color="#fbf1d8"/><stop offset=".45" stop-color="#f9e3a6"/><stop offset="1" stop-color="#f2bf4f"/></linearGradient><linearGradient id="t2-beak" gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="-7.8" y2="0"><stop offset="0" stop-color="#f7c64c"/><stop offset=".5" stop-color="#f3a13e"/><stop offset=".78" stop-color="#e2692f"/><stop offset=".9" stop-color="#6a3a26"/><stop offset="1" stop-color="#2c2622"/></linearGradient><linearGradient id="t2-beaklight" gradientUnits="userSpaceOnUse" x1="0" y1="11" x2="0" y2="23"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="b-cheek"><stop offset="0" stop-color="#f6a088" stop-opacity="1"/><stop offset="1" stop-color="#f39a86" stop-opacity="0"/></radialGradient><linearGradient id="p-shade" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>
      <linearGradient id="p-belly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf6ee"/><stop offset="1" stop-color="#efe4d4"/></linearGradient><linearGradient id="bird-crest" x1="202" y1="74" x2="212" y2="46" gradientUnits="userSpaceOnUse"><stop stop-color="#95b89a"/><stop offset="1" stop-color="#b3ccb0"/></linearGradient><clipPath id="bird-clip"><path d="M305 215C304.2 203.2 302.5 191.5 300 180C296.8 165.4 292.1 151.1 285 138C278.6 126.2 270.3 115.6 260 107C251.6 99.9 242.1 94.4 232 90C220.3 84.9 207.8 81.4 195 81C183.1 80.6 171.2 82.9 160 87C147.1 91.8 135.3 98.9 125 108C114.7 117 106.2 127.8 100 140C93.7 152.5 90.1 166.2 88 180C86.2 191.6 85.5 203.3 86 215C86.6 228.7 88.8 242.3 94 255C98.9 266.9 106.3 277.5 115 287C125 298 136.7 307.4 150 314C162.5 320.1 176.1 323.5 190 325C198.3 325.9 206.7 326 215 325.5C225.2 324.8 235.3 323.1 245 320C255.6 316.6 265.5 311.7 275 306C285.7 299.6 295.7 292.2 305 284L300 250L305 215Z"/></clipPath><linearGradient id="bird-body" x1="120" y1="230" x2="240" y2="130" gradientUnits="userSpaceOnUse"><stop stop-color="#c6d9c0"/><stop offset="1" stop-color="#bdd4bb"/></linearGradient><linearGradient id="peng-tail" x1="300" y1="270" x2="280" y2="295" gradientUnits="userSpaceOnUse"><stop stop-color="#444e62"/><stop offset="1" stop-color="#394256"/></linearGradient><linearGradient id="peng-body" x1="240" y1="165" x2="268" y2="268" gradientUnits="userSpaceOnUse"><stop stop-color="#465267"/><stop offset="1" stop-color="#2e3749"/></linearGradient><linearGradient id="peng-belly" x1="120" y1="200" x2="225" y2="310" gradientUnits="userSpaceOnUse"><stop stop-color="#fcf2e3"/><stop offset="1" stop-color="#eddac9"/></linearGradient><linearGradient id="peng-wing" x1="250" y1="200" x2="300" y2="220" gradientUnits="userSpaceOnUse"><stop stop-color="#465366"/><stop offset="1" stop-color="#374154"/></linearGradient><clipPath id="chick-clip"><path d="M292 207C284.4 199.8 277.7 191.8 272 183C266.2 174.1 261.6 164.5 257 155C253.4 147.5 249.7 139.9 245 133C240.5 126.3 235 120.4 229 115C221.8 108.5 213.9 102.9 205 99C193.4 93.9 180.7 91.9 168 92C156.4 92.1 144.9 93.9 134 98C124.4 101.6 115.4 106.9 108 114C100.5 121.2 94.9 129.9 90 139C83.8 150.4 78.8 162.4 76 175C73.9 184.8 73.1 194.9 73.5 205C73.9 217.9 76.1 230.7 80 243C84.4 257 91 270.3 100 282C110.8 296 124.6 307.3 140 316C151 322.2 162.8 327 175 330C184.8 332.4 194.9 333.8 205 334C216.8 334.3 228.6 333.1 240 330C250.6 327.1 260.6 322.6 270 317C279.4 311.4 288.1 304.6 295 296C301.1 288.3 305.5 279.5 308 270L300 240L292 207Z"/></clipPath><linearGradient id="chick-body" x1="120" y1="200" x2="240" y2="318" gradientUnits="userSpaceOnUse"><stop stop-color="#fcd38c"/><stop offset="1" stop-color="#fac577"/></linearGradient><clipPath id="prof-clip"><path d="M268 222C265.8 208 263.5 194 261 180C259.5 171.5 258 163.1 255 155C253.1 149.8 250.6 144.9 248 140C241.7 128.4 234.5 117.2 225 108C216.4 99.7 206.2 93.2 195 89C183.8 84.8 171.9 83.1 160 84C147.9 85 136.3 88.7 125 93C117.3 95.9 109.7 99.2 103 104C96.2 108.8 90.6 115.1 86 122C81 129.5 77.3 137.7 74 146C68.9 158.7 64.7 171.6 62 185C59.7 196.5 58.5 208.3 59 220C59.5 232.9 61.9 245.7 66 258C70.4 271.3 76.6 283.8 85 295C93.2 305.9 103.3 315.2 115 322C125.8 328.3 137.8 332.4 150 335C161.5 337.5 173.2 338.6 185 338.5C198.5 338.3 211.9 336.5 225 333C240.1 329 254.6 322.9 268 315L280 270L268 222Z"/></clipPath><linearGradient id="prof-body" x1="150" y1="220" x2="210" y2="308" gradientUnits="userSpaceOnUse"><stop stop-color="#82b5b2"/><stop offset="1" stop-color="#689fa2"/></linearGradient><linearGradient id="prof-belly" x1="100" y1="265" x2="190" y2="328" gradientUnits="userSpaceOnUse"><stop stop-color="#bfd4d2"/><stop offset="1" stop-color="#a6c3c4"/></linearGradient><clipPath id="sleepy-clip"><path d="M308 276C305.1 266.6 302.1 257.3 299 248C294.5 234.6 289.9 221.3 285 208C279 191.7 272.7 175.5 265 160C259.3 148.5 252.8 137.3 245 127C237.3 116.8 228.4 107.5 218 100C209.5 93.9 200.1 89 190 86C180.3 83.1 170.1 82 160 82C149.9 82 139.7 83.2 130 86C119.2 89.2 109.1 94.4 100 101C90.4 108 82.1 116.5 75 126C66.6 137.3 60.2 149.9 55 163C50.3 175 46.6 187.4 44 200C41.7 211.5 40.3 223.3 41 235C41.7 246.3 44.3 257.3 48 268C52 279.5 57.3 290.6 65 300C74.3 311.4 86.6 319.9 100 326C112.7 331.8 126.3 335.5 140 338C153.2 340.4 166.6 341.8 180 341.5C191.8 341.3 203.5 339.8 215 337C225.3 334.5 235.3 331.1 245 327C255.3 322.7 265.3 317.7 275 312L290 280L308 276Z"/></clipPath><linearGradient id="sleepy-body" x1="120" y1="235" x2="200" y2="330" gradientUnits="userSpaceOnUse"><stop stop-color="#d5c4db"/><stop offset="1" stop-color="#bda8c8"/></linearGradient><clipPath id="heart-clip"><path d="M262 222C257.4 209.9 253.4 197.5 250 185C246.8 173.3 244.2 161.4 240 150C236.1 139.5 231 129.4 225 120C218.2 109.4 210.2 99.5 200 92C193.8 87.5 187 84 180 81C170.4 76.9 160.4 73.7 150 73C139.8 72.3 129.7 74.1 120 77C109.4 80.2 99.2 84.7 90 91C83.3 95.5 77.3 100.9 72 107C65.7 114.1 60.5 122.1 57 131C53.6 139.7 52 148.9 50 158C47.6 168.7 44.5 179.2 43 190C41.6 199.9 41.6 210 42.5 220C43.5 231.9 45.9 243.8 50 255C54.7 267.7 61.6 279.4 70 290C78.4 300.6 88.3 310.1 100 317C110.8 323.4 122.8 327.3 135 330C146.5 332.5 158.2 334 170 333.5C183.7 332.9 197.1 329.6 210 325C220.4 321.3 230.5 316.7 240 311C244.5 308.3 248.9 305.3 253 302C256.1 299.5 259.1 296.8 262 294L262 250L262 222Z"/></clipPath><linearGradient id="heart-belly" x1="100" y1="250" x2="200" y2="322" gradientUnits="userSpaceOnUse"><stop stop-color="#fdb4a5"/><stop offset="1" stop-color="#f7aa96"/></linearGradient><clipPath id="grump-clip"><path d="M279 222C274 211.5 269.3 200.8 265 190C259.8 176.8 255.1 163.3 250 150C247.7 144 245.3 138 243 132C239.8 123.8 236.7 115.5 232 108C227.4 100.8 221.5 94.6 215 89C206 81.2 195.9 74.8 185 70C173.9 65.2 162.1 62.2 150 62C138 61.8 126.1 64.3 115 69C103.8 73.7 93.6 80.5 85 89C75.9 98 68.8 108.7 63 120C56.5 132.7 51.7 146.2 48 160C44.5 173.1 42.1 186.5 41.5 200C41 210.7 41.6 221.5 44 232C46.9 244.9 52.4 257.1 60 268C68 279.5 78.2 289.4 90 297C102.2 304.8 115.9 309.9 130 313C143.1 315.8 156.6 316.9 170 316.5C183.5 316.1 196.9 314.3 210 311C220.2 308.4 230.2 305 240 301C248.5 297.5 256.9 293.5 265 289L260 240L279 222Z"/></clipPath><linearGradient id="grump-body" x1="120" y1="185" x2="190" y2="290" gradientUnits="userSpaceOnUse"><stop stop-color="#496153"/><stop offset="1" stop-color="#3d5448"/></linearGradient></defs></svg>
    <div class="ctx-menu" hidden></div>
    <div class="pick" hidden role="dialog" aria-label="Context"><div class="pick-row"></div><div class="pick-foot"><button type="button" class="pick-edit">Edit</button></div></div>
    <div class="veil" aria-hidden="true"></div>
    <section class="cx" hidden></section>
    <section class="pf" hidden><div class="pf-head"><img src="img/alex.jpg" alt=""><div class="pf-id"><div class="pf-name"><h1>${ME}</h1><input class="pf-school" data-me="school" aria-label="School" placeholder="School" maxlength="24" autocomplete="off" spellcheck="false"></div><input class="pf-bio" data-me="bio" aria-label="Bio" placeholder="Bio" maxlength="80" autocomplete="off"><p class="pf-stats"></p></div><div class="pf-set"><button type="button" class="mode" aria-label="Settings" aria-haspopup="menu" aria-expanded="false">${I.gear}</button><div class="set-menu" role="menu" hidden><a class="pf-cx" role="menuitem" href="#contexts"></a></div></div></div><div class="pf-body"></div></section>
    <main class="stage">
      <div class="ask">
        <nav class="crumbs" aria-label="Topics" hidden></nav>
        <ol class="thread" aria-label="Earlier" hidden></ol>
        <div class="hub"></div>
        <div class="rr-box"></div>
        <p class="air-said"></p>
        <p class="say" aria-live="polite"></p>
        <div class="tags" aria-label="Heard"></div>
      </div>
      <section class="found" aria-live="polite"></section>
    </main>
    <div class="dock">
      <div class="hero"><div class="air-sheet" aria-hidden="true"><div class="air-in">
        <div class="air-ask"><p class="air-prompt"></p><button type="button" class="air-shuf" aria-label="Another">${I.shuffle}</button></div>
        <div class="air-kind" role="radiogroup" aria-label="Kind"><button type="button" role="radio" data-k="thought">Thought</button><button type="button" role="radio" data-k="story">Story</button><button type="button" role="radio" data-k="advice">Advice</button></div>
      </div></div><span class="perch"><span class="flock" aria-hidden="true"></span><holo-mic-orb class="mic" size="104" source="mic" label-start="Speak" label-stop="Done"></holo-mic-orb><button type="button" class="kick bird" aria-haspopup="true" aria-expanded="false" hidden><span class="sr"></span>${BIRD}</button><button type="button" class="reply-to"></button><span class="mic-name">Record</span></span>
      <div class="q"><button type="button" class="asked"></button><button type="button" class="shuffle" aria-label="Shuffle">${I.shuffle}</button><button type="button" class="type-q" aria-label="Type">${I.keyboard}</button><input class="q-edit" type="text" aria-label="Question" autocomplete="off" spellcheck="true" hidden><button type="button" class="q-send" aria-label="Send" hidden>${I.send}</button></div>
      <div class="air-acts"><button type="button" class="air-start"><i></i>Start</button><button type="button" class="air-x">Cancel</button></div></div>
      <nav class="map" aria-label="Topics"><div class="map-head"><span class="map-here">Explore</span><div class="map-side" role="tablist" aria-label="Explore"><button type="button" role="tab" data-side="work" aria-selected="true">Work</button><button type="button" role="tab" data-side="life" aria-selected="false">Life</button></div><button type="button" class="map-back" hidden>${I.back}<span></span></button><span class="map-sub"></span><button type="button" class="map-go" hidden>Search</button></div><div class="tiles"></div><button type="button" class="see-more map-more" hidden>More</button></nav>
    </div>
    <textarea class="keys" aria-label="Ask" rows="1" autocomplete="off" autocapitalize="sentences" spellcheck="false"></textarea>
    <footer class="player" hidden>
      <div class="pl-bar"><i></i></div>
      <div class="pl-in"><div class="pl-now" role="button" tabindex="0" aria-label="Open story"><b></b><span></span></div>
        <div class="pl-ctl"><button type="button" data-pl="prev" aria-label="Previous">${I.prev}</button><button type="button" class="pl-play" data-pl="toggle" aria-label="Pause">${I.pause}</button><button type="button" data-pl="next" aria-label="Next">${I.next}</button></div><button type="button" class="pl-deeper" data-pl="deeper" hidden>Next part</button></div>
    </footer>`;
  const modeEl = $(".mode");
  let theme = "light"; // no dark mode in the prototype
  function setTheme(t) {
    theme = t; document.documentElement.dataset.theme = t;
    $(".mic")?.setAttribute("theme", t === "dark" ? "light" : "dark"); // inverted: dark orb and cards on the white page, light on the dark
  }
  setTheme(theme);
  // the gear on the profile: contexts
  const setMenu = $(".set-menu"), openSet = (on) => { setMenu.hidden = !on; modeEl.setAttribute("aria-expanded", String(on)); if (on) $("a", setMenu).focus({ preventScroll: true }); };
  modeEl.addEventListener("click", () => openSet(setMenu.hidden));
  document.addEventListener("click", (e) => { if (!setMenu.hidden && !e.target.closest(".pf-set")) openSet(false); });
  window.addEventListener("hashchange", () => openSet(false));
  $(".pf-set").addEventListener("keydown", (e) => {
    if (setMenu.hidden) return;
    if (e.key === "Escape") { openSet(false); modeEl.focus(); }
    if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const all = $$("a,button", setMenu); all[(all.indexOf(document.activeElement) + (e.key === "ArrowUp" ? all.length - 1 : 1)) % all.length].focus(); }
  });
  const sayEl = $(".say"), tagsEl = $(".tags"), foundEl = $(".found"), micEl = $(".mic"), askedEl = $(".asked"), keys = $(".keys");

  function setPhase(p) {
    homeHero();
    if (p === "idle") flock(0);
    phase = p; document.body.dataset.phase = p; if (p !== "idle") document.body.classList.remove("landed"); requestAnimationFrame(() => onScroll?.());
    if (micEl.listening !== (p === "listening")) micEl.listening = p === "listening";
    micEl.setAttribute("size", p === "matching" || p === "results" ? "52" : p === "idle" ? (innerWidth <= 640 ? "88" : "104") : "76");
    if (p === "idle" && typeof air !== "undefined") { if (typeof airReady !== "undefined") airReady = false; document.body.classList.remove("air-ready"); air = false; aired = false; clearInterval(airTick); document.body.classList.remove("air"); const ag = $(".air-go span"); if (ag) ag.textContent = "Record"; }
    if (p === "idle") { turns = []; $(".thread") && ($(".thread").hidden = true); said = interim = ""; keys.value = ""; foundEl.innerHTML = ""; paint(); if (!shown || !pool().includes(shown)) cycleAsked(!shown); } else clearTimeout(askTimer);
    if (p === "idle") { paintWaiting(); setRr(""); draft = null; }
    // the theme or the window changed while Explore was away
    const te = $(".tiles");
    if (p === "idle" && te && te.dataset.w != null && te.clientWidth && +te.dataset.w !== te.clientWidth) { te.classList.add("still"); drawTiles(); te.offsetWidth; te.classList.remove("still"); }
  }

  // what's been said so far, with what it recognized marked, and those things listed under it
  // Each word fades in once. The text is redrawn on every change, so a word remembers when it first appeared and its
  // fade picks up where it was (a negative delay) instead of starting over; an underline does the same.
  let born = [], underBorn = new Map(), sizeFor = 0;
  function paint() {
    const spans = spansIn(said), t = performance.now();
    let html = "", at = 0, n = 0;
    const age = (b) => `style="animation-delay:-${Math.min(2000, Math.round(t - b))}ms"`;
    const words = (text) => text.replace(/\S+|\s+/g, (tok) => { if (/^\s/.test(tok)) return tok; const i = n++; if (born[i] == null) born[i] = t; return `<span class="w" ${age(born[i])}>${esc(tok)}</span>`; });
    spans.forEach((s) => { const k = `${s.key}:${s.a}`; if (!underBorn.has(k)) underBorn.set(k, t); html += words(said.slice(at, s.a)) + `<mark ${age(underBorn.get(k))}>${words(said.slice(s.a, s.b))}</mark>`; at = s.b; });
    html += words(said.slice(at));
    born.length = n;
    sayEl.innerHTML = html + (interim ? `<span class="soft">${said && !/\s$/.test(said) ? " " : ""}${esc(interim)}</span>` : "");
    const len = Math.max(sizeFor, said.length + interim.length); // when the whole question is known, its size is set once, up front
    sayEl.dataset.len = len > 170 ? "long" : len > 90 ? "mid" : "short";
    const labels = [...new Map(spans.map((s) => [s.key, s.label])).entries()];
    const have = new Set($$("span", tagsEl).map((x) => x.dataset.k));
    labels.forEach(([k, label]) => { if (!have.has(k)) tagsEl.insertAdjacentHTML("beforeend", `<span data-k="${k}">${esc(label)}</span>`); });
    $$("span", tagsEl).forEach((x) => { if (!labels.some(([k]) => k === x.dataset.k)) x.remove(); });
  }

  // ---- asking
  let air = false, airAt = 0, airTick = 0, aired = false, airMeta = null;
  function listen(onAir = false, more = null) { // more: what's been said already, when there's something to add
    homeHero(); // before the answer showing is kept in the thread
    if (aired) { aired = false; said = ""; }
    air = onAir; document.body.classList.toggle("air", air); if (!air) { airMeta = null; $(".air-said").textContent = ""; }
    from = null; $(".crumbs").hidden = true; stopPlaying(); clearTimeout(saying); window.scrollTo(0, 0); document.body.classList.remove("scrolled");
    findTimers.forEach(clearTimeout);
    if ((phase === "results" || phase === "matching") && said.trim() && !aired) {
      if (phase === "matching") show();
      hidePop(true); turns.push(turnNow());
    } else turns = [];
    paintThread(); toNow();
    said = interim = ""; keys.value = ""; tagsEl.innerHTML = ""; foundEl.innerHTML = ""; born = []; underBorn = new Map(); sizeFor = 0;
    if (more) said = keys.value = more.text;
    setRr(""); setPhase("listening"); paint(); keys.focus({ preventScroll: true });
    clearInterval(airTick);
    if (air) { flock(airMeta?.who ? 1 : 14); airAt = Date.now() - (more?.took || 0); const clock = () => { $(".air-go span").textContent = clockOf(Date.now() - airAt); }; clock(); airTick = setInterval(clock, 500); }
    if (!SR) return;
    let carry = said;
    const start = () => {
      const r = new SR(); r.continuous = true; r.interimResults = true; r.lang = "en-US";
      r.onresult = (e) => {
        let fin = "", inter = "";
        for (const x of e.results) (x.isFinal ? (fin += x[0].transcript) : (inter += x[0].transcript));
        said = [carry, fin.trim()].filter(Boolean).join(" "); interim = inter.trim(); keys.value = said; paint();
        clearTimeout(quiet); if (!air) quiet = setTimeout(done, 2400); // a pause ends a question; on air it keeps going
      };
      r.onerror = () => { if (rec === r) rec = null; };
      r.onend = () => { if (rec !== r) return; rec = null; if (air && phase === "listening") { carry = said; try { rec = start(); } catch {} } };
      r.start(); return r;
    };
    try { rec = start(); } catch { rec = null; }
  }
  function done() {
    clearTimeout(quiet); clearTimeout(saying);
    if (rec) { const r = rec; rec = null; try { r.stop(); } catch {} }
    said = (said + (interim ? " " + interim : "")).trim(); interim = "";
    if (air) return offAir();
    if (!said && turns.length) return back();
    if (!said) return setPhase("idle");
    find();
  }
  // one of the questions other people asked, said for you a word at a time
  function sayFor(text) {
    listen(); if (rec) { try { rec.abort(); } catch {} rec = null; }
    // said at a speaking pace: longer words take longer, and it breathes at commas and full stops
    const words = text.split(" "); let i = 0; sizeFor = text.length;
    const step = () => { said = words.slice(0, ++i).join(" "); keys.value = said; paint();
      if (i >= words.length) { saying = setTimeout(done, 900); return; }
      const w = words[i - 1]; saying = setTimeout(step, 70 + w.length * 11 + (/[.?!]$/.test(w) ? 320 : /[,;:]$/.test(w) ? 170 : 0)); };
    saying = setTimeout(step, 250);
  }
  // one question at a time: from the chosen topic, or from everything people asked; only ones that find stories from
  // several people (three or more)
  // (and whose words are all in them: "video games" turns up stories about video games, not board games)
  const storied = new Map(), storyWords = new WeakMap();
  const storyWordsIn = (v) => { if (!storyWords.has(v)) storyWords.set(v, new Set(window.SEARCH.tokens(`${v.title} ${v.gist || ""} ${(v.tags || []).join(" ")} ${v.role || ""} ${(v.segs || []).map((x) => x.text).join(" ")}`))); return storyWords.get(v); };
  const hasStories = (q) => {
    if (storied.has(q)) return storied.get(q);
    const got = match(q, ""); let ok = new Set(got.flatMap((v) => v.people || (v.turns ? v.turns.map((t) => t[0]) : [v.who || v.id]))).size >= 3;
    if (ok && SEARCHED && window.SEARCH.partsOf) {
      const words = window.SEARCH.partsOf(q, spansIn).filter((x) => x.terms.length && !x.concept);
      ok = words.every((x) => got.some((v) => x.terms.some((w) => storyWordsIn(v).has(w))));
    }
    storied.set(q, ok); return ok;
  };
  // a topic none of whose questions find stories borrows the landing page's
  const pool = () => { if (airOpen) return poolAll(); for (const list of [poolAll(), topAll()]) { const some = list.filter(hasStories); if (some.length) return some; } return poolAll(); };
  const topAll = () => (side === "life" ? window.LIFE_ASKED || qsOf(TOPICS[0]) : ctxQs().length ? ctxQs() : [...new Set([...ASKED, ...Object.values(ASKED_IN).flat()])]);
  const poolAll = () => {
    if (airOpen) return AIR_ITEMS.map((x) => x.qs[0]);
    if (open < 0) return topAll();
    if (mid < 0) return qsOf(TOPICS[open]);
    const m = TOPICS[open].subs[mid];
    return sub < 0 ? [...new Set([...m.subs.flatMap((a) => a.qs), ...(ASKED_IN[m.name] || [])])] : m.subs[sub].qs;
  };
  let shown = "";
  // a new question every 7 seconds on the landing page; it waits while the pointer is on the question, the page is
  // scrolled past it, or the tab is in the background. Any change (shuffle, a topic) starts the 7 seconds over
  let autoTimer = 0, onQ = false;
  const autoNext = () => {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(function tick() {
      if (phase !== "idle") return;
      if (onQ || qEditing || window.scrollY > 40 || document.hidden || location.hash) { autoTimer = setTimeout(tick, 1000); return; }
      cycleAsked();
    }, 7000);
  };
  function cycleAsked(fresh) {
    autoNext();
    const list = pool(), others = list.filter((q) => q !== shown);
    const next = fresh && open < 0 && !shown ? list[0] : others[Math.floor(Math.random() * others.length)] || list[0];
    clearTimeout(askTimer); askedEl.classList.add("out");
    askTimer = setTimeout(() => { shown = next; typeAsked(next); askedEl.classList.remove("out"); }, shown ? 160 : 0);
  }
  // the sample question types itself in: every letter is laid out from the start (so nothing reflows) and each one
  // eases in a beat after the one before; no caret
  function typeAsked(text) {
    const step = Math.min(20, 1200 / Math.max(1, text.length));
    askedEl.setAttribute("aria-label", text);
    askedEl.innerHTML = [...text].map((c, i) => `<span class="ch" aria-hidden="true" style="--d:${Math.round(i * step)}ms">${esc(c)}</span>`).join("");
    fitAsked();
  }
  // the bar keeps its size: a long question is set a little smaller until all of it fits, a third line as a last resort
  function fitAsked() {
    const s = askedEl.style; s.fontSize = s.lineHeight = s.webkitLineClamp = "";
    const fits = () => askedEl.scrollHeight <= askedEl.clientHeight + 1, base = parseFloat(getComputedStyle(askedEl).fontSize);
    for (const px of [base - 1, base - 2, base - 3]) { if (fits()) return; s.fontSize = `${px}px`; }
    if (!fits()) { s.webkitLineClamp = "3"; s.lineHeight = "1.18"; }
  }

  // ---- finding: the counts climb while it looks, then the pieces arrive
  let askAs = "", askMust = "", asked = "", focus = ""; // asked: what the shown results were searched as // a follow-up searched as more than it says ("Is anyone worried?" about what came before)
  let pathCtx = ""; // the topic and sub-topic an angle was opened from, so its matches take in the whole sub-topic
  // ---- finding: everyone who has said something drifts in a field; the people who speak to the question light up one
  // by one, then gather into a row. Three numbers climb as they're found: people, perspectives (the pieces), minutes
  const FIELD = (() => { const all = [...new Set((window.VOICES || []).flatMap((v) => v.people || [v.who]))]; while (all.length < 44) all.push(""); return all; })();
  const rnd = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const faceOf = (p) => (FACE[p] ? `<img src="${FACE[p]}" alt="">` : `<span>${esc((p || "?")[0])}</span>`);
  // people who leave messages have a picture (avatars.js)
  const picOf = (p) => (window.FACES[p] ? `<img src="${window.FACES[p]}" alt="">` : faceOf(p));
  let findTimers = [];
  // ---- on air: thoughts said out loud, shown as they're said, then kept (in this browser) or let go
  const clockOf = (ms) => { const t = Math.floor(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  const AIRED = "unnamed-proto2:aired";
  function offAir() {
    clearInterval(airTick); const took = Date.now() - airAt;
    air = false; document.body.classList.remove("air");
    if (!said) return draft ? editAir() : airMeta?.rec ? openRec(true) : setPhase("idle");
    draft = { title: autoTitle(said, airMeta?.prompt), topic: airMeta?.topic || "", ...draft, text: said, took };
    if (!draft.topic) draft.topic = topicOf(draft.title, said);
    editAir();
  }
  const autoTitle = (text, prompt) => prompt || sentences(text)[0].split(/\s+/).slice(0, 9).join(" ").replace(/[.,;:]+$/, "");
  // what was said, to be changed before it goes out: its title, its topic, its words; the mic adds to the end of it
  let draft = null;
  function editAir() {
    aired = true; turns = []; paintThread(); setPhase("results"); setRr("edit"); micEl.setAttribute("label-start", "Add more");
    const to = airMeta?.who || airMeta?.chat, topics = ALL_TOPICS.map((t) => t.name).sort();
    if (!topics.includes(draft.topic)) topics.push(draft.topic);
    foundEl.innerHTML = `<div class="ed">${to ? `<p class="ed-to">${$(".air-said").innerHTML}</p>` : `<label class="ed-topic"><select aria-label="Topic">${topics.map((t) => `<option${t === draft.topic ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>${I.back}</label>
      <textarea class="ed-title" rows="1" aria-label="Title" maxlength="120">${esc(draft.title)}</textarea>`}
      <textarea class="ed-text" rows="1" aria-label="Story">${esc(draft.text)}</textarea>
      <div class="aired-go"><button type="button" class="aired-keep">${airMeta?.who ? `Send to ${esc(airMeta.who)}` : to ? "Send" : "Post"}</button><button type="button" class="aired-toss">Discard</button><time>${clockOf(draft.took)}</time></div></div>`;
    const fit = (el) => { if (!el) return; el.style.height = "0"; el.style.height = `${el.scrollHeight}px`; }, post = $(".aired-keep", foundEl), title = $(".ed-title", foundEl), text = $(".ed-text", foundEl);
    [title, text].forEach(fit);
    title?.addEventListener("input", () => { draft.title = title.value.replace(/\n/g, " "); fit(title); });
    title?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); title.blur(); } });
    text.addEventListener("input", () => { draft.text = text.value; fit(text); post.disabled = !text.value.trim(); });
    $("select", foundEl)?.addEventListener("change", (e) => { draft.topic = e.target.value; });
    post.addEventListener("click", () => {
      const at = new Date().toISOString(), words = draft.text.replace(/\s+/g, " ").trim(), list = stored(AIRED);
      list.unshift({ at, text: words, secs: Math.max(1, Math.round(draft.took / 1000)), kind: airMeta?.kind, prompt: airMeta?.prompt, who: airMeta?.who, ...(to ? {} : { title: draft.title.trim() || autoTitle(words), topic: draft.topic }) });
      localStorage.setItem(AIRED, JSON.stringify(list.slice(0, 200)));
      draft = null; cheer();
      if (to) { $(".aired-go", foundEl).innerHTML = '<span class="aired-done">Sent</span>'; setTimeout(() => { if (aired && phase === "results") setPhase("idle"); }, 1800); return; }
      setRr("posted"); foundEl.innerHTML = '<div class="ed"><h2>Posted</h2><div class="aired-go"><button type="button" class="aired-keep">View</button><button type="button" class="aired-toss">Done</button></div></div>';
      $(".aired-keep", foundEl).addEventListener("click", () => { setPhase("idle"); location.hash = "profile/s/r-" + Date.parse(at).toString(36); });
      $(".aired-toss", foundEl).addEventListener("click", () => setPhase("idle"));
      $(".aired-keep", foundEl).focus({ preventScroll: true });
    });
    $(".aired-toss", foundEl).addEventListener("click", () => setPhase("idle"));
  }

  // ---- the record page: hello, then a topic, a part of it, and a question to start from. The mic starts from any of them
  let rr = ""; // "ask" before recording, "edit" after it, then "posted"
  function setRr(x) { rr = x; ["ask", "edit", "posted"].forEach((k) => document.body.classList.toggle("rr-" + k, k === x)); if (!x) micEl.setAttribute("label-start", "Speak"); }
  let rrT = null, rrM = null, rrQ = "", rrAll = false;
  // a sub-topic, as it's said in a sentence
  const SAID_AS = { "First 90 days": "the first 90 days", "LinkedIn profile": "your LinkedIn profile", Portfolio: "your portfolio", "Personal website": "your personal website", "Online presence": "your online presence", LSAT: "the LSAT", MBA: "an MBA", "College ROI": "whether college pays off", "Cost of living": "the cost of living", "Small business": "running a small business", "Creator economy": "the creator economy", "Return to office": "going back to the office", "Travel industry": "the travel industry", "Foreign service": "the foreign service", Policy: "policy work", Nonprofits: "nonprofit work", "Federal government": "working in federal government", "State government": "working in state government", "Local government": "working in local government", Databases: "working with databases", "Emergency medical services": "EMS work", "Physician assistant": "being a physician assistant", "PhD programs": "a PhD", "First-generation professionals": "being first-generation at work", "Women in tech": "being a woman in tech", "LGBTQ+ professionals": "being LGBTQ+ at work", "Immigrant professionals": "being an immigrant at work", "H-1B": "the H-1B" };
  function startsFor(t, m) {
    const x = SAID_AS[m.name] || AS_WORK[m.name] || lc(m.name);
    return /Careers$|Trades$/.test(t.name)
      ? [`What is ${x} like day to day?`, `How did you get into ${x}?`, `What do you wish you'd known before ${x}?`, `What do people get wrong about ${x}?`]
      : [`What did you learn about ${x} the hard way?`, `What would you tell a friend about ${x}?`, `What surprised you about ${x}?`, `What did you change your mind about with ${x}?`];
  }
  function openRec(still) {
    stopPlaying(); clearTimeout(saying); clearTimeout(askTimer); draft = null; aired = false;
    if (!still) { rrT = rrM = null; rrQ = ""; }
    said = interim = ""; keys.value = ""; tagsEl.innerHTML = ""; foundEl.innerHTML = ""; $(".air-said").textContent = ""; clearSay();
    setPhase("listening"); setRr("ask"); micEl.listening = false; document.body.classList.add("air");
    window.scrollTo(0, 0); drawRec();
  }
  function drawRec(focus) {
    const few = SMALL.matches ? 6 : 10, h = new Date().getHours(), hello = h < 5 || h >= 18 ? "evening" : h < 12 ? "morning" : "afternoon";
    const pills = (list) => { const l = rrAll || list.length <= few + 1 ? list : list.slice(0, few); return `<div class="rr-pills">${l.map((x) => `<button type="button" class="rr-pill" data-n="${esc(x.name)}">${esc(x.name)}</button>`).join("")}${l.length < list.length ? '<button type="button" class="rr-more">More</button>' : ""}</div>`; };
    // what they talk about already comes first
    const mine = rrT ? [] : myTopics(myStories()).map((t) => ALL_TOPICS.find((x) => x.name === t.name)).filter(Boolean);
    $(".rr-box").innerHTML = (rrT ? `<button type="button" class="rr-back">${I.back}<span>${rrM ? esc(rrT.name) : "Topics"}</span></button>` : "")
      + (rrM ? `<div class="rr-q"><h2>${esc(rrQ)}</h2><button type="button" class="rr-shuf" aria-label="Another">${I.shuffle}</button></div>`
        : rrT ? `<h2>${esc(rrT.name)}</h2>${pills(rrT.subs)}`
        : `<h2>Good ${hello}, ${ME}</h2><p>What do you want to talk about?</p>${pills([...mine, ...ALL_TOPICS.filter((t) => !mine.includes(t))])}`);
    if (!STILL.matches) [...$(".rr-box").children].forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 460, delay: i * 70, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" }));
    if (focus) $(".rr-box .rr-shuf, .rr-box .rr-pill")?.focus({ preventScroll: true });
    flock(rrM ? 11 : rrT ? 8 : 5);
  }
  function recBack() { rrAll = false; if (rrM) rrM = null; else if (rrT) rrT = null; else return toAir(); drawRec(true); }
  function startRec() { airMeta = { kind: "thought", prompt: rrM ? rrQ : "", who: null, chat: false, rec: true, topic: rrT?.name || "" }; $(".air-said").textContent = rrM ? rrQ : rrT ? rrT.name : ""; listen(true); }
  $(".rr-box").addEventListener("click", (e) => {
    const on = (q) => e.target.closest(q), b = on(".rr-pill");
    if (on(".rr-back")) return recBack();
    if (on(".rr-more")) { rrAll = true; const n = $$(".rr-pill").length; drawRec(); return $$(".rr-pill")[n]?.focus({ preventScroll: true }); }
    if (on(".rr-shuf")) { const l = startsFor(rrT, rrM); rrQ = l[(l.indexOf(rrQ) + 1) % l.length]; return drawRec(true); }
    if (!b) return;
    rrAll = false;
    if (!rrT) rrT = ALL_TOPICS.find((t) => t.name === b.dataset.n); else { rrM = rrT.subs.find((m) => m.name === b.dataset.n); rrQ = startsFor(rrT, rrM)[0]; }
    window.scrollTo(0, 0); drawRec(true);
  });

  // ---- the flock: other people's birds come in from either side and settle around the mic, facing it. A few are there
  // to say hello, more come as a topic is chosen, and everyone is there to listen. Answering one person, it's theirs alone.
  // Each place is [side, from the mic's edge, above its foot, size]; the ones behind are smaller and higher
  const SPOTS = [[1, 22, 0, 1], [-1, 26, 0, .96], [1, 74, -3, .92], [-1, 78, 2, 1], [1, 128, 1, 1], [-1, 132, -2, .9], [1, 50, 25, .72], [-1, 54, 25, .72], [1, 182, -2, .9], [-1, 184, 1, .98], [1, 104, 26, .7], [-1, 108, 25, .72], [1, 234, 1, .96], [-1, 236, -2, .9]];
  const SPOTS_S = [[1, 12, 0, .88], [-1, 14, 0, .86], [1, 52, -2, .8], [-1, 54, 1, .86], [1, 91, 1, .84], [-1, 93, -2, .8], [1, 34, 21, .62], [-1, 36, 21, .62]];
  const flyer = (k) => KINDS[k][1];
  const CAST = ["bird", "peng", "chick", "prof", "heart", "sleepy", "shy", "grump", "chick", "heart", "bird", "prof", "shy", "peng"];
  const ease = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  // one flight, worked out frame by frame. The body follows a curve, tips its nose to where it's going and rises a little
  // on every downbeat; the wings beat, rest in a glide, and beat fast again to land. p: the curve's four points;
  // out: leaving rather than arriving
  function fly(el, { p, ms, wait = 0, seed, out }) {
    const keep2 = !!$(".b[data-k=\"shy\"]", el), side = +el.dataset.side, n = Math.round(ms / 15), face = out ? -side : side, at = [], wings = [[], [], []], legs = [], body = [];
    const spot = (u) => [0, 1].map((k) => (1 - u) ** 3 * p[0][k] + 3 * (1 - u) ** 2 * u * p[1][k] + 3 * (1 - u) * u * u * p[2][k] + u ** 3 * p[3][k]);
    // arriving, it slows all the way in and is down with a moment to spare; leaving, it crouches, then gathers speed
    const along = out ? (t) => Math.max(0, (t - 0.11) / 0.89) ** 1.75 : (t) => 1 - (1 - Math.min(1, t / 0.9)) ** 1.75;
    const glideAt = 0.3 + rnd(seed + 5) * 0.12, glideTo = glideAt + 0.13 + rnd(seed + 6) * 0.1; let beat = rnd(seed + 7) * 6;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = along(t), [x, y] = spot(u), [x2, y2] = spot(Math.min(1, u + 0.02)), [x1, y1] = spot(Math.max(0, u - 0.02));
      const open = out ? ease(0.03, 0.14, t) : 1 - ease(0.86, 0.97, t), glide = out ? 0 : ease(glideAt - 0.05, glideAt + 0.04, t) * (1 - ease(glideTo - 0.03, glideTo + 0.05, t));
      beat += ((out ? 7.4 - 2 * t : 5.4 + 3.4 * ease(0.55, 0.8, t)) * Math.PI * 2 * ms) / n / 1000;
      const lift = Math.sin(beat), power = open * (1 - 0.88 * glide);
      const slope = (Math.atan2(y1 - y2, Math.abs(x2 - x1) + 14) * 180) / Math.PI, flare = out ? 0 : 24 * ease(0.58, 0.78, t) * (1 - ease(0.8, 0.93, t));
      const nose = Math.max(-24, Math.min(34, slope * 0.55)) * open + flare + lift * 1.6 * power;
      const dip = out ? 4 * ease(0, 0.06, t) * (1 - ease(0.08, 0.14, t)) : 2.6 * ease(0.88, 0.92, t) * (1 - ease(0.93, 1, t)), far = out ? 1 - 0.22 * u : 0.78 + 0.22 * Math.min(1, u * 1.15);
      at.push({ transform: `translate(${x.toFixed(1)}px,${(y + dip - lift * 4.2 * power).toFixed(1)}px) rotate(${(face * nose).toFixed(1)}deg) scale(${far.toFixed(3)})`, opacity: (out ? 1 - ease(0.82, 1, t) : ease(0, 0.1, t)).toFixed(2) });
      // up on the upbeat, down past the belly on the downbeat; the far wing a hair behind
      const wing = (l) => (-20 - 62 * l) * power + -26 * glide * open, w = wing(-Math.sin(beat)), w2 = wing(-Math.sin(beat - 0.35));
      wings[0].push({ transform: `rotate(${w.toFixed(1)}deg) scale(${(1 + 0.62 * open).toFixed(2)},${(1 + 0.22 * open).toFixed(2)})` });
      wings[1].push({ transform: `translate(${(-3 * open).toFixed(1)}px,${(-1.5 * open).toFixed(1)}px) rotate(${w2.toFixed(1)}deg) scale(${(1 + 0.55 * open).toFixed(2)},${(1 + 0.16 * open).toFixed(2)})`, opacity: keep2 ? 1 : ease(0, 0.3, open).toFixed(2) });
      wings[2].push({ left: -w * 0.7, right: w, open });
      const tuck = out ? ease(0.12, 0.26, t) : 1 - ease(0.66, 0.84, t); legs.push({ transform: `translate(${(5 * tuck).toFixed(1)}px,0) scaleY(${(1 - 0.62 * tuck).toFixed(2)})` });
      const press = dip / 4; body.push({ transform: `scale(${(1 + 0.05 * press).toFixed(3)},${(1 - 0.08 * press).toFixed(3)})` });
    }
    const how = { duration: ms, delay: wait, fill: out ? "both" : "backwards" }, peng = $(".b-fin", el), hang = $(".owl", el) ? 48 : 0;
    [[".b-legs", legs], [".b-body", body], ...(peng ? [[".b-tail", wings[2].map((k) => ({ transform: `rotate(${(k.right - hang * k.open).toFixed(1)}deg)` }))], [".b-fin", wings[2].map((k) => ({ transform: `rotate(${((hang ? -k.right : k.left) + hang * k.open).toFixed(1)}deg)` }))]] : [[".b-wing", wings[0]], [".b-wing2", wings[1]]])].forEach(([q, frames]) => $(q, el).animate(frames, how));
    return $("i", el).animate(at, how);
  }
  // off again: a crouch, a turn, and away over the side it came from. From mid-air, it goes from where it is
  function flyOff(el, i) {
    const side = +el.dataset.side, body = $("i", el), m = new DOMMatrix(getComputedStyle(body).transform), k = rnd(i + 21), W = Math.min(720, window.innerWidth / 2 + 90), wait = i * 34 + k * 160;
    el.classList.add("off"); el.getAnimations({ subtree: true }).forEach((a) => { if (!a.animationName) a.cancel(); });
    $("b", el).animate([{ transform: `scaleX(${side})` }, { transform: `scaleX(${-side})` }], { duration: 200, delay: wait, easing: "ease-in-out", fill: "both" });
    fly(el, { p: [[m.e, m.f], [m.e + side * (14 + k * 30), m.f - 70 - k * 60], [side * W * 0.42, -120 - k * 130], [side * W, -210 - rnd(i + 4) * 260]], ms: 1150 + k * 420, wait, seed: i, out: true }).onfinish = () => el.remove();
  }
  function flock(n) {
    const box = $(".flock"), spots = SMALL.matches ? SPOTS_S : SPOTS, have = $$(".fl:not(.off)", box), want = Math.min(spots.length, SMALL.matches && n > 1 ? Math.ceil(n * 0.58) : n);
    if (!n) {
      // the mic is about to be somewhere else, so they leave from a layer of their own, held where they were
      if (have.length && !STILL.matches && box.offsetParent) {
        const sky = document.createElement("div"), at = have.map((el) => el.getBoundingClientRect()); sky.className = "sky"; sky.setAttribute("aria-hidden", "true"); document.body.append(sky);
        const was = have.map((el) => getComputedStyle($("i", el)).transform);
        have.forEach((el, i) => { el.style.left = `${at[i].left}px`; el.style.top = `${at[i].top}px`; el.style.right = el.style.bottom = "auto"; sky.append(el); $("i", el).style.transform = was[i]; flyOff(el, i); });
        setTimeout(() => sky.remove(), 2800);
      }
      box.innerHTML = ""; return;
    }
    have.slice(want).forEach((el, i) => (STILL.matches ? el.remove() : flyOff(el, i)));
    for (let i = have.length; i < want; i++) {
      const [side, x, y, z] = spots[i], kind = CAST[i], el = document.createElement("span");
      el.className = "fl"; el.dataset.side = side;
      el.style.cssText = `--x:${x}px;--y:${y}px;--z:${z};--t:${(-i * 1.37).toFixed(2)}s;z-index:${y > 15 ? 0 : 1};${side > 0 ? "left:calc(100% + var(--x))" : "right:calc(100% + var(--x))"};${varsOf(kind)}`;
      el.innerHTML = `<i><b${side < 0 ? ' class="flip"' : ""}>${flyer(kind)}</b></i>`; box.append(el);
      if (STILL.matches) continue;
      // from past the edge of the screen, each at its own height, down through a shallow dip and up onto its place. They
      // come in twos and threes, not one after another on a beat
      const k = i - have.length, a = rnd(i + 3), b = rnd(i + 9), from = side * (Math.min(760, window.innerWidth / 2) - x + (SMALL.matches ? 4 + a * 30 : 40 + a * 120)), up = -(130 + b * 250);
      fly(el, { p: [[from, up], [from * (0.5 + a * 0.2), up * (0.5 + rnd(i + 14) * 0.75)], [side * (50 + b * 110), 14 - rnd(i + 17) * 135], [0, 0]], ms: 1500 + a * 550 + Math.abs(from) * 0.35, wait: (60 + Math.floor(k / 3) * 240 + (k % 3) * 130 + b * 160) * (SMALL.matches ? 0.65 : 1), seed: i });
    }
  }
  // it's out: everyone hops, wings up
  function cheer() {
    if (STILL.matches) return;
    $$(".fl:not(.off)").forEach((el, i) => {
      const how = { duration: 620, delay: (i % 7) * 70 + rnd(i) * 60, iterations: 2, easing: "ease-out" }; el.classList.add("glad");
      $("i", el).animate([{ transform: "none" }, { transform: "translateY(-15px)", offset: 0.35 }, { transform: "none", offset: 0.65 }, { transform: "translateY(-5px)", offset: 0.82 }, { transform: "none" }], how);
      $$(".b-wing,[data-k=\"peng\"] .b-tail", el).forEach((w) => w.animate([{ transform: "none" }, { transform: "rotate(-62deg) scale(1.2,1)", offset: 0.16 }, { transform: "rotate(18deg) scale(1.2,1)", offset: 0.32 }, { transform: "rotate(-48deg) scale(1.15,1)", offset: 0.48 }, { transform: "none", offset: 0.7 }, { transform: "none" }], how));
    });
  }
  // ---- the conversation: each earlier question, with who answered it, above the one being asked now
  let turns = [];
  const turnNow = () => ({ said: said.trim(), results, asked, focus, found: foundEl.innerHTML, tags: tagsEl.innerHTML });
  // what an earlier search said, to read back: its summary as plain text
  const sumText = (html) => { const d = document.createElement("div"); d.innerHTML = html; return d.querySelector(".brief-sum p")?.textContent.trim() || ""; };
  // the one in front sits at the top, the thread above it a scroll up
  const toNow = (smooth) => { const th = $(".thread"); if (!th || th.hidden) return window.scrollTo(0, 0);
    requestAnimationFrame(() => window.scrollTo({ top: Math.max(0, th.getBoundingClientRect().bottom + window.scrollY - 72), behavior: smooth ? "smooth" : "auto" })); };
  function paintThread() {
    const el = $(".thread");
    el.hidden = !turns.length;
    el.innerHTML = turns.map((t, i) => {
      const ppl = []; t.results.forEach((v) => (v.people || [v.who]).forEach((p) => { if (!ppl.includes(p)) ppl.push(p); }));
      const sum = sumText(t.found);
      return `<li class="turn" style="--i:${turns.length - 1 - i}"><p>${esc(t.said)}</p>${sum ? `<p class="turn-sum">${esc(sum)}</p>` : ""}<button type="button" class="turn-a" data-turn="${i}"><span class="turn-faces">${ppl.slice(0, 5).map((p) => `<b>${faceOf(p)}</b>`).join("")}</span>${ppl.length} ${ppl.length === 1 ? "person" : "people"} · ${t.results.length} ${t.results.length === 1 ? "perspective" : "perspectives"}</button></li>`;
    }).join("");
  }
  // back to an earlier search: nothing is let go; the one in front joins the thread, and the earlier one comes forward
  // with an answer showing, the mic and its bar sit above the list (under the summary), to go on with the conversation;
  // any other phase sends them back to the dock
  const heroEl = $(".hero"), dockEl = $(".dock");
  function homeHero() { if (heroEl.parentElement !== dockEl) dockEl.insertBefore(heroEl, dockEl.firstChild); document.body.classList.remove("hero-up"); }
  function placeHero() {
    if (phase !== "results" || air) return;
    const list = $(".list", foundEl), slot = $(".mix", foundEl) || list || null;
    foundEl.insertBefore(heroEl, slot); document.body.classList.add("hero-up");
    const ex = $(".fu span", foundEl)?.textContent || "";
    askedEl.setAttribute("aria-label", "Ask"); askedEl.innerHTML = ex ? `<span class="ex">${esc(ex)}</span>` : "";
  }
  function back(i = turns.length - 1) {
    const t = turns[i]; hidePop(true); homeHero();
    const cur = phase === "results" && said.trim() ? turnNow() : null;
    turns = turns.filter((_, k) => k !== i); if (cur) turns.push(cur);
    clearTimeout(quiet); clearTimeout(saying); if (rec) { try { rec.abort(); } catch {} rec = null; }
    said = t.said; interim = ""; keys.value = ""; results = t.results; asked = t.asked || t.said; focus = t.focus || ""; born = []; underBorn = new Map();
    setPhase("results"); paint(); tagsEl.innerHTML = t.tags; foundEl.innerHTML = t.found; paintThread(); placeHero();
    picks = new Map(); const bs = $(".brief-sum", foundEl); if (bs) bs.outerHTML = sumOf(); $$(".row", foundEl).forEach((r) => { r.hidden = false; });
    toNow();
  }
  document.addEventListener("click", (e) => { const b = e.target.closest(".turn-a"); if (b) { stopPlaying(); back(Number(b.dataset.turn)); } });
  // finding, quietly: a thin line fills as it goes, and each person shows up in a row as their piece is found. The pace
  // is uneven like a real search: a quick first hit, then the rest trickle in, sometimes with a pause
  function find() {
    setPhase("matching"); paint(); paintCrumbs();
    // a follow-up is heard against the conversation so far (not the context), and among equally good matches what
    // hasn't been heard yet comes first
    asked = [askAs || said, askMust].filter(Boolean).join(" "); focus = askMust; results = match(asked, turns.length ? turns.map((t) => t.said).join(" ") : pathCtx || ctxText(ctxNow()), askMust); pathCtx = ""; askAs = askMust = "";
    if (turns.length) { const heard = new Set(turns.flatMap((t) => t.results.map((v) => v.id || v.title))); results = results.map((v, i) => [v, i + (heard.has(v.id || v.title) ? 2.5 : 0)]).sort((a, b) => a[1] - b[1]).map(([v]) => v); }
    findTimers.forEach(clearTimeout); findTimers = [];
    const later = (ms, fn) => findTimers.push(setTimeout(fn, ms));
    const found = []; results.forEach((v) => (v.people || [v.who]).forEach((p) => { if (!found.includes(p)) found.push(p); }));
    const shown = found.slice(0, 12), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
    foundEl.innerHTML = `<div class="gather done" aria-hidden="true">${shown.map((p, k) => `<b class="who" style="left:${17 + k * 28}px;top:20px">${faceOf(p)}</b>`).join("")}</div>
      <p class="count"><span><b data-n="people">0</b> <i data-one="person" data-many="people">people</i></span><span><b data-n="views">0</b> <i data-one="perspective" data-many="perspectives">perspectives</i></span><span><b data-n="mins">0</b> <i data-one="min" data-many="min">min</i></span></p>
      <div class="seek2"><i></i></div>`;
    const who = $$(".who", foundEl), bar = $(".seek2 i", foundEl);
    const set = (k, n) => { const b = $(`[data-n="${k}"]`, foundEl); b.textContent = n; const w = b.nextElementSibling; w.textContent = n === 1 ? w.dataset.one : w.dataset.many; };
    let t = still ? 0 : 160 + Math.random() * 260, secs = 0;
    const ppl = new Set(), n = results.length;
    bar.style.width = "8%"; if (!n) set("mins", 0);
    results.forEach((v, i) => {
      later(t, () => {
        secs += v.clips[clipOf(v)].secs; (v.people || [v.who]).forEach((p) => { ppl.add(p); const k = shown.indexOf(p); if (k >= 0) who[k].classList.add("on"); });
        set("people", ppl.size); set("views", i + 1); set("mins", mins(secs));
        bar.style.width = `${Math.round(12 + 80 * ((i + 1) / n))}%`;
      });
      if (!still) t += 70 + Math.random() * 230 + (Math.random() < 0.22 ? 260 + Math.random() * 380 : 0) + i * 12; // slows a little as it goes
    });
    later(t + (still ? 0 : 280 + Math.random() * 200), () => { bar.style.width = "100%"; });
    later(t + (still ? 0 : 520 + Math.random() * 200), () => { if (phase === "matching") show(); });
  }
  function show() {
    setPhase("results"); paintCrumbs();
    $(".seek2", foundEl)?.remove(); $$(".who", foundEl).forEach((el) => el.classList.add("on"));
    if (!results.length) { $(".count", foundEl)?.remove(); $(".gather", foundEl)?.remove(); return foundEl.insertAdjacentHTML("beforeend", '<p class="none">Nothing on this yet.</p>'); }
    picks = new Map(); foundEl.insertAdjacentHTML("beforeend", briefOf()); if (turns.length) toNow(true);
    foundEl.insertAdjacentHTML("beforeend", `${results.length > 1 ? mixOf() : ""}<ol class="list">${results.map(rowOf).join("")}</ol>`);
    placeHero();
  }

  // the part of a story most about the question is the one a result starts on (the first, when none is)
  const clipAt = new Map();
  const clipOf = (v) => {
    const q = asked || said, key = `${q}|${v.id}`; if (clipAt.has(key)) return clipAt.get(key);
    const want = new Set(window.SEARCH.partsOf(q, spansIn).flatMap((p) => p.terms));
    let best = 0, top = 0;
    v.clips.forEach((c, k) => { const n = window.SEARCH.tokens(v.segs.slice(c.a, c.b).map((x) => x.text).join(" ")).filter((w) => want.has(w)).length; if (n > top) { top = n; best = k; } });
    clipAt.set(key, best); return best;
  };

  // a result says only what it is, who's telling it and how long it takes. Playing it shows the line being said (not
  // the whole transcript) and, in a story told in parts, where it is in the story and the one part that comes next
  // each result has a cover, like a track: its own blend of the palette, or the first photo pinned to it; tapping the
  // story opens it up (the cover alone just plays)
  const COVER = ["#e9b27f", "#f0cb7c", "#a4c795", "#7fb27f", "#2f5a3a"];
  function artCss(v) {
    let h = 0; for (const ch of v.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const a = COVER[h % 4], b = COVER[(h >>> 3) % 5], c = COVER[(h >>> 6) % 4], deg = 100 + (h % 120);
    return `--art:linear-gradient(${deg}deg,${a},${b === a ? COVER[4] : b} 55%,${c})`;
  }
  const artIn = (v) => { const ph = (photos[v.id] || []).slice().sort((x, y) => x.s - y.s)[0]; return `${ph ? `<img src="${ph.src}" alt="">` : ""}<span class="art-i">${I.play}</span>`; };
  const iconIn = (row, icon) => { const t = $(".art-i", row) || $(".play", row); if (t) t.innerHTML = icon; };
  const LIKE_KEY = "unnamed-proto2:likes";
  const liked = new Set((() => { try { return JSON.parse(localStorage.getItem(LIKE_KEY)) || []; } catch { return []; } })());
  const heardHere = new Map();
  const partKey = (v, k) => `${v.id}#${k}`;
  function statsOf(v, k) {
    const key = partKey(v, k); let h = 11; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const base = 40 + (h % 2600), on = liked.has(key);
    return { plays: base + (heardHere.get(key) || 0), likes: Math.round(base * (0.04 + ((h >>> 9) % 9) / 100)) + (on ? 1 : 0), on };
  }
  const tally = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n));
  function statsIn(v, k) {
    const t = statsOf(v, k);
    return `<span class="st-plays" aria-label="${t.plays} plays">${I.tri}${tally(t.plays)}</span><button type="button" class="st-like${t.on ? " on" : ""}" aria-pressed="${t.on}" aria-label="Like">${I.heart}<span>${tally(t.likes)}</span></button>`;
  }
  const statsEl = (v, k) => `<span class="st" data-key="${esc(partKey(v, k))}">${statsIn(v, k)}</span>`;
  function repaintStats(key) {
    const [id, k] = [key.slice(0, key.lastIndexOf("#")), +key.slice(key.lastIndexOf("#") + 1)], v = LIB.find((x) => x.id === id); if (!v) return;
    $$(".st", document).forEach((el) => { if (el.dataset.key === key) el.innerHTML = statsIn(v, k); });
  }
  function likeFrom(btn) {
    const key = btn.closest(".st")?.dataset.key; if (!key) return;
    liked.has(key) ? liked.delete(key) : liked.add(key);
    try { localStorage.setItem(LIKE_KEY, JSON.stringify([...liked])); } catch {}
    repaintStats(key);
    $$(".st", document).forEach((el) => { if (el.dataset.key === key) $(".st-like", el)?.classList.add("pop"); });
  }
  const coverOf = (v) => (photos[v.id] || []).slice().sort((x, y) => x.s - y.s)[0];
  function mixOf() {
    const mins = Math.max(1, Math.round(results.reduce((t, v) => t + v.clips[clipOf(v)].secs, 0) / 60));
    const tiles = results.slice(0, 4).map((v, j) => `<i style="${artCss(v)};--j:${j}">${coverOf(v) ? `<img src="${coverOf(v).src}" alt="">` : ""}</i>`).join("");
    return `<div class="mix"><div class="mix-art" aria-hidden="true">${tiles}</div><div class="mix-t"><b>${results.length} stories</b><span>${mins} min</span></div>
      <button type="button" class="mix-shuf" aria-label="Shuffle">${I.shuffle}</button><button type="button" class="mix-play" aria-label="Play all">${I.play}</button></div>`;
  }
  function paintMix() {
    const b = $(".mix-play", foundEl); if (!b) return;
    const on = now >= 0 && !paused; b.innerHTML = on ? I.pause : I.play; b.setAttribute("aria-label", on ? "Pause" : now >= 0 ? "Play" : "Play all");
  }
  const firstShown = () => Math.max(0, results.findIndex((v) => window.BRIEF.fits(v, picks)));
  function reshuffle(keep) {
    const list = $(".list", foundEl); if (!list || results.length < 2) return false;
    const playing = keep && now >= 0 ? results[now] : null;
    const was = new Map($$(".row", list).filter((r) => !r.hidden).map((r) => [results[+r.dataset.i].id, r.getBoundingClientRect().top]));
    const rest = results.filter((v) => v !== playing), old = rest.map((v) => v.id).join();
    for (let n = 0; n < 4 && rest.map((v) => v.id).join() === old; n++)
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    results.splice(0, results.length, ...(playing ? [playing, ...rest] : rest));
    list.innerHTML = results.map(rowOf).join("");
    list.classList.add("dealing"); clearTimeout(list.dealt); list.dealt = setTimeout(() => list.classList.remove("dealing"), 900);
    $$(".row", list).forEach((r) => { r.style.animation = "none"; r.hidden = !window.BRIEF.fits(results[+r.dataset.i], picks); });
    $$(".row", list).forEach((r, k) => {
      const from = was.get(results[+r.dataset.i].id); if (from == null || r.hidden) return;
      const dy = from - r.getBoundingClientRect().top; if (Math.abs(dy) < 1) return;
      r.style.zIndex = String(100 - k);
      r.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 620, delay: Math.min(k, 8) * 28, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      $(".art", r)?.animate([{ transform: "rotate(0)" }, { transform: `rotate(${dy > 0 ? -8 : 8}deg) scale(1.08)` }, { transform: "none" }], { duration: 620, delay: Math.min(k, 8) * 28 });
    });
    const mix = $(".mix", foundEl); if (mix) { mix.outerHTML = mixOf(); $(".mix", foundEl).classList.add("dealt"); }
    if (playing) { now = 0; markRow(0); paintPlayer(); }
    paintMix();
    return true;
  }
  foundEl.addEventListener("click", (e) => {
    const lk = e.target.closest(".st-like"); if (lk) { likeFrom(lk); return; }
    if (e.target.closest(".mix-play")) { if (now >= 0) toggle(); else { play(firstShown()); openSheet(); } return; }
    if (e.target.closest(".mix-shuf")) { play(-1); if (reshuffle(false)) setTimeout(() => { if (now < 0) { play(firstShown()); openSheet(); } }, 760); }
  });
  function rowOf(v, i) {
    const c = v.clips[clipOf(v)], n = v.clips.length;
    return `<li class="row" data-i="${i}" style="--i:${i}">
        <button type="button" class="play art" data-play="${i}" aria-label="Play ${esc(v.title)}" style="${artCss(v)}">${artIn(v)}</button>
        <div class="rb" data-play="${i}"><b>${esc(v.title)}</b><span>${esc(v.who)}${v.role ? ` · ${esc(v.role)}` : ""}</span></div>
        <div class="rside">${statsEl(v, clipOf(v))}<span class="rk">${clock(c.secs)}${n > 1 ? `<small>${n} parts</small>` : ""}</span></div>
        <div class="now" hidden>${n > 1 ? `<span class="steps" aria-hidden="true">${v.clips.map(() => "<i></i>").join("")}</span>` : ""}<p class="cap"></p>${n > 1 ? `<button type="button" class="nx" data-play="${i}"></button>` : ""}</div></li>`;
  }

  // ---- what they said, in short: who answered and how they feel, a few of their own lines (brief.js); then ways to
  // narrow who you hear from (where they work, how far along, how they feel), and questions to go on with
  // the summary of everyone first; its last line names where they come from, and each of those is a word to tap to hear
  // only from there (any number of them), which re-tells the summary and trims the list
  let picks = new Map();
  const shownNow = () => results.filter((v) => window.BRIEF.fits(v, picks));
  const lowerFirst = (t) => (/^([A-Z0-9]{2,}|PhD|B2B)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
  const andList = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] || "");
  function footOf(k) {
    const g = window.BRIEF.backgrounds(results)[0], n = results.length;
    const count = k === n ? `${n} perspective${n === 1 ? "" : "s"}` : `${k} of ${n} perspectives`;
    if (!g) return `— ${count}`;
    const on = picks.get(g.key) || new Set();
    const word = (x) => `<button type="button" class="pov" data-k="${g.key}" data-v="${esc(x.val)}" aria-pressed="${on.has(x.val)}">${esc(lowerFirst(x.val))}</button>`;
    return `— ${count} in ${andList(g.items.map(word))}`;
  }
  const sumOf = () => { const list = shownNow(); return window.BRIEF.summary(asked || said, list, window.SEARCH.tokens, (t) => window.SEARCH.partsOf(t, spansIn), (v) => results.indexOf(v), focus, footOf(list.length)); };
  const FOLLOW = { ai: ["How is AI changing it?", "AI"], recruiting: ["How does it change hiring?", "hiring"],
    future: ["Is anyone worried?", "worried"], day: ["What's a normal day like?", "day to day"], mentors: ["Who helped them?", "mentor"], startup: ["What about at startups?", "startup"],
    intern: ["What about interns?", "internship"], layoff: ["What about after a layoff?", "laid off"], family: ["What did their families think?", "family"],
    switch: ["Did anyone change direction?", "career change"], better: ["How did they get better?", "getting better"], product: ["What about PMs?", "product manager"],
    swe: ["What about engineers?", "software engineer"], phd: ["What about grad school?", "grad school"], hobby: ["What about outside work?", "hobby"] };
  function followsOf() {
    const q0 = asked || said, already = conceptsIn(q0), have = new Set(results), out = [];
    const words = new Set(window.SEARCH.partsOf(q0, spansIn).flatMap((p) => p.terms)), repeats = (t) => window.SEARCH.tokens(t).some((w) => words.has(w)); // nothing that repeats the question
    // offered only when it changes what you'd hear: someone new, or someone else first
    const tryOne = (q, as, must) => { if (out.length >= 2 || out.some((x) => x.q === q)) return; const r = match(as, q0, must); if (r.length && (r.some((v) => !have.has(v)) || r.length < results.length)) out.push({ q, as, must }); };
    // narrower: what else these answers are about, asked about this
    const near = new Map(); results.forEach((v) => (v.on || []).forEach((k) => { if (!already.includes(k) && FOLLOW[k] && !repeats(FOLLOW[k][1])) near.set(k, (near.get(k) || 0) + 1); }));
    [...near].sort((a, b) => b[1] - a[1]).forEach(([k]) => tryOne(FOLLOW[k][0], q0, FOLLOW[k][1]));
    // beside it: what they're tagged with that wasn't asked
    const tags = new Map();
    results.forEach((v) => (v.tags || []).forEach((t) => { if ((t.split(" ").length > 1 || t.length > 5) && !repeats(t)) tags.set(t, (tags.get(t) || 0) + 1); }));
    [...tags].sort((a, b) => b[1] - a[1]).forEach(([t]) => tryOne(`What about ${t.toLowerCase()}?`, t));
    return out;
  }
  function briefOf() {
    const fs = followsOf();
    // read down: the summary (narrowed from its own last line), then where to go next, then everything
    return `<section class="brief" aria-label="In short">${sumOf()}</section>
      ${fs.length ? `<div class="go-on">${fs.map((f) => `<button type="button" class="fu" data-as="${esc(f.as)}" data-must="${esc(f.must || "")}">${I.reply}<span>${esc(f.q)}</span></button>`).join("")}</div>` : ""}`;
  }
  let popFor = null, popT = 0;
  function hidePop(now) {
    const go = () => { $(".src-pop", foundEl)?.remove(); popFor?.classList.remove("on"); popFor = null; };
    clearTimeout(popT); if (now) go(); else popT = setTimeout(go, 220);
  }
  function srcPop(el) {
    clearTimeout(popT); if (popFor === el) return; hidePop(true);
    const box = el.closest(".brief"); if (!box) return;
    popFor = el; el.classList.add("on");
    const pop = document.createElement("div"); pop.className = "src-pop"; pop.setAttribute("role", "group"); pop.setAttribute("aria-label", "Sources");
    pop.innerHTML = el.dataset.src.split(",").map(Number).filter((i) => results[i]).map((i) => { const v = results[i];
      return `<button type="button" class="sp" data-play="${i}">${I.play}<span><b>${esc(v.title)}</b><small>${esc(v.who)}${v.role ? ` · ${esc(v.role)}` : ""}</small></span></button>`; }).join("");
    box.appendChild(pop);
    const rs = el.getClientRects(), last = rs[rs.length - 1], b = box.getBoundingClientRect();
    pop.style.top = `${last.bottom - b.top + 8}px`; pop.style.left = `${Math.max(12, Math.min(last.left - b.left, b.width - pop.offsetWidth - 12))}px`;
  }
  foundEl.addEventListener("mouseover", (e) => { const s = e.target.closest(".src"); if (s) return srcPop(s); if (e.target.closest(".src-pop")) clearTimeout(popT); });
  foundEl.addEventListener("mouseout", (e) => { if (!popFor) return; const to = e.relatedTarget; if (!to || !(to.closest?.(".src") === popFor || to.closest?.(".src-pop"))) hidePop(); });
  foundEl.addEventListener("focusin", (e) => { const s = e.target.closest(".src"); if (s) srcPop(s); });
  foundEl.addEventListener("keydown", (e) => { if (e.key === "Escape" && popFor) { const s = popFor; hidePop(true); s.focus(); } else if ((e.key === "Enter" || e.key === " ") && e.target.closest(".src")) { e.preventDefault(); $(".src-pop .sp", foundEl)?.focus(); } });
  document.addEventListener("click", (e) => { if (popFor && !e.target.closest(".src, .src-pop")) hidePop(true); });
  foundEl.addEventListener("click", (e) => {
    const s = e.target.closest(".src"); if (s) { if (popFor === s && e.pointerType !== "mouse") hidePop(true); else srcPop(s); return; }
    const pov = e.target.closest(".pov");
    if (pov) {
      hidePop(true); const { k, v } = pov.dataset, vals = picks.get(k) || new Set();
      if (vals.has(v)) vals.delete(v); else vals.add(v); picks.set(k, vals);
      $(".brief-sum", foundEl).outerHTML = sumOf();
      $$(".row", foundEl).forEach((r) => { r.hidden = !window.BRIEF.fits(results[+r.dataset.i], picks); });
      $(`.pov[data-v="${CSS.escape(v)}"]`, foundEl)?.focus();
      return;
    }
    const fu = e.target.closest(".fu"); if (fu) { stopPlaying(); askAs = fu.dataset.as; askMust = fu.dataset.must; sayFor($("span", fu).textContent); }
  });
  // ---- listening: one piece at a time, a sentence (or a turn) at a time, then on to the next piece
  const synth = window.speechSynthesis;
  let pk = 0, deep = false; // the part of the story playing, and whether to go on through the rest of it
  let voices = [], now = -1, seg = 0, paused = false, tts = !!synth, cur = null, segTimer = 0, segStart = 0, segLen = 0, barTimer = 0;
  const loadVoices = () => { voices = (synth?.getVoices() || []).filter((v) => /^en[-_]/i.test(v.lang)); };
  if (synth) { loadVoices(); synth.addEventListener?.("voiceschanged", loadVoices); }
  const PREFER = ["Samantha", "Daniel", "Karen", "Google US English", "Google UK English Male", "Google UK English Female", "Moira", "Alex"];
  function voiceFor(name) {
    const pool = PREFER.map((n) => voices.find((v) => v.name === n)).filter(Boolean), list = pool.length ? pool : voices;
    if (!list.length) return null;
    let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return list[h % list.length];
  }
  const estimate = (text) => Math.max(900, (text.split(/\s+/).length / 2.75) * 1000);
  function speak() {
    const v = results[now]; if (!v) return;
    if (seg >= v.clips[pk].b) return pk + 1 < v.clips.length && deep ? play(now, pk + 1, true) : play(now + 1 < results.length ? now + 1 : -1);
    const s = v.segs[seg], next = () => { seg++; speak(); };
    clearTimeout(segTimer); segStart = performance.now(); segLen = estimate(s.text); paintPlayer();
    if (!tts) { segTimer = setTimeout(next, segLen); return; }
    const u = new SpeechSynthesisUtterance(s.text); cur = u; let started = false;
    const voice = voiceFor(s.who || v.who); if (voice) u.voice = voice;
    u.rate = 1; u.onstart = () => { started = true; segStart = performance.now(); };
    u.onend = () => { if (cur === u && !paused) next(); };
    u.onerror = () => { if (cur === u && !paused && !started) { tts = false; speak(); } };
    synth.cancel(); synth.speak(u);
    // no sound coming (no voices, or blocked): keep the place with a timer instead
    segTimer = setTimeout(() => { if (cur === u && !started && !paused) { tts = false; synth.cancel(); speak(); } }, 1600);
  }
  // a result plays the part it was found for, then the next result; a part picked from the story (or "Next part")
  // goes on through the rest of that story
  function markRow(i) {
    const v = results[i], row = $(`.row[data-i="${i}"]`, foundEl); row.classList.add("on"); $(".now", row).hidden = false;
    if (v.clips.length > 1) {
      $$(".steps i", row).forEach((x, j) => { x.classList.toggle("done", j < pk); x.classList.toggle("at", j === pk); });
      const nx = $(".nx", row), up = v.clips[pk + 1]; nx.hidden = !up;
      if (up) { nx.dataset.part = pk + 1; nx.textContent = `Next: ${up.label}`; }
      $(".rk", row).firstChild.textContent = clock(v.clips[pk].secs);
    }
    const st = $(".st", row); if (st) st.outerHTML = statsEl(v, pk);
    repaintStats(partKey(v, pk));
    return row;
  }
  function play(i, k, deeper = false) {
    clearTimeout(segTimer); cur = null; synth?.cancel();
    $$(".row.on", foundEl).forEach((r) => { if (+r.dataset.i === i) return; r.classList.remove("on"); $(".now", r).hidden = true; iconIn(r, I.play); });
    now = i; paused = false;
    const pl = $(".player");
    if (i < 0 || !results[i]) { now = -1; pl.hidden = true; clearInterval(barTimer); document.body.classList.remove("playing"); closeSheet(); paintMix(); return; }
    const v = results[i]; pk = k ?? clipOf(v); deep = deeper; seg = v.clips[pk].a;
    heardHere.set(partKey(v, pk), (heardHere.get(partKey(v, pk)) || 0) + 1);
    const row = markRow(i);
    pl.hidden = false; document.body.classList.add("playing");
    $(".pl-now b", pl).textContent = v.title; $(".pl-now span", pl).textContent = v.clips.length > 1 ? `${v.who} · Part ${pk + 1} of ${v.clips.length}` : v.who;
    $(".pl-deeper", pl).hidden = pk + 1 >= v.clips.length;
    clearInterval(barTimer); barTimer = setInterval(paintBar, 200);
    row.scrollIntoView({ block: "nearest", behavior: "smooth" });
    speak();
  }
  function toggle() {
    if (now < 0) return;
    paused = !paused;
    if (paused) { clearTimeout(segTimer); cur = null; synth?.cancel(); } else speak();
    paintPlayer();
  }
  function stopPlaying() { if (now >= 0) play(-1); }
  function paintPlayer() {
    const row = $(`.row[data-i="${now}"]`, foundEl); if (!row) return;
    const v = results[now], sg = v?.segs[seg], cap = $(".cap", row);
    if (sg && cap) cap.innerHTML = `${sg.who && v.turns ? `<em>${esc(sg.who)}</em>` : ""}${esc(sg.text)}`;
    const icon = paused ? I.play : I.pause;
    iconIn(row, icon); paintMix(); $(".pl-play").innerHTML = icon; $(".pl-play").setAttribute("aria-label", paused ? "Play" : "Pause");
    paintBar(); paintSheet();
  }
  function paintBar() {
    const v = results[now]; if (!v) return;
    const within = paused ? 0 : Math.min(1, (performance.now() - segStart) / segLen), c = v.clips[pk];
    $(".pl-bar i").style.width = `${Math.min(100, ((seg - c.a + within) / (c.b - c.a)) * 100).toFixed(1)}%`;
    if (sheetOpen) paintWave();
  }
  // ---- the story, opened up from the player (or by tapping a story): its voice as a waveform to scrub, the words
  // near-sighted (the line being said in focus, the ones beside it soft, the rest a blur), and photos pinned to moments,
  // shown when the voice reaches them. Photos are kept in this browser (a real version would upload them)
  const PHOTO_KEY = "unnamed-proto2:photos";
  let photos = (() => { try { return JSON.parse(localStorage.getItem(PHOTO_KEY)) || {}; } catch { return {}; } })();
  const savePhotos = () => { try { localStorage.setItem(PHOTO_KEY, JSON.stringify(photos)); return true; } catch { return false; } };
  const sheet = Object.assign(document.createElement("section"), { className: "story-sheet", hidden: true });
  sheet.setAttribute("aria-label", "Story"); document.body.append(sheet);
  let sheetOpen = false, sheetFor = "";
  const segSecs = (s) => estimate(s.text) / 1000;
  // a bar every half second or so, its height from the words (steady for a piece, so it reads as its own)
  function waveOf(v, c) {
    const out = [];
    v.segs.slice(c.a, c.b).forEach((s, j) => {
      const n = Math.max(3, Math.round(segSecs(s) * 2)), ws = s.text.split(/\s+/);
      for (let b = 0; b < n; b++) { let h = 7; for (const ch of `${ws[Math.floor((b / n) * ws.length)] || ""}${j}${b}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0; out.push(0.22 + ((h % 100) / 100) * (b === 0 || b === n - 1 ? 0.35 : 0.78)); }
    });
    return out;
  }
  const pinsOf = (v, c) => (photos[v.id] || []).filter((p) => p.s >= c.a && p.s < c.b).sort((x, y) => x.s - y.s);
  // where each line starts, as a share of the part
  function startsOf(v, c) { const d = v.segs.slice(c.a, c.b).map(segSecs), all = d.reduce((x, y) => x + y, 0); let t = 0; return { at: d.map((x) => { const f = t / all; t += x; return f; }), d, all }; }
  function buildSheet() {
    const v = results[now]; if (!v) return;
    const nv = results[now + 1], c = v.clips[pk], n = v.clips.length, up = v.clips[pk + 1], pins = pinsOf(v, c), st = startsOf(v, c), bars = waveOf(v, c);
    sheetFor = `${v.id}|${pk}`;
    const barsHtml = bars.map((h) => `<i style="--h:${h.toFixed(2)}"></i>`).join("");
    sheet.innerHTML = `<div class="ss-bg" aria-hidden="true"></div>
      <div class="ss-top"><button type="button" class="ss-close" aria-label="Close">${I.down}</button>${n > 1 ? `<span class="ss-steps" aria-label="Part ${pk + 1} of ${n}">${v.clips.map((x, j) => `<i class="${j < pk ? "done" : j === pk ? "at" : ""}"></i>`).join("")}</span>` : "<span></span>"}<span></span></div>
      <div class="ss-main">
        <figure class="ss-art"><div class="ss-cover"><b>${esc(v.title)}</b><span>${esc(v.who)}</span></div>${pins.map((p) => `<img class="ss-ph" data-s="${p.s}" src="${p.src}" alt="">`).join("")}<button type="button" class="ss-rm" aria-label="Remove photo" hidden>${I.x}</button></figure>
        <div class="ss-words"><ol class="ss-lines">${v.segs.slice(c.a, c.b).map((s, j) => `<li data-s="${c.a + j}">${s.who && v.turns ? `<em>${esc(s.who)}</em>` : ""}${esc(s.text)}</li>`).join("")}</ol></div>
      </div>
      <div class="ss-foot">
        <div class="ss-head"><div class="ss-who"><b>${esc(v.title)}</b><span>${esc(v.who)}${v.role ? ` · ${esc(v.role)}` : ""}</span></div>
          <div class="ss-acts">${statsEl(v, pk)}<label class="ss-add">${I.camera}<span>Add photo</span><input type="file" accept="image/*" hidden></label></div></div>
        <div class="ss-wave" tabindex="0" role="slider" aria-label="Seek" aria-valuemin="0" aria-valuemax="${c.secs}">
          ${pins.map((p) => `<button type="button" class="ss-pin" data-s="${p.s}" style="left:${(st.at[p.s - c.a] * 100).toFixed(2)}%" aria-label="Photo"><img src="${p.src}" alt=""></button>`).join("")}
          <div class="ss-bars">${barsHtml}</div><div class="ss-bars on" aria-hidden="true">${barsHtml}</div></div>
        <div class="ss-times"><span class="ss-at">0:00</span><span>${clock(c.secs)}</span></div>
        <div class="ss-ctl"><button type="button" class="ss-shuf" data-ss="shuffle" aria-label="Shuffle"${results.length - now > 2 ? "" : " disabled"}>${I.shuffle}</button><button type="button" data-ss="prev" aria-label="Previous">${I.prev}</button><button type="button" class="ss-play" data-ss="toggle" aria-label="Pause">${I.pause}</button><button type="button" data-ss="next" aria-label="Next">${I.next}</button><span></span></div>
        <div class="ss-after">${up ? `<button type="button" class="ss-next" data-ss="deeper">Next: ${esc(up.label)}</button>` : ""}${nv ? `<button type="button" class="ss-up" data-ss="next"><i style="${artCss(nv)}">${coverOf(nv) ? `<img src="${coverOf(nv).src}" alt="">` : ""}</i><span><small>Up next</small><b>${esc(nv.title)}</b></span></button>` : ""}</div>
      </div>`;
    paintSheet(true);
  }
  // the line being said, and the photo for this moment: the latest one pinned at or before it
  function paintSheet(jump = false) {
    if (!sheetOpen) return;
    const v = results[now]; if (!v) return;
    if (`${v.id}|${pk}` !== sheetFor) return buildSheet();
    $$(".ss-lines li", sheet).forEach((li) => { const d = Math.abs(+li.dataset.s - seg); li.className = d === 0 ? "at" : d === 1 ? "d1" : d === 2 ? "d2" : ""; });
    const at = $(".ss-lines li.at", sheet), box = $(".ss-words", sheet);
    if (at && box) { $(".ss-lines", sheet).style.transform = `translateY(${Math.round(box.clientHeight * 0.42 - at.offsetTop - at.offsetHeight / 2)}px)`; if (jump) $(".ss-lines", sheet).classList.add("now"); }
    const shown = pinsOf(v, v.clips[pk]).filter((p) => p.s <= seg).pop();
    $$(".ss-ph", sheet).forEach((img) => img.classList.toggle("on", !!shown && +img.dataset.s === shown.s));
    $(".ss-cover", sheet).classList.toggle("off", !!shown); $(".ss-rm", sheet).hidden = !shown; $(".ss-rm", sheet).dataset.s = shown ? shown.s : "";
    $(".ss-bg", sheet).style.backgroundImage = shown ? `url(${shown.src})` : "";
    sheet.classList.toggle("has-ph", !!shown);
    $(".ss-play", sheet).innerHTML = paused ? I.play : I.pause; $(".ss-play", sheet).setAttribute("aria-label", paused ? "Play" : "Pause");
    if (jump) requestAnimationFrame(() => $(".ss-lines", sheet)?.classList.remove("now"));
    paintWave();
  }
  function paintWave() {
    const v = results[now], wave = $(".ss-wave", sheet); if (!v || !wave) return;
    const c = v.clips[pk], st = startsOf(v, c), j = Math.max(0, Math.min(seg - c.a, st.d.length - 1));
    const within = paused ? 0 : Math.min(1, (performance.now() - segStart) / segLen), f = Math.min(1, st.at[j] + (within * st.d[j]) / st.all);
    wave.style.setProperty("--f", f.toFixed(4)); $(".ss-at", sheet).textContent = clock(Math.round(f * c.secs)); wave.setAttribute("aria-valuenow", Math.round(f * c.secs));
  }
  // to a line: from the waveform, a line of the transcript, or a photo's pin
  function seekTo(s) { if (now < 0) return; clearTimeout(segTimer); cur = null; synth?.cancel(); seg = s; paused = false; speak(); paintSheet(); }
  function openSheet() {
    if (now < 0) return;
    sheetOpen = true; buildSheet(); sheet.hidden = false; document.body.classList.add("sheet-up");
    requestAnimationFrame(() => requestAnimationFrame(() => { sheet.classList.add("up"); paintSheet(true); }));
    $(".ss-close", sheet)?.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!sheetOpen) return;
    sheetOpen = false; sheet.classList.remove("up"); document.body.classList.remove("sheet-up");
    setTimeout(() => { if (!sheetOpen) sheet.hidden = true; }, 380);
  }
  sheet.addEventListener("click", (e) => {
    if (e.target.closest(".ss-close")) return closeSheet();
    const lk = e.target.closest(".st-like"); if (lk) return likeFrom(lk);
    const b = e.target.closest("[data-ss]");
    if (b) { const k = b.dataset.ss; if (k === "toggle") toggle(); else if (k === "shuffle") { if (reshuffle(true)) { buildSheet(); $(".ss-up", sheet)?.classList.add("dealt"); } return; } else if (k === "deeper") play(now, pk + 1, true); else if (k === "next") play(now + 1 < results.length ? now + 1 : -1); else if (seg > results[now].clips[pk].a + 1) seekTo(results[now].clips[pk].a); else play(Math.max(0, now - 1)); paintSheet(); return; }
    const pin = e.target.closest(".ss-pin, .ss-lines li"); if (pin) return seekTo(+pin.dataset.s);
    const rm = e.target.closest(".ss-rm"); if (rm) { const v = results[now]; photos[v.id] = (photos[v.id] || []).filter((p) => p.s !== +rm.dataset.s); if (!photos[v.id].length) delete photos[v.id]; savePhotos(); const art = $(`.row[data-i="${now}"] .art`, foundEl); if (art) { art.innerHTML = artIn(v); iconIn(art.closest(".row"), paused ? I.play : I.pause); } return buildSheet(); }
    const wave = e.target.closest(".ss-wave");
    if (wave) { const v = results[now], c = v.clips[pk], st = startsOf(v, c), r = wave.getBoundingClientRect(), f = (e.clientX - r.left) / r.width; let j = 0; st.at.forEach((x, k) => { if (x <= f) j = k; }); seekTo(c.a + j); }
  });
  document.addEventListener("keydown", (e) => { if (sheetOpen && e.key === "Escape") { e.preventDefault(); closeSheet(); $(".pl-now")?.focus(); } });
  sheet.addEventListener("keydown", (e) => {
    if (e.target.closest(".ss-wave") && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); const c = results[now].clips[pk]; seekTo(Math.max(c.a, Math.min(c.b - 1, seg + (e.key === "ArrowRight" ? 1 : -1)))); }
  });
  // a photo for the moment being said: made smaller here so it keeps in the browser, then pinned to the line
  sheet.addEventListener("change", (e) => {
    const input = e.target.closest(".ss-add input"); if (!input || !input.files[0]) return;
    const v = results[now], s = seg, file = input.files[0], img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1100 / Math.max(img.width, img.height)), cv = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      const list = (photos[v.id] || []).filter((p) => p.s !== s); list.push({ s, src: cv.toDataURL("image/jpeg", 0.78) });
      photos[v.id] = list; if (!savePhotos()) { list.pop(); savePhotos(); }
      if (results[now] === v) buildSheet();
      const art = $(`.row[data-i="${results.indexOf(v)}"] .art`, foundEl); if (art) { art.innerHTML = artIn(v); iconIn(art.closest(".row"), paused ? I.play : I.pause); }
    };
    img.src = url; input.value = "";
  });


  // ---- wiring
  // On air the orb turns Haze (#E2705F, #ECA083 and #DE7A84 melted together). It's one plain circle, and the swirl under it goes, so its edge stays clean; it sits
  // inside the button (so it still moves with the voice). Before recording, the mic is a play mark. --warm (0 to 1) is set by the page's CSS; holo-mic-orb.js stays as it came
  {
    const root = micEl.shadowRoot;
    root.querySelector(".base").insertAdjacentHTML("afterend", '<span class="life"></span><span class="lit"></span>');
    root.querySelector(".halo").insertAdjacentHTML("beforeend", "<i></i>");
    root.querySelector(".icon").insertAdjacentHTML("beforeend", '<svg class="go" width="44" height="44" viewBox="0 0 24 24"><path d="M8 5.6v12.8a1.1 1.1 0 0 0 1.68.93l10.2-6.4a1.1 1.1 0 0 0 0-1.86L9.68 4.67A1.1 1.1 0 0 0 8 5.6Z" fill="currentColor"/></svg>');
    root.append(Object.assign(document.createElement("style"), { textContent: `
      .lit{position:absolute;inset:0;border-radius:50%;opacity:min(1,var(--warm,0) * 1.5);background:var(--haze)}
      .base{opacity:min(1,(1 - var(--warm,0)) * 20)}
      /* Life: milk into coffee. The pearl clouds the whole orb a little at a time, and two long, very soft drifts carry it
         further, unevenly, as the layer turns a little; under them the pine gives way too, so no dark edge is left */
      .life{position:absolute;inset:-1px;border-radius:50%;opacity:min(1,var(--life,0) * 5);transform:rotate(calc((1 - var(--life,0)) * -50deg));
        background:radial-gradient(circle at 34% 24%,rgb(255 250 240 / .9) 0%,rgb(255 250 240 / 0) 42%),linear-gradient(calc(110deg + var(--life,0) * 160deg),#efc79c 0%,#f3d9a0 48%,#bfd7ae 100%);
        -webkit-mask-image:linear-gradient(rgb(0 0 0 / calc(min(1,var(--life,0) * 2.6) * .6)),rgb(0 0 0 / calc(min(1,var(--life,0) * 2.6) * .6))),radial-gradient(ellipse 130% 75% at 18% 82%,#000 calc(var(--life,0) * 210% - 110%),transparent calc(var(--life,0) * 210% - 20%)),radial-gradient(ellipse 85% 140% at 88% 26%,#000 calc(var(--life,0) * 220% - 135%),transparent calc(var(--life,0) * 220% - 40%));mask-image:linear-gradient(rgb(0 0 0 / calc(min(1,var(--life,0) * 2.6) * .6)),rgb(0 0 0 / calc(min(1,var(--life,0) * 2.6) * .6))),radial-gradient(ellipse 130% 75% at 18% 82%,#000 calc(var(--life,0) * 210% - 110%),transparent calc(var(--life,0) * 210% - 20%)),radial-gradient(ellipse 85% 140% at 88% 26%,#000 calc(var(--life,0) * 220% - 135%),transparent calc(var(--life,0) * 220% - 40%))}
      .base{opacity:min(1,(1 - var(--warm,0)) * 20,(1 - var(--life,0)) * 2.5)}
      button{overflow:visible}
      .halo i{position:absolute;inset:0;border-radius:50%;visibility:visible;background:#e2705f;opacity:var(--warm,0)}
      .halo{visibility:var(--halo,visible)}
      button{background:color-mix(in srgb,transparent calc(max(0,var(--warm,0) - .95) * 2000%),color-mix(in srgb,#e2705f calc(var(--warm,0) * 100%),color-mix(in srgb,#efd9b4 calc(var(--life,0) * 100%),#e6ece2)));box-shadow:0 8px 24px color-mix(in srgb,rgba(226,112,95,.22) calc(var(--warm,0) * 100%),color-mix(in srgb,rgba(150,110,60,.2) calc(var(--life,0) * 100%),rgba(30,53,39,.22)))}
      :host([theme="dark"]) button{background:color-mix(in srgb,transparent calc(max(0,var(--warm,0) - .95) * 2000%),color-mix(in srgb,#e2705f calc(var(--warm,0) * 100%),color-mix(in srgb,#efd9b4 calc(var(--life,0) * 100%),#1a2d22)));box-shadow:0 8px 28px color-mix(in srgb,rgba(226,112,95,.22) calc(var(--warm,0) * 100%),color-mix(in srgb,rgba(150,110,60,.2) calc(var(--life,0) * 100%),rgba(0,0,0,.5)))}
      .icon{color:color-mix(in srgb,#fff calc(var(--warm,0) * 100%),color-mix(in srgb,#3a3656 calc(var(--life,0) * 100%),currentColor));filter:var(--icon-fx,drop-shadow(0 0 4px rgba(255,255,255,.85)))}
      :host([theme="dark"]) .icon{filter:var(--icon-fx,drop-shadow(0 1px 3px rgba(0,0,0,.55)))}
      .icon .stop{transform:scale(calc(1 + var(--warm,0) * 1.4))}
      svg.go{display:none}
      :host([label-start="Start"]:not([listening])) .icon .mic{display:none}
      :host([label-start="Start"]:not([listening])) svg.go{display:block}` }));
  }
  micEl.addEventListener("click", () => (rr === "ask" ? startRec() : rr === "edit" ? listen(true, draft) : rr === "posted" ? openRec() : airReady ? speakAir() : phase === "listening" ? done() : airOpen ? startAir() : listen()));
  // between Explore and on air, the mic travels from where it was to where it's going, and the new page comes in with it
  const STILL = matchMedia("(prefers-reduced-motion:reduce)");
  function travel(change) {
    const perch = $(".perch"), a = perch.getBoundingClientRect(); change();
    if (STILL.matches || !perch.animate || !a.width) return;
    const b = perch.getBoundingClientRect(), up = b.top < a.top;
    if (!b.width) return;
    const at = `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top - b.top}px) scale(${a.width / b.width})`;
    perch.animate([{ transform: at, transformOrigin: "50% 0" }, { transform: "none", transformOrigin: "50% 0" }], { duration: 560, easing: "cubic-bezier(.3,.75,.2,1)" });
    if (!up) return $(".hub").animate([{ opacity: 0, transform: "translateY(-26px)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: 60, easing: "cubic-bezier(.3,.75,.2,1)", fill: "backwards" });
    // Explore is where you land, not somewhere you scroll to: it comes up in place, the prompt first, then the topics
    document.body.classList.add("landed");
    [[".hero .q", 140], [".map", 260]].forEach(([el, delay]) => $(el).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay, easing: "ease-out", fill: "backwards" }));
  }
  // the two tabs. Each has one mic: Explore's asks, Messages' records
  function toEx() {
    if (airReady) return travel(() => { unreadyAir(); window.scrollTo(0, 0); });
    if (location.hash || rr || phase !== "idle") return goHome();
    if (open >= 0) closeTopic();
    window.scrollTo({ top: 0, behavior: STILL.matches ? "auto" : "smooth" });
  }
  function toAir() {
    if (airReady && !location.hash) { stopMail(); hubY = 0; return paintHub(); }
    travel(() => { if (location.hash || rr || phase !== "idle") goHome(); openAir(); });
  }
  $(".tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (!b) return; e.stopPropagation(); closePick(); closeMenu(); (b.dataset.tab === "ex" ? toEx : toAir)(); });
  function paintTabs() {
    const at = document.body.classList.contains("on-cx") ? "" : airReady || rr || aired || air ? "air" : "ex";
    $$("[data-tab]").forEach((b) => (b.dataset.tab === at ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  }
  new MutationObserver(paintTabs).observe(document.body, { attributes: true, attributeFilter: ["class", "data-phase"] });
  // ---- the on-air sheet: a prompt to start from, what kind of thing it is, which context it belongs to; then Start
  const PROMPTS = {
    thought: ["What's been on your mind about work this week?", "What surprised you lately?", "What do you think most people get wrong about your field?", "What's something you changed your mind about this year?", "What are you unsure about right now?"],
    story: ["Tell the story of a time you almost quit.", "What happened the first week of your first job?", "Tell about a rejection that turned out fine.", "When did something finally click for you?", "Tell about a time someone gave you a chance."],
    advice: ["What would you tell someone one year behind you?", "What do you wish someone had told you earlier?", "What's one thing you'd do differently starting out?", "What should someone ask before taking a job like yours?", "What helped most when you felt stuck?"]
  };
  let airOpen = false, airOpenAt = 0, airKind = "thought", airAbout = null, airPrompt = "";
  const sheetEl = $(".air-sheet");
  sheetEl.remove(); $(".air-acts").remove();
  function airPromptNext() {
    const list = PROMPTS[airKind], others = list.filter((p) => p !== airPrompt);
    airPrompt = others[Math.floor(Math.random() * others.length)] || list[0];
    const el = $(".air-prompt"); el.classList.add("out");
    setTimeout(() => { el.textContent = airPrompt; el.classList.remove("out"); }, airOpen ? 160 : 0);
  }
  function paintAirOpts() {
    $$(".air-kind button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.k === airKind)));
    const all = [...ctx.list.map((c) => ({ id: c.id, name: nameOf(c), vars: birdVars(c), svg: svgFor(c) })), { id: "", name: "No context", vars: NO_BIRD, svg: BIRD }];
    if ($(".air-about")) $(".air-about").innerHTML = all.map((c) => `<button type="button" role="radio" aria-checked="${(c.id || null) === airAbout}" data-id="${c.id}" style="${c.vars}"><span class="pk-who">${c.svg}</span>${esc(c.name)}</button>`).join("");
  }
  // the prompts, as cards: how many have answered each sets its size, like topics
  const AIR_ITEMS = Object.entries(PROMPTS).flatMap(([kind, list]) => list.map((q) => ({ name: q, kind, qs: [q], n: 0 })));
  AIR_ITEMS.forEach((x, i) => { x.n = 4 + Math.round(countOf(x.name, false) * 0.5) + (i % 5 === 0 ? 14 : 0); });
  AIR_ITEMS.sort((a, b) => b.n - a.n);
  let airFrom = null; // where in Explore you were, to come back to
  let airReady = false;
  function readyAir() {
    if (phase !== "idle" || airReady) return;
    closePick(); stopPlaying(); clearTimeout(saying); clearTimeout(askTimer);
    airReady = true; airOpenAt = performance.now();
    said = interim = ""; keys.value = ""; tagsEl.innerHTML = ""; foundEl.innerHTML = ""; $(".air-said").textContent = "";
    window.scrollTo(0, 0);
    setPhase("listening"); micEl.listening = false; micEl.setAttribute("label-start", "Start");
    document.body.classList.add("air", "air-ready");
    enterHub();
  }
  // ---- on air opens on an inbox: the messages people left for you, each opening where it is. The same question asked by
  // many is one row, answered once; each says which story it follows, when it follows one
  let pick = null, offerView = "hub", talkAt = -1, talkFrom = "hub", hubY = 0, mapY = 0, sideX = 0;
  const FREE = { q: "", free: true };
  // every message stays: new until it's opened or played, then read, and replied to once something is sent back
  const READ = "unnamed-proto2:read";
  const stored = (key) => { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; } };
  const agoOf = (at) => { const h = (Date.now() - new Date(at)) / 36e5; return h < 1 ? "Just now" : h < 24 ? `${Math.floor(h)} hr` : h < 48 ? "Yesterday" : `${Math.floor(h / 24)} days`; };
  function inbox() {
    const seen = new Set(stored(READ)), sent = stored(AIRED);
    const all = window.ONAIR.asked.map((m) => { const mine = sent.find((x) => x.who === m.who && x.prompt === m.subject);
      const reply = mine ? { ago: agoOf(mine.at), text: mine.text } : m.reply || null;
      const also = window.ONAIR.also?.[m.subject], on = storyOf(window.ONAIR.about?.[m.subject]);
      return { ...m, q: m.subject, reply, also, on, gist: window.ONAIR.gist?.[m.subject], n: 1 + (also ? also.people.length + also.more : 0), read: !!(m.read || reply || seen.has(m.subject)) }; });
    return all;
  }
  // a story's title, from the written ones or the recorded ones
  const storyOf = (id) => { if (!id) return null; const x = window.SEED?.stories?.find((v) => v.id === id) || window.ONAIR.mine.find((v) => v.id === id); return x ? { id, title: x.title } : null; };
  // the people asking, as a row of faces: the first, a couple of the others, and how many more
  const facesOf = (m) => { const all = [m.who, ...(m.also?.people || []).map((p) => p.who)].slice(0, 3), rest = m.n - all.length;
    return `<span class="vc-faces" aria-hidden="true">${all.map((w) => `<b class="who-face">${picOf(w)}</b>`).join("")}${rest > 0 ? `<b class="who-face vc-rest">+${rest}</b>` : ""}</span>`; };
  const namesOf = (m) => m.n > 1 ? `<b>${esc(m.who)}</b> and ${m.n - 1} others` : `<b>${esc(m.who)}</b><small class="vc-from">${esc(m.from)}</small>`;
  // the others asking it, as short memos under the first
  const alsoOf = (m) => !m.also ? "" : `<div class="vc-also"><h4>Also asking<span>${m.n - 1}</span></h4><ul>${m.also.people.map((p) => `<li><b class="who-face">${picOf(p.who)}</b><div><header><span>${esc(p.who)}</span><small>${esc(p.from)}</small><i>${esc(whenOf(p.ago))}</i></header><p>${esc(p.said)}</p></div><button type="button" class="also-play" data-who="${esc(p.who)}" aria-label="Play">${I.play}</button></li>`).join("")}</ul>${m.also.more ? `<p class="vc-more"><span aria-hidden="true">${"<i></i>".repeat(Math.min(4, m.also.more))}</span>and ${m.also.more} more</p>` : ""}</div>`;
  let alsoB = null;
  function stopAlso() { const b = alsoB; if (!b) return; alsoB = null; b.innerHTML = I.play; b.setAttribute("aria-label", "Play"); b.closest("li")?.classList.remove("playing"); synth?.cancel(); }
  function playAlso(b) {
    const was = alsoB === b; stopAlso(); if (was) return; if (vm) pauseMail();
    alsoB = b; b.innerHTML = I.pause; b.setAttribute("aria-label", "Pause"); b.closest("li").classList.add("playing");
    const text = $("p", b.closest("li")).textContent, end = () => { if (alsoB === b) stopAlso(); };
    if (!synth || !tts) return void setTimeout(end, estimate(text));
    const u = new SpeechSynthesisUtterance(text), v = voiceFor(b.dataset.who); if (v) u.voice = v; u.onend = u.onerror = end;
    synth.cancel(); synth.speak(u);
  }
  function markRead(i) {
    const m = mails[i]; if (!m || m.read) return;
    m.read = true; localStorage.setItem(READ, JSON.stringify([...new Set([...stored(READ), m.subject])]));
    paintNew(); paintWaiting();
  }
  const whenOf = (ago) => /^\d/.test(ago) ? `${ago} ago` : ago;
  const newOnes = () => mails.filter((m) => !m.read).length;
  function paintNew() { const el = $(".new-n"); if (el) { el.textContent = newOnes(); el.hidden = !newOnes(); } }
  // where the mic rests, whatever it's in the middle of (offsets don't count the glide)
  const micTop = () => { const m = $(".perch"); return m.offsetParent.getBoundingClientRect().top + m.offsetTop; };
  const setView = (v, label) => { offerView = document.body.dataset.offer = v; micEl.setAttribute("label-start", label); };
  function setPick(x) { pick = x; airPrompt = x.q; }
  function enterHub() { mails = inbox(); talkAt = -1; hubY = mapY = sideX = 0; paintHub(); }
  // the inbox: what is unread, then what has been read, each by when it was asked
  let oldest = false, allRead = false;
  function paintHub() {
    mailAt = -1; setView("hub", "Talk"); setPick(FREE); myTurn(); clearSay();
    $(".hub").classList.remove("opened");
    const msg = (i) => { const m = mails[i]; return `<article class="vc${m.read ? "" : " new"}${m.n >= 20 ? " big" : m.n >= 4 ? " mid" : ""}" data-i="${i}">${memoOf(m, 34)}
        <button type="button" class="vc-back" aria-label="Back">${I.back}</button>
        <button type="button" class="vc-open" aria-expanded="false"><span>${esc(m.ask)}</span>${m.gist ? `<span class="vc-gist"><b>${esc(m.gist.idea)}</b>${m.gist.points.map((p) => `<i>${esc(p)}</i>`).join("")}</span>` : ""}${m.on ? `<small class="vc-src">${I.reply}${esc(m.on.title)}</small>` : ""}</button>
        <header>${facesOf(m)}<span class="vc-names">${namesOf(m)}${m.reply ? '<small class="vc-done">Replied</small>' : ""}</span><i class="st">${esc(whenOf(m.ago))}</i></header>
        ${wordsOfMail(m)}${alsoOf(m)}${m.reply ? `<div class="vm-reply"><header><span>You</span>${m.n > 1 ? `<small>To ${m.n}</small>` : ""}<i>${esc(whenOf(m.reply.ago))}</i></header><p>${esc(m.reply.text)}</p></div>` : ""}</article>`; };
    const all = mails.map((_, i) => i); if (oldest) all.reverse();
    const most = (list) => [...list].sort((a, b) => mails[b].n - mails[a].n || all.indexOf(a) - all.indexOf(b)); // unread: most asked first
    const part = (name, list, n) => `<section class="sec"${list.length ? "" : " hidden"}><div class="sec-top"><h3>${name}</h3>${n}<button type="button" class="sort" aria-label="Sort by time, ${oldest ? "oldest" : "newest"} first">${oldest ? "Oldest" : "Newest"}${I.back}</button><span class="deck-nav"><button type="button" class="deck-prev" aria-label="Previous">${I.back}</button><button type="button" class="deck-next" aria-label="Next">${I.back}</button></span></div><div class="rows">${list.map(msg).join("")}</div></section>`;
    $(".hub").innerHTML = `<h2 class="sr">Messages</h2>
      <div class="inbox all${oldest ? " oldest" : ""}"><div class="board deck">${part("Unread", all.filter((i) => !mails[i].read), '<span class="new-n" hidden></span>')}${part("Read", all.filter((i) => mails[i].read), "")}</div></div>`;
    $$(".deck .rows").forEach((r) => { r.addEventListener("scroll", () => edgesOf(r), { passive: true }); edgesOf(r); });
    $(".read-more")?.addEventListener("click", (e) => { e.stopPropagation(); allRead = true; $(".inbox").classList.add("all"); $(".vc:nth-child(4) .vc-open", $$(".sec .rows")[1])?.focus({ preventScroll: true }); });
    paintNew(); fitList(); $(".inbox").scrollTop = hubY;
  }
  // a deck fades on the side there's more to, and its arrows stop at its ends
  function edgesOf(r) {
    const x = r.scrollLeft, start = x < 4, end = x > r.scrollWidth - r.clientWidth - 4, top = $(".sec-top", r.parentNode);
    r.classList.toggle("more-l", !start); r.classList.toggle("more-r", !end);
    $(".deck-prev", top).disabled = start; $(".deck-next", top).disabled = end; $(".deck-nav", top).hidden = start && end;
  }
  // a card back in its deck, in view
  function intoDeck(c) {
    const r = c?.parentNode; if (!r?.classList.contains("rows")) return;
    const x = c.offsetLeft - r.offsetLeft - 2; if (x < r.scrollLeft || x + c.offsetWidth > r.scrollLeft + r.clientWidth) r.scrollLeft = x;
    $$(".deck .rows").forEach(edgesOf);
  }
  // what's on the page scrolls, down to just above the mic (and what's written over it)
  function fitList() { const el = $(".inbox"); if (!el) return; $(".hub").getAnimations?.().forEach((x) => x.cancel()); el.style.maxHeight = `${micTop() - 52 - el.getBoundingClientRect().top}px`; }
  // what's trending, in Explore's colours, deepest at the top
  const TREND = () => window.ONAIR.trending, hueOf = (i) => holoCss(i, TREND().length, TREND()[i].name);
  const movedBy = (t, i) => { const up = t.was - 1 - i; return !t.was ? "<i>New</i>" : !up ? `<i aria-label="Same as last week">–</i>` : `<i class="${up > 0 ? "up" : ""}" aria-label="${up > 0 ? "Up" : "Down"} ${Math.abs(up)}">${up > 0 ? "↑" : "↓"} ${Math.abs(up)}</i>`; };
  // cards in rows of so many, each as wide as its share of the people in it
  const SMALL = matchMedia("(max-width:640px)");
  const cardsOf = (rows, full) => { let i = 0; return `<div class="talks${full ? " full" : " side"}">${rows.map((k) => `<div class="talk-row" data-k="${k}">${TREND().slice(i, i + k).map((t) => { const n = i++, w = Math.pow(t.n / 100, full && k > 3 ? 1 : 1.5).toFixed(2);
    return `<button type="button" class="talk" data-t="${n}" data-hue="${n}" data-w="${w}" style="${hueOf(n)};--w:${w};flex-grow:${w}"><b>${esc(t.name)}${full ? movedBy(t, n) : ""}</b><span>${esc(t.q)}</span></button>`; }).join("")}</div>`).join("")}</div>`; };
  // the inbox has them all in one row, to go through sideways; it fades on the sides there's more to
  function paintSide() {
    const x = $(".side .talk-row"); if (!x) return; sideX = x.scrollLeft;
    const start = sideX < 4, end = sideX > x.scrollWidth - x.clientWidth - 4;
    x.classList.toggle("more-l", !start); x.classList.toggle("more-r", !end); $(".side-prev").disabled = start; $(".side-next").disabled = end;
  }
  function paintMap() {
    mailAt = talkAt = -1; setView("map", "Talk"); setPick(FREE); clearSay(); myTurn(); $(".hub").classList.remove("opened");
    $(".hub").innerHTML = `<div class="hub-top"><button type="button" class="offer-back" aria-label="Back">${I.back}</button><h2>Trending</h2></div><div class="inbox">${cardsOf(SMALL.matches ? [1, 2, 2, 2, 2, 1] : [1, 2, 3, 4], true)}</div>`;
    fitList(); $(".inbox").scrollTop = mapY;
  }
  // one conversation: the question on its card, then who said what to whom, to read or to listen to
  let talk = null, talkK = 0; // the turn being spoken, and the one to go on from
  const talkLen = (t) => t.says.reduce((n, x) => n + estimate(x[2]), 0);
  function openTalk(i) {
    endTalk(); const t = TREND()[talkAt = i]; talkK = 0; mailAt = -1;
    setView("talk", "Add your perspective"); setPick({ q: t.q, n: t.n }); clearSay(); $(".hub").classList.remove("opened");
    const mine = stored(AIRED).filter((x) => !x.who && x.prompt === t.q).reverse();
    $(".hub").innerHTML = `<div class="hub-top"><button type="button" class="offer-back" aria-label="Back">${I.back}</button><h2>${esc(t.name)}</h2><div class="talk-nav"><button type="button" class="talk-prev" aria-label="Previous"${i ? "" : " disabled"}>${I.back}</button><button type="button" class="talk-next" aria-label="Next"${i < TREND().length - 1 ? "" : " disabled"}>${I.back}</button></div></div>
      <div class="inbox"><div class="talk-q" data-hue="${i}" style="${hueOf(i)}"><p>${esc(t.q)}</p><div><button type="button" class="memo-play talk-play" aria-label="Play">${I.play}</button><time>${clockOf(talkLen(t) + 500)}</time></div></div>
      <ol class="turns">${t.says.map(([who, role, text], k) => `<li class="say-t" data-k="${k}"><b class="who-face">${faceOf(who)}</b><header><span>${esc(who)}</span>${role ? `<i>${esc(role)}</i>` : ""}</header><p>${text.split(/\s+/).map((w) => `<u>${esc(w)}</u>`).join(" ")}</p></li>`).join("")}${mine.map((x) => `<li class="say-t mine"><b class="who-face">You</b><header><span>You</span></header><p>${esc(x.text)}</p></li>`).join("")}</ol></div>`;
    fitList(); myTurn();
  }
  function playTalk(k) {
    haltTalk(); const t = TREND()[talkAt]; if (k >= t.says.length) return endTalk();
    const me = talk = { k }, text = t.says[k][2], len = estimate(text), total = talkLen(t), before = t.says.slice(0, k).reduce((n, x) => n + estimate(x[2]), 0);
    let from = performance.now(), begun = false; talkK = k;
    const turns = $$(".say-t[data-k]"), words = $$("u", turns[k]), b = $(".talk-play"), box = $(".inbox");
    $(".turns").classList.add("follow"); b.innerHTML = I.pause; b.setAttribute("aria-label", "Pause");
    turns.forEach((x, n) => { x.classList.toggle("now", n === k); if (n !== k) $$("u", x).forEach((w) => w.classList.toggle("lit", n < k)); });
    const a = turns[k].offsetTop - box.offsetTop, y = box.scrollTop, to = Math.max(Math.min(y, a - 8), Math.min(a - 8, a + turns[k].offsetHeight - box.clientHeight + 40));
    if (Math.abs(to - y) > 1) box.scrollTo({ top: to, behavior: STILL.matches ? "auto" : "smooth" });
    const show = () => { const part = Math.min(1, (performance.now() - from) / len); words.forEach((w, n) => w.classList.toggle("lit", n < part * words.length)); $(".talk-q time").textContent = clockOf(total - before - part * len + 500); };
    show(); me.tick = setInterval(show, 60); myTurn();
    const next = () => { if (talk === me) playTalk(k + 1); }, silent = () => { me.t = setTimeout(next, len); };
    if (!tts) return silent();
    const u = me.u = new SpeechSynthesisUtterance(text), v = voiceFor(t.says[k][0]); if (v) u.voice = v;
    u.onstart = () => { begun = true; from = performance.now(); }; u.onend = () => { if (begun) next(); };
    u.onboundary = (e) => { if (e.charIndex) from = performance.now() - len * (e.charIndex / text.length); };
    u.onerror = () => { if (talk === me && !begun) { tts = false; clearTimeout(me.t); silent(); } };
    synth.cancel(); synth.speak(u);
    me.t = setTimeout(() => { if (talk === me && !begun) { tts = false; me.u = null; synth.cancel(); from = performance.now(); silent(); } }, 1600);
  }
  function haltTalk() { if (!talk) return; const { t, tick } = talk; talk = null; clearTimeout(t); clearInterval(tick); synth?.cancel(); }
  function pauseTalk() { haltTalk(); const b = $(".talk-play"); if (b) { b.innerHTML = I.play; b.setAttribute("aria-label", "Play"); } myTurn(); }
  // over, or left: all of it readable again, from the top
  function endTalk() {
    if (!talk && !talkK && !$(".turns.follow")) return;
    pauseTalk(); talkK = 0; const o = $(".turns"); if (!o) return;
    o.classList.remove("follow"); $$(".lit,.now", o).forEach((x) => x.classList.remove("lit", "now")); $(".talk-q time").textContent = clockOf(talkLen(TREND()[talkAt]) + 500);
  }
  function clearSay() { sayEl.innerHTML = ""; sayEl.removeAttribute("aria-label"); }
  // back to the inbox, or a message back into its row
  function goBack() {
    if (offerView === "hub") return closeCard();
    const i = talkAt, card = () => $(`.talk[data-t="${i}"]`); endTalk(); talkAt = -1;
    if (offerView === "talk" && talkFrom === "map") { paintMap(); return card()?.focus({ preventScroll: true }); }
    paintHub(); const el = card(), row = el?.parentNode;
    if (el && (el.offsetLeft - row.offsetLeft < row.scrollLeft || el.offsetLeft - row.offsetLeft + el.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = el.offsetLeft - row.offsetLeft - 40;
    (el || $(".to-map")).focus({ preventScroll: true });
  }
  $(".hub").addEventListener("click", (e) => {
    if (e.target.closest(".offer-back")) return goBack();
    if (e.target.closest(".to-map")) { stopMail(); hubY = $(".inbox").scrollTop; mapY = 0; return paintMap(); }
    const card = e.target.closest(".talk"); if (card) { stopMail(); talkFrom = offerView; if (talkFrom === "map") mapY = $(".inbox").scrollTop; else hubY = $(".inbox").scrollTop; return openTalk(+card.dataset.t); }
    const side = e.target.closest(".side-prev,.side-next"); if (side) { const x = $(".side .talk-row"); x.scrollBy({ left: x.clientWidth * (side.matches(".side-prev") ? -0.8 : 0.8), behavior: STILL.matches ? "auto" : "smooth" }); return; }
    const step = e.target.closest(".talk-prev,.talk-next"); if (step) return openTalk(talkAt + (step.matches(".talk-prev") ? -1 : 1));
    if (e.target.closest(".talk-play")) return talk ? pauseTalk() : playTalk(talkK);
    const turn = e.target.closest(".say-t[data-k]"); if (turn && $(".turns.follow")) return playTalk(+turn.dataset.k); // while listening, any turn is a place to go to
    if (e.target.closest(".vc-back")) return closeCard();
    const dn = e.target.closest(".deck-prev,.deck-next"); if (dn) { const r = $(".rows", dn.closest(".sec")); r.scrollBy({ left: (r.clientWidth - 40) * (dn.matches(".deck-prev") ? -1 : 1), behavior: STILL.matches ? "auto" : "smooth" }); return; }
    if (e.target.closest(".sort")) { stopMail(); oldest = !oldest; hubY = 0; paintHub(); return $(".sec:not([hidden]) .sort").focus({ preventScroll: true }); }
    const ap = e.target.closest(".also-play"); if (ap) return playAlso(ap);
    if (e.target.closest(".vc-also")) return; // reading the others doesn't fold it away
    const c = e.target.closest(".vc"), i = c && +c.dataset.i; if (!c || onMemo(e, i)) return;
    if (mailAt !== i) openCard(i); else if (e.target.closest(".vc-open,.vc>header") || e.target === c) closeCard(); // its top folds it away again
  });
  // ---- a voicemail: who, a subject, the memo and how long it is, and the words. In the list they're cut short; playing
  // (or opening) one makes it unfold where it is, its words light up as they're spoken, and then it's your turn: the mic
  // replies to it
  let mails = [], mailAt = -1, vm = null;
  const saysOf = (m) => m.said.match(/[^.?!]+[.?!]+/g).map((x) => x.trim());
  const lengthOf = (m) => saysOf(m).reduce((t, x) => t + estimate(x), 0);
  const barsOf = (m, count) => { let h = 7; for (const c of m.who + m.subject) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return Array.from({ length: count }, (_, i) => { h = (h * 1103515245 + 12345) >>> 0; const talk = 0.45 + 0.55 * Math.abs(Math.sin(i * 0.43 + (h % 7) * 0.05)); return `<i style="height:${Math.round(14 + 86 * talk * (0.35 + ((h >>> 8) % 100) / 154))}%"></i>`; }).join(""); };
  const memoOf = (m, count) => `<div class="vm"><button type="button" class="memo-play vm-play" aria-label="Play">${I.play}</button><div class="vm-wave" aria-hidden="true"><span>${barsOf(m, count)}</span><span>${barsOf(m, count)}</span></div><time>${clockOf(lengthOf(m) + 500)}</time></div>`;
  const wordsOfMail = (m) => `<p class="vm-text">${saysOf(m).map((x) => `<span>${x.split(/\s+/).map((w) => `<u>${esc(w)}</u>`).join(" ")}</span>`).join(" ")}</p>`;
  const cardOf = (i) => $(`.vc[data-i="${i}"]`);
  // a change to the rows, eased from the heights they had to the heights they get, the list moving along with it
  function regrow(change, now) {
    const box = $(".inbox"), cards = $$(".vc[data-i]"), had = cards.map((c) => c.offsetHeight), y0 = box.scrollTop; moved = null; change();
    const c = cardOf(mailAt), top = c ? c.offsetTop - box.offsetTop : 0, view = box.clientHeight - 30; // clear of the faded edge
    const y1 = c ? Math.max(Math.min(y0, top), Math.min(top, top + c.offsetHeight - view)) : y0;
    clearInterval(moving);
    if (now || STILL.matches || !c0(cards)) { box.scrollTop = y1; return; }
    // one that's just been read fades from where it was, and opens up a place among the read
    if (moved) {
      const { card, ghost, from, before, h } = moved, ease = { duration: GROW, easing: "cubic-bezier(.33,1,.68,1)" };
      const gone = { height: "0px", marginTop: "0px", paddingTop: "0px", paddingBottom: "0px", borderWidth: "0px", opacity: 0, ...($(".deck") ? { width: "0px", minWidth: "0px", paddingLeft: "0px", paddingRight: "0px", marginRight: "-14px" } : {}) };
      from.insertBefore(ghost, before && before.parentNode === from ? before : null); from.parentNode.hidden = false;
      ghost.animate([{ height: `${h}px`, opacity: 1 }, gone], { ...ease, fill: "forwards" }).onfinish = () => { ghost.remove(); from.parentNode.hidden = !$(".vc", from); };
      card.animate([gone, { height: `${card.offsetHeight}px`, opacity: 1 }], ease);
    }
    cards.forEach((x, k) => { if (moved && x === moved.card) return; const h = x.offsetHeight; if (Math.abs(h - had[k]) > 1) x.animate([{ height: `${had[k]}px` }, { height: `${h}px` }], { duration: GROW, easing: "cubic-bezier(.33,1,.68,1)" }); });
    const from = performance.now(), step = () => { const p = Math.min(1, (performance.now() - from) / GROW); box.scrollTop = y0 + (y1 - y0) * (1 - Math.pow(1 - p, 3)); if (p === 1) { clearInterval(moving); requestAnimationFrame(() => { box.scrollTop = y1; }); } };
    if (Math.abs(y1 - y0) > 1) { step(); moving = setInterval(step, 12); } else box.scrollTop = y1;
  }
  const GROW = 420, c0 = (cards) => cards[0] && cards[0].animate;
  let moving = 0, moved = null;
  function openCard(i, now) {
    if (mailAt === i || !mails[i]) return;
    stopMail(); stopAlso();
    regrow(() => { fold(mailAt); mailAt = i; $(".hub").classList.add("opened"); cardOf(i).classList.add("open"); $(".vc-open", cardOf(i)).setAttribute("aria-expanded", "true"); fitCard(); }, now);
    setPick(mails[i]); micEl.setAttribute("label-start", "Answer"); markRead(i); myTurn();
  }
  // back to a row, now plain: it's been read
  function fold(i) {
    const c = i >= 0 && cardOf(i); if (!c) return;
    if (c.classList.contains("new")) { // into its place in Read
      const from = c.parentNode, to = $$(".sec .rows")[1], ghost = c.cloneNode(true), before = c.nextElementSibling, h = c.offsetHeight;
      ghost.removeAttribute("data-i"); ghost.setAttribute("aria-hidden", "true"); ghost.inert = true;
      moved = { card: c, ghost, from, before, h };
      to.insertBefore(c, $$(".vc", to).find((x) => (oldest ? +x.dataset.i < i : +x.dataset.i > i)) || null);
      to.parentNode.hidden = false; from.parentNode.hidden = !$(".vc", from);
    }
    c.classList.remove("open", "new", "follow"); c.classList.add("kept"); $(".vc-open", c).setAttribute("aria-expanded", "false"); $(".vm-text", c).style.maxHeight = ""; $(".vm-text", c).classList.remove("long");
  }
  function closeCard() {
    if (mailAt < 0) return;
    stopMail(); stopAlso(); const i = mailAt;
    regrow(() => { fold(i); $(".hub").classList.remove("opened"); mailAt = -1; intoDeck(cardOf(i)); });
    setPick(FREE); micEl.setAttribute("label-start", "Talk"); myTurn();
    $(".vc-open", cardOf(i)).focus({ preventScroll: true });
  }
  // an open message never outgrows the list: its words get what room is left, and scroll, following along, if they're longer
  function fitCard() {
    const c = cardOf(mailAt); if (!c) return;
    const p = $(".vm-text", c); p.style.maxHeight = "none";
    const also = $(".vc-also", c), under = also ? also.offsetHeight + 20 : 0; // the others asking it go below, and scroll into view
    p.style.maxHeight = `${Math.max(58, $(".inbox").clientHeight - 30 - (c.offsetHeight - p.offsetHeight - under))}px`; p.classList.toggle("long", p.scrollHeight > p.clientHeight + 2);
  }
  // once it's been heard (or isn't playing), whose turn it is
  function myTurn() {
    const on = airReady && !vm && (offerView === "talk" ? !talk : mailAt >= 0), b = $(".reply-to");
    if (on) b.textContent = offerView === "talk" ? "Add your perspective" : mails[mailAt].n > 1 ? `Answer all ${mails[mailAt].n}` : `Answer ${mails[mailAt].who}`;
    document.body.classList.toggle("my-turn", on);
  }
  $(".reply-to").addEventListener("click", (e) => { e.stopPropagation(); beginAir(); });
  // play, pause, or start from a point on the wave (the sentence nearest it)
  function onMemo(e, i) {
    const w = e.target.closest(".vm-wave");
    if (w) {
      const b = w.getBoundingClientRect(), says = saysOf(mails[i]); let left = (e.clientX - b.left) / b.width * lengthOf(mails[i]), k = 0;
      while (k < says.length - 1 && left > estimate(says[k])) left -= estimate(says[k++]);
      openCard(i); playMail(i, k); return true;
    }
    if (!e.target.closest(".vm-play")) return false;
    if (vm && vm.i === i) pauseMail(); else { openCard(i); playMail(i, mails[i].at || 0); }
    return true;
  }
  document.addEventListener("keydown", (e) => { if (airReady && offerView === "talk" && /^Arrow(Left|Right)$/.test(e.key)) { const i = talkAt + (e.key === "ArrowLeft" ? -1 : 1); if (TREND()[i]) openTalk(i); } });
  document.addEventListener("keydown", (e) => { if (airReady && offerView === "hub" && mailAt >= 0 && /^Arrow(Up|Down|Left|Right)$/.test(e.key)) { e.preventDefault(); const all = $$(".vc[data-i]"), x = all[all.indexOf(cardOf(mailAt)) + (/Up|Left/.test(e.key) ? -1 : 1)]; if (x) openCard(+x.dataset.i); } });
  function playMail(i, k) {
    stopAlso(); if (vm) { clearTimeout(vm.t); clearInterval(vm.tick); synth?.cancel(); }
    const c = cardOf(i), says = saysOf(mails[i]), total = lengthOf(mails[i]), me = vm = { i, k };
    if (k >= says.length) return stopMail();
    const before = says.slice(0, k).reduce((t, x) => t + estimate(x), 0), len = estimate(says[k]);
    let from = performance.now(), begun = false;
    c.classList.add("playing", "follow"); const b = $(".vm-play", c); b.innerHTML = I.pause; b.setAttribute("aria-label", "Pause");
    const p = $(".vm-text", c), lines = $$("span", p), words = $$("u", lines[k]);
    lines.forEach((x, n) => { if (n !== k) $$("u", x).forEach((w) => w.classList.toggle("lit", n < k)); });
    if (p.classList.contains("long")) p.scrollTo({ top: lines[k].offsetTop - p.offsetTop - 26, behavior: "smooth" });
    const show = () => {
      const part = Math.min(1, (performance.now() - from) / len), done = Math.min(total, before + part * len);
      words.forEach((w, n) => w.classList.toggle("lit", n < part * words.length));
      $(".vm-wave", c).style.setProperty("--at", `${(done / total) * 100}%`); $("time", c).textContent = clockOf(total - done + 500);
    };
    show(); me.tick = setInterval(show, 60); myTurn();
    const next = () => { if (vm === me) playMail(i, k + 1); };
    const silent = () => { me.t = setTimeout(next, len); };
    if (!tts) return silent();
    const u = me.u = new SpeechSynthesisUtterance(says[k]), v = voiceFor(mails[i].who); if (v) u.voice = v;
    u.onstart = () => { begun = true; from = performance.now(); }; u.onend = () => { if (begun) next(); };
    u.onboundary = (e) => { if (e.charIndex) from = performance.now() - len * (e.charIndex / says[k].length); }; // the voice's own pace
    u.onerror = () => { if (vm === me && !begun) { tts = false; clearTimeout(me.t); silent(); } };
    synth.cancel(); synth.speak(u);
    me.t = setTimeout(() => { if (vm === me && !begun) { tts = false; me.u = null; synth.cancel(); from = performance.now(); silent(); } }, 1600);
  }
  function pauseMail() { stopMail(true); }
  function stopMail(keep) {
    if (!keep) endTalk();
    if (!vm && !(mailAt >= 0 && !keep)) return;
    const i = vm ? vm.i : mailAt;
    if (vm) { const { k, t, tick } = vm; vm = null; clearTimeout(t); clearInterval(tick); synth?.cancel(); if (mails[i]) mails[i].at = keep ? k : 0; }
    else if (mails[i]) mails[i].at = 0;
    const c = cardOf(i); if (!c) return;
    c.classList.remove("playing"); const b = $(".vm-play", c); b.innerHTML = I.play; b.setAttribute("aria-label", "Play");
    if (!keep) { c.classList.remove("follow"); $(".vm-wave", c).style.setProperty("--at", "0%"); $("time", c).textContent = clockOf(lengthOf(mails[i]) + 500); $$(".lit", c).forEach((x) => x.classList.remove("lit")); $(".vm-text", c).scrollTop = 0; }
    myTurn();
  }
  // at home, how many questions are waiting on an answer, beside the way on air
  function paintWaiting() {
    const n = inbox().filter((m) => !m.read).length;
    $(".waiting").textContent = n || "";
  }
  window.addEventListener("resize", () => { if (!airReady) return; if (offerView === "map" && $$(".talk-row").length !== (SMALL.matches ? 6 : 4)) paintMap(); fitList(); fitCard(); paintSide(); });
  function unreadyAir() {
    if (!airReady) return;
    stopMail(); stopAlso(); mailAt = -1; airReady = false; myTurn(); document.body.classList.remove("air", "air-ready"); micEl.setAttribute("label-start", "Speak"); sayEl.removeAttribute("aria-label");
    setPhase("idle");
  }
  function beginAir() {
    stopMail(); mailAt = -1; airReady = false; myTurn();
    document.body.classList.remove("air-ready"); micEl.setAttribute("label-start", "Speak"); sayEl.removeAttribute("aria-label");
    airMeta = { kind: pick.who ? "answer" : "thought", prompt: airPrompt, who: pick.who || null, chat: !!pick.n, about: ctx.on };
    $(".air-said").innerHTML = `${pick.who ? `<b class="who-face">${picOf(pick.who)}</b>` : ""}${esc(pick.ask || airPrompt)}${pick.n > 1 && pick.who ? `<small>To ${pick.n}</small>` : ""}`;
    setPhase("idle"); listen(true);
  }
  // an open message or conversation is answered straight away; otherwise it's something new, which starts with what about
  function speakAir() {
    if (!pick.free) return beginAir();
    stopMail(); mailAt = -1;
    travel(() => { airReady = false; myTurn(); document.body.classList.remove("air-ready"); sayEl.removeAttribute("aria-label"); setPhase("idle"); openRec(); });
  }
  function openAir() { readyAir(); }
  function openAirCards() {
    if (airOpen || phase !== "idle") return;
    airFrom = { open, mid, sub, y: window.scrollY };
    airOpen = true; airOpenAt = performance.now(); airAbout = ctx.on; closePick();
    document.body.classList.add("air-open");
    shown = ""; drawTiles(null, true); cycleAsked(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function closeAir(keepPage) {
    if (!airOpen) return;
    airOpen = false; document.body.classList.remove("air-open");
    if (airFrom) ({ open, mid, sub } = airFrom);
    if (!keepPage) { drawTiles(null, true); cycleAsked(true); }
  }
  function startAir() {
    const q = shown || AIR_ITEMS[0].qs[0], item = AIR_ITEMS.find((x) => x.qs[0] === q);
    const meta = { kind: item ? item.kind : "thought", prompt: q, about: ctx.on };
    closeAir(true); airMeta = meta; $(".air-said").textContent = meta.prompt; listen(true);
    setTimeout(() => { if (phase !== "idle") { drawTiles(null, false); } }, 0); // Explore is waiting, as it was, for later
  }
  // on the record page: Escape goes back a step, Enter starts; nothing typed there starts a search
  document.addEventListener("keydown", (e) => {
    if (!rr || !pickEl.hidden || document.body.classList.contains("on-cx")) return;
    e.stopPropagation(); if (rr !== "ask") return;
    if (e.key === "Escape") recBack();
    else if (e.key === "Enter" && !/^(BUTTON|A|HOLO-MIC-ORB)$/.test(document.activeElement.tagName)) { e.preventDefault(); startRec(); }
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && airReady) { e.stopPropagation(); if (offerView === "hub" && mailAt < 0) toEx(); else goBack(); }
    else if (e.key === "Escape" && airOpen) { e.stopPropagation(); closeAir(); }
    else if (airReady && /^(Enter| )$/.test(e.key) && e.target.closest?.(".ask,.top")?.contains(document.activeElement) && document.activeElement.tagName === "BUTTON") return; // a question or tab in focus takes it
    else if (airReady && e.key === "Enter") { e.preventDefault(); e.stopPropagation(); speakAir(); }
    else if (airReady && e.key.length === 1) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  $(".air-go").addEventListener("click", (e) => { e.stopPropagation(); if (phase === "listening") done(); });
  $(".mic-name").addEventListener("click", () => speakAir());
  // tapping the question in a search bar makes it solid and editable where it is; shuffle and type give way to send
  let qEditing = false;
  const qBar = $(".q"), qEdit = $(".q-edit"), qSend = $(".q-send");
  function editQ(on) {
    qEditing = on; qBar.classList.toggle("editing", on); qEdit.hidden = qSend.hidden = !on;
    if (!on) return;
    clearTimeout(askTimer); askedEl.classList.remove("out");
    qEdit.value = askedEl.getAttribute("aria-label") === "Ask" ? askedEl.textContent : shown || askedEl.textContent;
    qEdit.focus({ preventScroll: true }); qEdit.setSelectionRange(qEdit.value.length, qEdit.value.length);
  }
  function sendQ() {
    const q = qEdit.value.trim(); if (!q) return qEdit.focus();
    editQ(false); listen(); if (rec) { try { rec.abort(); } catch {} rec = null; }
    keys.value = q; said = q; interim = ""; paint(); done();
  }
  askedEl.addEventListener("click", () => (airOpen ? startAir() : editQ(true)));
  qSend.addEventListener("click", sendQ);
  qEdit.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sendQ(); } else if (e.key === "Escape") { e.preventDefault(); editQ(false); askedEl.focus(); } });
  qEdit.addEventListener("blur", (e) => { if (e.relatedTarget !== qSend) setTimeout(() => { if (document.activeElement !== qEdit) editQ(false); }, 120); });
  $(".shuffle").addEventListener("click", () => cycleAsked());
  $(".type-q").addEventListener("click", (e) => { e.stopPropagation(); listen(); if (rec) { try { rec.abort(); } catch {} rec = null; } });
  $(".q").addEventListener("pointerenter", () => { onQ = true; });
  $(".q").addEventListener("pointerleave", () => { onQ = false; });
  // ---- the topic grid: a treemap, each tile's area its share of people asking
  function squarify(items, W, H) {
    const sz = (x) => Math.pow(x.n, 0.62), total = items.reduce((n, x) => n + sz(x), 0), out = [];
    let rest = items.map((x, i) => ({ i, a: (sz(x) / total) * W * H })), x = 0, y = 0, w = W, h = H;
    const worst = (row, side) => { const sum = row.reduce((n, r) => n + r.a, 0), mx = Math.max(...row.map((r) => r.a)), mn = Math.min(...row.map((r) => r.a));
      return Math.max((side * side * mx) / (sum * sum), (sum * sum) / (side * side * mn)); };
    while (rest.length) {
      const side = Math.min(w, h); let row = [rest[0]], k = 1;
      while (k < rest.length && worst([...row, rest[k]], side) <= worst(row, side)) row.push(rest[k++]);
      const sum = row.reduce((n, r) => n + r.a, 0), thick = sum / side;
      let at = 0;
      row.forEach((r) => { const len = r.a / thick;
        out[r.i] = w >= h ? { x, y: y + at, w: thick, h: len } : { x: x + at, y, w: len, h: thick }; at += len; });
      if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
      rest = rest.slice(k);
    }
    return out;
  }
  // on a wide screen, two rows: the bigger topics on top; heights and widths by share
  function rows(items, W, H) {
    const sz = (x) => Math.pow(x.n, 0.62), k = items.length <= 5 ? items.length : Math.floor(items.length / 2), parts = [items.slice(0, k), items.slice(k)].filter((p) => p.length);
    const sum = (p) => p.reduce((n, x) => n + sz(x), 0), all = sum(items), out = [];
    let y = 0, i = 0;
    parts.forEach((p) => { const h = (sum(p) / all) * H; let x = 0;
      p.forEach((t) => { const w = (sz(t) / sum(p)) * W; out[i++] = { x, y, w, h }; x += w; }); y += h; });
    return out;
  }
  const tilesEl = $(".tiles"), backEl = $(".map-back");
  function paintTrail() {
    $(".map-side").hidden = airOpen || open >= 0;
    if (airOpen) { $(".map-here").hidden = true; backEl.hidden = false; $("span", backEl).textContent = "Go on air"; $(".map-sub").innerHTML = ""; $(".map-go").hidden = true; return; }
    $(".map-here").hidden = open >= 0; backEl.hidden = open < 0;
    $("span", backEl).textContent = open < 0 ? "" : TOPICS[open].name;
    const m = open >= 0 && mid >= 0 ? TOPICS[open].subs[mid] : null;
    $(".map-sub").innerHTML = !m ? "" : sub < 0 ? esc(m.name) : `<button type="button" class="map-up">${esc(m.name)}</button><i>/</i>${esc(m.subs[sub].name)}`;
    $(".map-go").hidden = !m;
  }
  const GAP = 6;
  const place = (el, r) => { Object.assign(el.style, { left: `${r.x + GAP / 2}px`, top: `${r.y + GAP / 2}px`, width: `${Math.max(0, r.w - GAP)}px`, height: `${Math.max(0, r.h - GAP)}px` }); };
  // a few of the people behind a topic (those who speak to its questions), then how many more
  const FACE = { Alex: "img/alex.jpg" };
  const peopleCache = new Map();
  function peopleOf(t) {
    if (!peopleCache.has(t)) peopleCache.set(t, [...new Set(nearby((t.subs ? qsOf(t) : t.qs).join(" ")).flatMap((v) => v.people))].filter((p) => !/ and /.test(p)));
    return peopleCache.get(t);
  }
  function faces(t, k) {
    const ppl = peopleOf(t).slice(0, k), more = Math.max(0, t.n - ppl.length);
    if (!k) return `<span class="faces" aria-label="${t.n} people"><b class="face more" style="margin:0">${t.n}</b></span>`;
    const face = (p) => FACE[p] ? `<img class="face" src="${FACE[p]}" alt="">` : `<i class="face">${esc(p[0])}</i>`;
    return `<span class="faces" aria-label="${esc(ppl.join(", "))}${more ? ` and ${more} more` : ""}">${ppl.map(face).join("")}${more ? `<b class="face more">+${more}</b>` : ""}</span>`;
  }
  // on a narrow screen, two across, each as wide as its share; an odd one out has the last row to itself
  function pairs(items, W, H) {
    const sz = (x) => Math.pow(x.n, 0.62), h = H / Math.ceil(items.length / 2);
    return items.map((t, i) => { const a = i - (i % 2), row = items.slice(a, a + 2), sum = row.reduce((m, x) => m + sz(x), 0), w = (sz(t) / sum) * W;
      return { x: i % 2 ? W - w : 0, y: (a / 2) * h, w, h }; });
  }
  // a phone starts with the most asked few; More brings the rest of that level
  const FEW = 6, opened = new Set(), levelOf = () => `${side}/${open}/${mid}`;
  // the whole grid is laid out on the page, seven topics to a band, one band under another; the page scrolls
  const BAND = 7, bandH = () => (window.innerWidth <= 640 ? 360 : 236);
  // card colours come from holo-cards.js (light and dark ranges): popularity is the tile's rank, the name varies the hues
  let HOLO = null;
  // one set of colours per page, and less asked is lighter. On the dark page that's holo-cards.js's light range as it
  // stands. On the white page it's the dark range, with its base lifted from deep pine toward a soft sage as cards get
  // less popular (the glow and edge still fade with popularity, as in the file)
  const mixRgb = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * t));
  const holoCss = (i, n, name) => {
    if (!HOLO) return "";
    const p = HOLO.popularityFromRank(i, n);
    if (theme === "dark") {
      // the light range glares a little at the popular end on a dark page: its colours are eased toward their own grey
      // (by up to 30%, none at the quiet end), which keeps their lightness and the order from most to least popular
      const lt = HOLO.holoCardStyle(p, { theme: "light", seed: name });
      lt.background = lt.background.replace(/rgba\((\d+), (\d+), (\d+),/g, (_, ...m) => {
        const c = m.slice(0, 3).map(Number), grey = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
        return `rgba(${mixRgb(c, [grey, grey, grey], 0.3 * p).join(", ")},`;
      });
      lt.border = "0"; return HOLO.styleToCss(lt); // without the file's gold edge
    }
    const st = HOLO.holoCardStyle(p, { theme: "dark", seed: name });
    const was = `rgb(${mixRgb([19, 34, 25], [42, 61, 49], p).join(", ")})`, now = `rgb(${mixRgb([22, 40, 29], [112, 136, 117], Math.pow(1 - p, 1.15)).join(", ")})`;
    st.background = st.background.split(was).join(now);
    st.border = "0"; return HOLO.styleToCss(st);
  };
  // Life's cards, on either page: the light range flattened to solid colours, three neighbours of amande, honey, sage
  // and fern (round again after fern) in that order; the least asked all come out nearly the same pearl
  const LIFE_HUES = [[233, 178, 127], [240, 203, 124], [164, 199, 149], [127, 178, 127]]; // no periwinkle: greens, amande and honey only
  const lifeCss = (i, n, name) => {
    const p = n <= 1 ? 1 : 1 - i / (n - 1), base = mixRgb([248, 250, 246], [230, 236, 226], p), a = p <= 0.5 ? 0.02 + 0.66 * Math.pow(p, 1.25) : 0.297 + (p - 0.5) * 0.24; // past the middle it deepens only gently, to 0.42
    let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
    const stops = [0, 1, 2].map((k) => hex(mixRgb(base, LIFE_HUES[(h + k) % LIFE_HUES.length], a)));
    return `background:linear-gradient(115deg, ${stops[0]} 0%, ${stops[1]} 50%, ${stops[2]} 100%);border:0;box-shadow:0 0 0 1px rgba(11, 8, 41, 0.07);color:#0B0829;--holo-secondary:#3A3656`;
  };
  import("./holo-cards.js?v=1").then((m) => { HOLO = m; drawTiles(); paintPf(); }).catch(() => {});

  let tileTurn = 0;
  function drawTiles(from, anim) {
    // most asked first; each band down is shorter than the one above (and, below, lighter)
    const items = airOpen ? AIR_ITEMS : open < 0 ? TOPICS : mid < 0 ? TOPICS[open].subs : TOPICS[open].subs[mid].subs, W = tilesEl.clientWidth, H = bandH(), rects = [];
    const few = SMALL.matches, size = few ? FEW : BAND, shown = few && items.length > FEW + 1 && sub < FEW && !opened.has(levelOf()) ? items.slice(0, FEW) : items;
    $(".map-more").hidden = shown.length === items.length;
    tilesEl.dataset.w = W; if (!W) return; // off the page (on air, in results): drawn when it's back, see setPhase
    let y0 = 0;
    for (let g = 0; g * size < shown.length; g++) {
      const part = shown.slice(g * size, (g + 1) * size), Hg = few ? Math.ceil(part.length / 2) * Math.max(76, 98 - 8 * g) : H * Math.max(0.58, 1 - 0.14 * g) * (part.length <= 5 && g ? 0.78 : 1);
      (!few && W > 500 && W / Hg > 1.6 ? rows(part, W, Hg) : pairs(part, W, Hg)).forEach((r) => rects.push({ ...r, y: r.y + y0, band: Hg }));
      y0 += Hg + GAP;
    }
    const top = Math.max(...items.map((x) => x.n));
    tilesEl.style.height = `${Math.max(...rects.map((r) => r.y + r.h))}px`;
    // changing level is a hand-off, not a reset: the cards you were looking at ease back and fade (the one you opened
    // lingers a beat longer), then the next set rises in, one after another, nearest the top first
    const turn = ++tileTurn, old = $$(".tile", tilesEl), still = !anim || !old.length || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const enter = () => {
      if (turn !== tileTurn) return;
      tilesEl.innerHTML = shown.map((t, i) => { const r = rects[i], a = r.w * r.h / (W * r.band);
        return `<button type="button" class="tile${a > 0.2 ? " xl" : a > 0.1 ? " l" : a < 0.05 ? " s" : ""}${!airOpen && side === "life" ? " life" : ""}" data-i="${i}" style="--heat:${Math.round(3 + 11 * (t.n / top))}%;--lift:${liftOf(i, items.length)}%;--tint:${TINTS[(i * 3 + (open < 0 ? 0 : open)) % TINTS.length]};${!airOpen && side === "life" ? lifeCss(i, items.length, t.name) : holoCss(i, items.length, t.name)}" data-tone="${!airOpen && side === "life" || theme === "dark" ? "light" : "dark"}" aria-pressed="${mid >= 0 && i === sub}"><span class="tile-n">${esc(t.name)}</span>${faces(t, few || r.w < 104 ? 1 : r.w < 150 ? 2 : 3)}</button>`; }).join("");
      const els = $$(".tile", tilesEl);
      els.forEach((el, n) => { place(el, rects[n]); if (!still) { el.classList.add("enter"); el.style.transitionDelay = `${Math.min(n * 45, 540)}ms`; } });
      if (still) return;
      tilesEl.offsetWidth;
      requestAnimationFrame(() => { els.forEach((el) => el.classList.remove("enter")); setTimeout(() => els.forEach((el) => (el.style.transitionDelay = "")), 1500); });
    };
    if (still) enter();
    else {
      old.forEach((el) => el.classList.add(from && el === from.el ? "chosen" : "leaving"));
      setTimeout(enter, 340);
    }
    paintTrail();
  }
  $(".map-more").addEventListener("click", () => {
    opened.add(levelOf()); tilesEl.classList.add("still"); drawTiles(); onScroll();
    const more = $$(".tile", tilesEl).slice(FEW); more.forEach((el) => el.classList.add("enter")); tilesEl.offsetWidth; tilesEl.classList.remove("still");
    requestAnimationFrame(() => more.forEach((el) => el.classList.remove("enter"))); more[0]?.focus({ preventScroll: true });
  });
  // bring the grid's top to just under the header, unless it's already in view
  const toGrid = () => { const y = $(".map").getBoundingClientRect().top + window.scrollY - 96; if (window.scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: "smooth" }); };
  let pageScroll = 0;
  function openTopic(i) {
    const el = $(`.tile[data-i="${i}"]`, tilesEl);
    const from = el && { el };
    pageScroll = window.scrollY; open = i; mid = -1; sub = -1; drawTiles(from, true); cycleAsked(); toGrid();
  }
  function openMid(i) {
    const el = $(`.tile[data-i="${i}"]`, tilesEl);
    mid = i; sub = -1; drawTiles(el && { el }, true); cycleAsked(); toGrid();
  }
  // back goes up one level at a time
  function upLevel() { if (airOpen) return closeAir(); if (mid >= 0) { mid = -1; sub = -1; drawTiles(null, true); cycleAsked(); } else closeTopic(); }
  function closeTopic() { open = -1; mid = -1; sub = -1; drawTiles(null, true); cycleAsked(); window.scrollTo({ top: pageScroll, behavior: "smooth" }); }
  // once the page scrolls, the mic stays at the top, smaller, and the question folds away
  // tied to the scroll, not switched at a point: over the first 120px the question fades as the topics rise into its
  // place, the mic settles a little smaller just under the header and stays there, and the fade at the foot lifts
  let scrollRaf = 0;
  const onScroll = () => { if (scrollRaf) return; scrollRaf = requestAnimationFrame(() => { scrollRaf = 0;
    const p = phase === "idle" ? Math.min(1, window.scrollY / 120) : 0, b = document.body;
    b.style.setProperty("--p", p.toFixed(3)); b.classList.toggle("folded", p > 0.6);
    const room = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    const veil = phase === "idle" ? Math.max(0, Math.min(1, room / 120)) : 0;
    b.style.setProperty("--veil", veil.toFixed(3));
    // the same fade at both ends, applied to the cards themselves (a mask), so it never shows on the empty page:
    // clear above the settled mic, then 96px of fade; at the foot, 96px of fade over a clear margin that slides away at the end
    if (phase === "idle") {
      const small = innerWidth <= 640, F = small ? 80 : 96, S = small ? 172 : 202; // cards start clear just below the trail, which stays under the mic
      const M = parseFloat(getComputedStyle($(".dock")).paddingBottom) || 0, top = tilesEl.getBoundingClientRect().top;
      // nothing ever shows in the bottom margin: the cards end at its edge, and the fade above it shortens to nothing
      // over the last stretch of scroll, so the final row arrives whole
      const edge = innerHeight - M - top;
      b.style.setProperty("--m1", `${Math.round(S - top)}px`); b.style.setProperty("--m2", `${Math.round(S + F - top)}px`);
      b.style.setProperty("--m3", `${Math.round(edge - F * veil)}px`); b.style.setProperty("--m4", `${Math.round(edge)}px`);
    } }); };
  window.addEventListener("resize", onScroll);
  window.addEventListener("scroll", onScroll, { passive: true });
  tilesEl.addEventListener("click", (e) => {
    const b = e.target.closest(".tile"); if (!b) return;
    const i = Number(b.dataset.i);
    if (airOpen) { const q = AIR_ITEMS[i].qs[0]; $$(".tile", tilesEl).forEach((t) => t.setAttribute("aria-pressed", String(t === b))); clearTimeout(askTimer); askedEl.classList.add("out"); askTimer = setTimeout(() => { shown = q; typeAsked(q); askedEl.classList.remove("out"); }, 160); return; }
    if (open < 0) return openTopic(i);
    if (mid < 0) return openMid(i);
    sub = sub === i ? -1 : i;
    $$(".tile", tilesEl).forEach((t) => t.setAttribute("aria-pressed", String(Number(t.dataset.i) === sub)));
    paintTrail(); cycleAsked();
  });
  backEl.addEventListener("click", upLevel);
  // work or life: the grid hands over to the other side's topics, and the questions under the mic follow
  $(".map-side").addEventListener("click", (e) => {
    const b = e.target.closest("[data-side]"); if (!b || b.dataset.side === side) return;
    side = b.dataset.side; TOPICS = SIDES[side]; open = mid = sub = -1;
    document.body.classList.toggle("side-life", side === "life"); // the mic takes the side's colour (see listen.css)
    $$(".map-side [data-side]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    drawTiles(null, true); cycleAsked();
  });
  // search from the third level: the angle picked, or everything under the sub-topic
  let from = null; // where in the topics a search started, so results can step back to it
  function searchHere() {
    const m = TOPICS[open].subs[mid], a = sub >= 0 ? m.subs[sub] : null;
    clearTimeout(saying); clearTimeout(askTimer); stopPlaying();
    from = { open, mid, sub };
    said = a ? a.qs[0] : m.name; keys.value = said;
    pathCtx = a ? `${TOPICS[open].name} ${m.name} ${a.name}` : `${TOPICS[open].name} ${m.name} ${m.subs.map((x) => `${x.name} ${x.qs.join(" ")}`).join(" ")}`;
    window.scrollTo(0, 0); find();
  }
  $(".map-go").addEventListener("click", searchHere);
  document.body.append($(".map-go")); // it floats at the bottom of the page, outside the scrolling map
  $(".map-sub").addEventListener("click", (e) => { if (e.target.closest(".map-up")) { sub = -1; $$(".tile", tilesEl).forEach((t) => t.setAttribute("aria-pressed", "false")); paintTrail(); cycleAsked(); } });
  // back from results to a level of the topics: 2 is the topic's sub-topics, 3 the sub-topic's angles
  function backTo(level) {
    if (!from) return;
    stopPlaying(); tagsEl.innerHTML = ""; ({ open, mid, sub } = from); if (level === 2) { mid = -1; sub = -1; }
    from = null; setPhase("idle"); drawTiles(null, false); paintTrail(); cycleAsked();
    requestAnimationFrame(() => { const y = $(".map").getBoundingClientRect().top + window.scrollY - 200; window.scrollTo(0, Math.max(0, y)); });
  }
  const crumbsEl = $(".crumbs");
  crumbsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-lv]"); if (b) backTo(Number(b.dataset.lv)); });
  function paintCrumbs() {
    if (!from || phase === "idle" || phase === "listening") { crumbsEl.hidden = true; return; }
    const t = TOPICS[from.open], m = t.subs[from.mid];
    crumbsEl.hidden = false;
    crumbsEl.innerHTML = `<button type="button" data-lv="3" aria-label="Back">${I.back}</button><button type="button" data-lv="2">${esc(t.name)}</button><i>/</i><button type="button" data-lv="3">${esc(m.name)}</button>${from.sub >= 0 ? `<i>/</i><span>${esc(m.subs[from.sub].name)}</span>` : ""}`;
  }
  let resizeT = 0;
  window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (phase === "idle") { fitAsked(); tilesEl.classList.add("still"); drawTiles(); tilesEl.offsetWidth; tilesEl.classList.remove("still"); } }, 120); });
  keys.addEventListener("input", () => { if (phase !== "listening" || airReady || rr) return; clearTimeout(saying); said = keys.value.replace(/\n/g, " "); interim = ""; paint(); });
  keys.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if (phase === "listening") done(); } });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) { closeMenu(); return; }
    if (document.body.classList.contains("on-cx")) return;
    if (e.key === "Escape") { if (phase === "listening") { clearTimeout(saying); said = interim = ""; done(); } return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " " && phase === "results" && e.target === document.body) { e.preventDefault(); toggle(); return; }
    // typing anywhere starts a question
    if ((phase === "idle" || phase === "results") && e.key.length === 1 && e.key !== " " && !/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) { listen(); if (rec) { try { rec.abort(); } catch {} rec = null; } }
  });
  foundEl.addEventListener("click", (e) => {
    const hit = e.target.closest(".row"), p = e.target.closest("[data-play]") || (hit && !e.target.closest("button, a") ? $(".rb", hit) : null); if (!p) return;
    const i = Number(p.dataset.play), k = p.dataset.part != null ? Number(p.dataset.part) : null;
    if (p.classList.contains("rb")) { if (i !== now) play(i); openSheet(); return; }
    if (i === now && (k == null || k === pk)) toggle(); else play(i, k ?? undefined, k != null);
  });
  $(".pl-now").addEventListener("click", openSheet);
  $(".pl-now").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openSheet(); } });
  $(".player").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pl]"); if (!b) return;
    if (b.dataset.pl === "toggle") toggle();
    else if (b.dataset.pl === "next") play(now + 1 < results.length ? now + 1 : -1);
    else if (b.dataset.pl === "deeper") play(now, pk + 1, true);
    else if (seg > results[now].clips[pk].a + 1) play(now, pk, deep); else play(Math.max(0, now - 1));
  });
  $(".brand").addEventListener("click", (e) => { e.preventDefault(); goHome(); });
  function goHome() { if (location.hash) { history.pushState("", "", location.href.split("#")[0]); route(); } stopPlaying(); clearTimeout(saying); if (rec) { try { rec.abort(); } catch {} rec = null; } tagsEl.innerHTML = ""; setPhase("idle"); window.scrollTo(0, 0); }
  window.addEventListener("pagehide", () => synth?.cancel());

  // ---- contexts: who is asking. Each is a set of memos, spoken or typed thoughts; one is on at a time, or none,
  // and what its memos are about counts, a little under the question itself, when matching. Kept in this browser.
  const CTX_KEY = "unnamed-proto2:contexts";
  const DAY = 864e5;
  const memo = (text, daysAgo = 0, x, y) => ({ id: "m-" + Math.random().toString(36).slice(2, 9), text, at: Date.now() - daysAgo * DAY, x, y });
  const CTX_SEED = () => ({ on: "c-pottery", list: [
    { id: "c-pottery", name: "Pottery", memos: [
      memo("In my free time, I love doing pottery. I'm not good by any means, but I'm always looking for fun ways to get better.", 21, 0, 0),
      memo("I go to an open studio on Saturday mornings. Mostly bowls so far.", 9, 300, 36),
      memo("Trying to pull taller walls, and make handles that don't fall off.", 2, 80, 214) ] },
    { id: "c-product", name: "Product", memos: [
      memo("I'm a staff product manager and I'm always curious about how people in product are doing nowadays, in all industries.", 30, 0, 0),
      memo("Six years in consumer apps, the last two at a payments company.", 14, 300, 30),
      memo("Wondering whether healthcare would be a good next move.", 4, 110, 214) ] },
  ] });
  let ctx;
  try { ctx = JSON.parse(localStorage.getItem(CTX_KEY)); } catch { ctx = null; }
  if (!ctx || !Array.isArray(ctx.list)) ctx = CTX_SEED();
  ctx.list.forEach((c) => { if (!c.memos) { c.memos = c.text ? [memo(c.text)] : []; delete c.text; } });
  const saveCtx = () => {
    try { localStorage.setItem(CTX_KEY, JSON.stringify(ctx)); }
    catch { ctx.list.forEach((c) => c.memos.forEach((m) => delete m.audio)); try { localStorage.setItem(CTX_KEY, JSON.stringify(ctx)); } catch {} } // too big with audio: keep the words
  };
  const ctxNow = () => ctx.list.find((c) => c.id === ctx.on) || null;
  const ctxText = (c) => (c ? [aboutOf(c), ...c.memos.map((m) => m.text)].join(" ") : "");
  // the line under a context's name; the two it starts with have one written already
  function aboutOf(c) { return c.about ?? { "c-pottery": "A weekend hobby", "c-product": "Work, and what might come next" }[c.id] ?? ""; }
  const W8 = new Map(CONCEPTS.map(([k, , , w]) => [k, w]));
  const autoName = (c) => { const t = ctxText(c), k = spansIn(t).sort((p, q) => W8.get(q.key) - W8.get(p.key))[0]; return k ? k.label : t.split(/\s+/).slice(0, 3).join(" ").replace(/[.,;:!?]+$/, "") || "Untitled"; };
  const nameOf = (c) => c.name || autoName(c);
  // questions people asked with a context like this one
  const CTX_QS = {
    pottery: ["What should I make next on the wheel?", "How did you get better at pottery without a teacher?", "Is a weekend pottery class worth it?", "How do you keep a hobby fun when you're not good at it?"],
    product: ["How are product managers doing in other industries right now?", "What changed for PMs this year?", "What does product look like in healthcare right now?", "How are staff PMs using AI day to day?"],
    hobby: ["How do people make time for a hobby with a full-time job?", "How do you keep a hobby fun when you're not good at it?"],
  };
  const ctxQs = () => { const c = ctxNow(); if (!c) return []; return [...new Set(conceptsIn(ctxText(c)).flatMap((k) => CTX_QS[k] || []))]; };

  // the switcher in the header
  const menu = $(".ctx-menu");
  function paintCtx() {
    const c = ctxNow();
    $$(".kick").forEach((k) => { $("span", k).textContent = c ? nameOf(c) : "No context"; k.classList.toggle("off", !c); });
    const bird = $(".bird"), was = bird.dataset.id || "";
    // with no context the bird stays, grey and dozing, so the menu is always one click away
    bird.hidden = false; bird.classList.toggle("none", !c);
    if (!c) bird.style.cssText = NO_BIRD;
    if (c) {
      bird.style.cssText = birdVars(c);
      if (was !== c.id && bird.dataset.seen) { bird.classList.remove("land"); void bird.offsetWidth; bird.classList.add("land"); }
    }
    const want = kindOf(c), svgEl = $("svg.b", bird);
    if (svgEl && svgEl.dataset.k !== want) svgEl.outerHTML = svgFor(c);
    bird.dataset.id = c ? c.id : ""; bird.dataset.seen = "1";
    menu.innerHTML = ctx.list.map((x) => `<div class="ctx-row${x.id === ctx.on ? " on" : ""}"><button type="button" class="ctx-pick" data-id="${x.id}">${x.id === ctx.on ? I.check : ""}<b>${esc(nameOf(x))}</b></button></div>`).join("")
      + `<div class="ctx-row${ctx.on ? "" : " on"}"><button type="button" class="ctx-pick" data-id="">${ctx.on ? "" : I.check}<b>No context</b></button></div>`
      + `<div class="ctx-foot"><button type="button" class="ctx-new">${I.plus}New</button><button type="button" class="ctx-edit" data-id="${ctx.on || ""}">Edit</button></div>`;
  }
  // the kicker above the question opens the menu, just below it
  let kickOpen = null;
  const closeMenu = () => { menu.hidden = true; kickOpen?.setAttribute("aria-expanded", "false"); kickOpen = null; };
  function placeMenu() {
    if (!kickOpen) return;
    const r = kickOpen.getBoundingClientRect(), w = menu.offsetWidth;
    const x = kickOpen.classList.contains("bird") ? r.left + r.width / 2 - w / 2 : r.right - w + 8; // under the label, its right edge in line with the label's
    menu.style.left = `${Math.max(12, Math.min(window.innerWidth - w - 12, x))}px`; menu.style.top = `${r.bottom + 8}px`;
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest(".bird")) { e.stopPropagation(); openPick(); return; }
    const k = e.target.closest(".kick");
    if (k) { e.stopPropagation(); const again = kickOpen === k; closeMenu(); if (again) return; paintCtx(); kickOpen = k; k.setAttribute("aria-expanded", "true"); menu.hidden = false; placeMenu(); return; }
    if (!menu.hidden && !e.target.closest(".ctx-menu")) closeMenu();
  });
  window.addEventListener("resize", placeMenu);
  window.addEventListener("scroll", () => { if (!menu.hidden) closeMenu(); }, { passive: true });
  menu.addEventListener("click", (e) => {
    const pick = e.target.closest(".ctx-pick"), edit = e.target.closest(".ctx-edit");
    if (pick) { ctx.on = pick.dataset.id || null; saveCtx(); paintCtx(); closeMenu(); if (phase === "idle") cycleAsked(); return; }
    if (edit) { closeMenu(); goCx(edit.dataset.id); return; }
    if (e.target.closest(".ctx-new")) { closeMenu(); newCtx(); }
  });

  // ---- the contexts page: contexts down the side; the open one is a canvas of its memos, which can be moved,
  // played, edited and removed, with a recorder on top for the next one
  const cx = $(".cx");
  let cxId = null;
  const goCx = (id) => { location.hash = "contexts" + (id ? "/" + id : ""); };
  // Picking a context is picking a bird: every context's bird stands on one branch, its name beneath. The one you're
  // using stands a little forward; a grey dozing bird is "no context", and an empty outline is a new one
  const pickEl = $(".pick"), pickRow = $(".pick-row");
  // It grows out of the mic: a branch reaches out under the orb and the other birds hop onto it, nearest first. The
  // bird you're using stays on the orb. Nothing else on the page moves; only the question steps aside
  // switching context: a small menu off the bird, like an account switcher. Each context with its little character,
  // its name and how many notes it holds; a check on the one in use; then New and Manage
  function openPick() {
    if (!pickEl.hidden) return closePick();
    const row = (id, name, n, vars, svg, on, none) => `<button type="button" class="pk${none ? " none" : ""}${on ? " on" : ""}" role="menuitemradio" aria-checked="${on}" data-id="${id}" style="${vars}"><span class="pk-who">${svg}</span><b>${esc(name)}</b>${n == null ? "" : `<span class="pk-n">${n}</span>`}<span class="pk-on">${on ? I.check || "&#10003;" : ""}</span></button>`;
    pickRow.innerHTML = ctx.list.map((c) => row(c.id, nameOf(c), c.memos.length, birdVars(c), svgFor(c), c.id === ctx.on)).join("")
      + row("", "No context", null, NO_BIRD, BIRD, !ctx.on, true)
      + `<hr><button type="button" class="pk new" role="menuitem"><span class="pk-who">${I.plus}</span><b>New</b></button>`
      + `<button type="button" class="pk edit" role="menuitem"><span class="pk-who"></span><b>Manage</b></button>`;
    pickEl.setAttribute("role", "menu");
    $(".pick-edit").hidden = true;
    pickEl.hidden = false; placePick(); document.body.classList.add("picking");
    requestAnimationFrame(() => pickEl.classList.add("in"));
    ($(".pk.on", pickRow) || $(".pk", pickRow))?.focus({ preventScroll: true });
  }
  function placePick() {
    if (pickEl.hidden) return;
    // never over the mic: beside it where there's room, else under it, else above the bird
    const m = $(".bird").getBoundingClientRect(), o = micEl.getBoundingClientRect(), w = pickEl.offsetWidth, h = pickEl.offsetHeight;
    const x = Math.max(o.right, m.right) + 12, side = x + w + 8 <= innerWidth, below = o.bottom + 12 + h + 8 <= innerHeight;
    pickEl.classList.toggle("side", side); pickEl.classList.toggle("up", !side && !below);
    const left = side ? x : Math.max(8, Math.min(innerWidth - w - 8, o.left + o.width / 2 - w / 2));
    const top = side ? Math.max(8, Math.min(innerHeight - h - 8, o.top + o.height / 2 - h / 2)) : below ? o.bottom + 12 : Math.max(8, m.top - h - 8);
    pickEl.style.left = `${Math.round(left)}px`; pickEl.style.top = `${Math.round(top)}px`;
  }
  function closePick() { if (pickEl.hidden) return; pickEl.classList.remove("in"); document.body.classList.remove("picking"); setTimeout(() => { if (!pickEl.classList.contains("in")) pickEl.hidden = true; }, 260); }
  window.addEventListener("scroll", closePick, { passive: true });
  window.addEventListener("resize", placePick);
  document.addEventListener("click", (e) => { if (!pickEl.hidden && !e.target.closest(".pick") && !e.target.closest(".bird")) closePick(); });
  pickEl.addEventListener("click", (e) => {
    const b = e.target.closest(".pk");
    if (e.target.closest(".pick-edit")) { closePick(); goCx(ctx.on); return; }
    if (!b) return;
    if (b.classList.contains("new")) { closePick(); newCtx(); return; }
    if (b.classList.contains("edit")) { closePick(); goCx(ctx.on || ctx.list[0]?.id); return; }
    const id = b.dataset.id || null, changed = id !== ctx.on;
    ctx.on = id; saveCtx(); closePick(); paintCtx(); if (changed && phase === "idle") cycleAsked();
  });
  document.addEventListener("keydown", (e) => {
    if (pickEl.hidden) return;
    if (e.key === "Escape") { e.stopPropagation(); closePick(); $(".bird").focus(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { const all = $$(".pk", pickRow), i = all.indexOf(document.activeElement); all[(i + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]?.focus(); e.preventDefault(); }
  }, true);
  function newCtx() { const id = "c-" + Date.now().toString(36); ctx.list.push({ id, name: "", memos: [] }); saveCtx(); paintCtx(); goCx(id); }
  function route() {
    const m = location.hash.match(/^#contexts(?:\/([\w-]+))?$/);
    const p = location.hash.match(/^#profile(\/.*)?$/), was = document.body.classList.contains("on-cx");
    document.body.classList.toggle("on-cx", !!(m || p)); document.body.classList.toggle("on-pf", !!p); // either page stands in for home
    closePick(); 
    pf.hidden = !p; if (!p) { haltPiece(); }
    if (!m) { cx.hidden = true; stopCxRec(); stopMemo(); }
    if (!m && !p) { if (was && phase === "idle") { tilesEl.classList.add("still"); drawTiles(); tilesEl.offsetWidth; tilesEl.classList.remove("still"); requestAnimationFrame(onScroll); } return; }
    stopPlaying(); closeMenu(); clearTimeout(saying); if (rec) { try { rec.abort(); } catch {} rec = null; }
    if (p) { window.scrollTo(0, 0); return routePf(p[1]); }
    stopCxRec(); cxTyping = false;
    cxId = m[1] && ctx.list.some((c) => c.id === m[1]) ? m[1] : ctx.on || ctx.list[0]?.id || null;
    cx.hidden = false; window.scrollTo(0, 0); drawCx();
    if (cxId && !cxNow().name && !cxNow().memos.length) $(".cx-name", cx)?.focus();
  }
  window.addEventListener("hashchange", route);
  const cxNow = () => ctx.list.find((c) => c.id === cxId);
  // memos by when they were added: the last few days by name, then by month
  const dayOf = (t) => new Date(t).setHours(0, 0, 0, 0);
  function whenAdded(at) {
    const d = new Date(at), ago = Math.round((dayOf(Date.now()) - dayOf(at)) / DAY);
    return ago <= 0 ? "Today" : ago === 1 ? "Yesterday" : ago < 7 ? "Past week" : d.toLocaleDateString("en-US", { month: "long", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
  }
  const stampOf = (at) => (dayOf(Date.now()) - dayOf(at) < DAY * 1.5 ? new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : new Date(at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }));
  // ---- what a context says about someone, taken from their own words: [what it is, how it's said]
  const TAKES = [
    ["About", /\b(?:i'm|i am) (?:an? )?((?:[a-z-]+ ){0,4}(?:manager|engineer|designer|student|teacher|nurse|analyst|developer|founder|artist|writer|parent|accountant|consultant|lead|director|researcher|beginner|freshman|sophomore|junior|senior)\b[^.!?;]*)/i],
    ["About", /\b((?:\w+ years?|a year|months) (?:in|at|of|as)\b[^.!?;]*)/i],
    ["About", /\bi (?:go to|work (?:at|in|on|as|with)|study|live in|teach|run) ([^.!?;]*)/i],
    ["Enjoys", /\bi (?:really |just )?(?:love|enjoy|like)(?: doing)? ([^.!?;]*)/i],
    ["Working on", /\b(?:i )?(?:trying|hoping|planning|learning|want(?:ing)?|need) to ([^.!?;]*)/i],
    ["Working on", /\b(?:looking for|working on|practi[cs]ing) ([^.!?;]*)/i],
    ["Wondering", /\b(?:wondering|not sure|curious) ((?:whether|if|how|what|when|why|about)\b[^.!?;]*)/i],
    ["Learned", /\b(?:learned|learnt|realized|realised|figured out|found out|noticed)(?: that)? ([^.!?;]*)/i],
    ["Learned", /\b([^.!?;]*\bfinally [^.!?;]*)/i],
  ];
  function takesOf(m) {
    const out = [];
    TAKES.forEach(([label, re]) => { for (const x of m.text.matchAll(new RegExp(re.source, "gid"))) {
      let [a, b] = x.indices[0]; const cutAt = m.text.slice(a, b).search(/,? (?:and|but|so) (?:i|i'm|it|we)\b/i); if (cutAt > 0) b = a + cutAt; // one thought at a time
      while (b > a && /[\s,]/.test(m.text[b - 1])) b--;
      if (b - a > 3 && !out.some((o) => a < o.b && o.a < b)) out.push({ label, a, b, m }); } });
    return out.sort((p, q) => p.a - q.a);
  }
  // the same thing said about them rather than by them, and only the gist: the first clause, without the days and times
  const DOES = { go: "Goes", work: "Works", study: "Studies", live: "Lives", teach: "Teaches", run: "Runs" };
  function wordsOfTake(k) {
    let t = k.m.text.slice(k.a, k.b).replace(/^(?:and|but|so|then) /i, "").replace(/^(?:i'm|i am) (?:an? )?/i, "").replace(/^i (?:really |just )?(?:love|enjoy|like)(?: doing)? /i, "Enjoys ")
      .replace(/^i (go|work|study|live|teach|run)\b/i, (_, v) => DOES[v.toLowerCase()]).replace(/^(?:i )?want(?:ing)? to\b/i, "Wants to").replace(/^(?:i )?need to\b/i, "Needs to").replace(/^i've /i, "Has ").replace(/^i /i, "");
    t = t.split(/[,;:]/)[0].replace(/ (?:(?:on|every|this|last|next) )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)days?|today|yesterday|tomorrow|tonight|this (?:week|month|year)|next)(?: (?:mornings?|afternoons?|evenings?|nights?))?$/i, "");
    [["i'm", "they're"], ["i am", "they are"], ["i was", "they were"], ["i've", "they've"], ["i'll", "they'll"], ["i'd", "they'd"], ["myself", "themselves"], ["mine", "theirs"], ["my", "their"], ["me", "them"], ["i", "they"]].forEach(([p, q]) => { t = t.replace(new RegExp(`\\b${p}\\b`, "gi"), q); });
    return `${t[0].toUpperCase()}${t.slice(1)}.`;
  }
  const markedMemo = (m) => { let h = "", at = 0; takesOf(m).forEach((k) => { h += `${esc(m.text.slice(at, k.a))}<mark>${esc(m.text.slice(k.a, k.b))}</mark>`; at = k.b; }); return h + esc(m.text.slice(at)); };
  // the contexts it starts with are summed up already: [sentence, which memo it leads to]. That holds while those memos do
  const SUMS = {
    "c-pottery": [["Occasional open studio ceramicist trying to pull taller walls.", 2], ["Looking for fun ways to get better outside of classes.", 0]],
    "c-product": [["Staff product manager in payments, with a background in consumer apps.", 1], ["Curious about product work in other industries, healthcare especially.", 2]],
  };
  // a few sentences: who they are, then what they're up to, the newest of each kind, each leading to its memo
  function sumHtml(c) {
    const seed = SUMS[c.id] && CTX_SEED().list.find((x) => x.id === c.id).memos.map((m) => c.memos.find((x) => x.text === m.text)), known = seed?.every(Boolean) ? seed : [];
    const lines = known.length ? SUMS[c.id].map(([t, i]) => [t, known[i]]) : [], by = new Map(["About", "Enjoys", "Working on", "Wondering", "Learned"].map((l) => [l, null]));
    c.memos.filter((m) => !known.includes(m)).sort((p, q) => new Date(q.at) - new Date(p.at)).flatMap(takesOf).forEach((k) => { if (!by.get(k.label)) by.set(k.label, k); });
    [...by.values()].filter(Boolean).slice(0, 4 - lines.length).forEach((k) => lines.push([wordsOfTake(k), k.m]));
    return lines.length ? `<section class="cx-sum"><h3>${I.sparkles}Summary</h3><p>${lines.map(([t, m]) => `<span class="cx-take" role="button" tabindex="0" data-memo="${m.id}">${esc(t)}</span>`).join(" ")}</p></section>` : "";
  }

  // a memo is a line until it's opened: then its sound, all of its words with what was taken from them marked
  let cxOpen = "";
  const memoLong = (m) => (m.dur ? m.dur * 1000 : estimate(m.text));
  function memoBars(m) { let h = 7; const src = m.id + m.text; return Array.from({ length: 48 }, (_, i) => { h = (h * 31 + src.charCodeAt((i * 7) % src.length)) >>> 0; return `<i style="height:${18 + Math.round((h % 83) * (0.55 + 0.45 * Math.abs(Math.sin(i * 0.42))))}%"></i>`; }).join(""); }
  function cardHtml(m) {
    const open = m.id === cxOpen;
    return `<article class="memo${open ? " open" : ""}" data-id="${m.id}"><button type="button" class="memo-play" aria-label="Play">${I.play}</button>
      <div class="memo-b">${open ? `<div class="vm-wave" aria-hidden="true"><span>${memoBars(m)}</span><span>${memoBars(m)}</span></div>` : ""}<p class="memo-t">${open ? markedMemo(m) : esc(m.text)}</p></div>
      <span class="memo-at">${stampOf(m.at)}<time>${m.typed ? "Typed" : clockOf(memoLong(m) + 500)}</time></span><button type="button" class="memo-more" aria-label="Details" aria-expanded="${open}">${I.down}</button>
      ${open ? `<footer><button type="button" class="memo-x" aria-label="Delete">${I.trash}</button></footer>` : ""}</article>`;
  }
  // redraws one memo where it stands
  function paintMemo(id) { const m = cxNow()?.memos.find((x) => x.id === id), el = $(`.memo[data-id="${id}"]`, cx); if (m && el) el.outerHTML = cardHtml(m); return $(`.memo[data-id="${id}"]`, cx); }
  function openMemo(id) { stopMemo(); const was = cxOpen; cxOpen = id; if (was && was !== id) paintMemo(was); if (id) return paintMemo(id); }
  const railItem = (x) => `<button type="button" class="cx-item${x.id === cxId ? " sel" : ""}" data-id="${x.id}"${x.id === cxId ? ' aria-current="true"' : ""} style="${birdVars(x)}"><i>${svgFor(x)}</i><b>${esc(nameOf(x))}</b></button>`;
  let cxTyping = false;
  function drawCx() {
    const c = cxNow(), on = ctx.list.filter((x) => x.id === ctx.on), off = ctx.list.filter((x) => x.id !== ctx.on), groups = new Map();
    if (c) [...c.memos].sort((a, b) => new Date(b.at) - new Date(a.at)).forEach((m) => { const k = whenAdded(m.at); groups.set(k, [...(groups.get(k) || []), m]); });
    const part = (name, list) => (list.length ? `<div class="cx-set"><h3>${name}</h3>${list.map(railItem).join("")}</div>` : "");
    const looks = c ? Object.keys(KINDS).map((k) => `<button type="button" role="radio" class="cx-look" data-kind="${k}" data-hue="0" aria-checked="${kindOf(c) === k}" aria-label="${KINDS[k][0]}" style="${varsOf(k)}">${KINDS[k][1]}</button>`) : [];
    stopMemo(); if (cxOpen && !c?.memos.some((m) => m.id === cxOpen)) cxOpen = "";
    cx.innerHTML = `<aside class="cx-rail">${part("Active", on)}${part("Inactive", off)}<button type="button" class="cx-new">${I.plus}New</button></aside>
      <div class="cx-main"${c ? ` style="${birdVars(c)}"` : ""}>${c ? `
        <div class="cx-head"><div class="cx-char"><button type="button" class="cx-face" aria-label="Character" aria-haspopup="true" aria-expanded="false">${svgFor(c)}</button><div class="cx-looks" role="radiogroup" aria-label="Character" hidden>${looks.join("")}</div></div>
          <div class="cx-id"><input class="cx-name" value="${esc(c.name || "")}" placeholder="${esc(autoName(c))}" aria-label="Name" autocomplete="off" spellcheck="false"><input class="cx-about" value="${esc(aboutOf(c))}" placeholder="e.g. A weekend hobby" aria-label="Description" maxlength="120" autocomplete="off"></div>
          <button type="button" class="cx-on" role="switch" aria-checked="${c.id === ctx.on}">Active<i></i></button><button type="button" class="cx-del" aria-label="Delete">${I.trash}</button></div>
        ${sumHtml(c)}
        <div class="cx-add">${addHtml()}</div>
        ${[...groups].map(([name, list]) => `<section class="cx-when"><h3>${name}</h3><div>${list.map(cardHtml).join("")}</div></section>`).join("")}` : '<p class="cx-empty">Nothing yet.</p>'}</div>`;
  }
  // adding is out loud first; typing is there for whoever would rather, or can't talk just now
  const addHtml = () => `<span class="cx-perch"><button type="button" class="cx-mic" aria-label="Record">${I.mic}</button></span>${cxTyping
    ? `<textarea class="cx-in" rows="1" aria-label="Add" placeholder="e.g. I'm trying to get better at handles"></textarea><div class="cx-by"><button type="button" class="cx-go" disabled>Add</button></div>`
    : `<p class="cx-live">What's new?</p><div class="cx-by"><button type="button" class="cx-type">Type</button></div>`}`;
  function setTyping(on) { cxTyping = on; const el = $(".cx-add", cx); if (!el) return; el.classList.remove("rec"); el.innerHTML = addHtml(); $(on ? ".cx-in" : ".cx-mic", el).focus({ preventScroll: true }); }

  function addMemo(text, audio, dur, to = cxId) {
    const c = ctx.list.find((x) => x.id === to); text = (text || "").trim().replace(/\s+/g, " "); if (!c || (!text && !audio)) return;
    const m = memo(text || "Voice memo"); if (audio) { m.audio = audio; m.dur = dur; } else if (cxTyping) m.typed = true;
    c.memos.push(m); saveCtx(); paintCtx(); if (cx.hidden || cxId !== to) return;
    drawCx(); $(`.memo[data-id="${m.id}"]`, cx)?.classList.add("new");
    $(cxTyping ? ".cx-in" : ".cx-mic", cx)?.focus({ preventScroll: true });
  }

  // recording a memo: the words come from speech recognition, the sound from the microphone, where there are both.
  // It belongs to the context it was started in, whatever is open by the time it's done
  let cxTake = null;
  async function startCxRec() {
    if (cxTyping) setTyping(false); stopMemo(); const box = $(".cx-add", cx), take = cxTake = { to: cxId, at: Date.now(), said: "", rec: null, media: null };
    const live = $(".cx-live", box), mic = $(".cx-mic", box), by = $(".cx-by", box);
    box.classList.add("rec"); mic.innerHTML = I.stop; mic.setAttribute("aria-label", "Stop"); live.textContent = "";
    by.innerHTML = '<time>0:00</time><button type="button" class="cx-drop">Cancel</button>';
    // the bird comes down to listen
    const face = $(".cx-face", cx), a = face.getBoundingClientRect(), b = document.createElement("i"); b.className = "cx-bird"; b.innerHTML = svgFor(cxNow()); $(".cx-perch", box).append(b); face.classList.add("away");
    const z = b.getBoundingClientRect(); if (!STILL.matches) b.animate([{ transform: `translate(${a.left - z.left}px,${a.top - z.top}px)` }, { transform: `translate(${(a.left - z.left) * 0.4}px,${(a.top - z.top) * 0.75 - 26}px) rotate(8deg)`, offset: 0.55 }, { transform: "translateY(3px)", offset: 0.88 }, { transform: "none" }], { duration: 760, easing: "cubic-bezier(.35,.1,.3,1)" });
    take.tick = setInterval(() => { const t = $(".cx-by time", box); if (t) t.textContent = clockOf(Date.now() - take.at); }, 250);
    take.max = setTimeout(() => { if (cxTake === take) stopCxRec(); }, 59000);
    const lost = () => { if (cxTake === take && !take.rec && !take.media && !take.asking) { const said = take.said; endTake(take); drawCx(); if (said) addMemo(said, null, 0, take.to); else setTyping(true); } }; // nothing to hear with: type it
    if (SR) try {
      const sr = take.rec = new SR(); sr.continuous = true; sr.interimResults = true; sr.lang = "en-US";
      sr.onresult = (e) => { take.said = [...e.results].map((x) => x[0].transcript.trim()).join(" "); if (cxTake === take) live.textContent = take.said; };
      sr.onend = sr.onerror = () => { take.rec = null; lost(); };
      sr.start();
    } catch { take.rec = null; }
    take.asking = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cxTake !== take) return stream.getTracks().forEach((t) => t.stop()); // stopped while it was being asked for
      const media = take.media = new MediaRecorder(stream), chunks = [];
      media.ondataavailable = (e) => chunks.push(e.data);
      media.onstop = () => { stream.getTracks().forEach((t) => t.stop()); if (take.drop) return;
        const f = new FileReader(); f.onload = () => addMemo(take.said, f.result, take.dur, take.to); f.readAsDataURL(new Blob(chunks, { type: media.mimeType })); };
      media.start(); take.asking = false;
    } catch { take.asking = false; lost(); }
  }
  function endTake(take) { cxTake = null; clearInterval(take.tick); clearTimeout(take.max); take.dur = Math.max(1, Math.min(59, Math.round((Date.now() - take.at) / 1000))); try { take.rec?.stop(); } catch {} }
  function stopCxRec(drop) {
    const take = cxTake; if (!take) return; take.drop = drop; endTake(take);
    if (!cx.hidden) drawCx();
    if (take.media?.state === "recording") take.media.stop(); // the memo is added once the sound is ready
    else if (!drop) addMemo(take.said, null, 0, take.to);
  }
  // playing a memo: its own sound if it has one, otherwise read aloud
  let memoAudio = null, memoOn = null;
  function stopMemo() { memoAudio?.pause(); memoAudio = null; clearInterval(memoTick); if (memoOn) synth?.cancel(); $$(".memo-play", cx).forEach((b) => { b.innerHTML = I.play; b.setAttribute("aria-label", "Play"); });
    $$(".memo.playing", cx).forEach((el) => { el.classList.remove("playing"); $(".vm-wave", el)?.style.setProperty("--at", "0%"); const m = cxNow()?.memos.find((x) => x.id === el.dataset.id); if (m && !m.typed) $("time", el).textContent = clockOf(memoLong(m) + 500); }); memoOn = null; }
  let memoTick = 0;
  function playMemo(id) {
    if (memoOn === id) return stopMemo();
    stopMemo(); const m = cxNow()?.memos.find((x) => x.id === id), el = $(`.memo[data-id="${id}"]`, cx); if (!m || !el) return;
    memoOn = id; el.classList.add("playing"); const b = $(".memo-play", el); b.innerHTML = I.pause; b.setAttribute("aria-label", "Pause");
    const end = () => { if (memoOn === id) stopMemo(); }, long = memoLong(m), from = performance.now();
    memoTick = setInterval(() => { const at = Math.min(long, memoAudio ? memoAudio.currentTime * 1000 : performance.now() - from); $(".vm-wave", el)?.style.setProperty("--at", `${(at / long) * 100}%`); $("time", el).textContent = clockOf(long - at + 500); }, 120);
    if (m.audio) { memoAudio = new Audio(m.audio); memoAudio.onended = end; memoAudio.play().catch(end); return; }
    if (!synth) return setTimeout(end, long);
    const u = new SpeechSynthesisUtterance(m.text); const v = voiceFor("me"); if (v) u.voice = v; u.onend = u.onerror = end; synth.cancel(); synth.speak(u);
  }

  cx.addEventListener("click", (e) => {
    const t = e.target, c = cxNow();
    const item = t.closest(".cx-item"); if (item) return goCx(item.dataset.id);
    if (t.closest(".cx-new")) return newCtx();
    if (!c) return;
    const looks = $(".cx-looks", cx), look = t.closest(".cx-look");
    if (look) { c.kind = look.dataset.kind; c.hue = +look.dataset.hue; saveCtx(); paintCtx(); drawCx(); return $(".cx-face", cx).focus({ preventScroll: true }); }
    if (t.closest(".cx-face")) { looks.hidden = !looks.hidden; $(".cx-face", cx).setAttribute("aria-expanded", String(!looks.hidden)); if (!looks.hidden) ($('[aria-checked="true"]', looks) || $("button", looks)).focus({ preventScroll: true }); return; }
    if (t.closest(".cx-on")) { ctx.on = ctx.on === c.id ? null : c.id; saveCtx(); paintCtx(); drawCx(); return $(".cx-on", cx).focus({ preventScroll: true }); }
    const del = t.closest(".cx-del"); // once to ask, again to do it
    if (del && !del.classList.contains("sure")) { del.classList.add("sure"); del.insertAdjacentHTML("beforeend", "<span>Delete</span>"); return; }
    if (del) { stopMemo(); ctx.list = ctx.list.filter((x) => x.id !== c.id); if (ctx.on === c.id) ctx.on = null; saveCtx(); paintCtx(); goCx(ctx.list[0]?.id || ""); route(); return; }
    if (t.closest(".cx-mic")) return cxTake ? stopCxRec() : startCxRec();
    if (t.closest(".cx-drop")) return stopCxRec(true);
    if (t.closest(".cx-type")) return setTyping(true);
    const take = t.closest(".cx-take");
    if (take) { const el = openMemo(take.dataset.memo); el.scrollIntoView({ block: "center", behavior: STILL.matches ? "auto" : "smooth" }); return $(".memo-more", el).focus({ preventScroll: true }); }
    if (t.closest(".cx-go")) return addMemo($(".cx-in", cx).value);
    const card = t.closest(".memo"); if (!card) return;
    if (t.closest(".memo-play")) return playMemo(card.dataset.id);
    if (t.closest(".memo-x")) { if (memoOn === card.dataset.id) stopMemo(); c.memos = c.memos.filter((m) => m.id !== card.dataset.id); saveCtx(); paintCtx(); drawCx(); return; }
    // the words can be fixed in place
    if (t.closest(".memo-more")) { const id = card.dataset.id, was = cxOpen === id; stopMemo(); if (was) { cxOpen = ""; paintMemo(id); } else openMemo(id); return $(`.memo[data-id="${id}"] .memo-more`, cx).focus({ preventScroll: true }); }
    if (cxOpen !== card.dataset.id) return openMemo(card.dataset.id);
    const p = t.closest(".memo-t"); if (p && !p.isContentEditable) { const m = c.memos.find((x) => x.id === card.dataset.id);
      p.textContent = m.text; p.contentEditable = "plaintext-only"; if (p.contentEditable !== "plaintext-only") p.contentEditable = "true"; p.focus();
      const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
  });
  const closeLooks = () => { const l = $(".cx-looks", cx); if (l && !l.hidden) { l.hidden = true; $(".cx-face", cx).setAttribute("aria-expanded", "false"); } };
  document.addEventListener("click", (e) => { if (!cx.hidden && !e.target.closest(".cx-char")) closeLooks(); });
  cx.addEventListener("focusout", (e) => {
    const del = e.target.closest?.(".cx-del.sure"); if (del) { del.classList.remove("sure"); $("span", del)?.remove(); }
    const p = e.target.closest?.(".memo-t"); if (!p || !p.isContentEditable) return;
    const c = cxNow(), m = c?.memos.find((x) => x.id === p.closest(".memo").dataset.id); if (!m) return;
    const text = p.textContent.trim().replace(/\s+/g, " ");
    p.contentEditable = "false";
    if (!text) { c.memos = c.memos.filter((x) => x !== m); saveCtx(); paintCtx(); drawCx(); return; }
    if (text !== m.text) { m.text = text; saveCtx(); paintCtx(); drawCx(); } else p.innerHTML = markedMemo(m);
  });
  cx.addEventListener("keydown", (e) => {
    if (e.target.classList.contains("cx-take") && /^(Enter| )$/.test(e.key)) { e.preventDefault(); return e.target.click(); }
    if (e.target.matches(".cx-name,.cx-about") && /^(Enter|Escape)$/.test(e.key)) return e.target.blur();
    if (e.key === "Escape" && cxTake) return stopCxRec(true);
    if (e.key === "Escape" && cxTyping && e.target.classList.contains("cx-in")) return setTyping(false);
    if (e.key === "Escape" && $(".cx-looks", cx)?.hidden === false) { closeLooks(); return $(".cx-face", cx).focus(); }
    if (e.target.classList.contains("cx-look") && /^Arrow/.test(e.key)) { e.preventDefault(); const all = $$(".cx-look", cx), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 }[e.key]; return all[(all.indexOf(e.target) + d + all.length) % all.length].focus(); }
    if (e.target.classList.contains("cx-in") && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); addMemo(e.target.value); }
    if (e.target.classList?.contains("memo-t") && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); e.target.blur(); }
  });
  cx.addEventListener("input", (e) => {
    if (e.target.classList.contains("cx-in")) { $(".cx-go", cx).disabled = !e.target.value.trim(); e.target.style.height = "0"; e.target.style.height = `${e.target.scrollHeight}px`; }
    if (e.target.classList.contains("cx-about")) { cxNow().about = e.target.value.trim(); saveCtx(); }
    if (e.target.classList.contains("cx-name")) { const c = cxNow(); c.name = e.target.value.trim(); saveCtx(); paintCtx(); const it = $(`.cx-item[data-id="${c.id}"] b`, cx); if (it) it.textContent = nameOf(c); }
  });
  // ---- the profile: what someone talks about, as blocks like Explore's, each opening onto the stories in it.
  // #profile, #profile/t/<topic>, #profile/s/<story>. Contexts are private: only the way to their page is here
  const pf = $(".pf"), pfBody = $(".pf-body");
  // the line under the name and the school beside it are edited where they stand, and kept in this browser
  const ABOUT = "unnamed-proto2:about", about = { bio: "product + people", school: "Cal \u201922" };
  try { Object.assign(about, JSON.parse(localStorage.getItem(ABOUT) || "{}")); } catch {}
  $$("[data-me]", pf).forEach((el) => {
    const fit = () => { if (el.matches(".pf-school")) el.style.width = `${Math.max(3, (el.value || el.placeholder).length) + 3.2}ch`; };
    el.value = about[el.dataset.me]; fit();
    el.addEventListener("input", () => { about[el.dataset.me] = el.value.trim(); localStorage.setItem(ABOUT, JSON.stringify(about)); fit(); });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === "Escape") el.blur(); });
    el.addEventListener("blur", () => { el.value = about[el.dataset.me]; el.scrollLeft = 0; fit(); });
  });
  // which of Explore's topics a recording is about: the one whose words come up most, the title counting three times
  const ABOUT_WORDS = [
    ["Job Search", /\b(resumes?|cover letters?|interview\w*|recruiters?|referrals?|appl(y|ied|ying|ications?)|job (hunt|search)|offers?|networking|ghost(ed|ing)|rejections?)\b/g],
    ["Early Career", /\b(intern(ship)?s?|first (job|week|day|month|year)s?|new grads?|graduat\w+|entry[- ]level|apprentice\w*)\b/g],
    ["Tech Careers", /\b(software|engineers?|data scien\w+|product manag\w+|developers?|coding|programm\w+|designers?|cybersecurity|startups? tech)\b/g],
    ["Business Careers", /\b(consult\w+|finance|bank(ing|er)|account(ing|ants?)|marketing|sales|supply chain|operations)\b/g],
    ["Healthcare Careers", /\b(nurs\w+|hospitals?|doctors?|patients?|pharmac\w+|pre-?med|clinics?)\b/g],
    ["Skilled Trades", /\b(electric(al|ians?)|plumb\w+|weld\w+|carpent\w+|hvac|trades?|truck\w*)\b/g],
    ["Science Careers", /\b(ph\.?d|lab|research\w*|biotech|scientists?)\b/g],
    ["Law Careers", /\b(law(yers?| school)?|lsat|paralegals?|attorneys?)\b/g],
    ["Public Service Careers", /\b(government|teach(er|ers|ing)|nonprofits?|military|polic(e|y)|firefight\w+)\b/g],
    ["Creative Careers", /\b(pottery|ceramic\w*|clay|wheel|glaz\w+|paint\w*|music\w*|writ(er|ers|ing)|photograph\w*|illustrat\w+|studio|films?|art(ists?)?)\b/g],
    ["Hospitality Careers", /\b(culinary|cook\w*|chefs?|restaurants?|kitchens?|hotels?|baristas?)\b/g],
    ["Entrepreneurship", /\b(start-?ups?|founders?|founded|freelanc\w+|side (hustle|project)s?|my own business|small business|investors?)\b/g],
    ["Skill Building", /\b(learn(ed|ing)?|practi[cs]\w+|courses?|certificat\w+|bootcamps?|public speaking|get(ting)? better)\b/g],
    ["Higher Education", /\b(college|universit\w+|majors?|grad(uate)? school|mba|degrees?|professors?|scholarships?)\b/g],
    ["Leadership", /\b(manag(e|er|ers|ing)|lead(er|ers|ing|ership)?|my team|feedback|delegat\w+|mentor\w*)\b/g],
    ["Workplace Life", /\b(office|meetings?|cowork\w+|colleagues?|boss|promot\w+|laid off|layoffs?|remote|at work)\b/g],
    ["Wellbeing", /\b(burn(ed|t)?[- ]?out|stress\w*|anxi\w+|imposter|boundaries|tired|lonely|rest)\b/g],
    ["Identity at Work", /\b(first[- ]gen\w*|immigrants?|neurodiver\w+|disabilit\w+|accent|only (woman|one) in)\b/g],
    ["Working Abroad", /\b(visas?|h-?1b|abroad|relocat\w+|another country)\b/g],
    ["Personal Finance", /\b(salary|money|pay|paid|budget\w*|loans?|savings?|rent|afford)\b/g],
    ["Career Direction", /\b(career (change|switch)|switch(ed|ing)? (careers|jobs)|chang(ed|ing) direction|purpose|what i want(ed)?|figur\w+ out)\b/g],
  ];
  function topicOf(title, text) {
    const n = (t, re) => (t.toLowerCase().match(re) || []).length;
    const [best] = ABOUT_WORDS.map(([t, re]) => [t, n(title, re) * 3 + n(text, re)]).sort((p, q) => q[1] - p[1]);
    return best[1] ? best[0] : "Other";
  }
  // stories are written ones, placeholder recordings (onair.js), then what's been recorded here
  function myStories() {
    const heard = (id, least) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return least + (h % 180); };
    const wrote = LIB.filter((v) => v.who === ME).map((v) => { const x = window.SEED.stories.find((y) => y.id === v.id);
      return { id: v.id, title: v.title, at: Date.parse(x.created_at), segs: v.segs.map((y) => y.text), secs: v.secs, listens: heard(v.id, 140), topic: window.ONAIR.topic[v.id] }; });
    const told = window.ONAIR.mine.map((m) => { const segs = sentences(m.text); return { id: m.id, title: m.title, at: Date.parse(m.at), segs, secs: secsOf(segs), listens: heard(m.id, 20), topic: m.topic }; });
    const here = stored(AIRED).map((x) => { const segs = sentences(x.text), ask = x.prompt && window.ONAIR.asked.find((m) => m.subject === x.prompt)?.ask;
      return { id: "r-" + Date.parse(x.at).toString(36), topic: x.topic, title: x.title || ask || (x.prompt && x.prompt !== FREE.q ? x.prompt : "") || segs[0].split(/\s+/).slice(0, 9).join(" ").replace(/[.,;:]+$/, ""), at: Date.parse(x.at), segs, secs: x.secs || secsOf(segs), listens: 0 }; });
    return [...here, ...told, ...wrote].map((x) => (x.topic ? x : { ...x, topic: topicOf(x.title, x.segs.join(" ")) })).sort((p, q) => q.at - p.at);
  }
  const secsOf = (segs) => Math.max(1, Math.round(segs.reduce((n, t) => n + estimate(t), 0) / 1000));
  // topics, the one with most stories first (then the most time)
  function myTopics(all) {
    const by = new Map(); all.forEach((x) => by.set(x.topic, [...(by.get(x.topic) || []), x]));
    const time = (l) => l.reduce((n, x) => n + x.secs, 0);
    return [...by].map(([name, list]) => ({ name, list })).sort((p, q) => (p.name === "Other") - (q.name === "Other") || q.list.length - p.list.length || time(q.list) - time(p.list));
  }
  // rows of three, or of two where three would leave one alone; two across on a phone (the stylesheet wraps them)
  function pfRows(list) { const out = []; let i = 0; while (i < list.length) { const left = list.length - i, k = left === 4 || left === 2 ? 2 : Math.min(3, left); out.push(list.slice(i, i + k)); i += k; } return out; }
  // topics share rows by how much is in them, and a row with less is shorter, so more stories is always a bigger block
  const share = (t) => Math.pow(t.list.length, 0.62);
  function topicRows(list) {
    const most = share(list[0]) * 2 + 1, out = [[]], sum = (row) => row.reduce((n, t) => n + share(t), 0);
    list.forEach((t) => { if (out[out.length - 1].length >= 4 || sum(out[out.length - 1]) + share(t) > most + 0.01) out.push([]); out[out.length - 1].push(t); });
    if (out.length > 1 && out[out.length - 1].length === 1) out[out.length - 2].push(...out.pop());
    const top = Math.max(...out.map(sum)); return out.map((row) => ({ row, h: Math.max(124, Math.round(216 * sum(row) / top)) }));
  }
  let pfTopic = "";
  const pfHolo = (i, n, name) => holoCss(i, Math.max(n, 7), name);
  function drawPf() {
    const all = myStories(), topics = myTopics(all), now = topics.find((t) => t.name === pfTopic); if (!now) pfTopic = "";
    const sum = (k) => all.reduce((n, x) => n + x[k], 0), stat = (n, one, many) => `<span><b>${n.toLocaleString("en-US")}</b> ${n === 1 ? one : many}</span>`;
    $(".pf-stats").innerHTML = stat(all.length, "story", "stories") + stat(Math.max(1, Math.round(sum("secs") / 60)), "minute", "minutes") + stat(sum("listens"), "listen", "listens");
    const c = ctx.list.find((x) => x.id === ctx.on) || ctx.list[0], way = $(".pf-cx"); way.innerHTML = `${c ? svgFor(c) : BIRD}<b>Contexts</b>`; way.style.cssText = birdVars(c);
    let i = 0;
    const rows = (sets, one) => sets.map(({ row, h = 200 }) => `<div class="pf-row" style="--h:${h}px">${row.map((x) => one(x, i++)).join("")}</div>`).join("");
    pfBody.innerHTML = !all.length ? '<p class="cx-empty">Nothing yet.</p>' : now
      ? `<button type="button" class="pf-back">${I.back}<span>${esc(now.name)}</span></button><div class="pf-blocks">${rows(pfRows(now.list).map((row) => ({ row })), (x, k) =>
        `<article class="pf-b story" style="--w:${Math.pow(Math.max(30, x.secs), 0.22).toFixed(2)};${pfHolo(k, now.list.length, x.title)}" data-tone="${theme === "dark" ? "light" : "dark"}" data-id="${x.id}"><button type="button" class="pf-open" aria-label="${esc(x.title)}"></button><b>${esc(x.title)}</b><p>${esc(x.segs[0])}</p><footer><span>${clockOf(x.secs * 1000)}</span><span>${new Date(x.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span></footer></article>`)}</div>`
      : `<div class="pf-blocks">${rows(topicRows(topics), (t, k) =>
        `<article class="pf-b" style="--w:${share(t).toFixed(2)};${pfHolo(k, topics.length, t.name)}" data-tone="${theme === "dark" ? "light" : "dark"}" data-topic="${esc(t.name)}"><button type="button" class="pf-open" aria-label="${esc(t.name)}, ${plural(t.list.length, "story", "stories")}"></button><header><b>${esc(t.name)}</b><span aria-hidden="true">${t.list.length}</span></header>
          <ul>${t.list.slice(0, 3).map((x) => `<li><button type="button" data-id="${x.id}">${esc(x.title)}</button></li>`).join("")}</ul></article>`)}</div>`;
  }
  // the colors follow the theme, which can change under it
  function paintPf() { if (pf.hidden) return; if (pc) $(".pc-card").style.cssText = pfHolo(0, 7, pc.topic); else drawPf(); }

  // one story: its text, lit as it's told
  let pc = null, pcPlay = null, pcAt = 0;
  const leftFrom = (i) => pc.segs.slice(i).reduce((n, t) => n + estimate(t), 0);
  function drawPiece() {
    pfBody.innerHTML = `<button type="button" class="pf-back">${I.back}<span>${esc(pc.topic)}</span></button>
      <div class="pc-card" style="${pfHolo(0, 7, pc.topic)}"><h2>${esc(pc.title)}</h2><div class="pc-ctl"><button type="button" class="memo-play pc-play" aria-label="Play">${I.play}</button><time>${clockOf(leftFrom(0))}</time></div></div>
      <div class="pc-text"><p>${pc.segs.map((t, i) => `<span data-i="${i}">${esc(t)} </span>`).join("")}</p></div>`;
  }
  function haltPiece() { if (!pcPlay) return; const { t, tick } = pcPlay; pcPlay = null; clearTimeout(t); clearInterval(tick); synth?.cancel(); const b = $(".pc-play"); if (b) { b.innerHTML = I.play; b.setAttribute("aria-label", "Play"); } }
  function endPiece() { haltPiece(); pcAt = 0; $(".pc-text")?.classList.remove("follow"); const t = $(".pc-ctl time"); if (t) t.textContent = clockOf(leftFrom(0)); }
  function playPiece(i) {
    haltPiece(); if (i >= pc.segs.length) return endPiece();
    const me = pcPlay = {}, text = pc.segs[i], len = estimate(text), left = leftFrom(i); pcAt = i;
    let from = performance.now(), begun = false;
    const b = $(".pc-play"), el = $(`.pc-text [data-i="${i}"]`); b.innerHTML = I.pause; b.setAttribute("aria-label", "Pause");
    $(".pc-text").classList.add("follow"); $$(".pc-text span").forEach((x, n) => x.classList.toggle("lit", n <= i));
    const r = el.getBoundingClientRect(); if (r.bottom > innerHeight - 90 || r.top < 80) window.scrollTo({ top: window.scrollY + r.top - innerHeight * 0.4, behavior: STILL.matches ? "auto" : "smooth" });
    const show = () => { $(".pc-ctl time").textContent = clockOf(Math.max(0, left - Math.min(len, performance.now() - from))); }; show(); me.tick = setInterval(show, 250);
    const next = () => { if (pcPlay === me) playPiece(i + 1); }, silent = () => { me.t = setTimeout(next, len); };
    if (!tts) return silent();
    const u = me.u = new SpeechSynthesisUtterance(text), v = voiceFor("me"); if (v) u.voice = v;
    u.onstart = () => { begun = true; from = performance.now(); }; u.onend = () => { if (begun) next(); };
    u.onerror = () => { if (pcPlay === me && !begun) { tts = false; clearTimeout(me.t); silent(); } };
    synth.cancel(); synth.speak(u);
    me.t = setTimeout(() => { if (pcPlay === me && !begun) { tts = false; me.u = null; synth.cancel(); from = performance.now(); silent(); } }, 1600);
  }
  const goPf = (rest = "") => { location.hash = "profile" + rest; };
  // which of its pages the address asks for; anything unknown is the profile itself
  function routePf(rest) {
    haltPiece(); pcAt = 0; const [, kind, key] = (rest || "").split("/"), id = decodeURIComponent(key || "");
    pc = (kind === "s" && myStories().find((x) => x.id === id)) || null; pfTopic = kind === "t" ? id : "";
    pf.classList.toggle("one", !!pc); if (pc) drawPiece(); else drawPf();
    if (!STILL.matches) pfBody.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.7,.2,1)" });
  }
  pf.addEventListener("click", (e) => {
    const on = (q) => e.target.closest(q); let b;
    if (on(".pf-back")) return goPf(pc ? "/t/" + encodeURIComponent(pc.topic) : "");
    if ((b = on("[data-id]"))) return goPf("/s/" + b.dataset.id);
    if ((b = on("[data-topic]"))) return goPf("/t/" + encodeURIComponent(b.dataset.topic));
    if (!pc) return;
    if (on(".pc-play")) return pcPlay ? haltPiece() : playPiece(pcAt);
    if ((b = on(".pc-text span")) && $(".pc-text.follow")) return playPiece(+b.dataset.i); // while listening, any line is a place to go to
  });
  // off to the profile from anywhere: Messages closes behind it
  $(".me").addEventListener("click", () => { if (rr) setPhase("idle"); if (airReady) { stopMail(); setPhase("idle"); } });

  paintCtx();
  route();

  setPhase("idle");
  requestAnimationFrame(onScroll);
  paintWaiting();
  tilesEl.classList.add("still"); drawTiles(); tilesEl.offsetWidth; tilesEl.classList.remove("still");
})();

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
      return { ...v, segs, people: v.turns ? [...new Set(v.turns.map((t) => t[0]))] : [v.who], hot: 40 }; }),
    ...window.SEED.stories.map((s) => { const paras = s.chapters.flatMap((c) => c.paragraphs).slice(0, 12), body = paras.join(" ").toLowerCase(), head = `${s.title} ${s.dek || ""} ${(s.tags || []).join(" ")} ${s.author_description || ""}`.toLowerCase();
      const on = CONCEPTS.filter(([, , re]) => re.test(head) || (body.match(new RegExp(re.source, "g")) || []).length >= 3).map(([k]) => k);
      return { id: s.id, who: s.author_name || s.author_description, role: s.author_name ? s.author_description : "", kind: "story", title: s.title, gist: s.dek || "", on,
        segs: paras.flatMap((p) => sentences(p).map((text) => ({ text }))), people: [s.author_name || s.author_description], hot: window.SEED.highlights.filter((h) => h.story_id === s.id).length }; }),
  ];
  LIB.forEach((v) => { v.secs = Math.max(30, Math.round(wordsOf(v.segs) / 2.6)); });
  const mins = (secs) => Math.max(1, Math.round(secs / 60));
  const KIND = { note: "Note", story: "Story", conversation: "Conversation" };

  function match(text, context) {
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
  const KEEP_CASE = /^(?:[A-Z]{2,}|[A-Z]-|LinkedIn|Excel|E-commerce|H-1B|LGBTQ|UX |UI |IT |AI |MBA|OPT|LSAT|HVAC|PhD)/;
  const lc = (x) => (KEEP_CASE.test(x) ? x : x[0].toLowerCase() + x.slice(1));
  const AS_WORK = { Electrical: "electrical work", Construction: "construction work", Lineworking: "line work", Military: "the military", Teaching: "teaching", Writing: "writing for a living" };
  function askFor(cat, x) {
    const t = AS_WORK[x] || lc(x);
    if (/Careers$|Trades$/.test(cat)) return [`What is ${t} like day to day?`, `How did you get into ${t}?`, `What do you wish you'd known before going into ${t}?`];
    return [`What's actually worked for people with ${t}?`, `What do people wish they'd known about ${t}?`, `How are people thinking about ${t} right now?`];
  }
  const countOf = (name, hot) => { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (4 + (h % 11)) * (hot ? 2 : 1); };
  // popular tiles stay deep pine; past the middle they turn to light sage pastels (no muddy greys in between)
  const liftOf = (i, n) => { const f = i / Math.max(1, n - 1); return Math.round(f <= 0.5 ? f * 30 : 78 + (f - 0.5) * 30); };
  const TINTS = ["#a4c795", "#e9b27f", "#8b9be0", "#f0cb7c", "#7fb27f"]; // the orb's sage, amande, periwinkle, honey, fern
  const TOPICS = TAXONOMY.map(([name, hot, subs]) => {
    const kids = subs.map(([x, star]) => ({ name: x, hot: star, n: countOf(x, star), qs: [...(ASKED_IN[x] || []), ...askFor(name, x)] })).sort((p, q) => q.n - p.n);
    return { name, hot, subs: kids, n: Math.min(99, Math.round(kids.reduce((m, k) => m + k.n, 0) * (hot ? 1.3 : 1) / 2.2)) };
  }).sort((p, q) => q.n - p.n);
  const qsOf = (t) => t.subs.flatMap((x) => x.qs);
  let open = -1, sub = -1; // the topic opened, and the topic chosen inside it

  const I = {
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

  app.innerHTML = `
    <header class="top"><a class="brand" href="./" aria-label="unnamed, home">${I.logo}<span>unnamed</span></a><button type="button" class="kick" aria-haspopup="true" aria-expanded="false"><span></span>${I.down}</button></header>
    <div class="ctx-menu" hidden></div>
    <div class="veil" aria-hidden="true"></div>
    <section class="cx" hidden></section>
    <main class="stage">
      <div class="ask">
        <p class="say" aria-live="polite"></p>
        <div class="tags" aria-label="Heard"></div>
      </div>
      <section class="found" aria-live="polite"></section>
    </main>
    <div class="dock">
      <div class="hero"><holo-mic-orb class="mic" size="76" source="mic" label-start="Speak" label-stop="Done"></holo-mic-orb>
      <div class="q"><button type="button" class="asked"></button><button type="button" class="shuffle" aria-label="Shuffle">${I.shuffle}</button></div></div>
      <nav class="map" aria-label="Topics"><div class="map-head"><button type="button" class="map-back" hidden>${I.back}<span></span></button></div><div class="tiles"></div></nav>
    </div>
    <textarea class="keys" aria-label="Ask" rows="1" autocomplete="off" autocapitalize="sentences" spellcheck="false"></textarea>
    <footer class="player" hidden>
      <div class="pl-bar"><i></i></div>
      <div class="pl-in"><div class="pl-now"><b></b><span></span></div>
        <div class="pl-ctl"><button type="button" data-pl="prev" aria-label="Previous">${I.prev}</button><button type="button" class="pl-play" data-pl="toggle" aria-label="Pause">${I.pause}</button><button type="button" data-pl="next" aria-label="Next">${I.next}</button></div></div>
    </footer>`;
  const sayEl = $(".say"), tagsEl = $(".tags"), foundEl = $(".found"), micEl = $(".mic"), askedEl = $(".asked"), keys = $(".keys");

  function setPhase(p) {
    phase = p; document.body.dataset.phase = p; requestAnimationFrame(() => onScroll?.());
    if (micEl.listening !== (p === "listening")) micEl.listening = p === "listening";
    micEl.setAttribute("size", p === "matching" || p === "results" ? "52" : "76");
    if (p === "idle") { said = interim = ""; keys.value = ""; foundEl.innerHTML = ""; paint(); if (!shown || !pool().includes(shown)) cycleAsked(!shown); } else clearTimeout(askTimer);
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
  function listen() {
    stopPlaying(); clearTimeout(saying); window.scrollTo(0, 0); document.body.classList.remove("scrolled");
    said = interim = ""; keys.value = ""; tagsEl.innerHTML = ""; foundEl.innerHTML = "";
    born = []; underBorn = new Map(); sizeFor = 0;
    setPhase("listening"); paint(); keys.focus({ preventScroll: true });
    if (!SR) return;
    try {
      rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = "en-US";
      rec.onresult = (e) => {
        let fin = "", inter = "";
        for (const r of e.results) (r.isFinal ? (fin += r[0].transcript) : (inter += r[0].transcript));
        said = fin.trim(); interim = inter.trim(); keys.value = said; paint();
        clearTimeout(quiet); quiet = setTimeout(done, 2400); // a pause ends it
      };
      rec.onerror = () => { rec = null; };
      rec.onend = () => { rec = null; };
      rec.start();
    } catch { rec = null; }
  }
  function done() {
    clearTimeout(quiet); clearTimeout(saying);
    if (rec) { try { rec.stop(); } catch {} rec = null; }
    said = (said + (interim ? " " + interim : "")).trim(); interim = "";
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
  // one question at a time: from the chosen topic, or from everything people asked
  const pool = () => (open < 0 ? (ctxQs().length ? ctxQs() : [...new Set([...ASKED, ...Object.values(ASKED_IN).flat()])]) : sub < 0 ? qsOf(TOPICS[open]) : TOPICS[open].subs[sub].qs);
  let shown = "";
  function cycleAsked(fresh) {
    const list = pool(), others = list.filter((q) => q !== shown);
    const next = fresh && open < 0 && !shown ? list[0] : others[Math.floor(Math.random() * others.length)] || list[0];
    clearTimeout(askTimer); askedEl.classList.add("out");
    askTimer = setTimeout(() => { shown = next; askedEl.textContent = next; askedEl.classList.remove("out"); }, shown ? 160 : 0);
  }

  // ---- finding: the counts climb while it looks, then the pieces arrive
  function find() {
    setPhase("matching"); paint();
    results = match(said, ctxText(ctxNow()));
    const people = new Set(results.flatMap((v) => v.people)).size, by = (k) => results.filter((v) => v.kind === k).length, total = results.reduce((n, v) => n + v.secs, 0);
    const parts = [[people, "person", "people"], [by("note"), "note", "notes"], [by("story"), "story", "stories"], [by("conversation"), "conversation", "conversations"], [mins(total), "min", "min"]].filter(([n]) => n);
    foundEl.innerHTML = `<p class="count">${parts.map(([, one, many], i) => `<span><b data-to="${parts[i][0]}">0</b> <i data-one="${one}" data-many="${many}">${many}</i></span>`).join("")}</p><div class="seek"><i></i></div>`;
    const t0 = performance.now(), DUR = 1900;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / DUR), e = 1 - Math.pow(1 - k, 3);
      $$(".count b", foundEl).forEach((b) => { const n = Math.round(Number(b.dataset.to) * e); b.textContent = n; const w = b.nextElementSibling; w.textContent = n === 1 ? w.dataset.one : w.dataset.many; });
      if (k < 1 && phase === "matching") requestAnimationFrame(tick); else if (phase === "matching") show();
    };
    requestAnimationFrame(tick);
    setTimeout(() => { if (phase === "matching" && $(".seek", foundEl)) show(); }, DUR + 900); // if the tab is in the background and frames don't run
  }
  function show() {
    setPhase("results");
    $(".seek", foundEl)?.remove();
    $$(".count b", foundEl).forEach((b) => { b.textContent = b.dataset.to; const w = b.nextElementSibling; w.textContent = b.dataset.to === "1" ? w.dataset.one : w.dataset.many; });
    foundEl.insertAdjacentHTML("beforeend", `<ol class="list">${results.map((v, i) => `<li class="row" data-i="${i}" style="--i:${i}">
        <button type="button" class="play" data-play="${i}" aria-label="Play ${esc(v.title)}">${I.play}</button>
        <div class="rb" data-play="${i}"><b>${esc(v.title)}</b>${v.gist ? `<p>${esc(v.gist)}</p>` : ""}<span>${esc(v.who)}${v.role ? ` · ${esc(v.role)}` : ""}</span></div>
        <span class="rk">${KIND[v.kind]} · ${mins(v.secs)} min</span>
        <div class="rtext" hidden>${v.segs.map((s, k) => `<span data-s="${k}">${s.who ? `<em>${esc(s.who)}</em>` : ""}${esc(s.text)} </span>`).join("")}</div></li>`).join("")}</ol>`);
  }

  // ---- listening: one piece at a time, a sentence (or a turn) at a time, then on to the next piece
  const synth = window.speechSynthesis;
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
    if (seg >= v.segs.length) return play(now + 1 < results.length ? now + 1 : -1);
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
  function play(i) {
    clearTimeout(segTimer); cur = null; synth?.cancel();
    $$(".row.on", foundEl).forEach((r) => { r.classList.remove("on"); $(".rtext", r).hidden = true; $(".play", r).innerHTML = I.play; });
    now = i; seg = 0; paused = false;
    const pl = $(".player");
    if (i < 0 || !results[i]) { now = -1; pl.hidden = true; clearInterval(barTimer); document.body.classList.remove("playing"); return; }
    const row = $(`.row[data-i="${i}"]`, foundEl); row.classList.add("on"); $(".rtext", row).hidden = false;
    pl.hidden = false; document.body.classList.add("playing");
    $(".pl-now b", pl).textContent = results[i].title; $(".pl-now span", pl).textContent = results[i].who;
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
    $$(".rtext span", row).forEach((x) => x.classList.toggle("at", Number(x.dataset.s) === seg));
    $(".rtext .at", row)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const icon = paused ? I.play : I.pause;
    $(".play", row).innerHTML = icon; $(".pl-play").innerHTML = icon; $(".pl-play").setAttribute("aria-label", paused ? "Play" : "Pause");
    paintBar();
  }
  function paintBar() {
    const v = results[now]; if (!v) return;
    const within = paused ? 0 : Math.min(1, (performance.now() - segStart) / segLen);
    $(".pl-bar i").style.width = `${Math.min(100, ((seg + within) / v.segs.length) * 100).toFixed(1)}%`;
  }

  // ---- wiring
  micEl.addEventListener("click", () => (phase === "listening" ? done() : listen()));
  askedEl.addEventListener("click", () => sayFor(shown));
  $(".shuffle").addEventListener("click", () => cycleAsked());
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
  const GAP = 6;
  const place = (el, r) => { Object.assign(el.style, { left: `${r.x + GAP / 2}px`, top: `${r.y + GAP / 2}px`, width: `${Math.max(0, r.w - GAP)}px`, height: `${Math.max(0, r.h - GAP)}px` }); };
  // a few of the people behind a topic (those who speak to its questions), then how many more
  const FACE = { Alex: "img/alex.jpg" };
  const peopleCache = new Map();
  function peopleOf(t) {
    if (!peopleCache.has(t)) peopleCache.set(t, [...new Set(match((t.subs ? qsOf(t) : t.qs).join(" ")).flatMap((v) => v.people))].filter((p) => !/ and /.test(p)));
    return peopleCache.get(t);
  }
  function faces(t, k) {
    const ppl = peopleOf(t).slice(0, k), more = Math.max(0, t.n - ppl.length);
    if (!k) return `<span class="faces" aria-label="${t.n} people"><b class="face more" style="margin:0">${t.n}</b></span>`;
    const face = (p) => FACE[p] ? `<img class="face" src="${FACE[p]}" alt="">` : `<i class="face">${esc(p[0])}</i>`;
    return `<span class="faces" aria-label="${esc(ppl.join(", "))}${more ? ` and ${more} more` : ""}">${ppl.map(face).join("")}${more ? `<b class="face more">+${more}</b>` : ""}</span>`;
  }
  // on a narrow screen, rows of two (three in the last row when the count is odd), so no tile ends up a sliver
  function pairs(items, W, H) {
    const n = items.length, sizes = n <= 2 ? [n] : n === 3 ? [1, 2] : [...Array(Math.floor(n / 2) - (n % 2)).fill(2), ...(n % 2 ? [3] : [])];
    const sz = (x) => Math.pow(x.n, 0.62), out = []; let i = 0, y = 0;
    const all = items.reduce((m, x) => m + sz(x), 0);
    sizes.forEach((k) => { const row = items.slice(i, i + k), sum = row.reduce((m, x) => m + sz(x), 0), h = (sum / all) * H; let x = 0;
      row.forEach((t) => { const w = (sz(t) / sum) * W; out[i++] = { x, y, w, h }; x += w; }); y += h; });
    return out;
  }
  // the whole grid is laid out on the page, seven topics to a band, one band under another; the page scrolls
  const BAND = 7, bandH = () => (window.innerWidth <= 640 ? 360 : 236);
  function drawTiles(from) {
    // most asked first; each band down is shorter than the one above (and, below, lighter)
    const items = open < 0 ? TOPICS : TOPICS[open].subs, W = tilesEl.clientWidth, H = bandH(), rects = [];
    let y0 = 0;
    for (let g = 0; g * BAND < items.length; g++) {
      const part = items.slice(g * BAND, (g + 1) * BAND), Hg = H * Math.max(0.58, 1 - 0.14 * g) * (part.length <= 5 && g ? 0.78 : 1);
      (W > 500 && W / Hg > 1.6 ? rows(part, W, Hg) : pairs(part, W, Hg)).forEach((r) => rects.push({ ...r, y: r.y + y0, band: Hg }));
      y0 += Hg + GAP;
    }
    const top = Math.max(...items.map((x) => x.n));
    tilesEl.style.height = `${Math.max(...rects.map((r) => r.y + r.h))}px`;
    tilesEl.innerHTML = items.map((t, i) => { const r = rects[i], a = r.w * r.h / (W * r.band);
      return `<button type="button" class="tile${a > 0.2 ? " xl" : a > 0.1 ? " l" : a < 0.05 ? " s" : ""}" data-i="${i}" style="--heat:${Math.round(3 + 11 * (t.n / top))}%;--lift:${liftOf(i, items.length)}%;--tint:${TINTS[(i * 3 + (open < 0 ? 0 : open)) % TINTS.length]}" data-lt="${i / Math.max(1, items.length - 1) > 0.5}" aria-pressed="${open >= 0 && i === sub}"><span class="tile-n">${esc(t.name)}</span>${faces(t, r.w < 104 || r.h < 92 ? 0 : r.w < 150 || a < 0.05 ? 2 : 3)}</button>`; }).join("");
    const els = $$(".tile", tilesEl);
    // open: they grow out of the tile that was opened; back: they settle in from the first band
    els.forEach((el) => { place(el, from || { x: 0, y: 0, w: W, h: H }); el.style.opacity = "0"; });
    tilesEl.offsetWidth;
    els.forEach((el, i) => { place(el, rects[i]); el.style.opacity = "1"; });
    backEl.hidden = open < 0; $("span", backEl).textContent = open < 0 ? "" : TOPICS[open].name;
  }
  // bring the grid's top to just under the header, unless it's already in view
  const toGrid = () => { const y = $(".map").getBoundingClientRect().top + window.scrollY - 96; if (window.scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: "smooth" }); };
  let pageScroll = 0;
  function openTopic(i) {
    const el = $(`.tile[data-i="${i}"]`, tilesEl);
    const from = el && { x: el.offsetLeft - GAP / 2, y: el.offsetTop - GAP / 2, w: el.offsetWidth + GAP, h: el.offsetHeight + GAP };
    pageScroll = window.scrollY; open = i; sub = -1; drawTiles(from); cycleAsked(); toGrid();
  }
  function closeTopic() { open = -1; sub = -1; drawTiles(); cycleAsked(); window.scrollTo({ top: pageScroll, behavior: "smooth" }); }
  // once the page scrolls, the mic stays at the top, smaller, and the question folds away
  // tied to the scroll, not switched at a point: over the first 120px the question fades as the topics rise into its
  // place, the mic settles a little smaller just under the header and stays there, and the fade at the foot lifts
  let scrollRaf = 0;
  const onScroll = () => { if (scrollRaf) return; scrollRaf = requestAnimationFrame(() => { scrollRaf = 0;
    const p = phase === "idle" ? Math.min(1, window.scrollY / 120) : 0, b = document.body;
    b.style.setProperty("--p", p.toFixed(3)); b.classList.toggle("folded", p > 0.6);
    const room = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    b.style.setProperty("--veil", phase === "idle" ? Math.max(0, Math.min(1, room / 120)).toFixed(3) : "0"); }); };
  window.addEventListener("resize", onScroll);
  window.addEventListener("scroll", onScroll, { passive: true });
  tilesEl.addEventListener("click", (e) => {
    const b = e.target.closest(".tile"); if (!b) return;
    const i = Number(b.dataset.i);
    if (open < 0) return openTopic(i);
    sub = sub === i ? -1 : i;
    $$(".tile", tilesEl).forEach((t) => t.setAttribute("aria-pressed", String(Number(t.dataset.i) === sub)));
    cycleAsked();
  });
  backEl.addEventListener("click", closeTopic);
  let resizeT = 0;
  window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (phase === "idle") { tilesEl.classList.add("still"); drawTiles(); tilesEl.offsetWidth; tilesEl.classList.remove("still"); } }, 120); });
  keys.addEventListener("input", () => { if (phase !== "listening") return; clearTimeout(saying); said = keys.value.replace(/\n/g, " "); interim = ""; paint(); });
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
    const p = e.target.closest("[data-play]"); if (!p) return;
    const i = Number(p.dataset.play);
    if (i === now) toggle(); else play(i);
  });
  $(".player").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pl]"); if (!b) return;
    if (b.dataset.pl === "toggle") toggle();
    else if (b.dataset.pl === "next") play(now + 1 < results.length ? now + 1 : -1);
    else play(Math.max(0, seg > 1 ? now : now - 1));
  });
  $(".brand").addEventListener("click", (e) => { e.preventDefault(); if (location.hash) { history.pushState("", "", location.pathname + location.search); route(); } stopPlaying(); clearTimeout(saying); if (rec) { try { rec.abort(); } catch {} rec = null; } tagsEl.innerHTML = ""; setPhase("idle"); });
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
  const ctxText = (c) => (c ? c.memos.map((m) => m.text).join(" ") : "");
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
    const x = r.right - w + 8; // under the label, its right edge in line with the label's
    menu.style.left = `${Math.max(12, Math.min(window.innerWidth - w - 12, x))}px`; menu.style.top = `${r.bottom + 8}px`;
  }
  document.addEventListener("click", (e) => {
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
  function newCtx() { const id = "c-" + Date.now().toString(36); ctx.list.push({ id, name: "", memos: [] }); saveCtx(); paintCtx(); goCx(id); }
  function route() {
    const m = location.hash.match(/^#contexts(?:\/([\w-]+))?$/);
    document.body.classList.toggle("on-cx", !!m);
    if (!m) { cx.hidden = true; stopCxRec(); stopMemo(); return; }
    stopPlaying(); closeMenu(); clearTimeout(saying); if (rec) { try { rec.abort(); } catch {} rec = null; }
    cxId = m[1] && ctx.list.some((c) => c.id === m[1]) ? m[1] : ctx.on || ctx.list[0]?.id || null;
    cx.hidden = false; window.scrollTo(0, 0); drawCx();
    if (cxId && !cxNow().memos.length) $(".cx-in", cx)?.focus();
  }
  window.addEventListener("hashchange", route);
  const cxNow = () => ctx.list.find((c) => c.id === cxId);
  const marked = (t) => { let h = "", at = 0; spansIn(t).forEach((x) => { h += esc(t.slice(at, x.a)) + `<mark>${esc(t.slice(x.a, x.b))}</mark>`; at = x.b; }); return h + esc(t.slice(at)); };
  const when = (t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const cardHtml = (m) => `<article class="memo" data-id="${m.id}"><p class="memo-t">${marked(m.text)}</p>
    <footer><button type="button" class="memo-play" aria-label="Play">${I.play}</button><span>${when(m.at)}${m.dur ? ` · 0:${String(m.dur).padStart(2, "0")}` : ""}</span><button type="button" class="memo-x" aria-label="Remove">${I.x}</button></footer></article>`;
  function drawCx() {
    const c = cxNow();
    const tags = c ? [...new Map(spansIn(ctxText(c)).map((x) => [x.key, x.label])).values()] : [];
    cx.innerHTML = `<aside class="cx-rail">${ctx.list.map((x) => `<button type="button" class="cx-item${x.id === cxId ? " sel" : ""}" data-id="${x.id}"><b>${esc(nameOf(x))}</b>${x.id === ctx.on ? I.check : ""}<span>${x.memos.length}</span></button>`).join("")}
        <button type="button" class="cx-new">${I.plus}New context</button></aside>
      <div class="cx-main">${c ? `
        <div class="cx-head"><input class="cx-name" value="${esc(c.name || "")}" placeholder="${esc(autoName(c))}" aria-label="Name" autocomplete="off" spellcheck="false">
          <button type="button" class="cx-use${c.id === ctx.on ? " on" : ""}">${c.id === ctx.on ? "In use" : "Use"}</button><button type="button" class="cx-del">Delete</button></div>
        <div class="cx-tags">${tags.map((l) => `<span>${esc(l)}</span>`).join("")}</div>
        <div class="cx-add"><button type="button" class="cx-mic" aria-label="Record">${I.mic}</button><input class="cx-in" placeholder="e.g. I'm trying to get better at handles" aria-label="Add" autocomplete="off"><button type="button" class="cx-go" disabled>Add</button></div>
        <div class="cx-board">${c.memos.length ? c.memos.map(cardHtml).join("") : '<p class="cx-empty">Nothing yet.</p>'}</div>` : '<p class="cx-empty">Nothing yet.</p>'}</div>`;
    layoutBoard();
  }
  // memos sit where they were left; a new one takes the first free spot
  const CARD = 260, ROOM = 24;
  const wide = () => window.innerWidth > 760;
  function freeSpot(c, W) {
    const rects = $$(".memo", cx).filter((el) => el.style.left && el.style.left !== "-9999px").map((el) => ({ x: el.offsetLeft - 20, y: el.offsetTop - 20, w: el.offsetWidth, h: el.offsetHeight }));
    const cw = $(".memo", cx)?.offsetWidth || CARD, h = 150;
    const xs = []; for (let x = 0; x < W - cw; x += 20) xs.push(x); xs.push(Math.max(0, W - cw));
    for (let y = 0; y < 4000; y += 20) for (const x of xs)
      if (!rects.some((q) => x < q.x + q.w + ROOM && q.x < x + cw + ROOM && y < q.y + q.h + ROOM && q.y < y + h + ROOM)) return { x, y };
    return { x: 0, y: 0 };
  }
  function layoutBoard() {
    const board = $(".cx-board", cx), c = cxNow(); if (!board || !c) return;
    if (!wide()) { board.style.height = ""; $$(".memo", board).forEach((el) => { el.style.left = el.style.top = ""; }); return; }
    const W = board.clientWidth - 40;
    $$(".memo", board).forEach((el) => { const m = c.memos.find((x) => x.id === el.dataset.id);
      if (m.x == null || m.x > W - CARD + 20) { el.style.left = "-9999px"; const p = freeSpot(c, W); m.x = Math.min(m.x ?? p.x, Math.max(0, W - CARD)); m.y = m.y ?? p.y; }
      el.style.left = `${20 + m.x}px`; el.style.top = `${20 + m.y}px`; });
    fitBoard();
  }
  const fitBoard = () => { const board = $(".cx-board", cx); if (!board || !wide()) return; board.style.height = `${Math.max(440, ...$$(".memo", board).map((el) => el.offsetTop + el.offsetHeight + 40))}px`; };
  window.addEventListener("resize", () => { if (!cx.hidden) layoutBoard(); });

  function addMemo(text, audio, dur) {
    const c = cxNow(); text = (text || "").trim().replace(/\s+/g, " "); if (!c || (!text && !audio)) return;
    const m = memo(text || "Voice memo"); if (audio) { m.audio = audio; m.dur = dur; }
    const board = $(".cx-board", cx);
    if (wide() && board) { const p = freeSpot(c, board.clientWidth - 40); m.x = p.x; m.y = p.y; }
    c.memos.push(m); saveCtx(); paintCtx(); drawCx();
    const el = $(`.memo[data-id="${m.id}"]`, cx); el?.classList.add("new"); el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    $(".cx-in", cx)?.focus();
  }

  // recording a memo: the words come from speech recognition, the sound from the microphone, where there are both
  let cxRec = null, media = null, chunks = [], recAt = 0;
  async function startCxRec() {
    const input = $(".cx-in", cx), mic = $(".cx-mic", cx);
    mic.classList.add("on"); mic.setAttribute("aria-label", "Stop"); recAt = Date.now();
    const base = input.value.trim();
    if (SR) try {
      cxRec = new SR(); cxRec.continuous = true; cxRec.interimResults = true; cxRec.lang = "en-US";
      cxRec.onresult = (e) => { let t = ""; for (const r of e.results) t += r[0].transcript; input.value = (base ? base + " " : "") + t.trim(); $(".cx-go", cx).disabled = !input.value.trim(); };
      cxRec.onend = cxRec.onerror = () => { cxRec = null; };
      cxRec.start();
    } catch { cxRec = null; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      media = new MediaRecorder(stream); chunks = [];
      media.ondataavailable = (e) => chunks.push(e.data);
      media.onstop = () => { stream.getTracks().forEach((t) => t.stop()); const dur = Math.min(59, Math.round((Date.now() - recAt) / 1000));
        const r = new FileReader(); r.onload = () => addMemo($(".cx-in", cx)?.value || "", r.result, dur); r.readAsDataURL(new Blob(chunks, { type: media.mimeType })); media = null; };
      media.start();
      setTimeout(() => { if (media?.state === "recording") stopCxRec(); }, 60000);
    } catch { media = null; if (!cxRec) { stopCxRec(); input.focus(); } }
  }
  function stopCxRec() {
    const mic = $(".cx-mic", cx); mic?.classList.remove("on"); mic?.setAttribute("aria-label", "Record");
    if (cxRec) { try { cxRec.stop(); } catch {} cxRec = null; }
    if (media?.state === "recording") media.stop(); // the memo is added once the sound is ready
    else if (recAt && $(".cx-in", cx)?.value.trim()) addMemo($(".cx-in", cx).value);
    recAt = 0;
  }
  // playing a memo: its own sound if it has one, otherwise read aloud
  let memoAudio = null, memoOn = null;
  function stopMemo() { memoAudio?.pause(); memoAudio = null; if (memoOn) synth?.cancel(); $$(".memo-play", cx).forEach((b) => { b.innerHTML = I.play; b.setAttribute("aria-label", "Play"); }); $$(".memo.playing", cx).forEach((el) => el.classList.remove("playing")); memoOn = null; }
  function playMemo(id) {
    if (memoOn === id) return stopMemo();
    stopMemo(); const m = cxNow()?.memos.find((x) => x.id === id), el = $(`.memo[data-id="${id}"]`, cx); if (!m || !el) return;
    memoOn = id; el.classList.add("playing"); const b = $(".memo-play", el); b.innerHTML = I.pause; b.setAttribute("aria-label", "Pause");
    const end = () => { if (memoOn === id) stopMemo(); };
    if (m.audio) { memoAudio = new Audio(m.audio); memoAudio.onended = end; memoAudio.play().catch(end); return; }
    if (!synth) return setTimeout(end, estimate(m.text));
    const u = new SpeechSynthesisUtterance(m.text); const v = voiceFor("me"); if (v) u.voice = v; u.onend = u.onerror = end; synth.cancel(); synth.speak(u);
  }

  cx.addEventListener("click", (e) => {
    const t = e.target, c = cxNow();
    const item = t.closest(".cx-item"); if (item) return goCx(item.dataset.id);
    if (t.closest(".cx-new")) return newCtx();
    if (!c) return;
    if (t.closest(".cx-use")) { ctx.on = c.id; saveCtx(); paintCtx(); drawCx(); return; }
    if (t.closest(".cx-del")) { stopMemo(); ctx.list = ctx.list.filter((x) => x.id !== c.id); if (ctx.on === c.id) ctx.on = null; saveCtx(); paintCtx(); goCx(ctx.list[0]?.id || ""); route(); return; }
    if (t.closest(".cx-mic")) { if ($(".cx-mic", cx).classList.contains("on")) stopCxRec(); else startCxRec(); return; }
    if (t.closest(".cx-go")) return addMemo($(".cx-in", cx).value);
    const card = t.closest(".memo"); if (!card) return;
    if (t.closest(".memo-play")) return playMemo(card.dataset.id);
    if (t.closest(".memo-x")) { if (memoOn === card.dataset.id) stopMemo(); c.memos = c.memos.filter((m) => m.id !== card.dataset.id); saveCtx(); paintCtx(); drawCx(); return; }
    // the words can be fixed in place
    const p = t.closest(".memo-t"); if (p && !p.isContentEditable && !card.dataset.moved) { const m = c.memos.find((x) => x.id === card.dataset.id);
      p.textContent = m.text; p.contentEditable = "plaintext-only"; if (p.contentEditable !== "plaintext-only") p.contentEditable = "true"; p.focus();
      const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
  });
  cx.addEventListener("focusout", (e) => {
    const p = e.target.closest?.(".memo-t"); if (!p || !p.isContentEditable) return;
    const c = cxNow(), m = c?.memos.find((x) => x.id === p.closest(".memo").dataset.id); if (!m) return;
    const text = p.textContent.trim().replace(/\s+/g, " ");
    p.contentEditable = "false";
    if (!text) { c.memos = c.memos.filter((x) => x !== m); saveCtx(); paintCtx(); drawCx(); return; }
    if (text !== m.text) { m.text = text; saveCtx(); paintCtx(); drawCx(); } else p.innerHTML = marked(m.text);
  });
  cx.addEventListener("keydown", (e) => {
    if (e.target.classList.contains("cx-in") && e.key === "Enter") { e.preventDefault(); addMemo(e.target.value); }
    if (e.target.classList?.contains("memo-t") && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); e.target.blur(); }
  });
  cx.addEventListener("input", (e) => {
    if (e.target.classList.contains("cx-in")) $(".cx-go", cx).disabled = !e.target.value.trim();
    if (e.target.classList.contains("cx-name")) { const c = cxNow(); c.name = e.target.value.trim(); saveCtx(); paintCtx(); const it = $(`.cx-item[data-id="${c.id}"] b`, cx); if (it) it.textContent = nameOf(c); }
  });
  // moving memos around the canvas
  let drag = null;
  cx.addEventListener("pointerdown", (e) => {
    const card = e.target.closest(".memo"); if (!card || !wide() || e.button !== 0 || e.target.closest("button, .memo-t[contenteditable='true']")) return;
    drag = { card, sx: e.clientX, sy: e.clientY, x: card.offsetLeft, y: card.offsetTop, moved: false }; delete card.dataset.moved;
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) { drag.moved = true; drag.card.classList.add("lift"); getSelection().removeAllRanges(); }
    const board = drag.card.parentElement;
    drag.card.style.left = `${Math.max(20, Math.min(board.clientWidth - drag.card.offsetWidth - 20, drag.x + dx))}px`;
    drag.card.style.top = `${Math.max(20, drag.y + dy)}px`;
    fitBoard();
  });
  window.addEventListener("pointerup", () => {
    if (!drag) return; const { card, moved } = drag; drag = null; card.classList.remove("lift"); if (!moved) return;
    card.dataset.moved = "1"; setTimeout(() => delete card.dataset.moved, 0);
    const m = cxNow()?.memos.find((x) => x.id === card.dataset.id); if (m) { m.x = card.offsetLeft - 20; m.y = card.offsetTop - 20; saveCtx(); }
  });
  paintCtx();
  route();

  setPhase("idle");
  requestAnimationFrame(onScroll);
  tilesEl.classList.add("still"); drawTiles(); tilesEl.offsetWidth; tilesEl.classList.remove("still");
})();

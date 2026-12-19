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
  // the third level: written-out angles where we have them, otherwise the category's kit with the name filled in
  function anglesFor(cat, x) {
    const t = AS_WORK[x] || lc(x), list = (window.ANGLES || {})[x] || ((window.ANGLE_KITS || {})[cat] || []).map(([a, q, hot]) => [a, q.replace(/\{x\}/g, t), hot]);
    return list.map(([a, q, hot]) => ({ name: a, hot: !!hot || /AI|freez/i.test(a), n: Math.max(2, Math.round(countOf(a + x, false) * 0.6)) * (hot || /AI|freez/i.test(a) ? 2 : 1), qs: [q] })).sort((p, q) => q.n - p.n);
  }
  const countOf = (name, hot) => { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (4 + (h % 11)) * (hot ? 2 : 1); };
  // popular tiles stay deep pine; past the middle they turn to light sage pastels (no muddy greys in between)
  const liftOf = (i, n) => { const f = i / Math.max(1, n - 1); return Math.round(f <= 0.5 ? f * 30 : 78 + (f - 0.5) * 30); };
  const TINTS = ["#a4c795", "#e9b27f", "#8b9be0", "#f0cb7c", "#7fb27f"]; // the orb's sage, amande, periwinkle, honey, fern
  const TOPICS = TAXONOMY.map(([name, hot, subs]) => {
    const kids = subs.map(([x, star]) => ({ name: x, hot: star, n: countOf(x, star), qs: [...(ASKED_IN[x] || []), ...askFor(name, x)], subs: anglesFor(name, x) })).sort((p, q) => q.n - p.n);
    return { name, hot, subs: kids, n: Math.min(99, Math.round(kids.reduce((m, k) => m + k.n, 0) * (hot ? 1.3 : 1) / 2.2)) };
  }).sort((p, q) => q.n - p.n);
  const qsOf = (t) => t.subs.flatMap((x) => x.qs);
  let open = -1, mid = -1, sub = -1; // the topic opened, the sub-topic opened inside it, and the angle chosen in that

  // A small bird perches on the mic: it is the context you're asking with. Each context gets its own colours (from the
  // orb's palette); with no context there's no bird. It looks about now and then, and turns to the mic while you speak
  // traced from the reference: one plump body (no separate head), a curled tuft, a big eye with a glint, a soft cheek,
  // a darker leaf of a wing pointing back, a small lobe of a tail, orange feet curling over the orb. Soft light from above
  const BIRD = `<svg class="b" viewBox="-5 0 56 52" width="62" height="58" aria-hidden="true">
    
    <g class="b-note" stroke="#efe3cf" stroke-width="1.8" stroke-linecap="round"><path d="M-3 14.6 L0.9 16.4"/><path d="M0.4 10.4 L3 14.2"/></g>
    <g class="b-legs" fill="none" stroke="#ee8a3e" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M19.1 42 L18.4 46 M18.4 46 C16.6 46 15 47.1 14.6 49 M18.4 46 C17.6 46.8 17.1 48 17.2 49.4 M18.4 46 C19.6 46.4 20.4 47.5 20.3 49"/>
      <path d="M27.6 41.8 L28 46.8 M28 46.8 C26.2 46.9 24.9 48.6 24.8 50.6 M28 46.8 C27.4 47.8 27.2 49.4 27.5 51 M28 46.8 C29.4 47.4 30.4 48.8 30.3 50.6"/></g>
    <g class="b-body"><g class="b-head">
      <g class="b-tail"><path d="M39 30 C40.6 26.6 43.2 24.4 46 24.2 C48.6 24 49.8 26 49 28.2 C48 30.8 45 32.6 42 33.2 Z" fill="var(--b-main)"/><path d="M39 30 C40.6 26.6 43.2 24.4 46 24.2 C48.6 24 49.8 26 49 28.2 C48 30.8 45 32.6 42 33.2 Z" fill="url(#b-hi)"/><path d="M39 30 C40.6 26.6 43.2 24.4 46 24.2 C48.6 24 49.8 26 49 28.2 C48 30.8 45 32.6 42 33.2 Z" fill="url(#b-lo)"/><path d="M39 30 C40.6 26.6 43.2 24.4 46 24.2 C48.6 24 49.8 26 49 28.2 C48 30.8 45 32.6 42 33.2 Z" fill="#fff" filter="url(#b-tex)"/><path d="M39 30 C40.6 26.6 43.2 24.4 46 24.2 C48.6 24 49.8 26 49 28.2 C48 30.8 45 32.6 42 33.2 Z" fill="#000" filter="url(#b-tex2)"/><path d="M39 30 C40.6 26.6 43.2 24.4 46 24.2 C48.6 24 49.8 26 49 28.2 C48 30.8 45 32.6 42 33.2 Z" fill="#fff" filter="url(#b-grain)"/></g>
      <path d="M20.4 9.6 C19.2 7.4 19.6 5 21.6 4.4 C23.2 4 24.4 5.2 23.8 6.4" fill="none" stroke="var(--b-main)" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M23 8.9 C13.5 8.9 6 17.5 6 27.5 C6 36 12.6 42.6 21.8 42.6 C30 42.6 36.5 40 40.5 36.2 C42.4 34.4 43.6 33 44 31.8 C41.4 25.4 38.6 20.4 35.6 16.2 C32.4 11.8 28.4 8.9 23 8.9 Z" fill="var(--b-main)"/>
      <path d="M23 8.9 C13.5 8.9 6 17.5 6 27.5 C6 36 12.6 42.6 21.8 42.6 C30 42.6 36.5 40 40.5 36.2 C42.4 34.4 43.6 33 44 31.8 C41.4 25.4 38.6 20.4 35.6 16.2 C32.4 11.8 28.4 8.9 23 8.9 Z" fill="url(#b-hi)"/><path d="M23 8.9 C13.5 8.9 6 17.5 6 27.5 C6 36 12.6 42.6 21.8 42.6 C30 42.6 36.5 40 40.5 36.2 C42.4 34.4 43.6 33 44 31.8 C41.4 25.4 38.6 20.4 35.6 16.2 C32.4 11.8 28.4 8.9 23 8.9 Z" fill="url(#b-lo)"/><path d="M23 8.9 C13.5 8.9 6 17.5 6 27.5 C6 36 12.6 42.6 21.8 42.6 C30 42.6 36.5 40 40.5 36.2 C42.4 34.4 43.6 33 44 31.8 C41.4 25.4 38.6 20.4 35.6 16.2 C32.4 11.8 28.4 8.9 23 8.9 Z" fill="#fff" filter="url(#b-tex)"/><path d="M23 8.9 C13.5 8.9 6 17.5 6 27.5 C6 36 12.6 42.6 21.8 42.6 C30 42.6 36.5 40 40.5 36.2 C42.4 34.4 43.6 33 44 31.8 C41.4 25.4 38.6 20.4 35.6 16.2 C32.4 11.8 28.4 8.9 23 8.9 Z" fill="#000" filter="url(#b-tex2)"/><path d="M23 8.9 C13.5 8.9 6 17.5 6 27.5 C6 36 12.6 42.6 21.8 42.6 C30 42.6 36.5 40 40.5 36.2 C42.4 34.4 43.6 33 44 31.8 C41.4 25.4 38.6 20.4 35.6 16.2 C32.4 11.8 28.4 8.9 23 8.9 Z" fill="#fff" filter="url(#b-grain)"/>
      <path d="M23 30 C23.6 26.2 27.4 24.4 31.6 24.8 C36.8 25.3 41.2 29.6 43.8 34.4 C40.4 37.6 35.4 38.8 30.6 38.2 C26 37.6 22.6 34.4 23 30 Z" fill="var(--b-wing)"/><path d="M23 30 C23.6 26.2 27.4 24.4 31.6 24.8 C36.8 25.3 41.2 29.6 43.8 34.4 C40.4 37.6 35.4 38.8 30.6 38.2 C26 37.6 22.6 34.4 23 30 Z" fill="url(#b-wingtone)"/><path d="M23 30 C23.6 26.2 27.4 24.4 31.6 24.8 C36.8 25.3 41.2 29.6 43.8 34.4 C40.4 37.6 35.4 38.8 30.6 38.2 C26 37.6 22.6 34.4 23 30 Z" fill="#fff" filter="url(#b-tex)"/><path d="M23 30 C23.6 26.2 27.4 24.4 31.6 24.8 C36.8 25.3 41.2 29.6 43.8 34.4 C40.4 37.6 35.4 38.8 30.6 38.2 C26 37.6 22.6 34.4 23 30 Z" fill="#000" filter="url(#b-tex2)"/>
      <ellipse cx="17.9" cy="26.6" rx="3.8" ry="2.8" fill="url(#b-cheek)"/>
      <path d="M6.4 21.1 C4.8 22 2.9 23.2 1.5 24.1 C0.9 24.5 1 25.3 1.6 25.5 C3.6 26.4 5.6 27.1 7.5 27.4 C8.4 25.4 8.1 22.9 6.4 21.1 Z" fill="#e8823a"/>
      <path d="M6.4 21.1 C4.8 22 2.9 23.2 1.5 24.1 C1.1 24.4 1.1 24.8 1.4 25 C3.7 24.6 6 24.4 8.1 24.6 C8 23.3 7.5 22.1 6.4 21.1 Z" fill="#f6a65a"/>
      <path d="M2.4 23.8 C3.8 23 5 22.3 6 21.9" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".55" stroke-linecap="round"/>
      <g class="b-eye"><ellipse cx="13.9" cy="20.8" rx="2.4" ry="2.7" fill="#0b0f0c"/><circle cx="13.1" cy="19.7" r=".85" fill="#fff"/></g>
      <path class="b-shut" d="M11.4 21.1 Q13.9 23.4 16.4 21.1" fill="none" stroke="#0b0f0c" stroke-width="1.2" stroke-linecap="round"/>
    </g></g>
  </svg>`;
  // the second character: a round penguin, traced from the reference: dark back, cream belly, happy closed eyes,
  // a small tuft, flippers out, orange beak and feet. Its back takes the context's deep colour
  const PENG = `<svg class="b peng" viewBox="0 0 56 51" width="62" height="56" aria-hidden="true">
    
    <g class="b-note" stroke="#f3c766" stroke-width="1.9" stroke-linecap="round"><path d="M10.9 7.1 L13.9 9.5"/><path d="M15.1 4.4 L16 7.8"/></g>
    <g class="b-legs"><path d="M17 45.6 C17 43.8 19 42.8 21 43 C23.4 43.2 24.4 44.6 24 45.8 C22.4 46.4 18.8 46.6 17 45.6 Z" fill="#ee8a3e"/>
      <path d="M29.8 45.6 C29.8 43.8 31.8 42.8 33.8 43 C36.2 43.2 37.2 44.6 36.8 45.8 C35.2 46.4 31.6 46.6 29.8 45.6 Z" fill="#ee8a3e"/></g>
    <g class="b-body"><g class="b-head">
      <path d="M28.6 9.4 C27.6 6.6 28.4 4.4 30.4 4.3 C32 4.3 32.2 6.6 30.8 9.4 Z M31.6 9.8 C31.8 7.6 33.2 6.4 34.8 6.8 C36 7.2 35.6 9 33.6 10.6 Z" fill="var(--b-main)"/>
      <path d="M12.4 23 C10 21.4 7.2 21.2 6.4 22.8 C5.6 24.6 7.4 29.4 10.6 32.4 Z" fill="var(--b-main)"/><path d="M12.4 23 C10 21.4 7.2 21.2 6.4 22.8 C5.6 24.6 7.4 29.4 10.6 32.4 Z" fill="url(#b-wingtone)"/><path d="M12.4 23 C10 21.4 7.2 21.2 6.4 22.8 C5.6 24.6 7.4 29.4 10.6 32.4 Z" fill="#fff" filter="url(#b-tex)"/>
      <path d="M27 8.3 C17 8.3 11.4 16.5 10.6 26 C9.8 36 15 43.6 27.5 43.8 C38 44 45 40 45 31 C45 18.5 38.5 8.3 27 8.3 Z" fill="var(--b-main)"/>
      <path d="M27 8.3 C17 8.3 11.4 16.5 10.6 26 C9.8 36 15 43.6 27.5 43.8 C38 44 45 40 45 31 C45 18.5 38.5 8.3 27 8.3 Z" fill="url(#b-hi)"/><path d="M27 8.3 C17 8.3 11.4 16.5 10.6 26 C9.8 36 15 43.6 27.5 43.8 C38 44 45 40 45 31 C45 18.5 38.5 8.3 27 8.3 Z" fill="url(#b-lo)"/><path d="M27 8.3 C17 8.3 11.4 16.5 10.6 26 C9.8 36 15 43.6 27.5 43.8 C38 44 45 40 45 31 C45 18.5 38.5 8.3 27 8.3 Z" fill="#fff" filter="url(#b-tex)"/><path d="M27 8.3 C17 8.3 11.4 16.5 10.6 26 C9.8 36 15 43.6 27.5 43.8 C38 44 45 40 45 31 C45 18.5 38.5 8.3 27 8.3 Z" fill="#000" filter="url(#b-tex2)"/><path d="M27 8.3 C17 8.3 11.4 16.5 10.6 26 C9.8 36 15 43.6 27.5 43.8 C38 44 45 40 45 31 C45 18.5 38.5 8.3 27 8.3 Z" fill="#fff" filter="url(#b-grain)"/>
      <path d="M13.4 19.4 C15.5 16.8 19 15.9 23.5 16.1 C27 16.3 30 16.5 33 17.3 C36.8 18.5 39.2 22.8 39.6 28.2 C40 36.6 35.6 43.4 27 43.6 C18 43.8 11.6 39.6 10.6 31 C10 26 11 22 13.4 19.4 Z" fill="url(#p-belly)"/><path d="M13.4 19.4 C15.5 16.8 19 15.9 23.5 16.1 C27 16.3 30 16.5 33 17.3 C36.8 18.5 39.2 22.8 39.6 28.2 C40 36.6 35.6 43.4 27 43.6 C18 43.8 11.6 39.6 10.6 31 C10 26 11 22 13.4 19.4 Z" fill="#000" filter="url(#b-tex2)" opacity=".35"/><path d="M13.4 19.4 C15.5 16.8 19 15.9 23.5 16.1 C27 16.3 30 16.5 33 17.3 C36.8 18.5 39.2 22.8 39.6 28.2 C40 36.6 35.6 43.4 27 43.6 C18 43.8 11.6 39.6 10.6 31 C10 26 11 22 13.4 19.4 Z" fill="url(#b-lo)" opacity=".6"/>
      <g class="b-tail"><path d="M37 27.6 C41 24.4 47.2 22.8 49.8 24.2 C51.4 25.2 50 28.6 46.6 31.2 C43.6 33.6 40.4 35.2 38.4 35 C36.4 34.6 35.4 31.6 36 29.6 C36.2 28.6 36.6 28 37 27.6 Z" fill="var(--b-main)"/><path d="M37 27.6 C41 24.4 47.2 22.8 49.8 24.2 C51.4 25.2 50 28.6 46.6 31.2 C43.6 33.6 40.4 35.2 38.4 35 C36.4 34.6 35.4 31.6 36 29.6 C36.2 28.6 36.6 28 37 27.6 Z" fill="url(#b-wingtone)"/><path d="M37 27.6 C41 24.4 47.2 22.8 49.8 24.2 C51.4 25.2 50 28.6 46.6 31.2 C43.6 33.6 40.4 35.2 38.4 35 C36.4 34.6 35.4 31.6 36 29.6 C36.2 28.6 36.6 28 37 27.6 Z" fill="#fff" filter="url(#b-tex)"/></g>
      <g class="b-eye" fill="none" stroke="#1d2130" stroke-width="1.3" stroke-linecap="round"><path d="M16.9 14.4 Q19 11.8 21.2 14.2"/><path d="M27.8 15.2 Q30.1 12.8 32.4 15.2"/></g>
      <g class="b-shut" fill="none" stroke="#1d2130" stroke-width="1.2" stroke-linecap="round"><path d="M17 13.6 H21"/><path d="M28 14.4 H32.2"/></g>
      <path d="M20.2 16.2 C21.8 15.4 24.4 15.4 25.6 16.4 C25.2 18.2 23.8 19.4 22.6 19.4 C21.4 19.2 20.4 17.8 20.2 16.2 Z" fill="#ee8a3e"/>
      <path d="M20.2 16.2 C21.8 15.4 24.4 15.4 25.6 16.4 C24.4 17.2 21.6 17.3 20.2 16.2 Z" fill="#f5ad66"/>
    </g></g>
  </svg>`;
  const NO_BIRD = "--b-main:#d4d4da;--b-belly:#ececef;--b-wing:#b3b3bd";
  const kindOf = (c) => (!c ? "bird" : c.kind || (ctx.list.indexOf(c) % 2 === 1 ? "peng" : "bird")); // chosen on its page; until then they alternate
  const svgFor = (c) => (kindOf(c) === "peng" ? PENG : BIRD);
  const birdVars = (c) => { if (!c) return NO_BIRD; let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const [m, b, w] = BIRDS[h % BIRDS.length]; return kindOf(c) === "peng" ? `--b-main:${w};--b-wing:${w}` : `--b-main:${m};--b-belly:${b};--b-wing:${w}`; };
  const BIRDS = [["#e9b27f", "#f6dcc0", "#b9783f"], ["#a4c795", "#dcebd4", "#5f8a52"], ["#8b9be0", "#d5dcf5", "#5361a8"], ["#f0cb7c", "#f8e6bd", "#b78d34"], ["#7fb27f", "#cfe3cf", "#4f7f52"]];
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
    <header class="top"><a class="brand" href="./" aria-label="unnamed, home">${I.logo}<span>unnamed</span></a><button type="button" class="air-go"><i></i><span>Go on air</span></button><button type="button" class="mode" aria-label="Dark"></button></header>
    <svg class="defs" width="0" height="0" aria-hidden="true" style="position:absolute"><defs><radialGradient id="b-hi" cx=".3" cy=".22" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".6" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="b-lo" cx=".78" cy=".92" r=".75"><stop offset="0" stop-color="#0b2014" stop-opacity=".24"/><stop offset=".7" stop-color="#0b2014" stop-opacity=".04"/><stop offset="1" stop-color="#0b2014" stop-opacity="0"/></radialGradient><linearGradient id="b-wingtone" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b2014" stop-opacity=".24"/></linearGradient><filter id="b-tex" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .42 -.17"/><feComposite in2="SourceAlpha" operator="in"/></filter><filter id="b-tex2" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="11"/><feColorMatrix type="matrix" values="0 0 0 0 .05  0 0 0 0 .12  0 0 0 0 .08  0 0 0 .36 -.15"/><feComposite in2="SourceAlpha" operator="in"/></filter><filter id="b-grain" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="2"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .16 -.06"/><feComposite in2="SourceAlpha" operator="in"/></filter><linearGradient id="b-shade" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b2014" stop-opacity=".12"/></linearGradient>
      <radialGradient id="b-cheek"><stop offset="0" stop-color="#f6a088" stop-opacity="1"/><stop offset="1" stop-color="#f39a86" stop-opacity="0"/></radialGradient><linearGradient id="p-shade" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>
      <linearGradient id="p-belly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf6ee"/><stop offset="1" stop-color="#efe4d4"/></linearGradient></defs></svg>
    <div class="ctx-menu" hidden></div>
    <div class="pick" hidden role="dialog" aria-label="Context"><div class="pick-row"></div><div class="pick-foot"><button type="button" class="pick-edit">Edit</button></div></div>
    <div class="veil" aria-hidden="true"></div>
    <section class="cx" hidden></section>
    <main class="stage">
      <div class="ask">
        <nav class="crumbs" aria-label="Topics" hidden></nav>
        <ol class="thread" aria-label="Earlier" hidden></ol>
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
      </div></div><span class="perch"><span class="pull-air" aria-hidden="true"><i></i>Go on air</span><holo-mic-orb class="mic" size="104" source="mic" label-start="Speak" label-stop="Done"></holo-mic-orb><button type="button" class="kick bird" aria-haspopup="true" aria-expanded="false" hidden><span class="sr"></span>${BIRD}</button></span>
      <div class="q"><button type="button" class="asked"></button><button type="button" class="shuffle" aria-label="Shuffle">${I.shuffle}</button></div>
      <div class="air-acts"><button type="button" class="air-start"><i></i>Start</button><button type="button" class="air-x">Cancel</button></div></div>
      <nav class="map" aria-label="Topics"><div class="map-head"><span class="map-here">Explore</span><button type="button" class="map-back" hidden>${I.back}<span></span></button><span class="map-sub"></span><button type="button" class="map-go" hidden>Search</button></div><div class="tiles"></div></nav>
    </div>
    <textarea class="keys" aria-label="Ask" rows="1" autocomplete="off" autocapitalize="sentences" spellcheck="false"></textarea>
    <footer class="player" hidden>
      <div class="pl-bar"><i></i></div>
      <div class="pl-in"><div class="pl-now"><b></b><span></span></div>
        <div class="pl-ctl"><button type="button" data-pl="prev" aria-label="Previous">${I.prev}</button><button type="button" class="pl-play" data-pl="toggle" aria-label="Pause">${I.pause}</button><button type="button" data-pl="next" aria-label="Next">${I.next}</button></div></div>
    </footer>`;
  const THEME_KEY = "unnamed-proto2:theme", modeEl = $(".mode");
  let theme = localStorage.getItem(THEME_KEY) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
  function setTheme(t) {
    theme = t; document.documentElement.dataset.theme = t;
    modeEl.innerHTML = t === "dark" ? SUN : MOON; modeEl.setAttribute("aria-label", t === "dark" ? "Light" : "Dark");
    $(".mic")?.setAttribute("theme", t === "dark" ? "light" : "dark"); // inverted: dark orb and cards on the white page, light on the dark
  }
  setTheme(theme);
  modeEl.addEventListener("click", () => { localStorage.setItem(THEME_KEY, theme === "dark" ? "light" : "dark"); setTheme(theme === "dark" ? "light" : "dark"); drawTiles(); });
  const sayEl = $(".say"), tagsEl = $(".tags"), foundEl = $(".found"), micEl = $(".mic"), askedEl = $(".asked"), keys = $(".keys");

  function setPhase(p) {
    phase = p; document.body.dataset.phase = p; requestAnimationFrame(() => onScroll?.());
    if (micEl.listening !== (p === "listening")) micEl.listening = p === "listening";
    micEl.setAttribute("size", p === "matching" || p === "results" ? "52" : p === "idle" ? (innerWidth <= 640 ? "88" : "104") : "76");
    if (p === "idle" && typeof air !== "undefined") { if (typeof airReady !== "undefined") airReady = false; document.body.classList.remove("air-ready"); air = false; aired = false; clearInterval(airTick); document.body.classList.remove("air"); const ag = $(".air-go span"); if (ag) ag.textContent = "Go on air"; }
    if (p === "idle") { turns = []; $(".thread") && ($(".thread").hidden = true); said = interim = ""; keys.value = ""; foundEl.innerHTML = ""; paint(); if (!shown || !pool().includes(shown)) cycleAsked(!shown); } else clearTimeout(askTimer);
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
  function listen(onAir = false) {
    if (aired) { aired = false; said = ""; }
    air = onAir; document.body.classList.toggle("air", air); if (!air) { airMeta = null; $(".air-said").textContent = ""; }
    from = null; $(".crumbs").hidden = true; stopPlaying(); clearTimeout(saying); window.scrollTo(0, 0); document.body.classList.remove("scrolled");
    findTimers.forEach(clearTimeout);
    if ((phase === "results" || phase === "matching") && said.trim() && !aired) {
      if (phase === "matching") show();
      turns.push({ said: said.trim(), results, found: foundEl.innerHTML, tags: tagsEl.innerHTML });
    } else turns = [];
    paintThread();
    said = interim = ""; keys.value = ""; tagsEl.innerHTML = ""; foundEl.innerHTML = ""; born = []; underBorn = new Map(); sizeFor = 0;
    setPhase("listening"); paint(); keys.focus({ preventScroll: true });
    clearInterval(airTick);
    if (air) { airAt = Date.now(); const clock = () => { $(".air-go span").textContent = clockOf(Date.now() - airAt); }; clock(); airTick = setInterval(clock, 500); }
    if (!SR) return;
    let carry = "";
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
  // one question at a time: from the chosen topic, or from everything people asked
  const pool = () => {
    if (airOpen) return AIR_ITEMS.map((x) => x.qs[0]);
    if (open < 0) return ctxQs().length ? ctxQs() : [...new Set([...ASKED, ...Object.values(ASKED_IN).flat()])];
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
      if (onQ || window.scrollY > 40 || document.hidden || location.hash) { autoTimer = setTimeout(tick, 1000); return; }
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
  }

  // ---- finding: the counts climb while it looks, then the pieces arrive
  let pathCtx = ""; // the topic and sub-topic an angle was opened from, so its matches take in the whole sub-topic
  // ---- finding: everyone who has said something drifts in a field; the people who speak to the question light up one
  // by one, then gather into a row. Three numbers climb as they're found: people, perspectives (the pieces), minutes
  const FIELD = (() => { const all = [...new Set((window.VOICES || []).flatMap((v) => v.people || [v.who]))]; while (all.length < 44) all.push(""); return all; })();
  const rnd = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const faceOf = (p) => (FACE[p] ? `<img src="${FACE[p]}" alt="">` : `<span>${esc((p || "?")[0])}</span>`);
  let findTimers = [];
  // ---- on air: thoughts said out loud, shown as they're said, then kept (in this browser) or let go
  const clockOf = (ms) => { const t = Math.floor(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  const AIRED = "unnamed-proto2:aired";
  function offAir() {
    clearInterval(airTick); const took = Date.now() - airAt;
    air = false; document.body.classList.remove("air"); $(".air-go span").textContent = "Go on air";
    if (!said) return setPhase("idle");
    aired = true; turns = []; paintThread();
    setPhase("results"); paint();
    const words = said.split(/\s+/).length;
    foundEl.innerHTML = `<div class="aired"><p class="aired-meta"><span>${clockOf(took)}</span><span>${words} ${words === 1 ? "word" : "words"}</span></p>
      <div class="aired-go"><button type="button" class="aired-keep">Keep</button><button type="button" class="aired-toss">Discard</button></div></div>`;
    const tags = $$("span", tagsEl).map((x) => x.textContent);
    $(".aired-keep", foundEl).addEventListener("click", () => {
      let list = []; try { list = JSON.parse(localStorage.getItem(AIRED) || "[]"); } catch {}
      list.unshift({ at: new Date().toISOString(), text: said, secs: Math.round(took / 1000), tags, kind: airMeta?.kind, prompt: airMeta?.prompt, ctx: airMeta ? airMeta.about : ctx.on || null });
      localStorage.setItem(AIRED, JSON.stringify(list.slice(0, 200)));
      $(".aired-go", foundEl).innerHTML = `<span class="aired-done">Kept</span>`;
      setTimeout(() => { if (aired && phase === "results") { aired = false; setPhase("idle"); } }, 1400);
    });
    $(".aired-toss", foundEl).addEventListener("click", () => { aired = false; setPhase("idle"); });
  }
  // ---- the conversation: each earlier question, with who answered it, above the one being asked now
  let turns = [];
  function paintThread() {
    const el = $(".thread");
    el.hidden = !turns.length;
    el.innerHTML = turns.map((t, i) => {
      const ppl = []; t.results.forEach((v) => (v.people || [v.who]).forEach((p) => { if (!ppl.includes(p)) ppl.push(p); }));
      return `<li class="turn" style="--i:${turns.length - 1 - i}"><p>${esc(t.said)}</p><button type="button" class="turn-a" data-turn="${i}"><span class="turn-faces">${ppl.slice(0, 5).map((p) => `<b>${faceOf(p)}</b>`).join("")}</span>${ppl.length} ${ppl.length === 1 ? "person" : "people"} · ${t.results.length} ${t.results.length === 1 ? "perspective" : "perspectives"}</button></li>`;
    }).join("");
  }
  // back to an earlier answer: everything after it is let go
  function back(i = turns.length - 1) {
    const t = turns[i]; turns = turns.slice(0, i);
    clearTimeout(quiet); clearTimeout(saying); if (rec) { try { rec.abort(); } catch {} rec = null; }
    said = t.said; interim = ""; keys.value = ""; results = t.results; born = []; underBorn = new Map();
    setPhase("results"); paint(); tagsEl.innerHTML = t.tags; foundEl.innerHTML = t.found; paintThread(); window.scrollTo(0, 0);
  }
  document.addEventListener("click", (e) => { const b = e.target.closest(".turn-a"); if (b) { stopPlaying(); back(Number(b.dataset.turn)); } });
  // finding, quietly: a thin line fills as it goes, and each person shows up in a row as their piece is found. The pace
  // is uneven like a real search: a quick first hit, then the rest trickle in, sometimes with a pause
  function find() {
    setPhase("matching"); paint(); paintCrumbs();
    // a follow-up is heard against the conversation so far (not the context), and among equally good matches what
    // hasn't been heard yet comes first
    results = match(said, turns.length ? turns.map((t) => t.said).join(" ") : pathCtx || ctxText(ctxNow())); pathCtx = "";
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
    bar.style.width = "8%";
    results.forEach((v, i) => {
      later(t, () => {
        secs += v.secs; (v.people || [v.who]).forEach((p) => { ppl.add(p); const k = shown.indexOf(p); if (k >= 0) who[k].classList.add("on"); });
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
  micEl.addEventListener("click", () => (airReady ? beginAir() : phase === "listening" ? done() : airOpen ? startAir() : listen()));
  // pull to go on air: at the top of the home page, keep scrolling up (or drag down on a phone) and the mic is drawn
  // down and warms to red; past the line, it's on air. Only from rest at the top, so the coast of a scroll back up
  // doesn't set it off
  {
    let pull = 0, last = 0, topSince = window.scrollY <= 0 ? performance.now() : 0, armed = false, settle = 0, touchY = null;
    const able = () => phase === "idle" && !air && !airOpen && !airReady && pickEl.hidden && !document.body.classList.contains("on-cx") && window.scrollY <= 0;
    const paintPull = (p, eased) => { pull = Math.max(0, Math.min(1, p)); document.body.classList.toggle("pull-easing", !!eased); document.body.style.setProperty("--pull", pull.toFixed(3)); document.body.classList.toggle("pulling", pull > 0); };
    const release = () => { const go = pull >= 1; paintPull(0, true); if (go) openAir(); };
    window.addEventListener("scroll", () => { if (window.scrollY > 0) { topSince = 0; if (pull) paintPull(0, true); } else if (!topSince) topSince = performance.now(); }, { passive: true });
    window.addEventListener("wheel", (e) => {
      const t = performance.now();
      if (t - last > 320) armed = able() && topSince && t - topSince > 260; // a new gesture, begun at rest at the top
      last = t;
      if (airReady && e.deltaY > 6 && t - airOpenAt > 600) { unreadyAir(); return; }
      if (!armed || !able() || e.deltaY >= 0) { if (e.deltaY > 0 && pull) paintPull(0, true); return; }
      paintPull(pull + -e.deltaY / 240);
      clearTimeout(settle);
      if (pull >= 1) { armed = false; release(); return; }
      settle = setTimeout(release, 200);
    }, { passive: true });
    let readyY = null;
    window.addEventListener("touchstart", (e) => { touchY = able() ? e.touches[0].clientY : null; readyY = airReady ? e.touches[0].clientY : null; }, { passive: true });
    window.addEventListener("touchmove", (e) => { if (readyY != null && readyY - e.touches[0].clientY > 60) { readyY = null; unreadyAir(); } }, { passive: true });
    window.addEventListener("touchmove", (e) => { if (touchY == null || !able()) return; const dy = e.touches[0].clientY - touchY; paintPull(dy / 150); }, { passive: true });
    window.addEventListener("touchend", () => { if (touchY != null) { touchY = null; release(); } }, { passive: true });
  }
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
    const all = AIR_ITEMS.map((x) => x.qs[0]), others = all.filter((q) => q !== airPrompt);
    airPrompt = others[Math.floor(Math.random() * others.length)];
    airReady = true; airOpenAt = performance.now();
    said = interim = ""; keys.value = ""; tagsEl.innerHTML = ""; foundEl.innerHTML = ""; $(".air-said").textContent = "";
    window.scrollTo(0, 0);
    setPhase("listening"); micEl.listening = false; micEl.setAttribute("label-start", "Start");
    document.body.classList.add("air", "air-ready");
    const step = Math.min(34, 1500 / airPrompt.length);
    sayEl.dataset.len = airPrompt.length > 90 ? "mid" : "short";
    sayEl.innerHTML = [...airPrompt].map((c, i) => `<span class="ch" aria-hidden="true" style="--d:${Math.round(240 + i * step)}ms">${esc(c)}</span>`).join("");
    sayEl.setAttribute("aria-label", airPrompt);
  }
  function unreadyAir() {
    if (!airReady) return;
    airReady = false; document.body.classList.remove("air", "air-ready"); micEl.setAttribute("label-start", "Speak"); sayEl.removeAttribute("aria-label");
    setPhase("idle");
  }
  function beginAir() {
    const item = AIR_ITEMS.find((x) => x.qs[0] === airPrompt);
    airReady = false; document.body.classList.remove("air-ready"); micEl.setAttribute("label-start", "Speak"); sayEl.removeAttribute("aria-label");
    airMeta = { kind: item ? item.kind : "thought", prompt: airPrompt, about: ctx.on };
    $(".air-said").textContent = airPrompt;
    setPhase("idle"); listen(true);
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
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && airReady) { e.stopPropagation(); unreadyAir(); }
    else if (e.key === "Escape" && airOpen) { e.stopPropagation(); closeAir(); }
    else if (airReady && e.key === "Enter") { e.preventDefault(); e.stopPropagation(); beginAir(); }
    else if (airReady && e.key.length === 1) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  $(".air-go").addEventListener("click", (e) => { e.stopPropagation(); if (airReady) return unreadyAir(); if (phase === "listening") return done(); if (airOpen) return closeAir(); if (phase !== "idle") { tagsEl.innerHTML = ""; setPhase("idle"); } openAir(); });
  askedEl.addEventListener("click", () => (airOpen ? startAir() : sayFor(shown)));
  $(".shuffle").addEventListener("click", () => cycleAsked());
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
  // card colours come from holo-cards.js (light and dark ranges): popularity is the tile's rank, the name varies the hues
  let HOLO = null;
  // one set of colours per page, and less asked is lighter. On the dark page that's holo-cards.js's light range as it
  // stands. On the white page it's the dark range, with its base lifted from deep pine toward a soft sage as cards get
  // less popular (the glow and edge still fade with popularity, as in the file)
  const mixRgb = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * t));
  const holoCss = (i, n, name) => {
    if (!HOLO) return "";
    const p = HOLO.popularityFromRank(i, n);
    if (theme === "dark") return HOLO.styleToCss(HOLO.holoCardStyle(p, { theme: "light", seed: name }));
    const st = HOLO.holoCardStyle(p, { theme: "dark", seed: name });
    const was = `rgb(${mixRgb([19, 34, 25], [42, 61, 49], p).join(", ")})`, now = `rgb(${mixRgb([22, 40, 29], [112, 136, 117], Math.pow(1 - p, 1.15)).join(", ")})`;
    st.background = st.background.split(was).join(now);
    return HOLO.styleToCss(st);
  };
  import("./holo-cards.js?v=1").then((m) => { HOLO = m; drawTiles(); }).catch(() => {});

  let tileTurn = 0;
  function drawTiles(from, anim) {
    // most asked first; each band down is shorter than the one above (and, below, lighter)
    const items = airOpen ? AIR_ITEMS : open < 0 ? TOPICS : mid < 0 ? TOPICS[open].subs : TOPICS[open].subs[mid].subs, W = tilesEl.clientWidth, H = bandH(), rects = [];
    let y0 = 0;
    for (let g = 0; g * BAND < items.length; g++) {
      const part = items.slice(g * BAND, (g + 1) * BAND), Hg = H * Math.max(0.58, 1 - 0.14 * g) * (part.length <= 5 && g ? 0.78 : 1);
      (W > 500 && W / Hg > 1.6 ? rows(part, W, Hg) : pairs(part, W, Hg)).forEach((r) => rects.push({ ...r, y: r.y + y0, band: Hg }));
      y0 += Hg + GAP;
    }
    const top = Math.max(...items.map((x) => x.n));
    tilesEl.style.height = `${Math.max(...rects.map((r) => r.y + r.h))}px`;
    // changing level is a hand-off, not a reset: the cards you were looking at ease back and fade (the one you opened
    // lingers a beat longer), then the next set rises in, one after another, nearest the top first
    const turn = ++tileTurn, old = $$(".tile", tilesEl), still = !anim || !old.length || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const enter = () => {
      if (turn !== tileTurn) return;
      tilesEl.innerHTML = items.map((t, i) => { const r = rects[i], a = r.w * r.h / (W * r.band);
        return `<button type="button" class="tile${a > 0.2 ? " xl" : a > 0.1 ? " l" : a < 0.05 ? " s" : ""}" data-i="${i}" style="--heat:${Math.round(3 + 11 * (t.n / top))}%;--lift:${liftOf(i, items.length)}%;--tint:${TINTS[(i * 3 + (open < 0 ? 0 : open)) % TINTS.length]};${holoCss(i, items.length, t.name)}" data-tone="${theme === "dark" ? "light" : "dark"}" aria-pressed="${mid >= 0 && i === sub}"><span class="tile-n">${esc(t.name)}</span>${faces(t, r.w < 104 || r.h < 92 ? 0 : r.w < 150 || a < 0.05 ? 2 : 3)}</button>`; }).join("");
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
  window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (phase === "idle") { tilesEl.classList.add("still"); drawTiles(); tilesEl.offsetWidth; tilesEl.classList.remove("still"); } }, 120); });
  keys.addEventListener("input", () => { if (phase !== "listening" || airReady) return; clearTimeout(saying); said = keys.value.replace(/\n/g, " "); interim = ""; paint(); });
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
    const bird = $(".bird"), was = bird.dataset.id || "";
    // with no context the bird stays, grey and dozing, so the menu is always one click away
    bird.hidden = false; bird.classList.toggle("none", !c);
    if (!c) bird.style.cssText = NO_BIRD;
    if (c) {
      bird.style.cssText = birdVars(c);
      if (was !== c.id && bird.dataset.seen) { bird.classList.remove("land"); void bird.offsetWidth; bird.classList.add("land"); }
    }
    const want = kindOf(c), svgEl = $("svg.b", bird);
    if (svgEl && (svgEl.classList.contains("peng") ? "peng" : "bird") !== want) svgEl.outerHTML = svgFor(c);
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
    const m = $(".bird").getBoundingClientRect(), w = pickEl.offsetWidth, h = pickEl.offsetHeight;
    const below = m.bottom + h + 16 < innerHeight;
    pickEl.classList.toggle("up", !below);
    pickEl.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - w - 8, m.left - 10)))}px`;
    pickEl.style.top = `${Math.round(below ? m.bottom + 8 : m.top - h - 8)}px`;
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
    document.body.classList.toggle("on-cx", !!m);
    closePick();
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
        <div class="cx-head"><div class="cx-who" role="radiogroup" aria-label="Character">${["bird", "peng"].map((k) => `<button type="button" role="radio" class="who${kindOf(c) === k ? " on" : ""}" data-kind="${k}" aria-checked="${kindOf(c) === k}" aria-label="${k === "peng" ? "Penguin" : "Bird"}" style="${birdVars({ ...c, kind: k, id: c.id })}">${k === "peng" ? PENG : BIRD}</button>`).join("")}</div><input class="cx-name" value="${esc(c.name || "")}" placeholder="${esc(autoName(c))}" aria-label="Name" autocomplete="off" spellcheck="false">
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
    const who = t.closest(".who");
    if (who) { c.kind = who.dataset.kind; saveCtx(); paintCtx(); drawCx(); return; }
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

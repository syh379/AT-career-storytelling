// What several pieces say together: one sentence for a pattern, and the pieces it's drawn from (an id, or the start of
// one). A summary tells the patterns its pieces share instead of going through them one by one. In a real version these
// would be found across pieces as they're added; here they're written by hand.
window.THEMES = [
  // ---- AI at work
  { says: "AI now does the first draft, of specs, code and summaries, so what's left for people is judgment about what to build and why", of: ["v-kofi-fintech", "w-tomas-b2b", "w-rhea-consumer", "v-ravi-ai"] },
  { says: "How much AI gets used depends less on the person than on the rules around them: free to experiment at a consumer app, held back by compliance at a bank, kept away from patient data in healthcare", of: ["w-yusuf-bank", "c-rhea-ines-ai", "w-marguerite-gov", "v-ines-health"] },
  { says: "Teams draw their own lines on what it shouldn't touch, like the art players see or decisions about people who can't opt out", of: ["w-dele-games", "w-marguerite-gov"] },
  { says: "The worry is mostly for people starting out, who may let it skip the thinking they'd learn from", of: ["w-rhea-consumer", "v-arun-ai", "c-ai-interns", "v-ravi-ai"] },
  { says: "For new grads, using it is expected; being able to explain and review what it wrote is what gets the offer", of: ["v-arun-ai", "v-ravi-ai", "c-ai-interns", "w-tomas-b2b"] },
  { says: "The pace is set by the industry more than the role, from shipping daily in fintech to every six weeks through clinical review", of: ["c-two-industries", "v-ines-health", "v-kofi-fintech", "c-rhea-ines-ai"] },
  // ---- after a layoff
  { says: "Most rest first, briefly and on purpose, rather than applying the next morning", of: ["v-sam-laidoff", "c-laidoff", "w-hiro-laidoff"] },
  { says: "What helps is structure: knowing how many months are covered, and days that aren't left empty", of: ["v-renee-laidoff", "v-sam-laidoff", "c-laidoff", "w-hiro-laidoff", "w-lucia-laidoff"] },
  { says: "The first offer after a layoff isn't always the right one", of: ["c-laidoff", "v-sam-laidoff", "w-lucia-laidoff"] },
  // ---- school, majors, timing
  { says: "Timing matters more than talent: a hard course taken too early can feel like a verdict and be easy two years later", of: ["v-sana-metrics", "v-joy-metrics", "v-will-metrics"] },
  { says: "A switch that feels like a wasted year rarely is; the earlier path tends to turn out to be training", of: ["10b4af09", "v-grace-note", "28b2ce40", "d1a24c54", "c18c8891"] },
  { says: "Some choices carry a second question, like whether a major keeps a visa, and that one tends to win", of: ["683dbd91", "0cba165f"] },
  // ---- finding work
  { says: "The jobs that fit often aren't the ones recruiting loudest, and finding them meant stepping away from the career fair", of: ["v-carmen-else", "v-jon-else", "9497c6e4", "dcceb985", "785fe45b", "cfc22383"] },
  { says: "The offer everyone wanted wasn't a plan; asking why the work mattered did more", of: ["v-dev-note", "ffed0fb4", "8a7315f7", "e6e23e3f", "398b6815", "cfc22383"] },
  { says: "Asking costs less than it feels: a cold email, a coffee chat, a request to change course usually gets a yes", of: ["871203b4", "b49ca1e0", "73ed53b5", "d9c753b2"] },
  { says: "Hiring managers look for what happened when things broke and the decisions made, not polish", of: ["dd8ad9a2", "64fe754e", "v-ravi-ai", "w-tomas-b2b", "4470c9b9", "cbd09920"] },
  { says: "The best mentors asked questions instead of giving answers", of: ["e9956caa", "0c0f1d1b", "8a7315f7", "398b6815", "7270daf1"] },
  { says: "Many came into product sideways, from support, consulting or school, by being close to the problem", of: ["c7bfa71e", "4ed07116", "e6e23e3f", "353b4a40"] },
  { says: "Consulting teaches you to make sense of any mess, and people often leave it without knowing what's next", of: ["203854d4", "4d23b784", "cbd09920", "a5a9c132"] },
  { says: "Startups give more scope and less certainty, and the hard parts are the people as much as the work", of: ["v-lin-startup", "c-startup", "ecbf423d", "1eeb2d2e", "a5a9c132", "9db6959f"] },
  { says: "Parents rarely need the details; they need to know you're okay", of: ["b265ee16", "9b21faab", "a5a9c132"] },
  { says: "Picking a lab or a team is picking people more than a topic", of: ["39dc25dd", "e1200edc", "c20deae2", "da4a9fbf"] },
  { says: "Some of the hardest calls were saying no, to a promotion, a customer or an offer, and few regret them", of: ["bfbf9bde", "353b4a40", "9b21faab", "a5a9c132"] },
  // ---- friends and social life
  { says: "Friendships come from showing up to the same thing on a schedule, not from one-off events", of: ["l-friends-after-college", "l-weekends-new-city", "l-run-club", "l-mahjong", "l-book-club", "l-third-places", "l-keeping-friends", "l-friends-climbing", "l-run-club-coffee", "l-run-club-slow", "l-weekends-volunteer", "l-weekends-alone", "l-board-games-cafe", "l-mahjong-grandmother", "l-birding-group"] },
  { says: "Someone has to be the one who plans, and the people who hosted are the ones who ended up with a group", of: ["l-friends-after-college", "l-mahjong", "l-book-club", "l-supper-club", "l-friends-building"] },
  { says: "Going alone is more common than it feels, and most found others there had done the same", of: ["l-singles-event", "l-supper-club", "l-solo-travel", "l-weekends-new-city", "l-speed-dating-alone", "l-singles-awkward"] },
  { says: "Plans that aren't built around a bar or an app worked better", of: ["l-sober-socializing", "l-app-fatigue", "l-run-club", "l-supper-club"] },
  // ---- hobbies and habits
  { says: "Getting better came from repetition and a little teaching, not talent", of: ["v-june-wheel", "v-tom-pots", "c-studio", "l-knitting-start", "l-sourdough", "l-wheel-cylinders", "l-wheel-bowls", "l-pottery-videos", "l-pottery-open-studio", "l-crochet-start", "l-crochet-group", "l-baking-bread", "l-climbing-start", "l-mahjong-learning"] },
  { says: "The real costs hide past the entry price", of: ["l-pottery-studio", "l-home-gym", "l-trading-cards", "l-first-apartment", "l-therapy-cost"] },
  { says: "Screen time dropped when hands were busy or the phone was out of reach", of: ["l-crochet-screen", "l-dumbphone", "l-sleep", "l-knitting-tv", "l-puzzles-phone"] },
  { says: "The hobbies people kept are the ones they do for how they feel, not for output; turning one into income tended to ruin it", of: ["l-birdwatching", "l-sourdough", "l-junk-journal", "l-hobby-not-hustle", "l-journaling", "l-etsy-closed", "l-woodworking-gifts", "l-baking-pressure"] },
  { says: "A habit lasts when it's fixed in place, the same time and the same spot, before any gear", of: ["l-home-gym", "l-journaling", "l-sleep", "l-first-marathon", "l-sleep-schedule"] },
  // ---- health, family, money
  { says: "Therapy often takes trying more than one person; AI can help between sessions but agrees too easily to replace it", of: ["l-therapy-cost", "l-ai-therapist"] },
  { says: "Money plans that worked moved money before it could be spent and said the split out loud", of: ["l-budgeting-twenties", "l-moving-in-money", "l-moving-home", "l-split-by-income", "l-joint-account"] },
  { says: "Caring for family goes better with help asked for early and boundaries said plainly", of: ["l-aging-parents", "l-moving-home", "c18c8891"] },
  // ---- seeded for the questions asked most
  { says: "The first year of therapy costs more than it looks, and the price is often lower than posted for those who ask", of: ["l-therapy-cost", "l-therapy-sliding-scale", "l-therapy-worth-it"] },
  { says: "Big, fast run clubs are mostly running; the small, slow ones that end at coffee are where people meet", of: ["l-run-club", "l-run-club-coffee", "l-run-club-cliquey", "l-run-club-slow"] },
  { says: "A short class shows whether you like it; getting good takes weeks, and practice with others around", of: ["l-pottery-weekend-yes", "l-pottery-weekend-short", "l-pottery-studio", "l-pottery-open-studio", "c-studio"] },
  { says: "The note most send back is that nobody had a plan, and the detour turned out to be the training", of: ["w-note-ana", "w-note-pete", "v-grace-note", "v-dev-note"] },
  { says: "A forward deployed engineer works from the customer's side, writing code for one customer's mess at a time", of: ["w-sasha-fde", "w-bilal-fde", "v-marcus-tuesday"] },
  // ---- seeded for the popular topics
  { says: "The trades start with years of carrying and learning before the pay catches up, and more of the job is talking to customers than expected", of: ["w-electrician-apprentice", "w-electrician-own-shop", "w-electrician-career-change"] },
  { says: "Pharmacy is several jobs: retail is speed and insurance calls, hospitals are rounds with the care team", of: ["w-pharmacist-retail", "w-pharmacist-hospital", "w-pharmacy-tech"] },
  { says: "A group or a teacher got people past the beginner stage faster than going it alone", of: ["l-crochet-group", "l-birding-group", "l-climbing-outside", "l-pottery-open-studio", "l-board-games-cafe"] },
  { says: "After a breakup, filling the empty hours and some distance helped more than staying friends right away", of: ["l-breakup-routine", "l-breakup-no-contact", "l-breakup-therapy"] },
  { says: "When good habits don't fix sleep, it's worth getting checked", of: ["l-sleep-doctor", "l-sleep", "l-sleep-schedule"] },
];

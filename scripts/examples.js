// Fictional example writers and stories. Every person here is invented and labeled "Example" in the app.
module.exports = {
people: {
  priya: { description: "Data scientist, two years in", affiliation: "Healthcare analytics", bio: "Switched from biology to data after a research internship. Writes about learning in public." },
  marcus: { description: "Forward deployed engineer", affiliation: "AI startup", bio: "Spent three years as a backend engineer before moving closer to customers." },
  lena: { description: "Fourth-year PhD student", affiliation: "Human-computer interaction", bio: "Studies how people decide what to learn. Teaches a section of intro programming." },
  omar: { description: "International student, MS in CS", affiliation: "Recently graduated", bio: "Came on an F-1 visa. Writes about the paperwork nobody explains." },
  jess: { description: "Product designer", affiliation: "Fintech", bio: "Left a design agency for an in-house role. Writes about craft and feedback." },
  ravi: { description: "Engineering manager", affiliation: "Large tech company", bio: "Twelve years in, two kids, still figuring out what ambition means now." },
  kim: { description: "Second-year undergrad", affiliation: "Cognitive science", bio: "Has changed majors once and is thinking about it again." },
  tomas: { description: "Founder, first company", affiliation: "Education startup", bio: "Dropped out of a consulting offer to build something with a friend." },
},
stories: [
 { id:"ex-priya-1", by:"priya", moment:"wrong-major", tags:["Career switch","Research"], title:"I spent three years in a lab before admitting I liked the spreadsheets more", dek:"The part of biology I loved turned out not to be biology.", ch:[
  ["The bench",["I went to college sure I would be a biologist. I did the lab hours, the pipetting, the late nights waiting on cultures.","What I actually looked forward to was the end of the week, when I cleaned up the data and made the plots."]],
  ["Saying it out loud",["I told my PI I wanted to take a statistics class instead of a second lab elective. I expected disappointment.","She said the lab needed someone who could do exactly that, and that I should stop apologizing for it."],1],
  ["Now",["I work in healthcare analytics. I still read biology papers, mostly for the methods sections."]]]},
 { id:"ex-priya-2", by:"priya", tags:["Recruiting","Values"], title:"My first job offer came from the company I researched least", dek:"I had a spreadsheet for every application except the one that said yes.", ch:[
  ["The spreadsheet",["I tracked eighty applications: dates, contacts, salary bands. The offer that came first was one I had applied to on a whim at midnight.","I almost turned it down because it didn't fit the plan."],1],
  ["Why I took it",["The team asked me what I wanted to learn, not what I already knew. Nobody else had asked that."]]]},
 { id:"ex-marcus-1", by:"marcus", moment:"job-hunt-why", tags:["Career switch","Product"], title:"What a forward deployed engineer actually does all week", dek:"Less heroics than the job posts suggest, more listening.", ch:[
  ["Monday",["Most weeks start on a call with a customer who is frustrated about something that is technically working as designed.","The job is to find out what they were actually trying to do."],1],
  ["The code",["I still write a lot of code. It is smaller, messier, and closer to the person who will use it the next morning."]],
  ["Who it suits",["If you liked backend work for the puzzles, you might miss them. If you liked it because someone was waiting on the result, you will probably like this."]]]},
 { id:"ex-marcus-2", by:"marcus", tags:["Recruiting","Mentors"], title:"I applied to forty backend roles before a mentor asked what I liked about the work", dek:"The answer wasn't backend.", ch:[
  ["Forty applications",["I had a template cover letter and a calendar full of first-round interviews. Every one felt the same.","A former manager asked me to describe the best day I'd had at work. It was a day I spent on site with a customer."],1],
  ["What changed",["I stopped applying to titles and started applying to problems. It took longer. It was the first search that didn't feel like a lottery."]]]},
 { id:"ex-lena-1", by:"lena", moment:"job-hunt-why", tags:["PhD","Research","Values"], title:"Choosing a PhD while everyone around me chose offers", dek:"I kept a list of reasons. Most of them were bad. One wasn't.", ch:[
  ["The list",["Senior year I wrote down why I wanted a PhD. Prestige. Avoiding the job search. Delaying a decision.","Near the bottom: I keep coming back to the same question and nobody is paid to answer it."],1],
  ["Five years in",["I'm still working on that question. Some weeks the doubt is loud. It helps that the reason was mine."]]]},
 { id:"ex-lena-2", by:"lena", tags:["PhD","Mentors"], title:"The advisor meeting where I asked to change topics", dek:"I rehearsed it for a month. It took ten minutes.", ch:[
  ["Rehearsal",["I thought changing topics in year two would look like failure. I wrote three versions of the email and sent none."]],
  ["Ten minutes",["My advisor listened, asked what I'd read lately, and said the new topic sounded like the old one, just honest about what I cared about."],1]]},
 { id:"ex-omar-1", by:"omar", moment:"wrong-major", tags:["Recruiting","Family"], title:"Picking a major when your visa depends on it", dek:"Every choice had a second question attached: will this let me stay?", ch:[
  ["Two questions",["My classmates asked: do I like this? I also had to ask: does this keep my options open for work authorization?","For two years the second question won every time."],1],
  ["What I'd tell myself",["Learn the rules early, from the international office, not from group chats. Then make room for the first question too."]]]},
 { id:"ex-omar-2", by:"omar", tags:["Recruiting","Values"], title:"The paperwork nobody explains before your first internship", dek:"I nearly lost an offer over a form I didn't know existed.", ch:[
  ["The form",["My offer letter arrived in March. The authorization I needed took weeks to process, and nobody on the team knew that.","I learned to ask the international office before I said yes to any start date."],1]]},
 { id:"ex-jess-1", by:"jess", tags:["Product","Career switch"], title:"Leaving an agency for one product I could live with", dek:"I traded variety for depth and missed the variety for exactly one month.", ch:[
  ["Variety",["At the agency I designed for a bank on Monday and a festival on Friday. It was exciting and I never saw anything ship."]],
  ["Depth",["In-house, I've redesigned the same payment flow three times. Each version is better because I watched people use the last one."],1]]},
 { id:"ex-ravi-1", by:"ravi", moment:"job-hunt-why", tags:["Family","Values","Mentors"], title:"Turning down a promotion the year my daughter was born", dek:"The hardest no of my career, and the one I'm least sorry about.", ch:[
  ["The offer",["A director role opened the month my daughter was due. My manager said it might not come around again."]],
  ["The no",["I said no because I already knew what I'd be missing, and I couldn't name what I'd gain beyond the title."],1],
  ["Three years later",["Another role came around. I took that one. I don't think the timing was luck, but I don't think it was a reward either."]]]},
 { id:"ex-ravi-2", by:"ravi", tags:["Mentors","Values"], title:"What I look for when I read a new grad's resume now", dek:"Not the projects. What they did when the project went sideways.", ch:[
  ["The question",["I skip to the projects and ask one thing in the interview: tell me about the week it stopped working.","The good answers are specific and slightly embarrassing."],1]]},
 { id:"ex-kim-1", by:"kim", moment:"wrong-major", tags:["Career switch","Values"], title:"Changing my major felt like admitting a year was wasted", dek:"It wasn't. I just couldn't see that from inside it.", ch:[
  ["The wasted year",["I switched from pre-med to cognitive science after my second semester. I told people it was strategic. It was mostly relief."],1],
  ["What carried over",["The chemistry didn't. The habit of studying hard things on a schedule did."]]]},
 { id:"ex-tomas-1", by:"tomas", moment:"job-hunt-why", tags:["Entrepreneurship","Consulting"], title:"I turned down a consulting offer to build something with a friend", dek:"My parents asked one question. I'm still answering it.", ch:[
  ["The offer",["The consulting offer was the safe, impressive choice, and everyone in my program wanted it."]],
  ["The question",["My mother asked what I would do if the company failed in a year. I said I'd know a lot more about why I wanted to build things."],1],
  ["A year in",["We haven't failed yet. I know a lot more. Both things are true and neither makes the decision obviously right."]]]},
 { id:"ex-tomas-2", by:"tomas", tags:["Entrepreneurship","Mentors"], title:"Starting a company with your best friend, honestly", dek:"We wrote down how we'd split up before we wrote any code.", ch:[
  ["The document",["Before we started, we wrote one page: who decides what, and what happens if one of us wants out."],1],
  ["Why it mattered",["We've used it twice. Both times it turned an argument into a conversation."]]]},
],
comments: [
 ["ex-marcus-1","kim","This is the first description of the role that made sense to me."],
 ["ex-marcus-1","omar","Did you need a different visa type when you switched roles? Asking for everyone in my program."],
 ["ex-lena-1","priya","The last item on your list is the only one that ever kept me going too."],
 ["ex-lena-1","kim","Saving this for when I have to decide."],
 ["ex-omar-1","kim","I didn't know other people had a second question like this."],
 ["ex-omar-1","lena","Same rule worked for me: international office first, group chat second."],
 ["ex-ravi-1","tomas","I needed to read this this week."],
 ["ex-kim-1","priya","It wasn't wasted. Mine wasn't either."],
 ["ex-tomas-1","ravi","Your mother's question is a good one to ask about any job."],
 ["ex-priya-1","jess","Stop apologizing for it. Writing that on a sticky note."],
 ["ex-jess-1","marcus","Watching people use the last version is the whole job."],
 ["ex-priya-2","omar","How did you decide it was the right team? I'm in this exact spot."],
 ["fall","lena","There was no breather for me either. A walk between interviews helped more than prep did."],
 ["fall","tomas","This is why I left the room, too."],
],
replies: [
 ["ex-marcus-1",1,"marcus","Mine didn't change, but check with your school's office before you switch. Rules differ by case."],
 ["ex-priya-2",0,"priya","I asked who I'd learn from in the first six months. The answer told me more than the job description."],
]
};

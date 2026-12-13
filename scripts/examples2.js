// Second batch of fictional example writers and stories. Every person here is invented and labeled "Example" in the app.
// Merged into supabase/seed_examples.sql by scripts/gen-examples.js.
module.exports = {
people: {
  nadia: { description: "Consultant turned operations lead", affiliation: "Logistics startup", bio: "Four years at a strategy firm, now runs operations for a 60-person company." },
  ben: { description: "Postdoc weighing industry", affiliation: "Computational biology", bio: "Two years into a postdoc and keeping a list of reasons on both sides." },
  aisha: { description: "First-generation college student, junior", affiliation: "Business and statistics", bio: "First in her family to go to college. Works part time at the campus library." },
  grace: { description: "Nurse turned UX researcher", affiliation: "Health tech", bio: "Spent six years on a cardiac floor before learning research methods at night." },
  diego: { description: "Product manager, three years in", affiliation: "B2B software", bio: "Came to product from customer support. Still answers support tickets on Fridays." },
  hana: { description: "Back at work after caregiving", affiliation: "Software engineer", bio: "Took three years off to care for a parent, then returned to engineering." },
  leo: { description: "First sales hire at a startup", affiliation: "Developer tools", bio: "Studied philosophy, sold textbooks in college, now sells to engineers." },
  mei: { description: "Staff engineer and campus mentor", affiliation: "Cloud infrastructure", bio: "Mentors students through a campus program. Fifteen years in infrastructure." },
},
stories: [
 { id:"ex-nadia-1", by:"nadia", moment:"leave-safe-path", tags:["Consulting","Career switch"], title:"Leaving consulting without a plan for what came next", dek:"I could make a great slide about any company except my own life.", ch:[
  ["The good years",["Consulting gave me exactly what I asked for: four industries in four years, smart people, and a reason to learn something new every month.","By the fourth year I noticed I was always handing the work off right when it got interesting."]],
  ["The question",["A client asked what I would do if I had to run the thing we were recommending. I didn't have an answer, and that bothered me for weeks.","I realized I wanted to stay for the part after the recommendation, when it actually has to work."],1],
  ["Now",["I run operations at a logistics company. The problems are less elegant and much more real. I am happier than I expected to be."]]]},
 { id:"ex-nadia-2", by:"nadia", tags:["Consulting","Recruiting"], title:"What the consulting case interview was really testing", dek:"It wasn't the math.", ch:[
  ["Practice",["I did forty practice cases. I could do market sizing in my sleep.","The interview I passed was the one where I said, halfway through, that I thought my first framework was wrong and started over."],1],
  ["What I tell people now",["Practice enough that you're calm. Then pay attention to the person across the table. They are deciding whether they want to sit next to you at 11pm."]]]},
 { id:"ex-ben-1", by:"ben", moment:"stay-or-go-phd", tags:["PhD","Research"], title:"The spreadsheet I made to decide whether to leave academia", dek:"Two columns, eighteen months, and one row that mattered.", ch:[
  ["The columns",["Stay: the freedom to pick my questions, teaching, the people in my field. Go: salary, location, not applying for grants forever.","I updated it every month for a year and a half. Neither column ever won by much."]],
  ["The row",["Then I added a row I'd been avoiding: what do I want a normal Tuesday to look like in five years?","Every honest answer I wrote for that row was in the second column."],1],
  ["Where I am",["I start at a biotech company in the spring. I'll keep reviewing papers. I already miss teaching."]]]},
 { id:"ex-ben-2", by:"ben", tags:["PhD","Mentors"], title:"My advisor's best advice was a question", dek:"She never told me what to do. She asked what I was avoiding.", ch:[
  ["Stuck",["In my third year I spent four months on an analysis that kept almost working.","My advisor asked what experiment I was avoiding by polishing this one. It was the one that might prove my hypothesis wrong."],1],
  ["What changed",["I ran it the next week. It was wrong. My thesis got better because of it."]]]},
 { id:"ex-aisha-1", by:"aisha", moment:"family-expectations", tags:["Family","Recruiting"], title:"Explaining an internship to parents who wanted me to be a doctor", dek:"They didn't need the details. They needed to know I was safe.", ch:[
  ["The call",["When I got an internship at an analytics firm, I called home excited. My mom asked if it was too late to switch to pre-med.","I got defensive, and the call ended badly."]],
  ["The second call",["The next week I tried again. I didn't explain the job. I told them who I would work with, what I'd be paid, and that I would have health insurance.","My dad said, 'So it's stable.' That was the whole conversation he needed to have."],1],
  ["What I learned",["Their question was never really about medicine. It was about whether the path I picked would hold me up."]]]},
 { id:"ex-aisha-2", by:"aisha", tags:["Recruiting","Values"], title:"Recruiting when nobody in your family has done it before", dek:"The unwritten rules, written down.", ch:[
  ["What I didn't know",["I didn't know you could ask for a coffee chat. I didn't know that 'superday' was a word. I didn't know that a thank-you email was expected.","A friend's older sister sat with me for an hour and explained all of it. That hour was worth more than any workshop I attended."],1],
  ["What I do now",["I hold the same hour for first-years every fall, in the library where I work. Someone usually brings snacks."]]]},
 { id:"ex-grace-1", by:"grace", moment:"leave-safe-path", tags:["Career switch","Values"], title:"Six years as a nurse taught me how to do user research", dek:"I was interviewing people under stress long before I knew the job title.", ch:[
  ["The floor",["On a cardiac floor, you learn fast that what patients say they need and what they need are often different things.","You learn to ask the second question, and then to be quiet."],1],
  ["The switch",["I took a night class in research methods, then did three free studies for a health startup. The third one turned into a job offer."]],
  ["What I miss",["The team. Nobody has your back like a night shift does."]]]},
 { id:"ex-grace-2", by:"grace", tags:["Career switch","Mentors"], title:"The portfolio that got me hired had no screenshots", dek:"I showed decisions, not deliverables.", ch:[
  ["The advice I ignored",["Everyone told me to make my portfolio look like a designer's. I tried and it looked like a costume.","So I wrote three short stories instead: what we believed, what we heard, what we changed."],1],
  ["Why it worked",["The hiring manager said she could tell I had been in rooms where the stakes were real. That was the nursing, not the portfolio."]]]},
 { id:"ex-diego-1", by:"diego", moment:"job-hunt-why", tags:["Product","Career switch"], title:"From support tickets to product manager", dek:"Five hundred tickets were the best product training I had.", ch:[
  ["The queue",["For two years I answered support tickets. I started a doc of the same ten problems people kept hitting.","I shared it with an engineer, then a PM, then a director. Six months later I was asked to help fix them."],1],
  ["The title",["The title came after the work. I don't think it would have come the other way around."]]]},
 { id:"ex-diego-2", by:"diego", tags:["Product","Values"], title:"Saying no to a feature our biggest customer wanted", dek:"It cost us a quarter and saved us a year.", ch:[
  ["The request",["Our largest customer asked for a custom workflow. It would have taken the whole team three months.","I said no, and offered a smaller version that would help everyone. I was sure I'd be overruled."],1],
  ["What happened",["They grumbled, then used the smaller version. Two other customers adopted it the same month."]]]},
 { id:"ex-hana-1", by:"hana", moment:"family-expectations", tags:["Family","Values"], title:"Coming back to engineering after three years caring for my dad", dek:"I was afraid the gap would be the first thing anyone saw.", ch:[
  ["The gap",["When my dad got sick, I left my job. I thought it would be a few months. It was three years.","When I started applying again, I rewrote the line on my resume nine times."]],
  ["The interview",["In one interview, I stopped apologizing and just said it: I took care of my father, and I'm ready to work.","The interviewer said her mother had been sick the year before. We talked for five minutes about that, then about distributed systems."],1],
  ["Now",["I've been back for a year. I'm slower at some things and much better at others, like prioritizing."]]]},
 { id:"ex-leo-1", by:"leo", moment:"leave-safe-path", tags:["Entrepreneurship","Career switch"], title:"A philosophy major's path into startup sales", dek:"Selling is mostly asking good questions and believing the answers.", ch:[
  ["Textbooks",["In college I sold used textbooks out of my dorm. It taught me that people buy when you've understood their problem better than they described it."]],
  ["The first job",["I joined a developer tools startup as employee nine. The engineers were skeptical that a philosophy major could sell to engineers.","I learned the product by breaking it, and I told prospects exactly where it was weak. They trusted the rest of what I said."],1],
  ["The risk",["The company might not make it. I'd still make the same choice; I've learned more in a year than in four of school."]]]},
 { id:"ex-mei-1", by:"mei", moment:"first-mentor", tags:["Mentors","Values"], title:"What I've learned from eight years of mentoring students", dek:"Most of them don't need answers. They need permission.", ch:[
  ["The pattern",["Students come to me asking which offer to take, which class to drop, whether to do a PhD.","Usually they already know. They want someone who has been there to tell them it's allowed."],1],
  ["What I say",["I ask what they'd choose if nobody would ever find out. Then we talk about why they aren't choosing it."]],
  ["What it gives me",["Every year someone reminds me why I picked this work. That is worth the Thursday evenings."]]]},
 { id:"ex-mei-2", by:"mei", moment:"first-mentor", tags:["Mentors","Recruiting"], title:"The engineer who read my terrible resume line by line", dek:"Fifteen years later I still do it the way she did.", ch:[
  ["The resume",["My first resume said I was 'passionate about technology' four times. An engineer I met at a career fair offered to look at it.","She read every line out loud and asked, 'What did you actually do?' after each one. It took an hour."],1],
  ["The habit",["I do the same thing for every student who asks. It's uncomfortable and it works."]]]},
 { id:"ex-kim-2", by:"kim", moment:"first-mentor", tags:["Mentors","Research"], title:"I emailed a professor I'd never met, and she wrote back", dek:"The worst outcome was silence. I got a research position.", ch:[
  ["The email",["I read a paper for class and had a question the paper didn't answer. I wrote the author, a professor two buildings away, three sentences long.","She replied the same afternoon and asked if I wanted to come to her lab meeting."],1],
  ["What I tell friends",["Keep it short, ask a real question, and don't apologize for writing."]]]},
],
comments: [
 ["ex-nadia-1","grace","Staying for the part after the recommendation. Yes."],
 ["ex-nadia-1","diego","How did you explain the move in interviews? Did operations roles take consulting seriously?"],
 ["ex-ben-1","lena","I made this spreadsheet too. I never added the Tuesday row. I might now."],
 ["ex-ben-1","kim","This is the most useful question I've read about grad school."],
 ["ex-aisha-1","omar","My parents asked about health insurance first, too."],
 ["ex-aisha-1","hana","Whether the path will hold you up. That is exactly what my dad worried about."],
 ["ex-aisha-2","kim","Coming to your hour this fall."],
 ["ex-grace-1","jess","Ask the second question, then be quiet. Best research advice I've seen."],
 ["ex-diego-1","marcus","Same here. Support taught me more about our product than onboarding did."],
 ["ex-hana-1","ravi","Thank you for writing this. I've hired two people back from caregiving gaps; both were great."],
 ["ex-hana-1","priya","Saving this for my sister."],
 ["ex-leo-1","tomas","Telling customers where the product is weak is underrated."],
 ["ex-mei-1","aisha","Permission. That is what that hour in the library felt like."],
 ["ex-mei-2","ben","What did you actually do? I'm going to ask myself this on every line."],
 ["ex-kim-2","lena","As a PhD student who reads these emails: please send them. We love them."],
 ["ex-diego-2","nadia","The smaller version for everyone is almost always the right call."],
],
replies: [
 ["ex-nadia-1",1,"nadia","I talked about the projects where I stayed on to implement. They cared about that much more than the firm's name."],
 ["ex-ben-1",0,"ben","Do it. It's an uncomfortable row, but it's the one that decided it for me."],
 ["ex-hana-1",0,"hana","That means a lot. Hiring managers like you are the reason I applied again."],
],
};

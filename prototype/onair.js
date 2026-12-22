// What On air offers to answer. All made up, like the rest of the seed.
//   ASKED: voicemails people left, newest first: who, where they're coming from, a subject (what it's kept under), the question
//     they're asking, and what they said
//     (read: already heard; reply: what was sent back)
//   (ABOUT and ALSO, below: the story each follows, and who else is asking the same)
//   TRENDING: conversations many people are in this week, most first: a short name, its place last week (0: new), the question, how many are asking
//     it, and the conversation: [who, who they are (the first time they speak), what they said]
window.ONAIR = {
  // TOPIC: what the two written stories in data.js are filed under (Explore's topics)
  topic: { "4ed07116-f9aa-4ed1-a4f4-733bb2495316": "Tech Careers", "4470c9b9-52de-4a75-9363-64d814a85fe6": "Job Search" },
  // MINE: placeholder recordings on the profile, beside the two written stories in data.js
  mine: [
    { id: "o-bowl", topic: "Creative Careers", title: "The bowl I kept", at: "2026-12-12T18:00:00Z", text: "I go to an open studio on Saturday mornings, and most of what I make goes back in the bucket. One bowl didn't. It leans to the left, and the glaze ran on one side. I kept it because I remember exactly what I was thinking when I pulled the wall, which was nothing. At work I'm always three meetings ahead of myself. That bowl is the only thing I own that I made while paying attention. I eat cereal out of it." },
    { id: "o-handles", topic: "Creative Careers", title: "Forty handles that fell off", at: "2026-12-06T17:00:00Z", text: "Nobody tells you the handle is the hard part. I made about forty that fell off. Some cracked while they dried, and some came off in my hand. A woman at the next wheel finally said the cup was too dry before I ever touched it. I'd been fixing the wrong step for two months. I think about that a lot in product. The thing that breaks is usually downstream of the thing that's wrong." },
    { id: "o-quiet", topic: "Tech Careers", title: "The quietest person in the room", at: "2026-11-21T19:00:00Z", text: "Early on, I thought a product manager was the person with the answer. In one review I talked for twenty minutes, and an engineer waited until the end to say the feature already existed. She'd known the whole time. She said I hadn't asked. So now I ask the quietest person first. It's a little awkward, and it has saved me more weeks than any roadmap." },
  ],
  asked: [
    { who: "Priya", from: "New lab tech, Tulsa", ago: "4 min", subject: "Starting on Monday", ask: "What did you get wrong in your first week?",
      said: "Hi. So I start my first real job on Monday, it's in a hospital lab. I've read the handbook twice and I still feel like I'm going to break something. I guess I want to know what you got wrong in your first week. Not the big stuff. Just the things nobody warns you about." },
    { who: "Mateo", from: "Accountant, learning to cook", ago: "26 min", subject: "Telling my parents", ask: "How did you tell people who were counting on you?",
      said: "Hey, it's Mateo. I've been an accountant for six years, and in January I'm starting culinary school. I haven't told my parents. They paid for the accounting degree, so. If you ever changed direction on people who were counting on you, how did you say it?" },
    { who: "Hana", from: "Product designer, Seattle", ago: "1 hr", subject: "Half my team is gone", ask: "How long did it take you to care again?",
      said: "My team went from twelve people to six on Tuesday. I kept my job, and everyone keeps telling me I'm lucky. I don't feel lucky, I feel strange. I'm sitting next to empty desks doing two people's work. How long did it take you to care again? Or did you leave?" },
    { who: "Theo", from: "Two offers, one weekend", ago: "3 hr", subject: "Taking the lower offer", ask: "Did you ever take the lower offer?",
      said: "Quick one. I have two offers. One pays eighteen thousand more, and I didn't like anyone I met. The other one, I'd work for somebody I really want to learn from. I have to answer by Monday. Did you ever take less money, and do you still think it was right?" },
    { who: "Amara", from: "Junior developer, four months in", ago: "5 hr", subject: "Bad at this, or just new?", ask: "How did you know it was just being new?",
      said: "I'm four months in and I still ask for help every day. Other people who started with me seem fine. My manager says I'm doing okay, but she says that to everyone. How did you tell the difference between being new and being in the wrong job?" },
    { who: "Luis", from: "34, driving for a warehouse", ago: "Yesterday", subject: "Starting a trade at 34", ask: "What did your first two years in a trade look like?",
      said: "I'm thirty-four, I've got two kids, and I'm looking at an electrical apprenticeship. The first-year pay is less than I make now. My wife says go for it. I'd like to hear from somebody who started late. What did the first two years look like at home?" },
    { who: "Bea", from: "Graduated in May", ago: "Yesterday", subject: "Nobody writes back", ask: "What did you do on the days nobody wrote back?",
      said: "Hi, this is Bea. I've sent a hundred and forty applications. I've had two calls. I don't really need tips, I've read all the tips. I just want to know what you did with the days. Like, an actual Wednesday, when there's nothing in your inbox." },
    { who: "Omar", from: "First office job", ago: "2 days", subject: "Asking without looking lost", ask: "How do you ask for help without looking lost?",
      said: "I worked in kitchens for ten years. If you didn't know something there, you just yelled. Now I'm in an office and everyone's typing, and I don't know who to ask or how. What do you actually say?" },
    { who: "Nell", from: "Just made manager", ago: "2 days", subject: "Something a manager did", ask: "What small thing did a good manager do for you?",
      said: "I start managing five people next month. I've had mostly bad managers, so I know what not to do. Can you tell me one small thing a good one did, that you still remember? Small is better. I want to steal it." },
    { who: "Ivy", from: "Paralegal, thinking about law school", ago: "4 days", subject: "Is the degree worth it?", ask: "What finally decided law school for you?", read: true,
      said: "I've been a paralegal for three years, and everyone at my firm says go to law school. It's a lot of money. I'd love to hear from somebody who thought about it for a long time. What finally decided it for you?" },
    { who: "Sol", from: "Barista and illustrator", ago: "5 days", subject: "Charging for my work", ask: "How did you come up with your first price?", read: true,
      said: "A cafe asked me to paint their window, and they want a price. I've never charged for anything. I nearly said free. How did you come up with your first number?",
      reply: { ago: "4 days", text: "I doubled what I was scared to say, and they said yes right away. That told me I was still too low." } },
    { who: "Dana", from: "Back at work after two years", ago: "Last week", subject: "The gap on my resume", ask: "What did you say about the gap on your resume?", read: true,
      said: "I took two years off to look after my dad. I'm interviewing again, and I freeze every time they ask about it. What did you say about yours?",
      reply: { ago: "Last week", text: "One sentence, then straight to the work. I was caring for family, and I'm ready to be back. Nobody ever asked a second question." } },
    { who: "Kit", from: "Second-year student", ago: "Last week", subject: "Changing majors late", ask: "Did you change majors late, and what did it cost?", read: true,
      said: "I'm two years into biology and I think I want to do something with maps. Is that a thing? Did you switch late, and did it cost you anything?" },
  ],
  trending: [
    { name: "AI at work", was: 1, q: "What part of your job has AI actually changed?", n: 212, says: [
      ["Jonah", "Backend engineer", "I write less code and read a lot more of it. Nobody told me reading was the harder skill."],
      ["Mei", "Paralegal", "Same, but with contracts. I used to be proud of my first drafts. Now I find what's wrong with someone else's."],
      ["Jonah", "", "How do you catch the bad ones? Mine look right until they aren't."],
      ["Mei", "", "I read the part I know best first. If it's wrong there, I stop trusting the rest."],
      ["Curtis", "Runs a print shop", "I'm borrowing that. For me it's only the emails so far. The press still jams the way it did in 2009."]] },
    { name: "First jobs", was: 4, q: "How did you get your first job when nobody was hiring?", n: 187, says: [
      ["Farah", "Data analyst", "I asked the woman who'd rejected me what I was missing. She told me, and four months later she called back."],
      ["Dev", "Line cook, then manager", "You wrote back to a rejection? I'd have hidden for a week."],
      ["Farah", "", "I did hide for a week. Then I sent two lines. What was I missing, and would you look again if I fixed it."],
      ["Dev", "", "Mine was timing. I showed up at two in the afternoon, when the kitchen was quiet, and asked to wash dishes."],
      ["Lena", "Junior architect", "I took a contract nobody wanted, three months long. It turned into two years."]] },
    { name: "Degrees", was: 2, q: "Would you pick the same degree again?", n: 164, says: [
      ["Marcus", "History, now in insurance", "Yes, and I've never used it. It taught me to read forty pages and say what mattered in one."],
      ["Yuki", "Computer science, now teaching", "That sounds like using it. I wouldn't pick mine again. I chose it because I was scared."],
      ["Marcus", "", "Scared of what?"],
      ["Yuki", "", "Of picking the thing I kept reading about at midnight, and being bad at it."],
      ["Rosa", "Nursing", "I'd do the same degree at a cheaper school. Nobody has asked where I went since my first interview."]] },
    { name: "Day to day", was: 5, q: "What does an ordinary Tuesday look like in your job?", n: 141, says: [
      ["Ben", "Product manager", "Six meetings, and one hour where I do the thing people think I do all day."],
      ["Ines", "Electrician", "I'm up at five. Two houses, one of them always a surprise. Home before the traffic."],
      ["Ben", "", "Do you ever get to finish something in a day?"],
      ["Ines", "", "Every day. The lights come on or they don't. I think I'd go mad without that."],
      ["Tomas", "Lab researcher", "I move very small amounts of liquid, wait, and find out on Thursday that I was wrong."]] },
    { name: "Leaving", was: 3, q: "When did you know it was time to leave?", n: 126, says: [
      ["Grace", "Left consulting", "When I got the promotion and the first thing I felt was tired."],
      ["Andre", "Taught for nine years", "I'd stopped being curious about the kids. They deserved somebody who was."],
      ["Grace", "", "Did you have something lined up?"],
      ["Andre", "", "No. I had four months of rent and a friend who needed help painting houses. That was enough to think."],
      ["Wren", "Designer", "I kept a note on my phone called reasons to stay. It was one line for a year."]] },
    { name: "Laid off", was: 9, q: "What did you do in the first month after being laid off?", n: 118, says: [
      ["Sam", "Software engineer", "I applied to ninety jobs in ten days and heard from none."],
      ["Pilar", "Recruiter", "I did nothing for a week, on purpose. Then two coffees a day with people I actually liked."],
      ["Sam", "", "I wish I'd done that. The job I got came from an old teammate, not from the ninety."],
      ["Noor", "Marketing lead", "The hard part was telling people. I waited three weeks, and it's the only thing that worked."],
      ["Pilar", "", "Tell five people on the first day. Not a post. Five messages."]] },
    { name: "Pay", was: 6, q: "How much did you ask for, and what did you get?", n: 97, says: [
      ["Eli", "Account manager", "I asked for eight thousand more and got five. They said yes so fast that I knew I'd asked low."],
      ["Colin", "First job", "I didn't ask at all. The person next to me did. Same job, six thousand apart."],
      ["Eli", "", "How did you find out?"],
      ["Colin", "", "They told me at lunch. Now I tell everybody what I make."],
      ["Tasha", "Nurse practitioner", "When they won't move on pay, ask for time. I've had Fridays off for three years."]] },
    { name: "Myths", was: 8, q: "What do people get wrong about your field?", n: 83, says: [
      ["Hugo", "Accountant", "That it's math. It's mostly getting people to send you things."],
      ["Dale", "Welder", "People think it's what you do if school didn't work out. I use more geometry than my brother, and he's an engineer."],
      ["Hugo", "", "Does that bother you?"],
      ["Dale", "", "It did at twenty. Now I just show them the drawings."],
      ["Sunita", "Social worker", "They think I have a big heart. I have a big calendar and good boundaries."]] },
    { name: "Big breaks", was: 0, q: "Who gave you a chance, and why?", n: 71, says: [
      ["Amina", "Film editor", "An editor who saw me fix a chair in the waiting room. She said that was the job."],
      ["Joel", "Sales", "My old coach. He'd seen me lose a lot and turn up the next day."],
      ["Amina", "", "So neither of us got picked for the thing on our resume."],
      ["Kira", "Chemist", "Me neither. A professor read the paper I'd failed. She liked the mistake."]] },
    { name: "Remote work", was: 7, q: "What's harder about working from home than people admit?", n: 58, says: [
      ["Owen", "Support engineer", "Nobody sees you have a bad day, so you have it by yourself."],
      ["Bianca", "Copywriter", "For me it's stopping. The office used to close. My kitchen doesn't."],
      ["Owen", "", "I walk around the block at six and call it going home. It works better than it should."],
      ["Raj", "New grad", "I've worked here a year and I couldn't tell you how tall anyone is."]] },
  ],
  // TOPICS: for each topic, questions for someone who's been there (the ones in Explore are for someone looking)
  topics: {
    "Job Search": ["What finally got you a yes?", "Which rejection still bothers you?", "What did you stop doing that made the search easier?", "What did an interviewer ask that you never saw coming?", "How long did it really take, and what kept you going?"],
    "Early Career": ["What did your first job teach you that school didn't?", "What mistake did you make early, and who caught it?", "When did you stop feeling new?", "What did you pretend to understand?", "What would you tell yourself on day one?"],
    "Tech Careers": ["What did you do last week, really?", "What part of your work has AI taken over, and what's left?", "How did you get in, and would that still work today?", "What do you know now about big companies that you didn't before?", "What made you stay, or go?"],
    "Engineering Careers": ["What have you built that you still think about?", "When did something you designed fail?", "What did you have to learn on site that nobody taught you?", "How much of the degree do you use?", "What would you check before taking an engineering job?"],
    "Business Careers": ["What does your job actually come down to?", "What was the hardest number you ever had to explain?", "When did the hours stop being worth it?", "What did you learn from a client who was unhappy?", "How did you get in without knowing anyone?"],
    "Healthcare Careers": ["Which patient changed how you work?", "What does a hard shift look like for you?", "What did training not prepare you for?", "When did you think about leaving?", "What keeps you in it?"],
    "Skilled Trades": ["How did you find your apprenticeship?", "What was your first real job on your own?", "What does the work do to your body?", "What do people get wrong about the pay?", "What are you proud of that's still standing?"],
    "Science Careers": ["What did you spend years on that didn't work?", "What does a day in your lab look like?", "How did you decide between academia and industry?", "Who taught you how to do research?", "What happened when the funding ran out?"],
    "Climate Careers": ["How did you move into climate work?", "What does your job change, in practice?", "What made you hopeful this year?", "What surprised you about who gets hired?", "How do you handle the slow parts?"],
    "Law Careers": ["What made you sure about law, or not?", "What does your day look like away from court?", "What did your first year cost you?", "What case stayed with you?", "What would you have done instead?"],
    "Public Service Careers": ["What did you get done that people never noticed?", "What did you give up in pay, and was it worth it?", "What slowed you down most?", "How did you get your first public job?", "What changed when the budget did?"],
    "Creative Careers": ["When did someone first pay you for it?", "What do you do for money, and what do you do for yourself?", "What did you make that nobody saw?", "How has AI changed what you're asked to make?", "When did you call yourself an artist out loud?"],
    "Media Careers": ["What story are you glad you chased?", "How did you get your first byline or credit?", "What happened when your newsroom or studio shrank?", "What do you do now that wasn't a job when you started?", "What did you turn down?"],
    "Hospitality Careers": ["What was your worst shift?", "What did working for tips teach you?", "Who trained you, and how?", "What do guests never see?", "Where did it lead you?"],
    "Fitness Careers": ["How did you get your first client?", "What do you earn from, really?", "Who did you help that you still remember?", "What happened when you got injured?", "When did it become a job?"],
    "Entrepreneurship": ["What did your first customer say?", "When did you nearly run out of money?", "What idea did you let go of?", "What did you tell your family?", "What would you never do again?"],
    "Personal Brand": ["What did posting online lead to?", "What did you share that you regret?", "Who found you because of something you put out?", "How do you talk about yourself without cringing?", "When did you stop posting, and why?"],
    "Skill Building": ["What did you teach yourself that paid off?", "What did you quit learning, and why?", "How did you practise when you were bad at it?", "What skill do you use every day that nobody lists?", "What did a class never teach you?"],
    "Higher Education": ["Would you pick the same school again?", "What did the degree get you?", "How did you pay for it, and what does that feel like now?", "What did you find hardest as a student?", "Which class or person changed your plans?"],
    "Leadership": ["What was your first month as a manager like?", "What feedback changed how you lead?", "When did you have to let someone go?", "Who led you well, and what did they do?", "What decision did you get wrong?"],
    "Workplace Life": ["What did you do about a coworker you couldn't stand?", "When did you speak up, and what happened?", "What's normal at your work that shouldn't be?", "Who at work became a real friend?", "How did you say no to your boss?"],
    "Wellbeing": ["When did you know you were burned out?", "What helped when work got too heavy?", "What did you tell your manager, and what did you keep quiet?", "What do you do now to switch off?", "What did time off change?"],
    "Identity at Work": ["When were you the only one in the room?", "What part of yourself did you leave at the door?", "Who made space for you?", "What unwritten rule did you learn the hard way?", "What's different for the people coming after you?"],
    "Working Abroad": ["What did you miss that you didn't expect to?", "What happened with your visa?", "What did you misread about how people work there?", "How did you make friends?", "What made you stay, or come home?"],
    "Personal Finance": ["What did you do with your first real paycheck?", "What money mistake taught you the most?", "How did you pay off your debt?", "What do you and your friends never say about money?", "When did you finally feel okay about money?"],
    "Career Direction": ["When did you change your mind about what you wanted?", "What were you sure about at 20 that you aren't now?", "What did you try that turned out not to be for you?", "Who helped you decide?", "How did you know this was it?"],
  },
};

// ABOUT: the story a question follows up (by its subject), when it came from one
window.ONAIR.about = {
  "Starting on Monday": "4ed07116-f9aa-4ed1-a4f4-733bb2495316",
  "Bad at this, or just new?": "o-quiet",
  "Asking without looking lost": "o-quiet",
  "Nobody writes back": "4470c9b9-52de-4a75-9363-64d814a85fe6",
  "Charging for my work": "o-bowl",
};
// ALSO: everyone else asking the same thing, or close to it, kept with the first who asked: a few to hear, and how many more
window.ONAIR.also = {
  "Starting on Monday": { more: 21, people: [
    { who: "Jae", from: "Starting at a startup", ago: "1 hr", said: "I start at a startup on Monday and I've never had a real job. What did you get wrong early that I could skip?" },
    { who: "Rosa", from: "Nurse, new floor", ago: "Yesterday", said: "First week on a new floor, and I keep worrying I'll be the one who slows everyone down. What did you mess up early on, and did anyone notice?" }] },
  "Bad at this, or just new?": { more: 38, people: [
    { who: "Kofi", from: "Analyst, six months in", ago: "2 hr", said: "Six months in and I still feel behind everyone. How did you know if it was just being new, or the wrong job?" },
    { who: "Lin", from: "New grad engineer", ago: "Yesterday", said: "Everyone says the first year is hard. How hard is normal? When did it start to feel like you knew what you were doing?" },
    { who: "Sam", from: "First job in marketing", ago: "2 days", said: "Is it normal to feel like you're faking it for the whole first year?" }] },
  "Nobody writes back": { more: 6, people: [
    { who: "Ade", from: "Laid off in October", ago: "Yesterday", said: "Two months of applying and mostly silence. What did you actually do with your days?" }] },
  "Taking the lower offer": { more: 2, people: [
    { who: "Wren", from: "Choosing between two teams", ago: "Yesterday", said: "One team pays more. The other has a manager I'd learn a lot from. Did you ever pick the person over the money?" }] },
  "Charging for my work": { more: 4, people: [
    { who: "Meg", from: "Sells mugs at markets", ago: "6 days", said: "How did you price your first pieces? I keep undercharging and I know it." }] },
};
// GIST: what everyone asking it wants to know, in a line, and the threads running through what they said
window.ONAIR.gist = {
  "Starting on Monday": { idea: "What goes wrong in a first week", points: ["Small mistakes nobody warns about", "Whether anyone noticed", "Starting with no real job before"] },
  "Telling my parents": { idea: "Changing course on people who paid for it", points: ["What to say first", "How they took it"] },
  "Half my team is gone": { idea: "Caring again after layoffs around you", points: ["Feeling strange, not lucky", "Doing two people's work", "Staying or leaving"] },
  "Taking the lower offer": { idea: "Less money, better people", points: ["A manager to learn from", "Whether it was right in hindsight"] },
  "Bad at this, or just new?": { idea: "Telling new from wrong", points: ["How long feeling behind lasts", "Asking for help every day", "When it starts to click"] },
  "Starting a trade at 34": { idea: "Starting a trade late, with a family", points: ["The first two years at home", "Taking a pay cut to start"] },
  "Nobody writes back": { idea: "Getting through days of silence", points: ["An actual day with an empty inbox", "Months of applying, little back"] },
  "Asking without looking lost": { idea: "Asking for help in a quiet office", points: ["Who to ask", "What to actually say"] },
  "Something a manager did": { idea: "Small things good managers do", points: ["One habit worth borrowing", "Managing for the first time"] },
  "Is the degree worth it?": { idea: "Deciding on law school", points: ["The cost", "What tipped it"] },
  "Charging for my work": { idea: "Setting a first price", points: ["Picking a number", "Stopping undercharging"] },
  "The gap on my resume": { idea: "Explaining a gap in interviews", points: ["What to say", "Time caring for family"] },
  "Changing majors late": { idea: "Switching majors late", points: ["What it cost", "Biology to maps"] },
};

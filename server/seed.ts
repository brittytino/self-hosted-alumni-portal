import { defaultSettings } from "../shared/presets";
import { hashPassword } from "./crypto";
import { blankUser } from "./routes/auth";
import type { Store } from "./store";

export const DEMO_PASSWORD = "demo-password";
const DAY = 86400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const ahead = (days: number, hour: number) => { const d = new Date(Date.now() + days * DAY); d.setHours(hour, 0, 0, 0); return d.toISOString(); };

/* Every person, company and story here is invented. */
const PEOPLE: [name: string, unit: string, yearsAgo: number, designation: string, company: string, industry: string, city: string, country: string, skills: string[]][] = [
  ["Meera Raghunathan", "Management", 17, "Alumni Office Lead", "Northbridge College", "Education", "Coimbatore", "India", ["Community", "Events", "Writing"]],
  ["Daniel Okafor", "Computer Science", 9, "Staff Engineer", "Lanternworks", "Software", "Bengaluru", "India", ["Distributed systems", "Go", "Mentoring"]],
  ["Ananya Krishnan", "Computer Science", 3, "Product Designer", "Fernleaf Studio", "Design", "Chennai", "India", ["Interface design", "Research", "Figma"]],
  ["Vikram Selvaraj", "Mechanical Engineering", 12, "Plant Manager", "Kaveri Motors", "Automotive", "Pune", "India", ["Lean manufacturing", "Operations", "Safety"]],
  ["Sofia Mendes", "Arts & Humanities", 7, "Documentary Editor", "Tidewater Films", "Media", "Lisbon", "Portugal", ["Editing", "Storytelling", "Research"]],
  ["Karthik Balan", "Commerce", 10, "Audit Partner", "Balan & Rao", "Finance", "Coimbatore", "India", ["Audit", "Taxation", "Small business"]],
  ["Fatima Sheikh", "Computer Science", 5, "Data Scientist", "Clearwell Health", "Healthcare", "Hyderabad", "India", ["Statistics", "Python", "Public health"]],
  ["Tomás Herrera", "Management", 8, "Founder", "Granja Coffee", "Food & Retail", "Bogotá", "Colombia", ["Supply chain", "Fundraising", "Retail"]],
  ["Priya Natarajan", "Commerce", 2, "Business Analyst", "Meridian Bank", "Finance", "Mumbai", "India", ["SQL", "Modelling", "Presentations"]],
  ["Arjun Pillai", "Mechanical Engineering", 6, "Design Engineer", "Skylark Drones", "Aerospace", "Bengaluru", "India", ["CAD", "Composites", "Prototyping"]],
  ["Grace Lim", "Management", 11, "HR Director", "Harbour Logistics", "Logistics", "Singapore", "Singapore", ["Hiring", "Coaching", "People operations"]],
  ["Rahul Menon", "Computer Science", 1, "Junior Developer", "Lanternworks", "Software", "Kochi", "India", ["TypeScript", "React", "Testing"]],
  ["Leila Haddad", "Arts & Humanities", 4, "Policy Researcher", "Open Cities Lab", "Public policy", "Beirut", "Lebanon", ["Policy", "Interviews", "Writing"]],
  ["Suresh Iyer", "Mechanical Engineering", 16, "VP Engineering", "Kaveri Motors", "Automotive", "Chennai", "India", ["Leadership", "Electric vehicles", "Strategy"]],
  ["Nisha Varghese", "Commerce", 6, "Chartered Accountant", "Self-employed", "Finance", "Kochi", "India", ["GST", "Bookkeeping", "Startups"]],
  ["Oliver Grant", "Computer Science", 13, "Engineering Manager", "Brightline Rail", "Transport", "Manchester", "United Kingdom", ["Management", "Embedded systems", "Hiring"]],
  ["Divya Sundaram", "Management", 4, "Marketing Lead", "Fernleaf Studio", "Design", "Chennai", "India", ["Brand", "Content", "Campaigns"]],
  ["Imran Qureshi", "Mechanical Engineering", 9, "Energy Consultant", "Sunfield Energy", "Energy", "Dubai", "United Arab Emirates", ["Solar", "Project finance", "Audits"]],
  ["Hannah Weiss", "Arts & Humanities", 14, "Museum Curator", "Museum of Trade", "Culture", "Berlin", "Germany", ["Curation", "Archives", "Grants"]],
  ["Manoj Kumaran", "Commerce", 15, "Exporter", "Kumaran Textiles", "Textiles", "Tiruppur", "India", ["Export", "Negotiation", "Textiles"]],
  ["Aisha Bello", "Computer Science", 7, "Security Engineer", "Palisade", "Software", "Lagos", "Nigeria", ["Application security", "Threat modelling", "Python"]],
  ["Deepa Ramesh", "Computer Science", 10, "Principal Scientist", "Clearwell Health", "Healthcare", "Boston", "United States", ["Machine learning", "Genomics", "Research"]],
  ["Joel Mathews", "Management", 3, "Operations Associate", "Harbour Logistics", "Logistics", "Chennai", "India", ["Planning", "Excel", "Vendors"]],
  ["Yuki Tanaka", "Arts & Humanities", 5, "Translator", "Self-employed", "Media", "Osaka", "Japan", ["Japanese", "Subtitling", "Localisation"]],
  ["Lakshmi Devarajan", "Commerce", 0, "", "", "", "Coimbatore", "India", ["Accounting", "Tally", "Debate"]],
  ["Samuel Adeyemi", "Mechanical Engineering", 2, "Graduate Engineer", "Sunfield Energy", "Energy", "Dubai", "United Arab Emirates", ["Solar", "AutoCAD", "Site work"]],
  ["Ritu Agarwal", "Management", 12, "Angel Investor", "Second Bench Capital", "Finance", "Mumbai", "India", ["Venture", "Pitching", "Retail"]],
  ["Ben Thompson", "Computer Science", 16, "CTO", "Fieldnote", "Software", "Melbourne", "Australia", ["Architecture", "Agriculture tech", "Leadership"]],
];

const HEADLINES: Record<string, string> = {
  "Daniel Okafor": "Keeps very large systems boring. Happy to talk careers on Saturdays.",
  "Ananya Krishnan": "Designs tools for people who don't have time to learn tools",
  "Vikram Selvaraj": "Hiring graduate engineers in Pune",
  "Tomás Herrera": "From final-year project to eleven cafés",
  "Lakshmi Devarajan": "Final-year commerce student looking for an articleship",
};

export async function seed(store: Store): Promise<void> {
  const year = new Date().getFullYear();
  const passwordHash = await hashPassword(DEMO_PASSWORD, 100_000);
  store.put("settings", {
    ...defaultSettings("college", "Northbridge College"), id: "org", createdAt: ago(900),
    tagline: "The people you sat next to are doing remarkable things.",
    about: "Northbridge College is a fictional college used to show what this portal can do. Everyone and everything here is invented.",
    contactEmail: "alumni@example.org",
  });

  const ids = PEOPLE.map(([name, unit, yearsAgo, designation, company, industry, city, country, skills], i) =>
    store.add("users", {
      ...blankUser({
        name, unit, cohort: year - yearsAgo, designation, company, industry, city, country, skills, passwordHash,
        email: i === 0 ? "admin@example.org" : i === 1 ? "mod@example.org" : i === 2 ? "member@example.org" : `${name.toLowerCase().normalize("NFD").replace(/[^a-z ]/g, "").replace(/ /g, ".")}@example.org`,
        memberId: `NB${String(year - yearsAgo).slice(2)}${unit.slice(0, 2).toUpperCase()}${String(i + 11).padStart(3, "0")}`,
        role: i === 0 ? "admin" : i === 1 ? "moderator" : "member", status: "active", kind: yearsAgo === 0 ? "student" : "alumni",
        headline: HEADLINES[name] ?? "", phone: `+00 555 01${String(i).padStart(2, "0")}`,
        bio: designation ? `${designation}${company !== "Self-employed" ? ` at ${company}` : ", working independently"}. Studied ${unit} at Northbridge and still in touch with half the class. Ask me about ${skills[0].toLowerCase()} or ${skills[1].toLowerCase()}.` : "Looking forward to meeting people who have walked this path before me.",
        links: { linkedin: "", github: "", website: "https://example.org" },
        openTo: { mentoring: [1, 3, 5, 6, 10, 13, 15, 20, 21, 27].includes(i), hiring: [3, 7, 10, 15].includes(i), work: [24, 11].includes(i), volunteering: i % 3 === 0 },
        mentorTopics: [1, 3, 5, 6, 10, 13, 15, 20, 21, 27].includes(i) ? skills.slice(0, 2).concat("Career choices") : [], mentorCapacity: 2 + (i % 2),
        consentAt: ago(300), lastSeenAt: ago(i % 9 === 8 ? 45 : i % 6),
      }), createdAt: ago(8 + ((i * 53) % 330)),
    }).id);
  const [admin, daniel, ananya, vikram, sofia, karthik, fatima, tomas, priya, arjun, grace, rahul, leila, suresh, nisha, , divya, imran, hannah, manoj, aisha, deepa, joel, , lakshmi, samuel, ritu, ben] = ids;

  store.add("users", { ...blankUser({ name: "Neha Joseph", email: "neha.joseph@example.org", unit: "Commerce", cohort: year - 5, memberId: `NB${String(year - 5).slice(2)}CO091`, passwordHash, consentAt: ago(1) }), createdAt: ago(1) });
  store.add("users", { ...blankUser({ name: "Ibrahim Farouk", email: "ibrahim.farouk@example.org", unit: "Mechanical Engineering", cohort: year - 8, passwordHash, consentAt: ago(0.3) }), createdAt: ago(0.3) });

  for (const [a, b] of [[ananya, daniel], [ananya, divya], [ananya, fatima], [ananya, rahul], [daniel, rahul], [daniel, aisha], [daniel, ben], [vikram, suresh], [vikram, arjun], [divya, fatima], [admin, ananya], [admin, daniel], [karthik, nisha], [daniel, deepa], [fatima, deepa]])
    store.add("connections", { from: a, to: b, status: "accepted", createdAt: ago(60) });
  store.add("connections", { from: tomas, to: ananya, status: "pending", createdAt: ago(1) });
  store.add("connections", { from: priya, to: ananya, status: "pending", createdAt: ago(2) });

  const chennai = store.add("groups", { authorId: admin, name: "Chennai Chapter", description: "Monthly meetups, a football game nobody wins, and help settling in for anyone new to the city.", type: "chapter", members: [ananya, divya, suresh, joel, admin, rahul], createdAt: ago(200) });
  store.add("groups", { authorId: admin, name: "Gulf Chapter", description: "Alumni across Dubai, Doha and Muscat. We meet on the last Friday of the month.", type: "chapter", members: [imran, samuel, admin], createdAt: ago(180) });
  store.add("groups", { authorId: tomas, name: "Founders' Bench", description: "For people running something of their own. Share what broke this month and ask for introductions.", type: "interest", members: [tomas, ritu, manoj, ben, nisha, karthik, daniel], createdAt: ago(120) });
  store.add("groups", { authorId: aisha, name: "Women in Engineering", description: "Peer support, referrals and honest talk about pay.", type: "interest", members: [aisha, ananya, fatima, deepa, divya], createdAt: ago(90) });

  const comment = (authorId: string, body: string, d: number) => ({ id: crypto.randomUUID(), authorId, body, at: ago(d) });
  const base = { groupId: null, image: null, pinned: false };
  store.add("posts", { ...base, pinned: true, authorId: admin, body: "The reunion is confirmed. The old canteen will be open, the same tea will be served, and yes, Mr. Das has promised to come.\n\nPlaces are limited by the hall, so register early.", likes: [ananya, daniel, karthik, manoj, suresh, divya, hannah], comments: [comment(manoj, "Booking my train tonight.", 2.5), comment(hannah, "Flying in from Berlin for this one.", 2)], createdAt: ago(3) });
  store.add("posts", { ...base, authorId: tomas, body: "We opened our eleventh café this morning. The first business plan was written in the Northbridge library in the last week of term. If anyone from Management is thinking about food retail, write to me. I'll tell you every mistake I made.", likes: [ritu, ananya, grace, admin, ben], comments: [comment(ritu, "I still have the first deck you sent me. Well done.", 0.6)], createdAt: ago(1) });
  store.add("posts", { ...base, authorId: rahul, body: "Finished my first six months at Lanternworks. Thank you to Daniel, who spent four Saturdays walking me through system design before the interview.", likes: [daniel, ananya, aisha], comments: [comment(daniel, "You did the work. Now pass it on to someone.", 1.8)], createdAt: ago(2) });
  store.add("posts", { ...base, authorId: leila, body: "Looking for two people who grew up near a river to interview for a study on city flooding. Forty minutes, online, any language I can find a translator for.", likes: [sofia], comments: [], createdAt: ago(5) });
  store.add("posts", { ...base, groupId: chennai.id, authorId: divya, body: "Next meetup is at the beach by the lighthouse, 5 pm Sunday. Bring a friend from another batch.", likes: [ananya, joel], comments: [comment(ananya, "I'll bring snacks.", 0.5)], createdAt: ago(1) });

  store.add("news", { authorId: admin, title: "Final-year team builds a low-cost water tester", summary: "Three mechanical engineering students tested it in nine villages this summer.", category: "achievement", image: null, createdAt: ago(4), body: "The device fits in a shirt pocket and gives a reading in four minutes. The team spent the summer visiting nine villages and comparing its results with laboratory samples.\n\nAlumni from the batch of engineers now working in public health helped with calibration. The students are looking for a mentor with experience in small-batch manufacturing.\n\nIf that's you, reply through the mentorship section." });
  store.add("news", { authorId: admin, title: "From the editing room to the festival circuit", summary: "Sofia Mendes on finding stories in ordinary places.", category: "story", image: null, createdAt: ago(16), body: "Sofia spent her first year after college transcribing other people's interviews. \"It taught me where a story turns,\" she says.\n\nHer new documentary follows a ferry crew through one winter. It will be screened on campus in the spring, followed by a conversation with students." });
  store.add("news", { authorId: daniel, title: "Library extends evening hours for exam season", summary: "Open until 11 pm on weekdays, including for visiting alumni.", category: "announcement", image: null, createdAt: ago(30), body: "The library will stay open until 11 pm from Monday to Friday during exams. Alumni can use the reading rooms with their digital member card." });

  const ev = { authorId: admin, image: null, waitlist: [], checkedIn: [], url: "" };
  store.add("events", { ...ev, title: "Homecoming: the grand reunion", description: "A full day on campus. Department walks in the morning, lunch in the old canteen, and an evening on the lawn.\n\nFamilies are welcome. There is parking behind the workshop block.", category: "reunion", mode: "in-person", startsAt: ahead(24, 9), endsAt: ahead(24, 21), location: "Northbridge campus, main lawn", capacity: 400, going: [ananya, daniel, karthik, manoj, suresh, divya, hannah, nisha, vikram, admin, joel], createdAt: ago(10) });
  store.add("events", { ...ev, title: "Ask an engineer: your first two years", description: "Four alumni answer questions from students about what surprised them, what they'd do again and what they'd skip.", category: "webinar", mode: "online", startsAt: ahead(6, 18), endsAt: ahead(6, 19), location: "", url: "https://example.org/join", capacity: null, going: [rahul, lakshmi, aisha, daniel, samuel], createdAt: ago(8) });
  store.add("events", { ...ev, title: "Pitch practice with Second Bench Capital", description: "Bring a five-minute pitch. Ritu and two guests will give direct feedback. Six places so everyone gets time.", category: "workshop", mode: "hybrid", startsAt: ahead(12, 16), endsAt: ahead(12, 18), location: "Innovation Centre, room 2", capacity: 6, going: [tomas, ben, nisha, manoj, arjun, imran], waitlist: [fatima], createdAt: ago(6) });
  store.add("events", { ...ev, title: "Tree planting along the north wall", description: "Sixty saplings, one Saturday morning.", category: "volunteering", mode: "in-person", startsAt: ago(40), endsAt: ago(39.8), location: "North wall, campus", capacity: 50, going: [admin, divya, joel, karthik, lakshmi, ananya], checkedIn: [admin, divya, karthik, lakshmi], createdAt: ago(70) });

  const jb = { applications: [], savedBy: [], open: true, closesAt: null, applyUrl: "" };
  store.add("jobs", { ...jb, authorId: vikram, title: "Graduate Engineer, Assembly", company: "Kaveri Motors", location: "Pune, India", type: "full-time", workplace: "on-site", experience: "0 to 2 years", salary: "₹6 to 8 lakh a year", skills: ["Mechanical", "Lean manufacturing", "CAD"], description: "Join the team that runs our new electric line. You'll spend the first three months rotating through each station.\n\nI'm the plant manager and I'll read every application from Northbridge myself.", createdAt: ago(2), savedBy: [arjun], applications: [{ userId: samuel, note: "I've spent a year on solar sites and want to move into manufacturing. I can start in March.", at: ago(1), status: "shortlisted" }] });
  store.add("jobs", { ...jb, authorId: daniel, title: "Backend Engineer", company: "Lanternworks", location: "Bengaluru, India", type: "full-time", workplace: "hybrid", experience: "3 to 6 years", salary: "", skills: ["Go", "PostgreSQL", "Distributed systems"], description: "We run the payments ledger for about four thousand shops. Small team, careful code, no weekend heroics.", createdAt: ago(4) });
  store.add("jobs", { ...jb, authorId: ananya, title: "Design Intern", company: "Fernleaf Studio", location: "Chennai, India", type: "internship", workplace: "hybrid", experience: "Students welcome", salary: "₹25,000 a month", skills: ["Figma", "Research"], description: "Six months, a real project, and a desk by the window. Send me two things you've made and one thing you'd change about each.", createdAt: ago(6), applications: [{ userId: lakshmi, note: "I'm in commerce, but I've designed the debate society's posters for two years. Links in my profile.", at: ago(3), status: "sent" }] });
  store.add("jobs", { ...jb, authorId: grace, title: "Regional Planner", company: "Harbour Logistics", location: "Remote", type: "contract", workplace: "remote", experience: "4 years or more", salary: "", skills: ["Planning", "Excel", "Vendors"], description: "A nine-month contract covering two regions while a colleague is on leave.", createdAt: ago(11) });

  const answer = (authorId: string, body: string, votes: string[], d: number) => ({ id: crypto.randomUUID(), authorId, body, votes, at: ago(d) });
  const accepted = answer(karthik, "Apply to mid-size firms first. You'll touch every part of an audit in the first year, which the largest firms can't offer. Register for articleship as soon as your results are out, because the good places fill within weeks.", [lakshmi, nisha, priya, manoj], 6);
  store.add("questions", { authorId: lakshmi, title: "How do I choose a firm for my articleship?", body: "I'm finishing Commerce this year. Do I aim for a large firm or a smaller one where I'd see more of the work?", tags: ["careers", "commerce"], votes: [nisha, priya, ananya], answers: [accepted, answer(nisha, "Ask who trained the last three articled assistants and call one of them.", [lakshmi, priya], 5)], acceptedId: accepted.id, createdAt: ago(7) });
  store.add("questions", { authorId: rahul, title: "Is a master's abroad worth it after two years of work?", body: "I enjoy my job but keep wondering whether I'm closing a door. Has anyone gone back to study and been glad of it?", tags: ["careers", "higher-studies"], votes: [ananya, samuel, joel, arjun], answers: [answer(deepa, "It was for me, because I wanted research. If you want the same job with better pay, two more years of work will usually get you there faster.", [rahul, ananya, daniel], 2)], acceptedId: null, createdAt: ago(3) });
  store.add("questions", { authorId: manoj, title: "Recommendations for export insurance?", body: "Our usual provider has stopped covering two of the countries we ship to.", tags: ["business"], votes: [tomas], answers: [], acceptedId: null, createdAt: ago(1) });

  store.add("mentorships", { menteeId: rahul, mentorId: daniel, topic: "Distributed systems", goal: "Feel confident owning a service end to end by the summer.", status: "active", createdAt: ago(80) });
  store.add("mentorships", { menteeId: ananya, mentorId: grace, topic: "Coaching", goal: "I've just started leading a team of two and want to do it well.", status: "active", createdAt: ago(30) });
  store.add("mentorships", { menteeId: lakshmi, mentorId: karthik, topic: "Audit", goal: "Prepare for articleship interviews.", status: "requested", createdAt: ago(2) });

  const library = store.add("campaigns", { authorId: admin, title: "Reading rooms that stay open", story: "The library closes at six because there is nobody to staff it. This fund pays two evening librarians for three years and replaces the lights in both reading rooms.\n\nEvery contribution is acknowledged, and the accounts are published each March.", goal: 1200000, endsAt: ahead(60, 0), open: true, image: null, howToPay: "This is a demo, so there is nowhere to send money. A real portal shows bank or payment-link details here.", createdAt: ago(45) });
  store.add("campaigns", { authorId: admin, title: "First-generation scholarship", story: "Fees, books and a hostel place for students who are the first in their family to attend college.", goal: 800000, endsAt: null, open: true, image: null, howToPay: "This is a demo, so there is nowhere to send money. A real portal shows bank or payment-link details here.", createdAt: ago(100) });
  for (const [userId, amount, anonymous, message, status, d] of [[ritu, 250000, false, "I wrote my first business plan in that room.", "received", 30], [suresh, 150000, false, "", "received", 26], [ben, 180000, true, "", "received", 20], [karthik, 75000, false, "For the evening readers.", "received", 9], [tomas, 60000, false, "", "pledged", 4], [divya, 10000, false, "Small, but it's a start.", "pledged", 2]] as const)
    store.add("pledges", { campaignId: library.id, userId, amount, anonymous, message, status, createdAt: ago(d) });

  store.add("polls", { authorId: admin, question: "What should Homecoming end with?", options: ["Music on the lawn", "A quiet dinner", "Department quiz", "Open-air film"], votes: { [daniel]: 0, [manoj]: 0, [hannah]: 3, [karthik]: 1, [divya]: 0, [suresh]: 1, [joel]: 2 }, closesAt: ahead(14, 20), createdAt: ago(3) });
  store.add("businesses", { ownerId: tomas, name: "Granja Coffee", category: "Food & Drink", description: "Single-farm coffee, roasted weekly. Eleven cafés and a small wholesale list.", city: "Bogotá", url: "https://example.org", offer: "15% off wholesale for alumni-run offices" });
  store.add("businesses", { ownerId: karthik, name: "Balan & Rao", category: "Accounting", description: "Audit and tax for small and family businesses.", city: "Coimbatore", url: "https://example.org", offer: "First consultation free" });
  store.add("businesses", { ownerId: manoj, name: "Kumaran Textiles", category: "Manufacturing", description: "Organic cotton knits, made in Tiruppur since 1988.", city: "Tiruppur", url: "", offer: "" });

  const chat = store.add("conversations", { members: [ananya, daniel], lastAt: ago(0.2), lastBody: "Saturday at ten works. Bring the case study.", readAt: { [ananya]: ago(0.3), [daniel]: ago(0.2) }, createdAt: ago(5) });
  for (const [from, body, d] of [[ananya, "Hi Daniel, would you look over a case study before I present it to the students?", 0.5], [daniel, "Of course. Who is the audience?", 0.4], [ananya, "Second years, mostly from Computer Science.", 0.3], [daniel, "Saturday at ten works. Bring the case study.", 0.2]] as const)
    store.add("messages", { conversationId: chat.id, from, body, createdAt: ago(d) });

  store.add("notices", { userId: ananya, title: "Tomás Herrera wants to connect", body: `Management · ${year - 8}`, link: "/network", read: false, createdAt: ago(1) });
  store.add("notices", { userId: ananya, title: "Lakshmi Devarajan applied for Design Intern", body: "I'm in commerce, but I've designed the debate society's posters for two years.", link: "/jobs", read: false, createdAt: ago(3) });
  store.add("notices", { userId: admin, title: "New member to approve", body: `Neha Joseph, Commerce ${year - 5}`, link: "/admin/members", read: false, createdAt: ago(1) });
}

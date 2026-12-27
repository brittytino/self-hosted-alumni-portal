export type Role = "member" | "moderator" | "admin";
export type Status = "pending" | "active" | "suspended";
export type Kind = "alumni" | "student" | "staff";
export type Audience = "members" | "connections" | "private";

interface Doc {
  id: string;
  createdAt: string;
}

export const MODULES = [
  "feed", "events", "jobs", "mentorship", "groups", "messages",
  "forum", "news", "giving", "polls", "businesses",
] as const;
export type Module = (typeof MODULES)[number];

export type OrgType = "college" | "department" | "school" | "company" | "association";

/** Words an organisation uses for itself, so one codebase fits a college or a company. */
export interface Terms {
  member: string;
  members: string;
  cohort: string;
  unit: string;
  memberId: string;
}

export interface OrgSettings {
  name: string;
  type: OrgType;
  tagline: string;
  about: string;
  logo: string | null;
  accent: string;
  website: string;
  contactEmail: string;
  terms: Terms;
  units: string[];
  modules: Module[];
  registration: "approval" | "open" | "invite";
  currency: string;
}

export interface Links {
  linkedin: string;
  github: string;
  website: string;
}

export interface User extends Doc {
  name: string;
  email: string;
  memberId: string;
  passwordHash: string | null;
  role: Role;
  status: Status;
  kind: Kind;
  unit: string;
  cohort: number;
  avatar: string | null;
  headline: string;
  bio: string;
  company: string;
  designation: string;
  industry: string;
  city: string;
  country: string;
  phone: string;
  skills: string[];
  links: Links;
  emailAudience: Audience;
  phoneAudience: Audience;
  openTo: { mentoring: boolean; hiring: boolean; work: boolean; volunteering: boolean };
  mentorTopics: string[];
  mentorCapacity: number;
  consentAt: string | null;
  lastSeenAt: string | null;
}

export interface Session extends Doc { userId: string; expiresAt: string }
export interface ResetToken extends Doc { userId: string; expiresAt: string }

export interface Comment { id: string; authorId: string; body: string; at: string }
export interface Post extends Doc {
  authorId: string;
  groupId: string | null;
  body: string;
  image: string | null;
  likes: string[];
  comments: Comment[];
  pinned: boolean;
}

export interface NewsItem extends Doc {
  authorId: string;
  title: string;
  summary: string;
  body: string;
  category: "announcement" | "story" | "achievement" | "newsletter";
  image: string | null;
}

export interface EventItem extends Doc {
  authorId: string;
  title: string;
  description: string;
  category: "reunion" | "webinar" | "workshop" | "networking" | "volunteering" | "other";
  mode: "in-person" | "online" | "hybrid";
  startsAt: string;
  endsAt: string;
  location: string;
  url: string;
  capacity: number | null;
  image: string | null;
  going: string[];
  waitlist: string[];
  checkedIn: string[];
}

export interface Application { userId: string; note: string; at: string; status: "sent" | "shortlisted" | "declined" | "hired" }
export interface Job extends Doc {
  authorId: string;
  title: string;
  company: string;
  location: string;
  type: "full-time" | "part-time" | "contract" | "internship" | "volunteer";
  workplace: "on-site" | "hybrid" | "remote";
  experience: string;
  salary: string;
  description: string;
  skills: string[];
  applyUrl: string;
  closesAt: string | null;
  open: boolean;
  applications: Application[];
  savedBy: string[];
}

export interface Answer { id: string; authorId: string; body: string; votes: string[]; at: string }
export interface Question extends Doc {
  authorId: string;
  title: string;
  body: string;
  tags: string[];
  votes: string[];
  answers: Answer[];
  acceptedId: string | null;
}

export interface Group extends Doc {
  authorId: string;
  name: string;
  description: string;
  type: "chapter" | "interest" | "cohort";
  members: string[];
}

export interface Connection extends Doc { from: string; to: string; status: "pending" | "accepted" }

export interface Mentorship extends Doc {
  menteeId: string;
  mentorId: string;
  topic: string;
  goal: string;
  status: "requested" | "active" | "declined" | "completed";
}

export interface Conversation extends Doc {
  members: [string, string];
  lastAt: string;
  lastBody: string;
  readAt: Record<string, string>;
}
export interface Message extends Doc { conversationId: string; from: string; body: string }

export interface Campaign extends Doc {
  authorId: string;
  title: string;
  story: string;
  goal: number;
  endsAt: string | null;
  open: boolean;
  image: string | null;
  howToPay: string;
}
export interface Pledge extends Doc {
  campaignId: string;
  userId: string;
  amount: number;
  anonymous: boolean;
  message: string;
  status: "pledged" | "received";
}

export interface Poll extends Doc {
  authorId: string;
  question: string;
  options: string[];
  votes: Record<string, number>;
  closesAt: string | null;
}

export interface Business extends Doc {
  ownerId: string;
  name: string;
  category: string;
  description: string;
  city: string;
  url: string;
  offer: string;
}

export interface Notice extends Doc { userId: string; title: string; body: string; link: string; read: boolean }

export const REPORTABLE = ["posts", "questions", "jobs", "groups", "businesses", "users"] as const;
export type Reportable = (typeof REPORTABLE)[number];
export interface Report extends Doc {
  reporterId: string;
  target: Reportable;
  targetId: string;
  reason: string;
  status: "open" | "resolved";
}
export interface Audit extends Doc { actorId: string; action: string; detail: string }
export interface Invite extends Doc { code: string; label: string; uses: number; maxUses: number; expiresAt: string | null }

export interface Collections {
  settings: OrgSettings & Doc;
  users: User;
  sessions: Session;
  resets: ResetToken;
  posts: Post;
  news: NewsItem;
  events: EventItem;
  jobs: Job;
  questions: Question;
  groups: Group;
  connections: Connection;
  mentorships: Mentorship;
  conversations: Conversation;
  messages: Message;
  campaigns: Campaign;
  pledges: Pledge;
  polls: Poll;
  businesses: Business;
  notices: Notice;
  reports: Report;
  audits: Audit;
  invites: Invite;
}

/* ---------- What the API returns ---------- */

export interface Person {
  id: string;
  name: string;
  avatar: string | null;
  headline: string;
  unit: string;
  cohort: number;
  kind: Kind;
  role: Role;
}
export type ConnectionState = "self" | "none" | "outgoing" | "incoming" | "connected";
export interface MemberCard extends Person {
  company: string;
  designation: string;
  industry: string;
  city: string;
  country: string;
  skills: string[];
  openTo: User["openTo"];
  mentorTopics: string[];
  connection: ConnectionState;
}
export interface Profile extends MemberCard {
  bio: string;
  links: Links;
  email: string | null;
  phone: string | null;
  mutual: Person[];
  createdAt: string;
}
export type Me = Omit<User, "passwordHash">;
export interface OrgInfo {
  org: OrgSettings;
  needsSetup: boolean;
  demo: boolean;
  mail: boolean;
  /** Member count per cohort, newest last. Drives the rings on the landing page. */
  cohorts: { year: number; count: number }[];
  stats: { members: number; cohorts: number; countries: number; mentors: number };
}
export type CommentView = Omit<Comment, "authorId"> & { author: Person; mine: boolean };
export type PostView = Omit<Post, "likes" | "comments" | "authorId"> & {
  author: Person; likes: number; liked: boolean; comments: CommentView[]; canEdit: boolean; group: { id: string; name: string } | null;
};
export type NewsView = NewsItem & { author: Person };
export type EventView = Omit<EventItem, "going" | "waitlist" | "checkedIn"> & {
  going: number; waiting: number; mine: "going" | "waitlist" | null; people: Person[];
  attendees?: (Person & { checkedIn: boolean })[];
};
export type JobView = Omit<Job, "applications" | "savedBy"> & {
  author: Person; saved: boolean; applied: Application["status"] | null; canEdit: boolean; applicants: number;
  applications?: (Application & { person: Person; email: string })[];
};
export type AnswerView = Omit<Answer, "votes" | "authorId"> & { author: Person; votes: number; voted: boolean; mine: boolean };
export type QuestionView = Omit<Question, "votes" | "answers" | "authorId"> & {
  author: Person; votes: number; voted: boolean; answers: AnswerView[]; canEdit: boolean; mine: boolean;
};
export type GroupView = Omit<Group, "members"> & { members: number; joined: boolean; people: Person[]; canEdit: boolean };
export type MentorshipView = Mentorship & { mentor: Person; mentee: Person; role: "mentor" | "mentee" };
export type MentorView = MemberCard & { openSlots: number; requested: boolean };
export type ConversationView = { id: string; person: Person; lastAt: string; lastBody: string; unread: boolean };
export type CampaignView = Campaign & {
  pledged: number; received: number; supporters: number; myPledges: Pledge[];
  recent: { name: string; person: Person | null; amount: number; message: string; at: string }[];
};
export type PollView = Omit<Poll, "votes"> & { counts: number[] | null; total: number; myVote: number | null; closed: boolean };
export type BusinessView = Business & { owner: Person; canEdit: boolean };
export type AdminUser = Omit<User, "passwordHash"> & { claimed: boolean };
export type ReportView = Report & { reporter: Person; excerpt: string; link: string };
export type AuditView = Audit & { actor: Person };
export interface Overview {
  totals: Record<"members" | "pending" | "active30" | "events" | "openJobs" | "mentorships" | "openReports" | "received", number>;
  joins: { month: string; count: number }[];
  cohorts: { year: number; count: number }[];
  units: { name: string; count: number }[];
  employers: { name: string; count: number }[];
  industries: { name: string; count: number }[];
}
export interface EngagementReport {
  from: string; to: string;
  newMembers: number; totalMembers: number;
  events: { title: string; date: string; category: string; mode: string; registered: number; attended: number }[];
  contributions: { campaign: string; pledged: number; received: number; donors: number }[];
  mentorshipsStarted: number; jobsPosted: number; hires: number; stories: number; currency: string;
}
export interface Home {
  notices: number; requests: Person[]; events: EventView[]; jobs: JobView[]; suggestions: MemberCard[];
  completeness: { done: number; total: number; missing: string[] };
}

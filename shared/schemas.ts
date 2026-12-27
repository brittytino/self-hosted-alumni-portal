import { z } from "zod";
import { MODULES, REPORTABLE } from "./types";

// Zod can compile validators with eval, which our content security policy forbids.
z.config({ jitless: true });

const text = (max: number) => z.string().trim().min(1, "Required").max(max);
const optional = (max: number) => z.string().trim().max(max).default("");
/** Only http(s) links are accepted, so a stored link can never run script. */
const url = z.string().trim().max(500).refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Use a full link starting with https://").default("");
const imageId = z.string().regex(/^[a-z0-9-]{8,64}$/i).nullable().default(null);
const tags = z.array(z.string().trim().min(1).max(40)).max(20).default([]);
const date = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date").transform((v) => new Date(v).toISOString());
const optionalDate = date.nullable().default(null);
const password = z.string().min(10, "Use at least 10 characters").max(200);
const email = z.string().trim().toLowerCase().max(200).pipe(z.email("Enter a valid email"));
const cohort = z.coerce.number().int().min(1900).max(2100);

export const loginSchema = z.object({ identifier: text(200), password: z.string().min(1, "Required").max(200) });
export const registerSchema = z.object({
  name: text(100), email, password, memberId: optional(60), unit: text(100), cohort,
  kind: z.enum(["alumni", "student", "staff"]).default("alumni"),
  invite: optional(60),
  consent: z.literal(true, "You need to agree before we can store your details"),
});
export const setupSchema = z.object({
  token: z.string().max(200), orgName: text(120), orgType: z.enum(["college", "department", "school", "company", "association"]),
  name: text(100), email, password,
});
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: text(200), password });
export const passwordSchema = z.object({ current: z.string().max(200), next: password });
export const confirmSchema = z.object({ password: z.string().max(200) });

const audience = z.enum(["members", "connections", "private"]);
export const profileSchema = z.object({
  name: text(100), avatar: imageId, headline: optional(140), bio: optional(2000), company: optional(120), designation: optional(120),
  industry: optional(80), city: optional(80), country: optional(80), phone: optional(30), skills: tags,
  links: z.object({ linkedin: url, github: url, website: url }),
  emailAudience: audience, phoneAudience: audience,
  openTo: z.object({ mentoring: z.boolean(), hiring: z.boolean(), work: z.boolean(), volunteering: z.boolean() }),
  mentorTopics: tags, mentorCapacity: z.coerce.number().int().min(0).max(20),
}).partial();

export const postSchema = z.object({ body: text(4000), image: imageId, groupId: z.string().max(64).nullable().default(null) });
export const bodySchema = z.object({ body: text(4000) });
export const newsSchema = z.object({
  title: text(160), summary: optional(300), body: text(20000), image: imageId,
  category: z.enum(["announcement", "story", "achievement", "newsletter"]),
});
export const eventSchema = z.object({
  title: text(160), description: text(8000), location: optional(200), url, image: imageId,
  category: z.enum(["reunion", "webinar", "workshop", "networking", "volunteering", "other"]),
  mode: z.enum(["in-person", "online", "hybrid"]), startsAt: date, endsAt: date,
  capacity: z.coerce.number().int().min(1).max(100000).nullable().default(null),
}).refine((e) => e.endsAt > e.startsAt, { path: ["endsAt"], message: "The event must end after it starts" });
export const jobSchema = z.object({
  title: text(160), company: text(120), location: optional(120), experience: optional(80), salary: optional(80),
  type: z.enum(["full-time", "part-time", "contract", "internship", "volunteer"]),
  workplace: z.enum(["on-site", "hybrid", "remote"]), description: text(8000), skills: tags, applyUrl: url,
  closesAt: optionalDate, open: z.boolean().default(true),
});
export const applySchema = z.object({ note: text(3000) });
export const applicationStatusSchema = z.object({ status: z.enum(["sent", "shortlisted", "declined", "hired"]) });
export const questionSchema = z.object({ title: text(200), body: text(8000), tags });
export const groupSchema = z.object({ name: text(100), description: text(1000), type: z.enum(["chapter", "interest", "cohort"]) });
export const mentorshipSchema = z.object({ mentorId: text(64), topic: text(100), goal: text(2000) });
export const mentorshipStatusSchema = z.object({ status: z.enum(["active", "declined", "completed"]) });
export const campaignSchema = z.object({
  title: text(160), story: text(8000), goal: z.coerce.number().positive().max(1e12), endsAt: optionalDate,
  open: z.boolean().default(true), image: imageId, howToPay: optional(1000),
});
export const pledgeSchema = z.object({ amount: z.coerce.number().positive().max(1e10), anonymous: z.boolean().default(false), message: optional(300) });
export const pollSchema = z.object({ question: text(300), options: z.array(text(120)).min(2, "Add at least two options").max(10), closesAt: optionalDate });
export const voteSchema = z.object({ option: z.number().int().min(0).max(9) });
export const businessSchema = z.object({ name: text(120), category: text(80), description: text(2000), city: optional(80), url, offer: optional(300) });
export const reportSchema = z.object({ target: z.enum(REPORTABLE), targetId: text(64), reason: text(1000) });

export const settingsSchema = z.object({
  name: text(120), tagline: optional(160), about: optional(2000),
  logo: z.string().max(200_000, "Use a smaller logo").regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/).nullable(),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a colour"), website: url,
  contactEmail: z.union([z.literal(""), email]),
  terms: z.object({ member: text(30), members: text(30), cohort: text(30), unit: text(30), memberId: text(40) }),
  units: z.array(text(100)).min(1, "Add at least one").max(200),
  modules: z.array(z.enum(MODULES)), registration: z.enum(["approval", "open", "invite"]),
  currency: z.string().regex(/^[A-Z]{3}$/, "Use a three-letter code such as INR"),
}).partial();
export const adminUserSchema = z.object({
  name: text(100), email, memberId: optional(60), unit: text(100), cohort,
  kind: z.enum(["alumni", "student", "staff"]), role: z.enum(["member", "moderator", "admin"]),
  status: z.enum(["pending", "active", "suspended"]),
}).partial();
/** Rows are checked one at a time, so a single typo doesn't reject a whole file. */
export const importSchema = z.object({ rows: z.array(z.record(z.string(), z.unknown())).min(1).max(500) });
export const importRowSchema = z.object({
  name: text(100), email, memberId: optional(60), unit: text(100), cohort,
  kind: z.enum(["alumni", "student", "staff"]).default("alumni"),
  company: optional(120), designation: optional(120), city: optional(80), country: optional(80), phone: optional(30),
});
export const inviteSchema = z.object({ label: text(100), maxUses: z.coerce.number().int().min(1).max(100000), expiresAt: optionalDate });

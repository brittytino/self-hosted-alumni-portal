import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { z } from "zod";
import { defaultSettings } from "../shared/presets";
import type {
  CommentView, ConnectionState, Me, MemberCard, Person, Role, User,
} from "../shared/types";
import type { Store } from "./store";
import { newToken, sha256 } from "./crypto";

export interface Deps {
  store: Store;
  /** Sends mail when SMTP is configured. Without it, admins hand out links themselves. */
  mail?: (to: string, subject: string, text: string) => Promise<void>;
  baseUrl: string;
  /** Needed to claim a brand-new instance. Printed to the server console. */
  setupToken?: string;
  secureCookies?: boolean;
  /** Runs inside the browser: sessions travel as a bearer token instead of a cookie. */
  demo?: boolean;
  /** Lower only in tests. */
  hashIterations?: number;
}

export type Env = { Variables: { user: User; sessionId: string }; Bindings: { ip?: string } };
export type Ctx = Context<Env>;

export const fail = (status: 400 | 401 | 403 | 404 | 409 | 429, message: string): never => {
  throw new HTTPException(status, { message });
};
export const must = <T>(value: T | undefined | null, what = "That item"): T => value ?? fail(404, `${what} no longer exists`);

export async function read<S extends z.ZodType>(c: Ctx, schema: S): Promise<z.output<S>> {
  const raw = await c.req.json().catch(() => fail(400, "The request was not valid JSON"));
  return check(schema, raw);
}
function check<S extends z.ZodType>(schema: S, raw: unknown): z.output<S> {
  const r = schema.safeParse(raw);
  if (r.success) return r.data;
  const issue = r.error.issues[0];
  const field = issue.path.join(".");
  return fail(400, field ? `${field}: ${issue.message}` : issue.message);
}
/** For PATCH: keep only the fields that were sent, so schema defaults never overwrite stored values. */
export async function readPatch<S extends z.ZodType>(c: Ctx, schema: S): Promise<Partial<z.output<S>>> {
  const raw = (await c.req.json().catch(() => fail(400, "The request was not valid JSON"))) as Record<string, unknown>;
  const parsed = check(schema, raw) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(parsed).filter(([k]) => k in raw)) as Partial<z.output<S>>;
}

const RANK: Record<Role, number> = { member: 0, moderator: 1, admin: 2 };
export const isStaff = (u: User) => RANK[u.role] >= 1;
export const requireRole = (u: User, role: Role) => {
  if (RANK[u.role] < RANK[role]) fail(403, "You don't have access to do that");
};
export const canEdit = (u: User, ownerId: string) => u.id === ownerId || isStaff(u);

export const byNewest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);
export const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const now = () => new Date().toISOString();

export function helpers(deps: Deps) {
  const { store } = deps;

  const settings = () => store.get("settings", "org") ?? { ...defaultSettings("college", "Alumni Portal"), id: "org", createdAt: now() };

  const person = (id: string): Person => {
    const u = store.get("users", id);
    if (!u) return { id: "", name: "Former member", avatar: null, headline: "", unit: "", cohort: 0, kind: "alumni", role: "member" };
    return {
      id: u.id, name: u.name, avatar: u.avatar, unit: u.unit, cohort: u.cohort, kind: u.kind, role: u.role,
      headline: u.headline || [u.designation, u.company].filter(Boolean).join(" at "),
    };
  };

  const link = (a: string, b: string) =>
    store.all("connections").find((x) => (x.from === a && x.to === b) || (x.from === b && x.to === a));

  const connection = (viewer: string, other: string): ConnectionState => {
    if (viewer === other) return "self";
    const x = link(viewer, other);
    if (!x) return "none";
    if (x.status === "accepted") return "connected";
    return x.from === viewer ? "outgoing" : "incoming";
  };

  const friends = (id: string) =>
    store.all("connections").filter((x) => x.status === "accepted" && (x.from === id || x.to === id)).map((x) => (x.from === id ? x.to : x.from));

  const card = (u: User, viewer: User): MemberCard => ({
    ...person(u.id),
    company: u.company, designation: u.designation, industry: u.industry, city: u.city, country: u.country,
    skills: u.skills, openTo: u.openTo, mentorTopics: u.mentorTopics, connection: connection(viewer.id, u.id),
  });

  const me = (u: User): Me => {
    const { passwordHash: _, ...rest } = u;
    return rest;
  };

  const notify = (userId: string, title: string, body: string, to: string) => {
    store.add("notices", { userId, title, body, link: to, read: false });
  };
  const notifyAll = (title: string, body: string, to: string, except: string) => {
    for (const u of store.all("users")) if (u.status === "active" && u.id !== except) notify(u.id, title, body, to);
  };

  const audit = (actor: User, action: string, detail: string) => store.add("audits", { actorId: actor.id, action, detail });

  /** Mail problems must never undo the action that triggered them. */
  const mail = async (to: string, subject: string, text: string) => {
    try {
      await deps.mail?.(to, subject, text);
    } catch (e) {
      console.error("Could not send mail:", e instanceof Error ? e.message : e);
    }
  };

  const resetLink = async (userId: string, hours: number) => {
    for (const r of store.all("resets")) if (r.userId === userId) store.del("resets", r.id);
    const token = newToken();
    store.add("resets", { id: await sha256(token), userId, expiresAt: new Date(Date.now() + hours * 3600_000).toISOString() });
    return `${deps.baseUrl}/reset?token=${token}`;
  };

  const endSessions = (userId: string, keep?: string) => {
    for (const s of store.all("sessions")) if (s.userId === userId && s.id !== keep) store.del("sessions", s.id);
  };

  const comments = (list: { id: string; authorId: string; body: string; at: string }[], viewer: User): CommentView[] =>
    list.map(({ authorId, ...x }) => ({ ...x, author: person(authorId), mine: canEdit(viewer, authorId) }));

  /** An image can be attached only by the person who uploaded it, or left as it already was. */
  const ownImage = (id: string | null | undefined, user: User, current?: string | null) => {
    if (id && id !== current && store.getBlob(id)?.ownerId !== user.id) fail(400, "Upload the image again");
    if (current && id !== undefined && id !== current) store.delBlob(current);
  };

  /** Remove a person and everything that identifies them. Answers and posts they wrote go too. */
  const eraseUser = (id: string) => {
    const u = must(store.get("users", id), "That account");
    endSessions(id);
    const drop = (list: string[]) => list.filter((x) => x !== id);
    for (const x of store.all("resets")) if (x.userId === id) store.del("resets", x.id);
    for (const p of store.all("posts")) {
      if (p.authorId === id) { store.delBlob(p.image); store.del("posts", p.id); }
      else store.put("posts", { ...p, likes: drop(p.likes), comments: p.comments.filter((x) => x.authorId !== id) });
    }
    for (const q of store.all("questions")) {
      if (q.authorId === id) store.del("questions", q.id);
      else store.put("questions", { ...q, votes: drop(q.votes), answers: q.answers.filter((a) => a.authorId !== id).map((a) => ({ ...a, votes: drop(a.votes) })) });
    }
    for (const j of store.all("jobs")) {
      if (j.authorId === id) store.del("jobs", j.id);
      else store.put("jobs", { ...j, savedBy: drop(j.savedBy), applications: j.applications.filter((a) => a.userId !== id) });
    }
    for (const e of store.all("events")) store.put("events", { ...e, going: drop(e.going), waitlist: drop(e.waitlist), checkedIn: drop(e.checkedIn) });
    for (const g of store.all("groups")) store.put("groups", { ...g, members: drop(g.members) });
    for (const p of store.all("polls")) { const { [id]: _, ...votes } = p.votes; store.put("polls", { ...p, votes }); }
    for (const x of store.all("connections")) if (x.from === id || x.to === id) store.del("connections", x.id);
    for (const x of store.all("mentorships")) if (x.menteeId === id || x.mentorId === id) store.del("mentorships", x.id);
    for (const x of store.all("businesses")) if (x.ownerId === id) store.del("businesses", x.id);
    for (const x of store.all("notices")) if (x.userId === id) store.del("notices", x.id);
    for (const x of store.all("reports")) if (x.reporterId === id || x.targetId === id) store.del("reports", x.id);
    for (const x of store.all("conversations")) {
      if (!x.members.includes(id)) continue;
      for (const m of store.all("messages")) if (m.conversationId === x.id) store.del("messages", m.id);
      store.del("conversations", x.id);
    }
    // Totals of money already pledged stay correct for the books; the name on them does not.
    for (const p of store.all("pledges")) if (p.userId === id) store.put("pledges", { ...p, userId: "", anonymous: true, message: "" });
    store.delBlob(u.avatar);
    store.del("users", id);
  };

  return { ...deps, hasMail: !!deps.mail, settings, person, link, connection, friends, card, me, notify, notifyAll, audit, mail, resetLink, endSessions, comments, ownImage, eraseUser };
}
export type H = ReturnType<typeof helpers>;

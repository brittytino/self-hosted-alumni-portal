import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { PRESETS, defaultSettings } from "../../shared/presets";
import * as s from "../../shared/schemas";
import type { OrgInfo, User } from "../../shared/types";
import { hashPassword, newToken, sha256, verifyPassword } from "../crypto";
import { fail, must, now, read, type Ctx, type Env, type H } from "../context";

const SESSION_DAYS = 30;
export const COOKIE = "portal_session";

export function blankUser(u: Pick<User, "name" | "email" | "unit" | "cohort"> & Partial<User>): Omit<User, "id" | "createdAt"> {
  return {
    memberId: "", passwordHash: null, role: "member", status: "pending", kind: "alumni", avatar: null,
    headline: "", bio: "", company: "", designation: "", industry: "", city: "", country: "", phone: "", skills: [],
    links: { linkedin: "", github: "", website: "" }, emailAudience: "connections", phoneAudience: "private",
    openTo: { mentoring: false, hiring: false, work: false, volunteering: false }, mentorTopics: [], mentorCapacity: 2,
    consentAt: null, lastSeenAt: null, ...u,
  };
}

/** Fixed-window limiter. Enough for one process, which is how this server runs. */
function limiter(max: number, minutes: number) {
  const hits = new Map<string, { n: number; until: number }>();
  return (key: string) => {
    const t = Date.now();
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.until < t) hits.delete(k);
    const h = hits.get(key);
    if (!h || h.until < t) return void hits.set(key, { n: 1, until: t + minutes * 60_000 });
    if (++h.n > max) fail(429, `Too many attempts. Try again in ${Math.ceil((h.until - t) / 60_000)} minutes`);
  };
}

export function authRoutes(h: H) {
  const { store } = h;
  const app = new Hono<Env>();
  const perIp = limiter(30, 15);
  const perAccount = limiter(10, 15);
  const guard = (c: Ctx, account?: string) => {
    if (h.demo) return;
    perIp(c.env?.ip ?? "unknown");
    if (account) perAccount(account.toLowerCase());
  };

  const startSession = async (c: Ctx, userId: string) => {
    for (const x of store.all("sessions")) if (x.expiresAt < now()) store.del("sessions", x.id);
    const token = newToken();
    store.add("sessions", { id: await sha256(token), userId, expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString() });
    if (h.demo) return token;
    setCookie(c, COOKIE, token, { httpOnly: true, sameSite: "Lax", secure: h.secureCookies, path: "/", maxAge: SESSION_DAYS * 86400 });
    return undefined;
  };
  const hash = (p: string) => hashPassword(p, h.hashIterations);
  const emailTaken = (email: string) => store.all("users").some((u) => u.email === email);

  app.get("/org", (c) => {
    const { id: _i, createdAt: _c, ...org } = h.settings();
    const active = store.all("users").filter((u) => u.status === "active");
    const count = new Map<number, number>();
    for (const u of active) count.set(u.cohort, (count.get(u.cohort) ?? 0) + 1);
    return c.json<OrgInfo>({
      org, needsSetup: store.all("users").length === 0, demo: !!h.demo, mail: h.hasMail,
      cohorts: [...count].map(([year, n]) => ({ year, count: n })).sort((a, b) => a.year - b.year),
      stats: {
        members: active.length, cohorts: count.size,
        countries: new Set(active.map((u) => u.country).filter(Boolean)).size,
        mentors: active.filter((u) => u.openTo.mentoring).length,
      },
    });
  });

  app.post("/setup", async (c) => {
    guard(c);
    const d = await read(c, s.setupSchema);
    if (store.all("users").length) fail(409, "This portal is already set up");
    if (h.setupToken && d.token !== h.setupToken) fail(403, "That setup code doesn't match the one in the server log");
    const passwordHash = await hash(d.password);
    // Checked again because hashing yields to other requests.
    if (store.all("users").length) fail(409, "This portal is already set up");
    store.put("settings", { ...defaultSettings(d.orgType, d.orgName), id: "org", createdAt: now() });
    const user = store.add("users", blankUser({
      name: d.name, email: d.email, passwordHash, role: "admin", status: "active", kind: "staff",
      unit: PRESETS[d.orgType].units[0], cohort: new Date().getFullYear(), consentAt: now(),
    }));
    return c.json({ user: h.me(user), token: await startSession(c, user.id) });
  });

  app.post("/auth/register", async (c) => {
    guard(c);
    const d = await read(c, s.registerSchema);
    const org = h.settings();
    if (!store.all("users").length) fail(409, "This portal hasn't been set up yet");
    const findInvite = () => store.all("invites").find((i) => i.code === d.invite && i.uses < i.maxUses && (!i.expiresAt || i.expiresAt > now()));
    if (d.invite && !findInvite()) fail(400, "That invite code is invalid or has expired");
    if (org.registration === "invite" && !d.invite) fail(403, "You need an invite code to join");
    if (!org.units.includes(d.unit)) fail(400, `Choose a ${org.terms.unit.toLowerCase()} from the list`);
    const passwordHash = await hash(d.password);
    if (emailTaken(d.email)) fail(409, "An account with that email already exists. Try signing in");
    const invite = d.invite ? must(findInvite(), "That invite") : undefined;
    if (invite) store.put("invites", { ...invite, uses: invite.uses + 1 });
    const status = invite || org.registration === "open" ? "active" : "pending";
    const { invite: _i, consent: _c, password: _p, ...fields } = d;
    const user = store.add("users", blankUser({ ...fields, passwordHash, status, consentAt: now() }));
    if (status === "pending")
      for (const a of store.all("users")) if (a.role === "admin") h.notify(a.id, "New member to approve", `${user.name}, ${user.unit} ${user.cohort}`, "/admin/members");
    return c.json({ user: h.me(user), token: await startSession(c, user.id) });
  });

  app.post("/auth/login", async (c) => {
    const d = await read(c, s.loginSchema);
    guard(c, d.identifier);
    const key = d.identifier.toLowerCase();
    const matches = store.all("users").filter((u) => u.email === key || (u.memberId && u.memberId.toLowerCase() === key));
    // A member ID typed in by two people must not sign anyone in as the other.
    const user = matches.find((u) => u.email === key) ?? (matches.length === 1 ? matches[0] : undefined);
    if (!(await verifyPassword(d.password, user?.passwordHash ?? null)) || !user) return fail(401, "Those details don't match an account");
    if (user.status === "suspended") fail(403, "This account is suspended. Contact an administrator");
    return c.json({ user: h.me(user), token: await startSession(c, user.id) });
  });

  app.post("/auth/forgot", async (c) => {
    const d = await read(c, s.forgotSchema);
    guard(c, d.email);
    const user = store.all("users").find((u) => u.email === d.email && u.status !== "suspended");
    if (user && h.hasMail) {
      const url = await h.resetLink(user.id, 1);
      void h.mail(user.email, `Reset your ${h.settings().name} password`, `Hello ${user.name},\n\nSet a new password here. The link works once and expires in an hour:\n${url}\n\nIf you didn't ask for this, you can ignore this message.`);
    }
    return c.json({ ok: true });
  });

  app.post("/auth/reset", async (c) => {
    guard(c);
    const d = await read(c, s.resetSchema);
    const id = await sha256(d.token);
    const passwordHash = await hash(d.password);
    const r = store.get("resets", id);
    if (!r || r.expiresAt < now()) return fail(400, "This link has expired. Ask for a new one");
    const user = must(store.get("users", r.userId), "That account");
    if (user.status === "suspended") fail(403, "This account is suspended. Contact an administrator");
    store.del("resets", id);
    h.endSessions(user.id);
    const next = store.put("users", { ...user, passwordHash, consentAt: user.consentAt ?? now() });
    return c.json({ user: h.me(next), token: await startSession(c, user.id) });
  });
  return app;
}

/** For people who are signed in, including those still waiting for approval. */
export function accountRoutes(h: H) {
  const { store } = h;
  const app = new Hono<Env>();
  app.get("/me", (c) => {
    const u = c.get("user");
    if (!u.lastSeenAt || Date.now() - Date.parse(u.lastSeenAt) > 3600_000) store.put("users", { ...u, lastSeenAt: now() });
    return c.json(h.me(u));
  });
  app.post("/auth/logout", (c) => {
    store.del("sessions", c.get("sessionId"));
    if (!h.demo) deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ ok: true });
  });
  app.post("/me/password", async (c) => {
    const d = await read(c, s.passwordSchema);
    if (!(await verifyPassword(d.current, c.get("user").passwordHash))) fail(403, "Your current password doesn't match");
    const passwordHash = await hashPassword(d.next, h.hashIterations);
    store.put("users", { ...must(store.get("users", c.get("user").id)), passwordHash });
    h.endSessions(c.get("user").id, c.get("sessionId"));
    return c.json({ ok: true });
  });
  app.get("/me/export", (c) => {
    const u = c.get("user");
    const mine = <T extends object>(rows: T[], keys: string[]) => rows.filter((r) => keys.some((k) => (r as Record<string, unknown>)[k] === u.id));
    const chats = store.all("conversations").filter((x) => x.members.includes(u.id));
    return c.json({
      exportedAt: now(), account: h.me(u),
      posts: mine(store.all("posts"), ["authorId"]).map(({ likes, comments: _c, ...p }) => ({ ...p, likes: likes.length })),
      comments: store.all("posts").flatMap((p) => p.comments.filter((x) => x.authorId === u.id).map((x) => ({ postId: p.id, body: x.body, at: x.at }))),
      questions: mine(store.all("questions"), ["authorId"]).map((q) => ({ title: q.title, body: q.body, tags: q.tags, at: q.createdAt })),
      answers: store.all("questions").flatMap((q) => q.answers.filter((a) => a.authorId === u.id).map((a) => ({ question: q.title, body: a.body, at: a.at }))),
      jobs: mine(store.all("jobs"), ["authorId"]).map(({ applications: _a, savedBy: _s, ...j }) => j),
      applications: store.all("jobs").flatMap((j) => j.applications.filter((a) => a.userId === u.id).map((a) => ({ job: j.title, company: j.company, ...a }))),
      events: store.all("events").filter((e) => e.going.includes(u.id) || e.waitlist.includes(u.id)).map((e) => ({ title: e.title, startsAt: e.startsAt, checkedIn: e.checkedIn.includes(u.id) })),
      connections: h.friends(u.id).map((id) => h.person(id).name),
      mentorships: mine(store.all("mentorships"), ["mentorId", "menteeId"]),
      pledges: mine(store.all("pledges"), ["userId"]), businesses: mine(store.all("businesses"), ["ownerId"]),
      messages: store.all("messages").filter((m) => chats.some((x) => x.id === m.conversationId)).map((m) => ({ sentByMe: m.from === u.id, body: m.body, at: m.createdAt })),
    });
  });
  app.post("/me/delete", async (c) => {
    const d = await read(c, s.confirmSchema);
    const u = c.get("user");
    if (!(await verifyPassword(d.password, u.passwordHash))) fail(403, "That password doesn't match");
    if (u.role === "admin" && store.all("users").filter((x) => x.role === "admin" && x.status === "active").length === 1)
      fail(409, "You're the only administrator. Make someone else an administrator first");
    h.eraseUser(u.id);
    if (!h.demo) deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ ok: true });
  });
  return app;
}

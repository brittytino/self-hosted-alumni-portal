import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../server/app";
import { seed } from "../server/seed";
import { Store } from "../server/store";

const PW = "correct horse battery";
type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any
let store: Store;
let app: ReturnType<typeof createApp>;
let mails: { to: string; subject: string; text: string }[];

/** A signed-in browser: remembers its cookie. */
class Client {
  cookie = "";
  constructor(private ip = "1.1.1.1") {}
  async call(method: string, path: string, body?: unknown, headers: Record<string, string> = { "x-portal": "1" }) {
    const res = await app.request(`/api${path}`, { method, headers: { ...headers, cookie: this.cookie, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }, { ip: this.ip });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    return { status: res.status, body: (await res.json().catch(() => null)) as Json, res };
  }
  get = (p: string) => this.call("GET", p);
  post = (p: string, b: unknown = {}) => this.call("POST", p, b);
  patch = (p: string, b: unknown) => this.call("PATCH", p, b);
  put = (p: string, b: unknown) => this.call("PUT", p, b);
  del = (p: string) => this.call("DELETE", p);
}

let admin: Client;
async function join(name: string, extra = {}): Promise<Client & { id: string }> {
  const c = new Client(name);
  const r = await c.post("/auth/register", { name, email: `${name}@test.org`, password: PW, unit: "Commerce", cohort: 2020, consent: true, ...extra });
  expect(r.status).toBe(200);
  return Object.assign(c, { id: r.body.user.id as string });
}
async function member(name: string) {
  const c = await join(name);
  await admin.patch(`/admin/members/${c.id}`, { status: "active" });
  return c;
}

beforeEach(async () => {
  store = new Store();
  mails = [];
  app = createApp({ store, baseUrl: "https://p.test", setupToken: "code", secureCookies: true, hashIterations: 1000, mail: async (to, subject, text) => void mails.push({ to, subject, text }) });
  admin = new Client("admin");
  const r = await admin.post("/setup", { token: "code", orgName: "Test", orgType: "college", name: "Root", email: "root@test.org", password: PW });
  expect(r.status).toBe(200);
});

describe("accounts", () => {
  it("sets up once, and only with the right code", async () => {
    expect((await new Client().post("/setup", { token: "code", orgName: "X", orgType: "college", name: "E", email: "e@test.org", password: PW })).status).toBe(409);
    app = createApp({ store: new Store(), baseUrl: "", setupToken: "code", hashIterations: 1000 });
    expect((await new Client().post("/setup", { token: "nope", orgName: "X", orgType: "college", name: "E", email: "e@test.org", password: PW })).status).toBe(403);
  });
  it("keeps new members out until approved, and mails them when they are", async () => {
    const a = await join("ana");
    expect((await a.get("/me")).body.status).toBe("pending");
    expect((await a.get("/members")).status).toBe(403);
    await admin.patch(`/admin/members/${a.id}`, { status: "active" });
    expect((await a.get("/members")).status).toBe(200);
    expect(mails[0].to).toBe("ana@test.org");
  });
  it("requires consent and rejects duplicate emails", async () => {
    const base = { name: "A", email: "a@test.org", password: PW, unit: "Commerce", cohort: 2020 };
    expect((await new Client().post("/auth/register", base)).status).toBe(400);
    await new Client().post("/auth/register", { ...base, consent: true });
    expect((await new Client().post("/auth/register", { ...base, email: "A@Test.org", consent: true })).status).toBe(409);
  });
  it("can't register into a privileged role", async () => {
    const a = await join("eve", { role: "admin", status: "active" });
    expect((await a.get("/me")).body).toMatchObject({ role: "member", status: "pending" });
  });
  it("signs in by email or member ID, and refuses an ambiguous ID", async () => {
    await join("a1", { memberId: "X1" });
    expect((await new Client().post("/auth/login", { identifier: "x1", password: PW })).status).toBe(200);
    await join("a2", { memberId: "X1" });
    expect((await new Client().post("/auth/login", { identifier: "x1", password: PW })).status).toBe(401);
    expect((await new Client().post("/auth/login", { identifier: "a1@test.org", password: "wrong" })).status).toBe(401);
  });
  it("sets a protected cookie and never returns the password hash", async () => {
    const r = await new Client().post("/auth/login", { identifier: "root@test.org", password: PW });
    expect(r.res.headers.get("set-cookie")).toMatch(/HttpOnly.*Secure.*SameSite=Lax/i);
    expect(JSON.stringify(r.body)).not.toMatch(/passwordHash|token/);
    expect(JSON.stringify((await admin.get("/admin/members")).body)).not.toContain("passwordHash");
  });
  it("blocks writes without the portal header", async () => {
    expect((await admin.call("POST", "/posts", { body: "hi" }, {})).status).toBe(403);
  });
  it("slows down password guessing", async () => {
    const c = new Client("9.9.9.9");
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await c.post("/auth/login", { identifier: "root@test.org", password: "x" })).status;
    expect(last).toBe(429);
  });
  it("resets a password once, ending old sessions, without revealing who exists", async () => {
    const a = await member("ana");
    mails = [];
    expect((await new Client().post("/auth/forgot", { email: "ghost@test.org" })).body).toEqual({ ok: true });
    expect(mails).toHaveLength(0);
    await new Client().post("/auth/forgot", { email: "ana@test.org" });
    const token = mails[0].text.match(/token=(\w+)/)![1];
    expect((await new Client().post("/auth/reset", { token, password: "a brand new one" })).status).toBe(200);
    expect((await new Client().post("/auth/reset", { token, password: "a brand new two" })).status).toBe(400);
    expect((await a.get("/me")).status).toBe(401);
  });
  it("honours invite limits", async () => {
    await admin.patch("/admin/settings", { registration: "invite" });
    const { body: inv } = await admin.post("/admin/invites", { label: "x", maxUses: 1 });
    const reg = (n: string, invite?: string) => new Client().post("/auth/register", { name: n, email: `${n}@test.org`, password: PW, unit: "Commerce", cohort: 2020, consent: true, invite });
    expect((await reg("a")).status).toBe(403);
    expect((await reg("b", inv.code)).body.user.status).toBe("active");
    expect((await reg("c", inv.code)).status).toBe(400);
  });
  it("suspension ends sessions immediately", async () => {
    const a = await member("ana");
    await admin.patch(`/admin/members/${a.id}`, { status: "suspended" });
    expect((await a.get("/me")).status).toBe(401);
    expect((await new Client().post("/auth/login", { identifier: "ana@test.org", password: PW })).status).toBe(403);
  });
  it("exports and erases a member's data", async () => {
    const [a, b] = [await member("ana"), await member("ben")];
    const { body: post } = await b.post("/posts", { body: "hello" });
    await a.post(`/posts/${post.id}/comments`, { body: "from ana" });
    await a.post(`/posts/${post.id}/like`);
    expect((await a.get("/me/export")).body.comments).toHaveLength(1);
    expect((await a.post("/me/delete", { password: "wrong" })).status).toBe(403);
    expect((await a.post("/me/delete", { password: PW })).status).toBe(200);
    const { body } = await b.get("/posts");
    expect(body.posts[0]).toMatchObject({ likes: 0, comments: [] });
    const rest = JSON.stringify((["users", "posts", "connections", "sessions", "notices"] as const).map((k) => store.all(k).filter((x) => !("body" in x && x.id !== post.id))));
    expect(rest).not.toContain(a.id);
  });
  it("won't let the only administrator leave", async () => {
    expect((await admin.post("/me/delete", { password: PW })).status).toBe(409);
    expect((await admin.patch(`/admin/members/${(await admin.get("/me")).body.id}`, { role: "member" })).status).toBe(400);
  });
});

describe("privacy", () => {
  it("shows contact details only to the audience a member chose", async () => {
    const [a, b] = [await member("ana"), await member("ben")];
    await a.patch("/me", { phone: "123", phoneAudience: "private" });
    expect((await b.get(`/members/${a.id}`)).body).toMatchObject({ email: null, phone: null, connection: "none" });
    await b.post(`/connections/${a.id}`);
    expect((await b.get(`/members/${a.id}`)).body.email).toBeNull();
    await a.post(`/connections/${b.id}`);
    expect((await b.get(`/members/${a.id}`)).body).toMatchObject({ email: "ana@test.org", phone: null, connection: "connected" });
    expect(JSON.stringify((await b.get("/members")).body)).not.toContain("@test.org");
  });
  it("a partial profile update leaves other fields alone", async () => {
    const a = await member("ana");
    await a.patch("/me", { bio: "Long bio", skills: ["x"] });
    await a.patch("/me", { city: "Pune" });
    expect((await a.get("/me")).body).toMatchObject({ bio: "Long bio", skills: ["x"], city: "Pune" });
  });
  it("rejects script links and other people's images", async () => {
    const [a, b] = [await member("ana"), await member("ben")];
    expect((await a.patch("/me", { links: { website: "javascript:alert(1)" } })).status).toBe(400);
    const up = await app.request("/api/images", { method: "POST", headers: { "x-portal": "1", cookie: a.cookie, "content-type": "image/png" }, body: new Uint8Array([0x89, 0x50, 1, 2]) });
    const { id } = await up.json();
    expect((await b.patch("/me", { avatar: id })).status).toBe(400);
    expect((await a.patch("/me", { avatar: id })).status).toBe(200);
    expect((await app.request(`/api/images/${id}`)).status).toBe(401);
    const bad = await app.request("/api/images", { method: "POST", headers: { "x-portal": "1", cookie: a.cookie, "content-type": "image/png" }, body: "<svg>" });
    expect(bad.status).toBe(400);
  });
  it("keeps conversations between their two members", async () => {
    const [a, b, x] = [await member("ana"), await member("ben"), await member("xi")];
    const { body: conv } = await a.post(`/conversations/with/${b.id}`);
    await a.post(`/conversations/${conv.id}`, { body: "hi" });
    expect((await b.get("/conversations")).body[0]).toMatchObject({ unread: true, lastBody: "hi" });
    expect((await b.get(`/conversations/${conv.id}`)).body.messages).toHaveLength(1);
    expect((await b.get("/conversations")).body[0].unread).toBe(false);
    expect((await x.get(`/conversations/${conv.id}`)).status).toBe(404);
    expect((await x.post(`/conversations/${conv.id}`, { body: "yo" })).status).toBe(404);
    expect((await admin.get(`/conversations/${conv.id}`)).status).toBe(404);
  });
});

describe("features", () => {
  const event = (o = {}) => ({ title: "Meet", description: "d", category: "reunion", mode: "online", url: "https://x.test/join", startsAt: "2099-01-01T10:00:00Z", endsAt: "2099-01-01T12:00:00Z", capacity: 1, ...o });
  const job = { title: "Dev", company: "Co", type: "full-time", workplace: "remote", description: "d" };

  it("runs a waiting list and hides the joining link", async () => {
    const [a, b] = [await member("ana"), await member("ben")];
    expect((await a.post("/events", event())).status).toBe(403);
    const { body: e } = await admin.post("/events", event());
    expect((await a.get(`/events/${e.id}`)).body.url).toBe("");
    expect((await a.post(`/events/${e.id}/rsvp`)).body).toMatchObject({ mine: "going", url: "https://x.test/join" });
    expect((await b.post(`/events/${e.id}/rsvp`)).body).toMatchObject({ mine: "waitlist", url: "" });
    await a.post(`/events/${e.id}/rsvp`);
    expect((await b.get(`/events/${e.id}`)).body.mine).toBe("going");
    expect((await b.get("/notices")).body.some((n: Json) => n.title === "A place opened up")).toBe(true);
    expect((await a.get(`/events/${e.id}`)).body.attendees).toBeUndefined();
    expect((await admin.post(`/events/${e.id}/checkin/${b.id}`)).body.attendees[0].checkedIn).toBe(true);
    expect((await admin.post("/events", event({ endsAt: "2098-01-01T00:00:00Z" }))).status).toBe(400);
  });
  it("shows applications only to the person hiring", async () => {
    const [a, b, x] = [await member("ana"), await member("ben"), await member("xi")];
    const { body: j } = await a.post("/jobs", job);
    expect((await b.post(`/jobs/${j.id}/apply`, { note: "me" })).body.applied).toBe("sent");
    expect((await b.post(`/jobs/${j.id}/apply`, { note: "me" })).status).toBe(409);
    expect((await a.get(`/jobs/${j.id}`)).body.applications[0].email).toBe("ben@test.org");
    expect((await x.get(`/jobs/${j.id}`)).body).toMatchObject({ applicants: 0 });
    expect((await x.get(`/jobs/${j.id}`)).body.applications).toBeUndefined();
    expect((await admin.get(`/jobs/${j.id}`)).body.applications).toBeUndefined();
    expect((await x.put(`/jobs/${j.id}`, job)).status).toBe(403);
    await a.post(`/jobs/${j.id}/applications/${b.id}`, { status: "hired" });
    expect((await b.get(`/jobs/${j.id}`)).body.applied).toBe("hired");
  });
  it("limits mentoring to a mentor's capacity", async () => {
    const [m, a, b] = [await member("mo"), await member("ana"), await member("ben")];
    expect((await a.post("/mentorship", { mentorId: m.id, topic: "t", goal: "g" })).status).toBe(409);
    await m.patch("/me", { openTo: { mentoring: true, hiring: false, work: false, volunteering: false }, mentorCapacity: 1 });
    const { body: r1 } = await a.post("/mentorship", { mentorId: m.id, topic: "t", goal: "g" });
    const { body: r2 } = await b.post("/mentorship", { mentorId: m.id, topic: "t", goal: "g" });
    expect((await a.post(`/mentorship/${r1.id}`, { status: "active" })).status).toBe(403);
    expect((await m.post(`/mentorship/${r1.id}`, { status: "active" })).status).toBe(200);
    expect((await m.post(`/mentorship/${r2.id}`, { status: "active" })).status).toBe(409);
    expect((await m.post(`/mentorship/${r1.id}`, { status: "completed" })).status).toBe(200);
  });
  it("accepts answers only from the asker", async () => {
    const [a, b] = [await member("ana"), await member("ben")];
    const { body: q } = await a.post("/questions", { title: "t", body: "b", tags: ["X", "x"] });
    expect(q.tags).toEqual(["x"]);
    const { body: q2 } = await b.post(`/questions/${q.id}/answers`, { body: "ans" });
    expect((await b.post(`/questions/${q.id}/answers/${q2.answers[0].id}/accept`)).status).toBe(403);
    expect((await a.post(`/questions/${q.id}/answers/${q2.answers[0].id}/accept`)).body.acceptedId).toBe(q2.answers[0].id);
    expect((await a.del(`/questions/${q.id}/answers/${q2.answers[0].id}`)).status).toBe(403);
  });
  it("records pledges without exposing anonymous givers", async () => {
    const [a, b] = [await member("ana"), await member("ben")];
    const { body: x } = await admin.post("/campaigns", { title: "Fund", story: "s", goal: 100 });
    await a.post(`/campaigns/${x.id}/pledges`, { amount: 40, anonymous: true });
    const { body: seen } = await b.get(`/campaigns/${x.id}`);
    expect(seen).toMatchObject({ pledged: 40, received: 0 });
    expect(JSON.stringify(seen.recent)).not.toMatch(/ana/);
    const p = store.all("pledges")[0];
    await admin.post(`/admin/pledges/${p.id}/toggle`);
    expect((await b.get(`/campaigns/${x.id}`)).body.received).toBe(40);
    expect((await a.del(`/pledges/${p.id}`)).status).toBe(409);
  });
  it("hides poll results until you vote", async () => {
    const a = await member("ana");
    const { body: p } = await admin.post("/polls", { question: "q", options: ["a", "b"] });
    expect((await a.get("/polls")).body[0].counts).toBeNull();
    expect((await a.post(`/polls/${p.id}/vote`, { option: 5 })).status).toBe(400);
    expect((await a.post(`/polls/${p.id}/vote`, { option: 1 })).body.counts).toEqual([0, 1]);
  });
  it("only group members can post in a group", async () => {
    const [a, b] = [await member("ana"), await member("ben")];
    expect((await a.post("/groups", { name: "g", description: "d", type: "chapter" })).status).toBe(403);
    const { body: g } = await a.post("/groups", { name: "g", description: "d", type: "interest" });
    expect((await b.post("/posts", { body: "x", groupId: g.id })).status).toBe(403);
    await b.post(`/groups/${g.id}/join`);
    expect((await b.post("/posts", { body: "x", groupId: g.id })).body.group.name).toBe("g");
  });
  it("pages the feed without gaps or repeats", async () => {
    for (let i = 0; i < 20; i++) store.add("posts", { authorId: "", groupId: null, body: String(i), image: null, likes: [], comments: [], pinned: i === 3, createdAt: new Date(1e12 + i).toISOString() });
    const one = (await admin.get("/posts")).body;
    const two = (await admin.get(`/posts?before=${one.next}`)).body;
    const all = [...one.posts, ...two.posts].map((p: Json) => p.body);
    expect(new Set(all).size).toBe(20);
    expect(all).toHaveLength(20);
    expect(all[0]).toBe("3");
    expect(two.next).toBeNull();
  });
});

describe("administration", () => {
  it("is closed to members, and mostly closed to moderators", async () => {
    const a = await member("ana");
    for (const p of ["overview", "members", "reports", "audit", "pledges", "invites", "engagement"]) expect((await a.get(`/admin/${p}`)).status).toBe(403);
    await admin.patch(`/admin/members/${a.id}`, { role: "moderator" });
    expect((await a.get("/admin/reports")).status).toBe(200);
    expect((await a.get("/admin/members")).status).toBe(403);
    expect((await a.patch("/admin/settings", { name: "Mine" })).status).toBe(403);
  });
  it("closes a module's API when it is turned off", async () => {
    await admin.patch("/admin/settings", { modules: ["feed"] });
    expect((await admin.get("/jobs")).status).toBe(404);
    expect((await admin.get("/posts")).status).toBe(200);
    expect((await admin.get("/home")).body.jobs).toEqual([]);
  });
  it("imports members, who claim accounts through a link", async () => {
    const row = { name: "Zed", email: "zed@test.org", unit: "Commerce", cohort: 2011 };
    const { body } = await admin.post("/admin/import", { rows: [row, row, { ...row, email: "q@test.org", unit: "Nope" }, { ...row, email: "typo" }] });
    expect(body.created).toHaveLength(1);
    expect(body.skipped.map((x: Json) => x.reason)).toEqual(["Already has an account", expect.stringContaining("Nope"), "email: Enter a valid email"]);
    expect((await new Client().post("/auth/login", { identifier: "zed@test.org", password: "anything at all" })).status).toBe(401);
    const token = body.created[0].link.split("token=")[1];
    expect((await new Client().post("/auth/reset", { token, password: PW })).body.user.name).toBe("Zed");
  });
  it("reviews and removes reported content", async () => {
    const a = await member("ana");
    const { body: p } = await a.post("/posts", { body: "spam" });
    await a.post("/reports", { target: "posts", targetId: p.id, reason: "spam" });
    const { body: reports } = await admin.get("/admin/reports");
    expect(reports[0].excerpt).toBe("spam");
    await admin.post(`/admin/reports/${reports[0].id}/remove`);
    expect((await a.get("/posts")).body.posts).toHaveLength(0);
    expect((await admin.get("/admin/audit")).body[0].action).toBe("Removed reported content");
  });
  it("answers every read on the sample data", async () => {
    store = new Store();
    await seed(store);
    app = createApp({ store, baseUrl: "", hashIterations: 1000 });
    const c = new Client();
    await c.post("/auth/login", { identifier: "admin@example.org", password: "demo-password" });
    for (const p of ["/org", "/home", "/members", "/connections", "/posts", "/news", "/events", "/events?when=past", "/jobs", "/questions", "/groups", "/mentorship", "/conversations", "/campaigns", "/polls", "/businesses", "/notices", "/search?q=design", "/me/export",
      "/admin/overview", "/admin/members", "/admin/reports", "/admin/invites", "/admin/pledges", "/admin/audit", "/admin/engagement?from=2000-01-01&to=2100-01-01"])
      expect((await c.get(p)).status, p).toBe(200);
    for (const [k, base] of [["events", "/events"], ["jobs", "/jobs"], ["questions", "/questions"], ["groups", "/groups"], ["news", "/news"], ["campaigns", "/campaigns"], ["users", "/verify"]] as const)
      for (const x of store.all(k)) if (!("status" in x) || x.status === "active") expect((await c.get(`${base}/${x.id}`)).status).toBe(200);
  });
});

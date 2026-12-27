import { Hono } from "hono";
import * as s from "../../shared/schemas";
import type { Campaign, CampaignView, Conversation, ConversationView, Mentorship, MentorshipView, Poll, PollView, User } from "../../shared/types";
import { byNewest, canEdit, fail, must, now, read, requireRole, type Env, type H } from "../context";

export function communityRoutes(h: H) {
  const { store } = h;
  const app = new Hono<Env>();

  /* ---- Mentorship ---- */
  const load = (mentorId: string) => store.all("mentorships").filter((m) => m.mentorId === mentorId && m.status === "active").length;
  const mView = (m: Mentorship, me: User): MentorshipView => ({ ...m, mentor: h.person(m.mentorId), mentee: h.person(m.menteeId), role: m.mentorId === me.id ? "mentor" : "mentee" });
  app.get("/mentorship", (c) => {
    const me = c.get("user");
    const all = store.all("mentorships");
    return c.json({
      mentors: store.all("users").filter((u) => u.status === "active" && u.openTo.mentoring && u.id !== me.id).map((u) => ({
        ...h.card(u, me), openSlots: Math.max(0, u.mentorCapacity - load(u.id)),
        requested: all.some((m) => m.menteeId === me.id && m.mentorId === u.id && (m.status === "requested" || m.status === "active")),
      })).sort((a, b) => Number(b.openSlots > 0) - Number(a.openSlots > 0) || a.name.localeCompare(b.name)),
      mine: all.filter((m) => m.menteeId === me.id || m.mentorId === me.id).sort(byNewest).map((m) => mView(m, me)),
    });
  });
  app.post("/mentorship", async (c) => {
    const me = c.get("user");
    const d = await read(c, s.mentorshipSchema);
    const mentor = must(store.get("users", d.mentorId), "That mentor");
    if (mentor.id === me.id) fail(400, "You can't mentor yourself");
    if (mentor.status !== "active" || !mentor.openTo.mentoring) fail(409, `${mentor.name} isn't taking mentees right now`);
    if (load(mentor.id) >= mentor.mentorCapacity) fail(409, `${mentor.name} has no open places`);
    if (store.all("mentorships").some((m) => m.menteeId === me.id && m.mentorId === mentor.id && (m.status === "requested" || m.status === "active"))) fail(409, "You already have a request with this mentor");
    h.notify(mentor.id, `${me.name} asked you to mentor them`, d.topic, "/mentorship?tab=mine");
    return c.json(mView(store.add("mentorships", { ...d, menteeId: me.id, status: "requested" }), me));
  });
  app.post("/mentorship/:id", async (c) => {
    const me = c.get("user");
    const { status } = await read(c, s.mentorshipStatusSchema);
    const m = must(store.get("mentorships", c.req.param("id")), "That mentorship");
    if (m.mentorId !== me.id && m.menteeId !== me.id) fail(403, "You're not part of this mentorship");
    if (status === "completed") {
      if (m.status !== "active") fail(409, "Only an active mentorship can be completed");
    } else {
      if (m.status !== "requested") fail(409, "This request was already answered");
      // A mentee may withdraw their own request, but only the mentor can accept it.
      if (status === "active" && m.mentorId !== me.id) fail(403, "Only the mentor can accept");
      if (status === "active" && load(me.id) >= me.mentorCapacity) fail(409, "You've reached the number of mentees you set in your profile");
    }
    const other = m.mentorId === me.id ? m.menteeId : m.mentorId;
    h.notify(other, status === "active" ? `${me.name} accepted your mentorship request` : status === "completed" ? `${me.name} marked your mentorship complete` : `Mentorship request with ${me.name} closed`, m.topic, "/mentorship?tab=mine");
    return c.json(mView(store.put("mentorships", { ...m, status }), me));
  });

  /* ---- Messages ---- */
  const convo = (id: string, me: User): Conversation => {
    const x = must(store.get("conversations", id), "That conversation");
    return x.members.includes(me.id) ? x : fail(404, "That conversation no longer exists");
  };
  const cView = (x: Conversation, me: User): ConversationView => ({
    id: x.id, person: h.person(x.members.find((m) => m !== me.id) ?? me.id), lastAt: x.lastAt, lastBody: x.lastBody,
    unread: !!x.lastBody && x.lastAt > (x.readAt[me.id] ?? ""),
  });
  app.get("/conversations", (c) => c.json(store.all("conversations").filter((x) => x.members.includes(c.get("user").id) && x.lastBody).sort((a, b) => b.lastAt.localeCompare(a.lastAt)).map((x) => cView(x, c.get("user")))));
  app.post("/conversations/with/:uid", (c) => {
    const me = c.get("user");
    const other = must(store.get("users", c.req.param("uid")), "That member");
    if (other.id === me.id || other.status !== "active") fail(400, "You can't message this member");
    const x = store.all("conversations").find((k) => k.members.includes(me.id) && k.members.includes(other.id)) ??
      store.add("conversations", { members: [me.id, other.id], lastAt: now(), lastBody: "", readAt: {} });
    return c.json(cView(x, me));
  });
  app.get("/conversations/:id", (c) => {
    const me = c.get("user");
    const x = convo(c.req.param("id"), me);
    if (x.lastAt > (x.readAt[me.id] ?? "")) store.put("conversations", { ...x, readAt: { ...x.readAt, [me.id]: now() } });
    return c.json({ ...cView(x, me), messages: store.all("messages").filter((m) => m.conversationId === x.id).slice(-200).map((m) => ({ id: m.id, body: m.body, at: m.createdAt, mine: m.from === me.id })) });
  });
  app.post("/conversations/:id", async (c) => {
    const me = c.get("user");
    const { body } = await read(c, s.bodySchema);
    const x = convo(c.req.param("id"), me);
    const other = store.get("users", x.members.find((m) => m !== me.id) ?? "");
    if (other?.status !== "active") fail(409, "This member is no longer active");
    const m = store.add("messages", { conversationId: x.id, from: me.id, body });
    store.put("conversations", { ...x, lastAt: m.createdAt, lastBody: body.slice(0, 140), readAt: { ...x.readAt, [me.id]: m.createdAt } });
    return c.json({ id: m.id, body, at: m.createdAt, mine: true });
  });

  /* ---- Giving. Records pledges; it never handles card details or moves money. ---- */
  const campaign = (id: string) => must(store.get("campaigns", id), "That campaign");
  const gView = (x: Campaign, me: User): CampaignView => {
    const rows = store.all("pledges").filter((p) => p.campaignId === x.id).sort(byNewest);
    const sum = (l: typeof rows) => l.reduce((n, p) => n + p.amount, 0);
    return {
      ...x, pledged: sum(rows), received: sum(rows.filter((p) => p.status === "received")), supporters: rows.length, myPledges: rows.filter((p) => p.userId === me.id),
      recent: rows.slice(0, 8).map((p) => ({ name: p.anonymous ? "Anonymous" : h.person(p.userId).name, person: p.anonymous ? null : h.person(p.userId), amount: p.amount, message: p.message, at: p.createdAt })),
    };
  };
  app.get("/campaigns", (c) => c.json(store.all("campaigns").sort((a, b) => Number(b.open) - Number(a.open) || byNewest(a, b)).map((x) => gView(x, c.get("user")))));
  app.get("/campaigns/:id", (c) => c.json(gView(campaign(c.req.param("id")), c.get("user"))));
  app.post("/campaigns", async (c) => {
    requireRole(c.get("user"), "admin");
    const d = await read(c, s.campaignSchema);
    h.ownImage(d.image, c.get("user"));
    return c.json(gView(store.add("campaigns", { ...d, authorId: c.get("user").id }), c.get("user")));
  });
  app.put("/campaigns/:id", async (c) => {
    requireRole(c.get("user"), "admin");
    const d = await read(c, s.campaignSchema);
    const x = campaign(c.req.param("id"));
    h.ownImage(d.image, c.get("user"), x.image);
    return c.json(gView(store.put("campaigns", { ...x, ...d }), c.get("user")));
  });
  app.post("/campaigns/:id/pledges", async (c) => {
    const me = c.get("user");
    const d = await read(c, s.pledgeSchema);
    const x = campaign(c.req.param("id"));
    if (!x.open || (x.endsAt && x.endsAt < now())) fail(409, "This campaign is closed");
    store.add("pledges", { ...d, campaignId: x.id, userId: me.id, status: "pledged" });
    for (const a of store.all("users")) if (a.role === "admin" && a.id !== me.id) h.notify(a.id, "New pledge", x.title, "/admin/pledges");
    return c.json(gView(x, me));
  });
  app.delete("/pledges/:id", (c) => {
    const p = must(store.get("pledges", c.req.param("id")), "That pledge");
    if (p.userId !== c.get("user").id) fail(403, "You can only withdraw your own pledge");
    if (p.status === "received") fail(409, "This contribution was already received. Contact an administrator");
    store.del("pledges", p.id);
    return c.json({ ok: true });
  });

  /* ---- Polls ---- */
  const poll = (id: string) => must(store.get("polls", id), "That poll");
  const pView = (p: Poll, me: User): PollView => {
    const { votes, ...rest } = p;
    const closed = !!p.closesAt && p.closesAt < now();
    const myVote = votes[me.id] ?? null;
    // Results stay hidden until you vote, so early answers don't steer later ones.
    const counts = myVote !== null || closed || me.role !== "member" ? p.options.map((_, i) => Object.values(votes).filter((v) => v === i).length) : null;
    return { ...rest, counts, total: Object.keys(votes).length, myVote, closed };
  };
  app.get("/polls", (c) => c.json(store.all("polls").sort(byNewest).map((p) => pView(p, c.get("user")))));
  app.post("/polls", async (c) => {
    requireRole(c.get("user"), "moderator");
    const d = await read(c, s.pollSchema);
    return c.json(pView(store.add("polls", { ...d, authorId: c.get("user").id, votes: {} }), c.get("user")));
  });
  app.post("/polls/:id/vote", async (c) => {
    const { option } = await read(c, s.voteSchema);
    const p = poll(c.req.param("id"));
    if (p.closesAt && p.closesAt < now()) fail(409, "This poll is closed");
    if (option >= p.options.length) fail(400, "Pick one of the options");
    return c.json(pView(store.put("polls", { ...p, votes: { ...p.votes, [c.get("user").id]: option } }), c.get("user")));
  });
  app.delete("/polls/:id", (c) => {
    requireRole(c.get("user"), "moderator");
    store.del("polls", poll(c.req.param("id")).id);
    return c.json({ ok: true });
  });

  /* ---- Member businesses ---- */
  app.get("/businesses", (c) => c.json(store.all("businesses").sort(byNewest).map((b) => ({ ...b, owner: h.person(b.ownerId), canEdit: canEdit(c.get("user"), b.ownerId) }))));
  app.post("/businesses", async (c) => c.json(store.add("businesses", { ...(await read(c, s.businessSchema)), ownerId: c.get("user").id })));
  app.on(["PUT", "DELETE"], "/businesses/:id", async (c) => {
    const d = c.req.method === "PUT" ? await read(c, s.businessSchema) : null;
    const b = must(store.get("businesses", c.req.param("id") ?? ""), "That business");
    if (!canEdit(c.get("user"), b.ownerId)) fail(403, "You can only change your own listing");
    if (d) return c.json(store.put("businesses", { ...b, ...d }));
    store.del("businesses", b.id);
    return c.json({ ok: true });
  });
  return app;
}

import { Hono } from "hono";
import * as s from "../../shared/schemas";
import type { EventItem, EventView, Group, GroupView, Job, JobView, Post, PostView, Question, QuestionView, User } from "../../shared/types";
import { byNewest, canEdit, fail, isStaff, must, now, read, requireRole, toggle, type Env, type H } from "../context";

export function eventView(h: H, e: EventItem, me: User, full = false): EventView {
  const { going, waitlist, checkedIn, ...rest } = e;
  const mine = going.includes(me.id) ? "going" : waitlist.includes(me.id) ? "waitlist" : null;
  return {
    ...rest,
    // The joining link is for people who are coming, not everyone browsing.
    url: mine === "going" || isStaff(me) ? e.url : "",
    going: going.length, waiting: waitlist.length, mine, people: going.slice(0, 8).map(h.person),
    ...(full && isStaff(me) ? { attendees: going.map((id) => ({ ...h.person(id), checkedIn: checkedIn.includes(id) })) } : {}),
  };
}
export function jobView(h: H, j: Job, me: User, full = false): JobView {
  const { applications, savedBy, ...rest } = j;
  const edit = canEdit(me, j.authorId);
  return {
    ...rest, author: h.person(j.authorId), saved: savedBy.includes(me.id), canEdit: edit, applicants: edit ? applications.length : 0,
    applied: applications.find((a) => a.userId === me.id)?.status ?? null,
    // Only the poster reads applications; staff can edit a listing but not see who applied.
    ...(full && me.id === j.authorId ? { applications: applications.map((a) => ({ ...a, person: h.person(a.userId), email: h.store.get("users", a.userId)?.email ?? "" })) } : {}),
  };
}

export function contentRoutes(h: H) {
  const { store } = h;
  const app = new Hono<Env>();

  /* ---- Feed ---- */
  const postView = (p: Post, me: User): PostView => {
    const { likes, comments, authorId, ...rest } = p;
    const g = p.groupId ? store.get("groups", p.groupId) : undefined;
    return { ...rest, author: h.person(authorId), likes: likes.length, liked: likes.includes(me.id), comments: h.comments(comments, me), canEdit: canEdit(me, authorId), group: g ? { id: g.id, name: g.name } : null };
  };
  const post = (id: string) => must(store.get("posts", id), "That post");
  app.get("/posts", (c) => {
    const { group, author, before } = c.req.query();
    const rows = store.all("posts")
      .filter((p) => (!group || p.groupId === group) && (!author || p.authorId === author) && (!before || p.createdAt < before || p.pinned))
      .sort(byNewest);
    const top = before ? [] : rows.filter((p) => p.pinned);
    const rest = rows.filter((p) => !p.pinned);
    return c.json({ posts: [...top, ...rest.slice(0, 15)].map((p) => postView(p, c.get("user"))), next: rest.length > 15 ? rest[14].createdAt : null });
  });
  app.post("/posts", async (c) => {
    const me = c.get("user");
    const d = await read(c, s.postSchema);
    if (d.groupId && !must(store.get("groups", d.groupId), "That group").members.includes(me.id)) fail(403, "Join the group to post in it");
    h.ownImage(d.image, me);
    return c.json(postView(store.add("posts", { ...d, authorId: me.id, likes: [], comments: [], pinned: false }), me));
  });
  app.delete("/posts/:id", (c) => {
    const p = post(c.req.param("id"));
    if (!canEdit(c.get("user"), p.authorId)) fail(403, "You can only delete your own posts");
    store.delBlob(p.image);
    store.del("posts", p.id);
    return c.json({ ok: true });
  });
  app.post("/posts/:id/like", (c) => {
    const p = post(c.req.param("id"));
    return c.json(postView(store.put("posts", { ...p, likes: toggle(p.likes, c.get("user").id) }), c.get("user")));
  });
  app.post("/posts/:id/pin", (c) => {
    requireRole(c.get("user"), "moderator");
    const p = post(c.req.param("id"));
    return c.json(postView(store.put("posts", { ...p, pinned: !p.pinned }), c.get("user")));
  });
  app.post("/posts/:id/comments", async (c) => {
    const me = c.get("user");
    const { body } = await read(c, s.bodySchema);
    const p = post(c.req.param("id"));
    const next = store.put("posts", { ...p, comments: [...p.comments, { id: crypto.randomUUID(), authorId: me.id, body, at: now() }] });
    if (p.authorId !== me.id) h.notify(p.authorId, `${me.name} commented on your post`, body.slice(0, 120), p.groupId ? `/groups/${p.groupId}` : "/home");
    return c.json(postView(next, me));
  });
  app.delete("/posts/:id/comments/:cid", (c) => {
    const p = post(c.req.param("id"));
    const x = must(p.comments.find((k) => k.id === c.req.param("cid")), "That comment");
    if (!canEdit(c.get("user"), x.authorId)) fail(403, "You can only delete your own comments");
    return c.json(postView(store.put("posts", { ...p, comments: p.comments.filter((k) => k.id !== x.id) }), c.get("user")));
  });

  /* ---- News ---- */
  const newsItem = (id: string) => must(store.get("news", id), "That story");
  app.get("/news", (c) => c.json(store.all("news").sort(byNewest).map((n) => ({ ...n, author: h.person(n.authorId) }))));
  app.get("/news/:id", (c) => { const n = newsItem(c.req.param("id")); return c.json({ ...n, author: h.person(n.authorId) }); });
  app.post("/news", async (c) => {
    const me = c.get("user");
    requireRole(me, "moderator");
    const d = await read(c, s.newsSchema);
    h.ownImage(d.image, me);
    const n = store.add("news", { ...d, authorId: me.id });
    h.notifyAll(n.title, n.summary, `/news/${n.id}`, me.id);
    return c.json(n);
  });
  app.put("/news/:id", async (c) => {
    requireRole(c.get("user"), "moderator");
    const d = await read(c, s.newsSchema);
    const n = newsItem(c.req.param("id"));
    h.ownImage(d.image, c.get("user"), n.image);
    return c.json(store.put("news", { ...n, ...d }));
  });
  app.delete("/news/:id", (c) => {
    requireRole(c.get("user"), "moderator");
    const n = newsItem(c.req.param("id"));
    store.delBlob(n.image);
    store.del("news", n.id);
    return c.json({ ok: true });
  });

  /* ---- Events ---- */
  const event = (id: string) => must(store.get("events", id), "That event");
  /** Move people off the waiting list whenever there is room. */
  const settle = (e: EventItem): EventItem => {
    const room = e.capacity === null ? Infinity : e.capacity - e.going.length;
    const moved = e.waitlist.slice(0, Math.max(0, room));
    for (const id of moved) h.notify(id, "A place opened up", `You're now going to ${e.title}`, `/events/${e.id}`);
    return { ...e, going: [...e.going, ...moved], waitlist: e.waitlist.slice(moved.length) };
  };
  app.get("/events", (c) => {
    const past = c.req.query("when") === "past";
    return c.json(store.all("events").filter((e) => e.endsAt < now() === past)
      .sort((a, b) => (past ? -1 : 1) * a.startsAt.localeCompare(b.startsAt)).map((e) => eventView(h, e, c.get("user"))));
  });
  app.get("/events/:id", (c) => c.json(eventView(h, event(c.req.param("id")), c.get("user"), true)));
  app.post("/events", async (c) => {
    const me = c.get("user");
    requireRole(me, "moderator");
    const d = await read(c, s.eventSchema);
    h.ownImage(d.image, me);
    const e = store.add("events", { ...d, authorId: me.id, going: [], waitlist: [], checkedIn: [] });
    h.notifyAll(`New event: ${e.title}`, e.location || "Online", `/events/${e.id}`, me.id);
    return c.json(eventView(h, e, me));
  });
  app.put("/events/:id", async (c) => {
    requireRole(c.get("user"), "moderator");
    const d = await read(c, s.eventSchema);
    const e = event(c.req.param("id"));
    h.ownImage(d.image, c.get("user"), e.image);
    if (d.startsAt !== e.startsAt || d.location !== e.location)
      for (const id of [...e.going, ...e.waitlist]) h.notify(id, `${d.title} has changed`, "Check the new time and place", `/events/${e.id}`);
    return c.json(eventView(h, store.put("events", settle({ ...e, ...d })), c.get("user")));
  });
  app.delete("/events/:id", (c) => {
    requireRole(c.get("user"), "moderator");
    const e = event(c.req.param("id"));
    if (e.endsAt > now()) for (const id of [...e.going, ...e.waitlist]) h.notify(id, `${e.title} was cancelled`, "The organisers removed this event", "/events");
    store.delBlob(e.image);
    store.del("events", e.id);
    return c.json({ ok: true });
  });
  app.post("/events/:id/rsvp", (c) => {
    const me = c.get("user");
    const e = event(c.req.param("id"));
    if (e.endsAt < now()) fail(409, "This event is over");
    let next: EventItem;
    if (e.going.includes(me.id) || e.waitlist.includes(me.id)) {
      const out = (l: string[]) => l.filter((x) => x !== me.id);
      next = settle({ ...e, going: out(e.going), waitlist: out(e.waitlist), checkedIn: out(e.checkedIn) });
    } else if (e.capacity !== null && e.going.length >= e.capacity) next = { ...e, waitlist: [...e.waitlist, me.id] };
    else next = { ...e, going: [...e.going, me.id] };
    return c.json(eventView(h, store.put("events", next), me, true));
  });
  app.post("/events/:id/checkin/:uid", (c) => {
    requireRole(c.get("user"), "moderator");
    const e = event(c.req.param("id"));
    const uid = c.req.param("uid");
    if (!e.going.includes(uid)) fail(409, "That person hasn't registered for this event");
    return c.json(eventView(h, store.put("events", { ...e, checkedIn: toggle(e.checkedIn, uid) }), c.get("user"), true));
  });

  /* ---- Jobs ---- */
  const job = (id: string) => must(store.get("jobs", id), "That job");
  const isOpen = (j: Job) => j.open && (!j.closesAt || j.closesAt > now());
  app.get("/jobs", (c) => {
    const me = c.get("user");
    const { q = "", type, workplace, view } = c.req.query();
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return c.json(store.all("jobs").filter((j) => {
      if (view === "mine" ? j.authorId !== me.id : view === "saved" ? !j.savedBy.includes(me.id) : view === "applied" ? !j.applications.some((a) => a.userId === me.id) : !isOpen(j)) return false;
      if ((type && j.type !== type) || (workplace && j.workplace !== workplace)) return false;
      const hay = [j.title, j.company, j.location, ...j.skills].join(" ").toLowerCase();
      return words.every((w) => hay.includes(w));
    }).sort(byNewest).map((j) => jobView(h, j, me)));
  });
  app.get("/jobs/:id", (c) => c.json(jobView(h, job(c.req.param("id")), c.get("user"), true)));
  app.post("/jobs", async (c) => {
    const d = await read(c, s.jobSchema);
    return c.json(jobView(h, store.add("jobs", { ...d, authorId: c.get("user").id, applications: [], savedBy: [] }), c.get("user")));
  });
  app.put("/jobs/:id", async (c) => {
    const d = await read(c, s.jobSchema);
    const j = job(c.req.param("id"));
    if (!canEdit(c.get("user"), j.authorId)) fail(403, "You can only edit your own listings");
    return c.json(jobView(h, store.put("jobs", { ...j, ...d }), c.get("user"), true));
  });
  app.delete("/jobs/:id", (c) => {
    const j = job(c.req.param("id"));
    if (!canEdit(c.get("user"), j.authorId)) fail(403, "You can only delete your own listings");
    store.del("jobs", j.id);
    return c.json({ ok: true });
  });
  app.post("/jobs/:id/save", (c) => {
    const j = job(c.req.param("id"));
    return c.json(jobView(h, store.put("jobs", { ...j, savedBy: toggle(j.savedBy, c.get("user").id) }), c.get("user"), true));
  });
  app.post("/jobs/:id/apply", async (c) => {
    const me = c.get("user");
    const { note } = await read(c, s.applySchema);
    const j = job(c.req.param("id"));
    if (!isOpen(j)) fail(409, "This job is closed");
    if (j.authorId === me.id) fail(400, "This is your own listing");
    if (j.applications.some((a) => a.userId === me.id)) fail(409, "You've already applied");
    const next = store.put("jobs", { ...j, applications: [...j.applications, { userId: me.id, note, at: now(), status: "sent" }] });
    h.notify(j.authorId, `${me.name} applied for ${j.title}`, note.slice(0, 120), `/jobs/${j.id}`);
    return c.json(jobView(h, next, me, true));
  });
  app.post("/jobs/:id/applications/:uid", async (c) => {
    const { status } = await read(c, s.applicationStatusSchema);
    const j = job(c.req.param("id"));
    if (j.authorId !== c.get("user").id) fail(403, "Only the person who posted this job can do that");
    const uid = c.req.param("uid");
    must(j.applications.find((a) => a.userId === uid), "That application");
    if (status !== "sent") h.notify(uid, `Your application was updated`, `${j.title} at ${j.company}: ${status}`, `/jobs/${j.id}`);
    return c.json(jobView(h, store.put("jobs", { ...j, applications: j.applications.map((a) => (a.userId === uid ? { ...a, status } : a)) }), c.get("user"), true));
  });

  /* ---- Forum ---- */
  const question = (id: string) => must(store.get("questions", id), "That question");
  const qView = (q: Question, me: User): QuestionView => {
    const { votes, answers, authorId, ...rest } = q;
    return {
      ...rest, author: h.person(authorId), votes: votes.length, voted: votes.includes(me.id), canEdit: canEdit(me, authorId), mine: authorId === me.id,
      answers: answers.map(({ authorId: a, votes: v, ...x }) => ({ ...x, author: h.person(a), votes: v.length, voted: v.includes(me.id), mine: canEdit(me, a) }))
        .sort((a, b) => Number(b.id === q.acceptedId) - Number(a.id === q.acceptedId) || b.votes - a.votes || a.at.localeCompare(b.at)),
    };
  };
  app.get("/questions", (c) => {
    const { q = "", tag, sort } = c.req.query();
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = store.all("questions").filter((x) => (!tag || x.tags.includes(tag)) && (sort !== "unanswered" || !x.answers.length) &&
      words.every((w) => `${x.title} ${x.body} ${x.tags.join(" ")}`.toLowerCase().includes(w)))
      .sort((a, b) => (sort === "top" ? b.votes.length - a.votes.length : 0) || byNewest(a, b));
    return c.json({ questions: rows.map((x) => qView(x, c.get("user"))), tags: [...new Set(store.all("questions").flatMap((x) => x.tags))].sort() });
  });
  app.get("/questions/:id", (c) => c.json(qView(question(c.req.param("id")), c.get("user"))));
  app.post("/questions", async (c) => {
    const d = await read(c, s.questionSchema);
    const cleaned = [...new Set(d.tags.map((t) => t.toLowerCase()))];
    return c.json(qView(store.add("questions", { ...d, tags: cleaned, authorId: c.get("user").id, votes: [], answers: [], acceptedId: null }), c.get("user")));
  });
  app.delete("/questions/:id", (c) => {
    const q = question(c.req.param("id"));
    if (!canEdit(c.get("user"), q.authorId)) fail(403, "You can only delete your own questions");
    store.del("questions", q.id);
    return c.json({ ok: true });
  });
  app.post("/questions/:id/vote", (c) => {
    const q = question(c.req.param("id"));
    return c.json(qView(store.put("questions", { ...q, votes: toggle(q.votes, c.get("user").id) }), c.get("user")));
  });
  app.post("/questions/:id/answers", async (c) => {
    const me = c.get("user");
    const { body } = await read(c, s.bodySchema);
    const q = question(c.req.param("id"));
    const next = store.put("questions", { ...q, answers: [...q.answers, { id: crypto.randomUUID(), authorId: me.id, body, votes: [], at: now() }] });
    if (q.authorId !== me.id) h.notify(q.authorId, `${me.name} answered your question`, q.title, `/forum/${q.id}`);
    return c.json(qView(next, me));
  });
  app.delete("/questions/:id/answers/:aid", (c) => {
    const q = question(c.req.param("id"));
    const a = must(q.answers.find((x) => x.id === c.req.param("aid")), "That answer");
    if (!canEdit(c.get("user"), a.authorId)) fail(403, "You can only delete your own answers");
    return c.json(qView(store.put("questions", { ...q, answers: q.answers.filter((x) => x.id !== a.id), acceptedId: q.acceptedId === a.id ? null : q.acceptedId }), c.get("user")));
  });
  app.post("/questions/:id/answers/:aid/:action{vote|accept}", (c) => {
    const me = c.get("user");
    const q = question(c.req.param("id"));
    const a = must(q.answers.find((x) => x.id === c.req.param("aid")), "That answer");
    if (c.req.param("action") === "vote")
      return c.json(qView(store.put("questions", { ...q, answers: q.answers.map((x) => (x.id === a.id ? { ...x, votes: toggle(x.votes, me.id) } : x)) }), me));
    if (q.authorId !== me.id) fail(403, "Only the person who asked can accept an answer");
    const acceptedId = q.acceptedId === a.id ? null : a.id;
    if (acceptedId && a.authorId !== me.id) h.notify(a.authorId, "Your answer was accepted", q.title, `/forum/${q.id}`);
    return c.json(qView(store.put("questions", { ...q, acceptedId }), me));
  });

  /* ---- Groups ---- */
  const group = (id: string) => must(store.get("groups", id), "That group");
  const gView = (g: Group, me: User): GroupView => ({ ...g, members: g.members.length, joined: g.members.includes(me.id), people: g.members.slice(0, 12).map(h.person), canEdit: canEdit(me, g.authorId) });
  app.get("/groups", (c) => c.json(store.all("groups").sort((a, b) => b.members.length - a.members.length).map((g) => gView(g, c.get("user")))));
  app.get("/groups/:id", (c) => c.json(gView(group(c.req.param("id")), c.get("user"))));
  app.post("/groups", async (c) => {
    const me = c.get("user");
    const d = await read(c, s.groupSchema);
    if (d.type === "chapter") requireRole(me, "moderator");
    return c.json(gView(store.add("groups", { ...d, authorId: me.id, members: [me.id] }), me));
  });
  app.put("/groups/:id", async (c) => {
    const d = await read(c, s.groupSchema);
    const g = group(c.req.param("id"));
    if (!canEdit(c.get("user"), g.authorId)) fail(403, "You can only edit groups you started");
    if (d.type === "chapter" && g.type !== "chapter") requireRole(c.get("user"), "moderator");
    return c.json(gView(store.put("groups", { ...g, ...d }), c.get("user")));
  });
  app.delete("/groups/:id", (c) => {
    const g = group(c.req.param("id"));
    if (!canEdit(c.get("user"), g.authorId)) fail(403, "You can only delete groups you started");
    for (const p of store.all("posts")) if (p.groupId === g.id) { store.delBlob(p.image); store.del("posts", p.id); }
    store.del("groups", g.id);
    return c.json({ ok: true });
  });
  app.post("/groups/:id/join", (c) => {
    const g = group(c.req.param("id"));
    return c.json(gView(store.put("groups", { ...g, members: toggle(g.members, c.get("user").id) }), c.get("user")));
  });
  return app;
}

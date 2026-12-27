import { Hono } from "hono";
import * as s from "../../shared/schemas";
import type { Home, MemberCard, Profile, User } from "../../shared/types";
import { fail, isStaff, must, now, read, readPatch, type Env, type H } from "../context";
import { eventView, jobView } from "./content";

const IMAGE = { "image/png": [0x89, 0x50], "image/jpeg": [0xff, 0xd8], "image/webp": [0x52, 0x49] } as Record<string, number[]>;

export function memberRoutes(h: H) {
  const { store } = h;
  const app = new Hono<Env>();
  const active = () => store.all("users").filter((u) => u.status === "active");
  const activeUser = (id: string) => {
    const u = must(store.get("users", id), "That member");
    return u.status === "active" ? u : fail(404, "That member no longer exists");
  };

  app.get("/members", (c) => {
    const me = c.get("user");
    const q = c.req.query();
    const words = (q.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const eq = (a: string, b?: string) => !b || a.toLowerCase() === b.toLowerCase();
    const rows = active().filter((u) => {
      if (!eq(u.unit, q.unit) || !eq(u.city, q.city) || !eq(u.industry, q.industry) || !eq(u.kind, q.kind)) return false;
      if (q.cohort && u.cohort !== Number(q.cohort)) return false;
      if (q.open && !u.openTo[q.open as keyof User["openTo"]]) return false;
      const hay = [u.name, u.headline, u.company, u.designation, u.unit, u.city, u.country, u.industry, u.cohort, ...u.skills].join(" ").toLowerCase();
      return words.every((w) => hay.includes(w));
    }).sort((a, b) => a.name.localeCompare(b.name));
    const page = Math.max(1, Number(q.page) || 1);
    const size = 24;
    const facet = (key: "city" | "industry") => [...new Set(active().map((u) => u[key]).filter(Boolean))].sort();
    return c.json({
      total: rows.length, page, pages: Math.max(1, Math.ceil(rows.length / size)),
      members: rows.slice((page - 1) * size, page * size).map((u) => h.card(u, me)),
      facets: { cities: facet("city"), industries: facet("industry"), cohorts: [...new Set(active().map((u) => u.cohort))].sort((a, b) => b - a) },
    });
  });

  app.get("/members/:id", (c) => {
    const me = c.get("user");
    const u = activeUser(c.req.param("id"));
    const connection = h.connection(me.id, u.id);
    const sees = (a: User["emailAudience"]) => connection === "self" || a === "members" || (a === "connections" && connection === "connected");
    const mine = new Set(h.friends(me.id));
    return c.json<Profile>({
      ...h.card(u, me), bio: u.bio, links: u.links, createdAt: u.createdAt,
      email: sees(u.emailAudience) ? u.email : null,
      phone: sees(u.phoneAudience) ? u.phone || null : null,
      mutual: connection === "self" ? [] : h.friends(u.id).filter((x) => mine.has(x)).slice(0, 6).map(h.person),
    });
  });

  app.patch("/me", async (c) => {
    const d = await readPatch(c, s.profileSchema);
    const u = must(store.get("users", c.get("user").id));
    h.ownImage(d.avatar, u, u.avatar);
    return c.json(h.me(store.put("users", { ...u, ...d })));
  });

  /* Images are resized in the browser first; the size cap here is a backstop. */
  app.post("/images", async (c) => {
    const type = (c.req.header("content-type") ?? "").split(";")[0];
    const sig = IMAGE[type];
    if (!sig) fail(400, "Use a PNG, JPEG or WebP image");
    if (Number(c.req.header("content-length") ?? 0) > 1_500_000) fail(400, "That image is too large");
    const data = new Uint8Array(await c.req.arrayBuffer());
    if (data.length > 1_500_000) fail(400, "That image is too large");
    if (data[0] !== sig[0] || data[1] !== sig[1]) fail(400, "That file isn't a valid image");
    const id = crypto.randomUUID();
    store.putBlob(id, { type, data, ownerId: c.get("user").id });
    return c.json({ id });
  });
  app.get("/images/:id", (c) => {
    const b = must(store.getBlob(c.req.param("id")), "That image");
    return c.body(b.data as Uint8Array<ArrayBuffer>, 200, { "Content-Type": b.type, "Cache-Control": "private, max-age=31536000, immutable" });
  });

  app.get("/connections", (c) => {
    const me = c.get("user");
    const all = store.all("connections");
    const cards = (ids: string[]): MemberCard[] => ids.flatMap((id) => { const u = store.get("users", id); return u ? [h.card(u, me)] : []; });
    return c.json({
      connected: cards(h.friends(me.id)),
      incoming: cards(all.filter((x) => x.to === me.id && x.status === "pending").map((x) => x.from)),
      outgoing: cards(all.filter((x) => x.from === me.id && x.status === "pending").map((x) => x.to)),
    });
  });
  /** Asks to connect, or accepts if the other person already asked. */
  app.post("/connections/:id", (c) => {
    const me = c.get("user");
    const other = activeUser(c.req.param("id"));
    if (other.id === me.id) fail(400, "You can't connect with yourself");
    const x = h.link(me.id, other.id);
    if (!x) {
      store.add("connections", { from: me.id, to: other.id, status: "pending" });
      h.notify(other.id, `${me.name} wants to connect`, `${me.unit} · ${me.cohort}`, "/network");
    } else if (x.status === "pending" && x.to === me.id) {
      store.put("connections", { ...x, status: "accepted" });
      h.notify(other.id, `${me.name} accepted your request`, "You can now see each other's shared contact details", `/members/${me.id}`);
    }
    return c.json({ connection: h.connection(me.id, other.id) });
  });
  app.delete("/connections/:id", (c) => {
    const x = h.link(c.get("user").id, c.req.param("id"));
    if (x) store.del("connections", x.id);
    return c.json({ connection: "none" });
  });

  app.get("/home", (c) => {
    const me = c.get("user");
    const on = h.settings().modules;
    const checks: [string, boolean][] = [
      ["Add a photo", !!me.avatar], ["Write a headline", !!me.headline], ["Say what you do", !!me.designation || me.kind === "student"],
      ["Add your city", !!me.city], ["List three skills", me.skills.length >= 3], ["Write a short bio", !!me.bio], ["Link LinkedIn or a website", !!(me.links.linkedin || me.links.website)],
    ];
    const score = (u: User) => (u.unit === me.unit ? 2 : 0) + (u.cohort === me.cohort ? 3 : 0) + (u.city && u.city === me.city ? 2 : 0) + (u.industry && u.industry === me.industry ? 1 : 0);
    return c.json<Home>({
      notices: store.all("notices").filter((n) => n.userId === me.id && !n.read).length,
      requests: store.all("connections").filter((x) => x.to === me.id && x.status === "pending").map((x) => h.person(x.from)),
      events: on.includes("events") ? store.all("events").filter((e) => e.endsAt > now()).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 3).map((e) => eventView(h, e, me)) : [],
      jobs: on.includes("jobs") ? store.all("jobs").filter((j) => j.open).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3).map((j) => jobView(h, j, me)) : [],
      suggestions: active().filter((u) => h.connection(me.id, u.id) === "none").sort((a, b) => score(b) - score(a)).slice(0, 4).map((u) => h.card(u, me)),
      completeness: { done: checks.filter((x) => x[1]).length, total: checks.length, missing: checks.filter((x) => !x[1]).map((x) => x[0]) },
    });
  });

  app.get("/notices", (c) => c.json(store.all("notices").filter((n) => n.userId === c.get("user").id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50)));
  app.post("/notices/read", (c) => {
    for (const n of store.all("notices")) if (n.userId === c.get("user").id && !n.read) store.put("notices", { ...n, read: true });
    return c.json({ ok: true });
  });

  app.get("/search", (c) => {
    const q = (c.req.query("q") ?? "").trim().toLowerCase();
    if (q.length < 2) return c.json([]);
    const on = h.settings().modules;
    const hit = (...f: string[]) => f.some((x) => x.toLowerCase().includes(q));
    const row = (type: string, label: string, hint: string, link: string) => ({ type, label, hint, link });
    return c.json([
      ...active().filter((u) => hit(u.name, u.company, ...u.skills)).slice(0, 6).map((u) => row("People", u.name, `${u.unit} · ${u.cohort}`, `/members/${u.id}`)),
      ...(on.includes("events") ? store.all("events").filter((e) => hit(e.title, e.location)).slice(0, 4).map((e) => row("Events", e.title, e.startsAt.slice(0, 10), `/events/${e.id}`)) : []),
      ...(on.includes("jobs") ? store.all("jobs").filter((j) => j.open && hit(j.title, j.company)).slice(0, 4).map((j) => row("Jobs", j.title, j.company, `/jobs/${j.id}`)) : []),
      ...(on.includes("forum") ? store.all("questions").filter((x) => hit(x.title, ...x.tags)).slice(0, 4).map((x) => row("Questions", x.title, `${x.answers.length} answers`, `/forum/${x.id}`)) : []),
      ...(on.includes("groups") ? store.all("groups").filter((g) => hit(g.name)).slice(0, 4).map((g) => row("Groups", g.name, `${g.members.length} members`, `/groups/${g.id}`)) : []),
    ]);
  });

  app.post("/reports", async (c) => {
    const d = await read(c, s.reportSchema);
    must(store.get(d.target, d.targetId));
    store.add("reports", { ...d, reporterId: c.get("user").id, status: "open" });
    for (const u of active()) if (isStaff(u)) h.notify(u.id, "New report to review", d.reason.slice(0, 120), "/admin/reports");
    return c.json({ ok: true });
  });
  return app;
}

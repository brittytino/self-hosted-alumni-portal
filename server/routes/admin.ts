import { Hono } from "hono";
import * as s from "../../shared/schemas";
import type { AdminUser, EngagementReport, Overview, Report, User } from "../../shared/types";
import { byNewest, fail, must, now, read, readPatch, requireRole, type Env, type H } from "../context";
import { blankUser } from "./auth";

export function adminRoutes(h: H) {
  const { store } = h;
  const app = new Hono<Env>();
  const tally = (values: (string | number)[]) => {
    const m = new Map<string, number>();
    for (const v of values) if (v !== "") m.set(String(v), (m.get(String(v)) ?? 0) + 1);
    return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  };
  const view = (u: User): AdminUser => ({ ...h.me(u), claimed: !!u.passwordHash });

  /* Moderators handle reports. Everything else here is for administrators. */
  app.use(async (c, next) => {
    requireRole(c.get("user"), /\/admin\/reports(\/|$)/.test(c.req.path) ? "moderator" : "admin");
    await next();
  });

  app.get("/reports", (c) => {
    const target = (r: Report): [string, string] => {
      switch (r.target) {
        case "posts": { const p = store.get("posts", r.targetId); return [p?.body ?? "", p?.groupId ? `/groups/${p.groupId}` : "/home"]; }
        case "questions": return [store.get("questions", r.targetId)?.title ?? "", `/forum/${r.targetId}`];
        case "jobs": return [store.get("jobs", r.targetId)?.title ?? "", `/jobs/${r.targetId}`];
        case "groups": return [store.get("groups", r.targetId)?.name ?? "", `/groups/${r.targetId}`];
        case "businesses": return [store.get("businesses", r.targetId)?.name ?? "", "/businesses"];
        case "users": return [store.get("users", r.targetId)?.name ?? "", `/members/${r.targetId}`];
      }
    };
    return c.json(store.all("reports").sort((a, b) => a.status.localeCompare(b.status) || byNewest(a, b)).map((r) => {
      const [excerpt, link] = target(r);
      return { ...r, reporter: h.person(r.reporterId), excerpt: excerpt.slice(0, 200) || "Already removed", link };
    }));
  });
  app.post("/reports/:id/:action{resolve|remove}", (c) => {
    const r = must(store.get("reports", c.req.param("id")), "That report");
    if (c.req.param("action") === "remove") {
      if (r.target === "users") return fail(400, "Suspend the member from the Members page instead");
      if (r.target === "posts") store.delBlob(store.get("posts", r.targetId)?.image ?? null);
      store.del(r.target, r.targetId);
      h.audit(c.get("user"), "Removed reported content", `${r.target}: ${r.reason.slice(0, 100)}`);
    }
    for (const x of store.all("reports")) if (x.id === r.id || (c.req.param("action") === "remove" && x.targetId === r.targetId)) store.put("reports", { ...x, status: "resolved" });
    return c.json({ ok: true });
  });

  app.get("/overview", (c) => {
    const users = store.all("users").filter((u) => u.status === "active");
    const cutoff = new Date(Date.now() - 30 * 86400_000).toISOString();
    const months = Array.from({ length: 12 }, (_, i) => {
      const d = new Date();
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 11 + i, 1)).toISOString().slice(0, 7);
    });
    return c.json<Overview>({
      totals: {
        members: users.length, pending: store.all("users").filter((u) => u.status === "pending").length,
        active30: users.filter((u) => (u.lastSeenAt ?? "") > cutoff).length, events: store.all("events").filter((e) => e.endsAt > now()).length,
        openJobs: store.all("jobs").filter((j) => j.open).length, mentorships: store.all("mentorships").filter((m) => m.status === "active").length,
        openReports: store.all("reports").filter((r) => r.status === "open").length,
        received: store.all("pledges").filter((p) => p.status === "received").reduce((n, p) => n + p.amount, 0),
      },
      joins: months.map((month) => ({ month, count: users.filter((u) => u.createdAt.startsWith(month)).length })),
      cohorts: tally(users.map((u) => u.cohort)).map((x) => ({ year: Number(x.name), count: x.count })).sort((a, b) => a.year - b.year),
      units: tally(users.map((u) => u.unit)), employers: tally(users.map((u) => u.company)).slice(0, 8), industries: tally(users.map((u) => u.industry)).slice(0, 8),
    });
  });

  /* ---- Members ---- */
  app.get("/members", (c) => c.json(store.all("users").sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending") || byNewest(a, b)).map(view)));
  app.patch("/members/:id", async (c) => {
    const me = c.get("user");
    const d = await readPatch(c, s.adminUserSchema);
    const u = must(store.get("users", c.req.param("id")), "That member");
    if (u.id === me.id && ((d.role && d.role !== "admin") || (d.status && d.status !== "active"))) fail(400, "You can't remove your own access");
    if (d.email && d.email !== u.email && store.all("users").some((x) => x.email === d.email)) fail(409, "Another account uses that email");
    const next = store.put("users", { ...u, ...d });
    if (next.status === "suspended") h.endSessions(u.id);
    if (u.status === "pending" && next.status === "active") {
      h.notify(u.id, "Welcome in", "Your account was approved. Finish your profile so people can find you.", "/settings");
      void h.mail(u.email, `You're in: ${h.settings().name}`, `Hello ${u.name},\n\nYour account was approved. Sign in here:\n${h.baseUrl}/login`);
    }
    const changed = Object.keys(d).filter((k) => u[k as keyof User] !== next[k as keyof User]);
    if (changed.length) h.audit(me, "Updated member", `${u.name}: ${changed.map((k) => `${k} → ${String(next[k as keyof User])}`).join(", ")}`);
    return c.json(view(next));
  });
  app.delete("/members/:id", (c) => {
    const u = must(store.get("users", c.req.param("id")), "That member");
    if (u.id === c.get("user").id) fail(400, "Delete your own account from Settings");
    h.eraseUser(u.id);
    h.audit(c.get("user"), "Deleted member", `${u.unit} ${u.cohort}`);
    return c.json({ ok: true });
  });
  app.post("/members/:id/reset", async (c) => {
    const u = must(store.get("users", c.req.param("id")), "That member");
    if (u.status === "suspended") fail(409, "Reactivate this account first");
    h.audit(c.get("user"), "Created password link", u.name);
    return c.json({ link: await h.resetLink(u.id, 72) });
  });
  app.post("/import", async (c) => {
    const { rows } = await read(c, s.importSchema);
    const seen = new Set(store.all("users").map((u) => u.email));
    const units = new Set(h.settings().units);
    const created: { name: string; email: string; link: string }[] = [];
    const skipped: { email: string; reason: string }[] = [];
    for (const raw of rows) {
      const parsed = s.importRowSchema.safeParse(raw);
      if (!parsed.success) {
        const { path, message } = parsed.error.issues[0];
        skipped.push({ email: String(raw.email || raw.name || "Empty row").slice(0, 100), reason: `${String(path[0])}: ${message}` });
        continue;
      }
      const r = parsed.data;
      if (seen.has(r.email)) { skipped.push({ email: r.email, reason: "Already has an account" }); continue; }
      if (!units.has(r.unit)) { skipped.push({ email: r.email, reason: `"${r.unit}" isn't in your ${h.settings().terms.unit.toLowerCase()} list` }); continue; }
      seen.add(r.email);
      const u = store.add("users", blankUser({ ...r, status: "active" }));
      const link = await h.resetLink(u.id, 24 * 30);
      created.push({ name: u.name, email: u.email, link });
      void h.mail(u.email, `Your ${h.settings().name} account`, `Hello ${u.name},\n\n${h.settings().name} added you to its network. Set a password to claim your account:\n${link}\n\nThe link expires in 30 days.`);
    }
    h.audit(c.get("user"), "Imported members", `${created.length} added, ${skipped.length} skipped`);
    return c.json({ created, skipped });
  });

  /* ---- Invites ---- */
  app.get("/invites", (c) => c.json(store.all("invites").sort(byNewest)));
  app.post("/invites", async (c) => {
    const d = await read(c, s.inviteSchema);
    const code = [...crypto.getRandomValues(new Uint8Array(10))].map((b) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");
    return c.json(store.add("invites", { ...d, code, uses: 0 }));
  });
  app.delete("/invites/:id", (c) => { store.del("invites", c.req.param("id")); return c.json({ ok: true }); });

  /* ---- Pledges ---- */
  app.get("/pledges", (c) => c.json(store.all("pledges").sort(byNewest).map((p) => ({ ...p, person: h.person(p.userId), campaign: store.get("campaigns", p.campaignId)?.title ?? "Removed campaign" }))));
  app.post("/pledges/:id/toggle", (c) => {
    const p = must(store.get("pledges", c.req.param("id")), "That pledge");
    const status = p.status === "received" ? "pledged" : "received";
    const title = store.get("campaigns", p.campaignId)?.title ?? "";
    if (status === "received" && p.userId) h.notify(p.userId, "Thank you. Your contribution arrived", title, "/giving");
    h.audit(c.get("user"), `Marked pledge ${status}`, `${title}: ${p.amount}`);
    return c.json(store.put("pledges", { ...p, status }));
  });

  app.patch("/settings", async (c) => {
    const d = await readPatch(c, s.settingsSchema);
    const next = store.put("settings", { ...h.settings(), ...d });
    h.audit(c.get("user"), "Changed settings", Object.keys(d).join(", "));
    return c.json(next);
  });
  app.get("/audit", (c) => c.json(store.all("audits").sort(byNewest).slice(0, 200).map((a) => ({ ...a, actor: h.person(a.actorId) }))));

  /** Figures an accreditation file or annual report usually asks for. */
  app.get("/engagement", (c) => {
    const { from = "", to = "" } = c.req.query();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) fail(400, "Pick a start date before the end date");
    const inside = (d: string) => d.slice(0, 10) >= from && d.slice(0, 10) <= to;
    const users = store.all("users").filter((u) => u.status === "active");
    return c.json<EngagementReport>({
      from, to, currency: h.settings().currency, totalMembers: users.length, newMembers: users.filter((u) => inside(u.createdAt)).length,
      events: store.all("events").filter((e) => inside(e.startsAt)).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map((e) => ({ title: e.title, date: e.startsAt.slice(0, 10), category: e.category, mode: e.mode, registered: e.going.length, attended: e.checkedIn.length })),
      contributions: store.all("campaigns").map((x) => {
        const p = store.all("pledges").filter((k) => k.campaignId === x.id && inside(k.createdAt));
        const got = p.filter((k) => k.status === "received");
        return { campaign: x.title, pledged: p.reduce((n, k) => n + k.amount, 0), received: got.reduce((n, k) => n + k.amount, 0), donors: got.length };
      }).filter((x) => x.pledged > 0),
      mentorshipsStarted: store.all("mentorships").filter((m) => inside(m.createdAt) && (m.status === "active" || m.status === "completed")).length,
      jobsPosted: store.all("jobs").filter((j) => inside(j.createdAt)).length,
      hires: store.all("jobs").flatMap((j) => j.applications).filter((a) => a.status === "hired" && inside(a.at)).length,
      stories: store.all("news").filter((n) => inside(n.createdAt)).length,
    });
  });
  return app;
}

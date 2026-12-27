import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import type { Module } from "../shared/types";
import { fail, helpers, must, now, type Deps, type Env } from "./context";
import { sha256 } from "./crypto";
import { COOKIE, accountRoutes, authRoutes } from "./routes/auth";
import { adminRoutes } from "./routes/admin";
import { communityRoutes } from "./routes/community";
import { contentRoutes } from "./routes/content";
import { memberRoutes } from "./routes/members";

/** First path segment → the modules that use it. Turning them off closes its API too. */
const GATES: Record<string, Module[]> = {
  posts: ["feed", "groups"], news: ["news"], events: ["events"], jobs: ["jobs"], questions: ["forum"], groups: ["groups"], mentorship: ["mentorship"],
  conversations: ["messages"], campaigns: ["giving"], pledges: ["giving"], polls: ["polls"], businesses: ["businesses"],
};

export function createApp(deps: Deps) {
  const h = helpers(deps);
  const app = new Hono<Env>().basePath("/api");

  app.onError((e, c) => {
    if (e instanceof HTTPException) return c.json({ error: e.message }, e.status);
    console.error(e);
    return c.json({ error: "Something went wrong on the server. Try again" }, 500);
  });
  app.notFound((c) => c.json({ error: "Not found" }, 404));

  app.use(async (c, next) => {
    // A cross-site form can't set this header, and no CORS policy allows a cross-site script to.
    if (c.req.method !== "GET" && c.req.header("x-portal") !== "1") fail(403, "Missing request header");
    await next();
    if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
  });
  app.get("/health", (c) => c.json({ ok: true }));
  /** What a scanned member card opens: enough to confirm it, nothing more. */
  app.get("/verify/:id", (c) => {
    const u = must(h.store.get("users", c.req.param("id")), "This card");
    if (u.status !== "active") fail(404, "This card is not valid");
    return c.json({ name: u.name, unit: u.unit, cohort: u.cohort, kind: u.kind });
  });
  app.route("/", authRoutes(h));

  app.use(async (c, next) => {
    const token = h.demo ? c.req.header("authorization")?.replace("Bearer ", "") : getCookie(c, COOKIE);
    const session = token ? h.store.get("sessions", await sha256(token)) : undefined;
    const user = session && session.expiresAt > now() ? h.store.get("users", session.userId) : undefined;
    if (!session || !user || user.status === "suspended") return fail(401, "Sign in to continue");
    c.set("user", user);
    c.set("sessionId", session.id);
    await next();
  });
  app.route("/", accountRoutes(h));

  app.use(async (c, next) => {
    if (c.get("user").status !== "active") fail(403, "Your account is waiting for approval");
    const gate = GATES[c.req.path.split("/")[2]];
    if (gate && !gate.some((m) => h.settings().modules.includes(m))) fail(404, "This section is turned off");
    await next();
  });
  app.route("/", memberRoutes(h));
  app.route("/", contentRoutes(h));
  app.route("/", communityRoutes(h));
  app.route("/admin", adminRoutes(h));
  return app;
}

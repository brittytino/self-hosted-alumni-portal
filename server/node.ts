import { existsSync, readFileSync } from "node:fs";
import { createTransport } from "nodemailer";
import { serve, type HttpBindings } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { getConnInfo } from "@hono/node-server/conninfo";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import { createApp } from "./app";
import { newToken } from "./crypto";
import { sqlite } from "./sqlite";
import { Store } from "./store";

const env = process.env;
const port = Number(env.PORT ?? 3000);
const baseUrl = (env.BASE_URL ?? `http://localhost:${port}`).replace(/\/$/, "");
const disk = sqlite(env.DATABASE_PATH ?? "./data/portal.db");
const store = new Store(disk);
const setupToken = env.SETUP_TOKEN || newToken().slice(0, 12);
const transport = env.SMTP_URL ? createTransport(env.SMTP_URL) : undefined;

const api = createApp({
  store, baseUrl, setupToken,
  secureCookies: baseUrl.startsWith("https://"),
  mail: transport && (async (to, subject, text) => { await transport.sendMail({ from: env.MAIL_FROM, to, subject, text }); }),
});

const app = new Hono<{ Bindings: HttpBindings }>();
app.use(secureHeaders({
  contentSecurityPolicy: {
    defaultSrc: ["'self'"], imgSrc: ["'self'", "data:", "blob:"], styleSrc: ["'self'", "'unsafe-inline'"],
    objectSrc: ["'none'"], baseUri: ["'self'"], frameAncestors: ["'none'"], formAction: ["'self'"],
  },
}));
app.use("/api/*", bodyLimit({ maxSize: 2_000_000, onError: (c) => c.json({ error: "That upload is too large" }, 413) }));
app.all("/api/*", (c) => {
  // Only believe the forwarded address when a proxy you control sets it.
  const forwarded = env.TRUST_PROXY === "1" ? c.req.header("x-forwarded-for")?.split(",").pop()?.trim() : undefined;
  return api.fetch(c.req.raw, { ip: forwarded ?? getConnInfo(c).remote.address });
});

if (existsSync("./dist/index.html")) {
  const html = readFileSync("./dist/index.html", "utf8");
  app.use("/assets/*", async (c, next) => { await next(); if (c.res.ok) c.header("Cache-Control", "public, max-age=31536000, immutable"); });
  app.use(serveStatic({ root: "./dist" }));
  app.get("/assets/*", (c) => c.notFound());
  app.get("*", (c) => c.html(html, 200, { "Cache-Control": "no-cache" }));
}

const server = serve({ fetch: app.fetch, port }, () => {
  console.log(`Alumni Portal is running at ${baseUrl}`);
  if (!store.all("users").length) console.log(`\nFirst run: open ${baseUrl}/setup and enter this setup code: ${setupToken}\n`);
});
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => { server.close(() => { disk.close(); process.exit(0); }); setTimeout(() => process.exit(0), 3000).unref(); });

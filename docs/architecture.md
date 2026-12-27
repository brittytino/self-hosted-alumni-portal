# Architecture

```
shared/   types, validation and presets used by both sides
server/   the API: app.ts (rules every request passes), routes/, store.ts, sqlite.ts, seed.ts
src/      the site: pages/, components/, three/ (the 3D scene), demo.ts
tests/    API and storage tests
```

## One API, two homes

`createApp()` in `server/app.ts` is a [Hono](https://hono.dev) app that depends only on web standards. `server/node.ts` runs it on Node with SQLite. `src/demo.ts` runs the same app inside the browser with localStorage, which is how the public demo works without a server. There is no mock API to keep in step.

## Storage

Records are read from memory and written through to SQLite as JSON, one row each. Images are stored as separate rows and are not held in memory. This keeps the code small and reads fast, with two limits to know about:

- **One process.** Two servers on the same file would not see each other's changes.
- **Everything but images must fit in memory.** That suits tens of thousands of members. An institution with far more should implement `Persistence` and `Store` over Postgres.

## A request, in order

1. Writes need the `x-portal` header (protects against cross-site requests).
2. Public routes: organisation details, sign-in, registration, card verification.
3. Session check, then the routes open to someone awaiting approval: their own account, export and deletion.
4. Approval check, then a check that the section is switched on.
5. The route itself, which checks role and ownership.

Handlers return *views* built for the person asking. That is where contact details, joining links and applicant lists are withheld.

## The 3D scene

`src/three/Rings.tsx` draws one ring of figures per year group, using the real years in the directory. It is a single instanced mesh, loaded separately from the rest of the site, paused when off screen and still when the visitor prefers reduced motion. Without WebGL, `Scene.tsx` shows a flat drawing of the same rings.

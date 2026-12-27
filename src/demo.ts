import { createApp } from "../server/app";
import { seed } from "../server/seed";
import { Store, type Persistence } from "../server/store";

/**
 * The real API, running in the visitor's browser with sample data. Changes are kept in
 * localStorage so a refresh doesn't lose them, and reach nobody else.
 */
const KEY = "portal-demo-v1";
const TOKEN = "portal-demo-token";
type Rows = Record<string, string>;

function browserDisk(): Persistence {
  let rows: Rows = {};
  try { rows = JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { /* start fresh */ }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch { /* storage full or blocked: keep going in memory */ } };
  const later = () => { clearTimeout(timer); timer = setTimeout(flush, 150); };
  addEventListener("pagehide", flush);
  const enc = (d: Uint8Array) => { let s = ""; for (const b of d) s += String.fromCharCode(b); return btoa(s); };
  return {
    load: () => Object.entries(rows).filter(([k]) => !k.startsWith("blob/")).map(([k, json]) => ({ collection: k.slice(0, k.indexOf("/")), id: k.slice(k.indexOf("/") + 1), json })),
    save: (c, id, json) => { rows[`${c}/${id}`] = json; later(); },
    remove: (c, id) => { delete rows[`${c}/${id}`]; later(); },
    saveBlob: (id, b) => { rows[`blob/${id}`] = JSON.stringify({ ...b, data: enc(b.data) }); later(); },
    loadBlob: (id) => { const r = rows[`blob/${id}`]; if (!r) return undefined; const b = JSON.parse(r); return { ...b, data: Uint8Array.from(atob(b.data), (x) => x.charCodeAt(0)) }; },
    removeBlob: (id) => { delete rows[`blob/${id}`]; later(); },
  };
}

const ready = (async () => {
  const store = new Store(browserDisk());
  if (!store.all("users").length) await seed(store);
  return createApp({ store, baseUrl: location.origin, demo: true, hashIterations: 100_000 });
})();

let token: string | null = null;
try { token = localStorage.getItem(TOKEN); } catch { /* storage blocked */ }

export async function demoFetch(path: string, init: RequestInit): Promise<Response> {
  const app = await ready;
  const headers = new Headers(init.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  const res = await app.request(path, { ...init, headers });
  if (/\/(auth\/(login|register|reset)|setup)$/.test(path) && res.ok) {
    token = (await res.clone().json()).token;
    try { localStorage.setItem(TOKEN, token ?? ""); } catch { /* signed in until the tab closes */ }
  }
  return res;
}
export function resetDemo() {
  const wipe = () => { localStorage.removeItem(KEY); localStorage.removeItem(TOKEN); };
  // The page writes on its way out, so clear again after that write.
  addEventListener("pagehide", wipe);
  wipe();
  location.href = "/";
}

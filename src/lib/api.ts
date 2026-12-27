export const DEMO = import.meta.env.MODE === "demo";
export const SOURCE_URL = (import.meta.env.VITE_SOURCE_URL as string | undefined) ?? "https://github.com/brittytino/self-hosted-alumni-portal";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** In the demo build the API runs in this tab, so there is no server to call. */
const send: (path: string, init: RequestInit) => Promise<Response> = import.meta.env.MODE === "demo"
  ? (path, init) => import("../demo").then((m) => m.demoFetch(path, init))
  : (path, init) => fetch(path, init);

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const file = body instanceof Blob;
  const res = await send(`/api${path}`, {
    method,
    headers: { "x-portal": "1", ...(file ? { "content-type": body.type } : body === undefined ? {} : { "content-type": "application/json" }) },
    body: file ? body : body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new ApiError(0, "Can't reach the portal. Check your connection and try again"); });
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({ error: "The portal had a problem. Try again" }));
    throw new ApiError(res.status, error);
  }
  return res.json();
}

export const api = {
  get: <T>(path: string) => call<T>("GET", path),
  post: <T = unknown>(path: string, body: unknown = {}) => call<T>("POST", path, body),
  put: <T = unknown>(path: string, body: unknown) => call<T>("PUT", path, body),
  patch: <T = unknown>(path: string, body: unknown) => call<T>("PATCH", path, body),
  del: <T = unknown>(path: string) => call<T>("DELETE", path),
  blob: async (path: string) => (await send(`/api${path}`, { method: "GET", headers: {} })).blob(),
};

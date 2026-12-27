/** WebCrypto only, so the same code runs in Node and in the browser demo. */
const ITERATIONS = 600_000;
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s: string) => new Uint8Array((s.match(/../g) ?? []).map((x) => parseInt(x, 16)));

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

export async function hashPassword(password: string, iterations = ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${iterations}:${hex(salt)}:${await derive(password, salt, iterations)}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  // Unknown accounts still cost a full hash, so response time doesn't reveal who is registered.
  const [iterations, salt, hash] = (stored ?? `${ITERATIONS}:${"00".repeat(16)}:${"00".repeat(32)}`).split(":");
  const actual = await derive(password, unhex(salt), Number(iterations));
  let diff = actual.length ^ hash.length;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ actual.charCodeAt(i);
  return diff === 0 && stored !== null;
}

export const newToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

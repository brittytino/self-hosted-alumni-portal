type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const lum = (c: Rgb) => { const [r, g, b] = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
function toHsl([r, g, b]: Rgb): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
function fromHsl(h: number, s: number, l: number): Rgb {
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

/** Uses the organisation's colour, nudged only as far as needed to stay readable in each theme. */
export function applyAccent(hex: string) {
  const dark = document.documentElement.classList.contains("dark");
  const [h, s0, l0] = toHsl(rgb(hex));
  const s = dark ? Math.min(s0, 0.62) : s0;
  const against = dark ? 0.012 : 0.9;
  let l = l0;
  while (contrast(lum(fromHsl(h, s, l)), against) < (dark ? 6 : 4.6) && l > 0.02 && l < 0.98) l += dark ? 0.01 : -0.01;
  const root = document.documentElement.style;
  root.setProperty("--primary", `${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%`);
}
export function toggleTheme(accent: string) {
  const dark = document.documentElement.classList.toggle("dark");
  try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* not remembered */ }
  applyAccent(accent);
  dispatchEvent(new Event("themechange"));
}
export const isDark = () => document.documentElement.classList.contains("dark");

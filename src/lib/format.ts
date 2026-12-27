import { format, formatDistanceToNowStrict, isSameDay } from "date-fns";

export const day = (d: string) => format(new Date(d), "d MMM yyyy");
export const time = (d: string) => format(new Date(d), "h:mm a");
export const ago = (d: string) => (Date.now() - Date.parse(d) < 60_000 ? "just now" : `${formatDistanceToNowStrict(new Date(d))} ago`);
export const span = (a: string, b: string) => {
  const [s, e] = [new Date(a), new Date(b)];
  return isSameDay(s, e) ? `${format(s, "EEEE d MMMM yyyy, h:mm a")} to ${format(e, "h:mm a")}` : `${format(s, "d MMM, h:mm a")} to ${format(e, "d MMM yyyy, h:mm a")}`;
};
export const money = (n: number, currency: string) => new Intl.NumberFormat(currency === "INR" ? "en-IN" : undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");
export const localInput = (iso: string) => (iso ? format(new Date(iso), "yyyy-MM-dd'T'HH:mm") : "");

export function save(name: string, content: string | Blob, type = "text/plain") {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A leading =, +, - or @ would run as a formula in a spreadsheet, so those cells are quoted as text. */
export const toCsv = (rows: (string | number)[][]) =>
  "\ufeff" + rows.map((r) => r.map((x) => {
    const s = typeof x === "string" && /^[=+\-@\t\r]/.test(x) ? `'${x}` : String(x);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\r\n");

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const src = text.replace(/^\ufeff/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export function toIcs(e: { id: string; title: string; description: string; location: string; url: string; startsAt: string; endsAt: string }) {
  const at = (d: string) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const esc = (s: string) => s.replace(/[\\;,]/g, (x) => `\\${x}`).replace(/\r?\n/g, "\\n");
  // Lines over 75 bytes must be folded; 60 characters is a safe cut for most text.
  const fold = (l: string) => l.match(/[\s\S]{1,60}/gu)!.join("\r\n ");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Alumni Portal//EN", "BEGIN:VEVENT", `UID:${e.id}@alumni-portal`, `DTSTAMP:${at(new Date().toISOString())}`, `DTSTART:${at(e.startsAt)}`, `DTEND:${at(e.endsAt)}`,
    `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(e.description)}`, `LOCATION:${esc(e.location || e.url)}`, "END:VEVENT", "END:VCALENDAR"].map(fold).join("\r\n");
}

import { forwardRef, useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Slot } from "@radix-ui/react-slot";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Person } from "@shared/types";
import { DEMO, api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { buttonClass, type Look, type Size } from "./button-class";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "./alert-dialog";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { look?: Look; size?: Size; busy?: boolean; asChild?: boolean }
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ look = "primary", size = "md", busy, asChild, className, children, disabled, type = "button", ...p }, ref) => {
  const cls = cn(buttonClass(look, size), className);
  if (asChild) return <Slot ref={ref} className={cls} {...p}>{children}</Slot>;
  return <button ref={ref} type={type} className={cls} disabled={disabled || busy} aria-busy={busy} {...p}>{busy && <Loader2 className="animate-spin" />}{children}</button>;
});
Button.displayName = "Button";

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("rounded-lg border bg-card p-5", className)} {...p} />;

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; className?: string; children: (p: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={cn("text-sm", error ? "font-medium text-destructive" : "text-muted-foreground")}>{note}</p>}
    </div>
  );
}
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} className={cn("control h-10", className)} {...p} />);
Input.displayName = "Input";
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => <textarea ref={ref} rows={4} className={cn("control resize-y", className)} {...p} />);
Textarea.displayName = "Textarea";
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => <select ref={ref} className={cn("control h-10 pr-8", className)} {...p} />);
Select.displayName = "Select";
export const Check = ({ label, hint, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: string }) => (
  <label className="flex cursor-pointer items-start gap-3">
    <input type="checkbox" className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[hsl(var(--primary))]" {...p} />
    <span><span className="font-medium">{label}</span>{hint && <span className="block text-sm text-muted-foreground">{hint}</span>}</span>
  </label>
);

export const Badge = ({ tone = "plain", className, children }: { tone?: "plain" | "primary" | "marigold" | "danger"; className?: string; children: ReactNode }) => (
  <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.8rem] font-medium [&_svg]:size-3.5", { plain: "bg-muted text-foreground/85", primary: "bg-primary/10 text-primary", marigold: "bg-marigold/25 text-foreground", danger: "bg-destructive/10 text-destructive" }[tone], className)}>{children}</span>
);

/** Uploaded pictures sit behind the sign-in wall. The demo has no server to fetch from, so it reads the bytes directly. */
export function Img({ id, className, alt = "" }: { id: string; className?: string; alt?: string }) {
  const { data } = useQuery({ queryKey: ["image", id], enabled: DEMO, staleTime: Infinity, queryFn: async () => URL.createObjectURL(await api.blob(`/images/${id}`)) });
  const src = DEMO ? data : `/api/images/${id}`;
  return src ? <img src={src} alt={alt} loading="lazy" className={cn("object-cover", className)} /> : <div className={cn("bg-muted", className)} />;
}

const TINTS = ["#0f6b54", "#a8431f", "#4451a6", "#7a5a00", "#1f6f86", "#8a3565"];
export function Avatar({ person, size = 40, className }: { person: Pick<Person, "id" | "name" | "avatar">; size?: number; className?: string }) {
  const initials = person.name.split(/\s+/).filter(Boolean).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join("").toUpperCase();
  const tint = TINTS[[...person.id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % TINTS.length];
  return (
    <span aria-hidden className={cn("inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-display font-semibold text-white", className)} style={{ width: size, height: size, background: tint, fontSize: size * 0.38 }}>
      {person.avatar ? <Img id={person.avatar} className="size-full" /> : initials}
    </span>
  );
}
export const PersonRow = ({ person, sub, size = 40, children }: { person: Person; sub?: ReactNode; size?: number; children?: ReactNode }) => (
  <div className="flex min-w-0 items-center gap-3">
    <Avatar person={person} size={size} />
    <div className="min-w-0 flex-1">
      {person.id ? <Link to={`/members/${person.id}`} className="block truncate font-semibold hover:underline">{person.name}</Link> : <span className="font-semibold">{person.name}</span>}
      <div className="truncate text-sm text-muted-foreground">{sub ?? (person.headline || `${person.unit} · ${person.cohort}`)}</div>
    </div>
    {children}
  </div>
);
export const Stack = ({ people, more = 0 }: { people: Person[]; more?: number }) => (
  <div className="flex items-center" aria-label={people.map((p) => p.name).join(", ")} role="img">
    {people.slice(0, 5).map((p) => <Avatar key={p.id} person={p} size={30} className="-ml-1 ring-2 ring-card first:ml-0" />)}
    {more > 0 && <span className="ml-2 text-sm text-muted-foreground">+{more}</span>}
  </div>
);

export const PageHeader = ({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
    <div><h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>{sub && <p className="mt-1.5 max-w-[60ch] text-muted-foreground">{sub}</p>}</div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
);
export const Empty = ({ title, body, children }: { title: string; body?: string; children?: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-input/60 px-6 py-14 text-center">
    <h2 className="text-lg font-semibold">{title}</h2>{body && <p className="mx-auto mt-1 max-w-md text-muted-foreground">{body}</p>}{children && <div className="mt-5 flex justify-center gap-2">{children}</div>}
  </div>
);
export const Loading = ({ rows = 3, className }: { rows?: number; className?: string }) => (
  <div className={cn("space-y-4", className)} role="status" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-muted" />)}</div>
);
/** Shows a placeholder, an error with a retry, or the content. */
export function Await<T>({ q, rows, children }: { q: { data: T | undefined; error: Error | null; refetch: () => unknown }; rows?: number; children: (d: T) => ReactNode }) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.error) return <Empty title="This didn't load" body={q.error.message}><Button look="outline" onClick={() => q.refetch()}>Try again</Button></Empty>;
  return <Loading rows={rows} />;
}

export function Tabs<K extends string>({ value, onChange, items, label }: { value: K; onChange: (k: K) => void; items: { id: K; label: string; n?: number }[]; label: string }) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className="mb-5 flex max-w-full gap-1 overflow-x-auto border-b">
      {items.map((t) => (
        <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(t.id)} className={cn("relative shrink-0 px-3 pb-2.5 pt-2 font-semibold transition-colors focus-visible:-outline-offset-2", value === t.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
          {t.label}{!!t.n && <span className="ml-1.5 rounded-full bg-muted px-1.5 text-xs">{t.n}</span>}
          {value === t.id && <motion.span layoutId={id} className="absolute inset-x-2 bottom-0 h-[3px] rounded-t bg-primary" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
        </button>
      ))}
    </div>
  );
}

/** Cards settle in one after another, up to a point: long lists shouldn't make anyone wait. */
export const List = ({ children, className }: { children: ReactNode; className?: string }) => (
  <motion.div className={className} initial="off" animate="on" variants={{ on: { transition: { staggerChildren: 0.035 } } }}>{children}</motion.div>
);
export const Item = ({ children, className }: { children: ReactNode; className?: string }) => (
  <motion.div className={className} variants={{ off: { opacity: 0, y: 12 }, on: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.2, 0.8, 0.2, 1] } } }}>{children}</motion.div>
);

export function Confirm({ title, body, action, onConfirm, children }: { title: string; body: string; action: string; onConfirm: () => void; children: ReactNode }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{body}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function TagInput({ value, onChange, placeholder, id }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; id?: string }) {
  const [draft, setDraft] = useState("");
  const add = () => { const next = draft.split(",").map((x) => x.trim().slice(0, 40)).filter((x) => x && !value.includes(x)); if (next.length) onChange([...value, ...new Set(next)].slice(0, 20)); setDraft(""); };
  return (
    <div className="control flex min-h-10 flex-wrap items-center gap-1.5 py-1.5 focus-within:border-primary">
      {value.map((t) => <Badge key={t} className="pr-1">{t}<button type="button" aria-label={`Remove ${t}`} className="grid size-5 place-items-center rounded-full hover:bg-foreground/10" onClick={() => onChange(value.filter((x) => x !== t))}><X /></button></Badge>)}
      <input id={id} value={draft} placeholder={value.length ? "" : placeholder ?? "Type and press Enter"} className="min-w-32 flex-1 bg-transparent py-0.5 outline-none" onChange={(e) => setDraft(e.target.value)} onBlur={add}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === ",") && draft.trim()) { e.preventDefault(); add(); } else if (e.key === "Backspace" && !draft) onChange(value.slice(0, -1)); }} />
    </div>
  );
}

/** Shrinks a photo in the browser, which also strips its location data. */
export async function shrink(file: File, max: number, square = false, type = "image/webp"): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error("That file isn't an image we can read"); });
  const side = Math.min(bmp.width, bmp.height);
  const [sw, sh] = square ? [side, side] : [bmp.width, bmp.height];
  const k = Math.min(1, max / Math.max(sw, sh));
  const cv = Object.assign(document.createElement("canvas"), { width: Math.round(sw * k), height: Math.round(sh * k) });
  cv.getContext("2d")!.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("That image couldn't be processed"))), type, 0.84));
}
export function ImagePicker({ value, onChange, square, label = "Add a picture" }: { value: string | null; onChange: (id: string | null) => void; square?: boolean; label?: string }) {
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { onChange((await api.post<{ id: string }>("/images", await shrink(file, square ? 400 : 1400, square))).id); }
    catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="flex items-center gap-3">
      {value && <Img id={value} className={square ? "size-16 rounded-full" : "h-20 w-32 rounded-md"} />}
      <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-input/70 bg-card px-3 text-sm font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-primary hover:bg-muted [&_svg]:size-4">
        {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}{value ? "Replace" : label}
        <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {value && <Button look="ghost" size="sm" onClick={() => onChange(null)}>Remove</Button>}
    </div>
  );
}

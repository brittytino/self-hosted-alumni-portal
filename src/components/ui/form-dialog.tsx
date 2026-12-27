import { useState, type ReactNode } from "react";
import type { z } from "zod";
import { useAction } from "@/lib/hooks";
import { localInput } from "@/lib/format";
import { Button, Check, Field, ImagePicker, Input, Select, TagInput, Textarea } from "./kit";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./dialog";

export interface FormField {
  name: string;
  label: string;
  type?: "text" | "url" | "number" | "email" | "area" | "select" | "datetime" | "tags" | "image" | "check" | "lines";
  options?: readonly (string | { value: string; label: string })[];
  hint?: string;
  placeholder?: string;
  half?: boolean;
}
type Values = Record<string, unknown>;

/** One dialog for every create and edit form. The API's own schema checks it first, so mistakes show beside the field. */
export function FormDialog<R>({ title, description, fields, schema, initial = {}, submit, onSubmit, done, then, children }: {
  title: string; description?: string; fields: FormField[]; schema: z.ZodType; initial?: Values; submit: string;
  onSubmit: (v: Values) => Promise<R>; done?: string; then?: (r: R) => void; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const action = useAction(onSubmit, { done, then: (r) => { setOpen(false); then?.(r); } });
  const set = (name: string, value: unknown) => { setV((x) => ({ ...x, [name]: value })); setErrors((e) => ({ ...e, [name]: "" })); };

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = Object.fromEntries(fields.map((f) => {
      const x = v[f.name];
      if (f.type === "number" || f.type === "datetime") return [f.name, x === "" || x === undefined ? null : f.type === "datetime" ? new Date(x as string).toISOString() : x];
      if (f.type === "lines") return [f.name, String(x ?? "").split("\n").map((l) => l.trim()).filter(Boolean)];
      return [f.name, x ?? { tags: [], check: false, image: null }[f.type as string] ?? ((f.type === "image") ? null : "")];
    }));
    const r = schema.safeParse(clean);
    if (!r.success) {
      const next: Record<string, string> = {};
      for (const i of r.error.issues) next[String(i.path[0])] ??= /received null|expected string|expected date/i.test(i.message) ? "Required" : i.message;
      setErrors(next);
      return;
    }
    action.mutate(clean);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setV(initial); setErrors({}); } }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" {...(description ? {} : { "aria-describedby": undefined })}>
        <DialogHeader><DialogTitle className="text-2xl">{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
        <form onSubmit={go} noValidate className="grid grid-cols-2 gap-4">
          {fields.map((f) => {
            const val = v[f.name];
            const cls = f.half ? "col-span-2 sm:col-span-1" : "col-span-2";
            if (f.type === "check") return <div key={f.name} className={cls}><Check label={f.label} hint={f.hint} checked={!!val} onChange={(e) => set(f.name, e.target.checked)} /></div>;
            return (
              <Field key={f.name} label={f.label} hint={f.hint} error={errors[f.name] || undefined} className={cls}>
                {(p) => {
                  const text = { ...p, placeholder: f.placeholder, value: String(val ?? ""), onChange: (e: { target: { value: string } }) => set(f.name, e.target.value) };
                  switch (f.type) {
                    case "area": case "lines": return <Textarea {...text} />;
                    case "select": return <Select {...p} value={String(val ?? "")} onChange={text.onChange}>{val === undefined && <option value="">Choose…</option>}{f.options!.map((o) => (typeof o === "string" ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}</Select>;
                    case "tags": return <TagInput id={p.id} value={(val as string[]) ?? []} onChange={(x) => set(f.name, x)} placeholder={f.placeholder} />;
                    case "image": return <ImagePicker value={(val as string | null) ?? null} onChange={(x) => set(f.name, x)} />;
                    case "datetime": return <Input {...text} type="datetime-local" value={String(val ?? "").endsWith("Z") ? localInput(String(val)) : String(val ?? "")} />;
                    default: return <Input {...text} type={f.type ?? "text"} inputMode={f.type === "number" ? "decimal" : undefined} />;
                  }
                }}
              </Field>
            );
          })}
          <div className="col-span-2 mt-2 flex justify-end gap-2"><Button look="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" busy={action.isPending}>{submit}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

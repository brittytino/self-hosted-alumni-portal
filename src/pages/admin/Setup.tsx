import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PRESETS } from "@shared/presets";
import { settingsSchema } from "@shared/schemas";
import { MODULES, type Module, type OrgSettings, type Terms } from "@shared/types";
import { Button, Card, Check, Field, Input, Select, Textarea, shrink } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { useAction, usePortal, useTitle } from "@/lib/hooks";

const ABOUT: Record<Module, [string, string]> = {
  feed: ["Posts", "A shared feed on the home page"], events: ["Events", "Registration, waiting lists, check-in"], jobs: ["Jobs", "Listings and applications"], mentorship: ["Mentorship", "Requests matched to capacity"],
  groups: ["Groups", "Chapters and interest circles"], messages: ["Messages", "Private, one to one"], forum: ["Questions", "Ask and answer"], news: ["News", "Announcements and stories"],
  giving: ["Giving", "Campaigns and pledges"], polls: ["Polls", "Quick votes"], businesses: ["Businesses", "Member-run companies"],
};
export default function Setup() {
  const { org } = usePortal();
  const client = useQueryClient();
  const [v, setV] = useState<OrgSettings>(org);
  const [units, setUnits] = useState(org.units.join("\n"));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof OrgSettings>(k: K, x: OrgSettings[K]) => setV((o) => ({ ...o, [k]: x }));
  const text = (k: "name" | "tagline" | "about" | "website" | "contactEmail" | "currency") => ({ value: v[k], onChange: (e: { target: { value: string } }) => set(k, e.target.value) });
  const save = useAction((d: unknown) => api.patch("/admin/settings", d), { done: "Settings saved", then: () => void client.invalidateQueries({ queryKey: ["org"] }) });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const { type: _, ...rest } = v;
    const d = { ...rest, units: units.split("\n").map((u) => u.trim()).filter(Boolean) };
    const r = settingsSchema.safeParse(d);
    setErrors(Object.fromEntries((r.error?.issues ?? []).map((i) => [String(i.path[0]), i.message])));
    if (r.success) save.mutate(d); else toast.error("Some settings need another look");
  };
  const logo = async (f?: File) => {
    if (!f) return;
    try { const b = await shrink(f, 160, false, "image/png"); const r = new FileReader(); r.onload = () => set("logo", r.result as string); r.readAsDataURL(b); } catch (e) { toast.error((e as Error).message); }
  };
  const grid = "grid gap-4 sm:grid-cols-2";
  useTitle("Portal settings");
  return (
    <form noValidate onSubmit={submit} className="max-w-3xl space-y-5">
      <Card className="space-y-4"><h2 className="text-xl font-semibold">Identity</h2><div className={grid}>
        <Field label="Name" error={errors.name}>{(p) => <Input {...p} {...text("name")} />}</Field>
        <Field label="Colour" hint="Adjusted automatically to stay readable" error={errors.accent}>{(p) => <input {...p} type="color" className="control h-10 cursor-pointer p-1" value={v.accent} onChange={(e) => set("accent", e.target.value)} />}</Field>
        <Field label="Headline on the front page" className="sm:col-span-2" error={errors.tagline}>{(p) => <Input {...p} {...text("tagline")} />}</Field>
        <Field label="About" className="sm:col-span-2" error={errors.about}>{(p) => <Textarea {...p} {...text("about")} />}</Field>
        <Field label="Website" error={errors.website}>{(p) => <Input {...p} {...text("website")} type="url" placeholder="https://" />}</Field><Field label="Contact email" error={errors.contactEmail}>{(p) => <Input {...p} {...text("contactEmail")} type="email" />}</Field>
        <Field label="Logo" error={errors.logo} className="sm:col-span-2">{(p) => <div className="flex items-center gap-3">{v.logo && <img src={v.logo} alt="Current logo" className="size-12 rounded object-contain" />}<input {...p} type="file" accept="image/*" className="control h-auto flex-1 file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1 file:font-semibold file:text-foreground" onChange={(e) => void logo(e.target.files?.[0])} />{v.logo && <Button look="ghost" onClick={() => set("logo", null)}>Remove</Button>}</div>}</Field>
      </div></Card>
      <Card className="space-y-4"><h2 className="text-xl font-semibold">Joining</h2><div className={grid}>
        <Field label="Who can join?">{(p) => <Select {...p} value={v.registration} onChange={(e) => set("registration", e.target.value as OrgSettings["registration"])}><option value="approval">Anyone, after approval</option><option value="invite">Only with an invite</option><option value="open">Anyone, straight away</option></Select>}</Field>
        <Field label="Currency for giving" error={errors.currency}>{(p) => <Input {...p} value={v.currency} maxLength={3} onChange={(e) => set("currency", e.target.value.toUpperCase())} />}</Field>
        <Field label={v.terms.unit} hint="One per line. New members choose from these" className="sm:col-span-2" error={errors.units}>{(p) => <Textarea {...p} rows={6} value={units} onChange={(e) => setUnits(e.target.value)} />}</Field>
      </div></Card>
      <Card className="space-y-4"><h2 className="text-xl font-semibold">Words you use</h2>
        <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted-foreground">Start from</span>{Object.entries(PRESETS).map(([k, p]) => <Button key={k} look="outline" size="sm" onClick={() => set("terms", p.terms)}>{p.label}</Button>)}</div>
        <div className={grid}>{([["member", "One person"], ["members", "Many people"], ["cohort", "Year label"], ["unit", "Unit label"], ["memberId", "ID label"]] as [keyof Terms, string][]).map(([k, label]) => <Field key={k} label={label} error={errors.terms && !v.terms[k].trim() ? "Required" : undefined}>{(p) => <Input {...p} value={v.terms[k]} onChange={(e) => set("terms", { ...v.terms, [k]: e.target.value })} />}</Field>)}</div></Card>
      <Card className="space-y-4"><div><h2 className="text-xl font-semibold">Sections</h2><p className="text-muted-foreground">Turning one off hides it and closes it for everyone. Nothing in it is deleted.</p></div>
        <div className={grid}>{MODULES.map((m) => <Check key={m} label={ABOUT[m][0]} hint={ABOUT[m][1]} checked={v.modules.includes(m)} onChange={(e) => set("modules", e.target.checked ? [...v.modules, m] : v.modules.filter((x) => x !== m))} />)}</div></Card>
      <div className="sticky bottom-20 flex justify-end rounded-lg border bg-card/95 p-3 backdrop-blur lg:bottom-4"><Button type="submit" busy={save.isPending}>Save settings</Button></div>
    </form>
  );
}

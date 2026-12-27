import { useState } from "react";
import { Download } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { passwordSchema, profileSchema } from "@shared/schemas";
import type { Audience, Me } from "@shared/types";
import { Button, Card, Check, Field, ImagePicker, Input, PageHeader, Select, TagInput, Textarea } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { save } from "@/lib/format";
import { useAction, useMe, usePortal, useTitle } from "@/lib/hooks";

export default function Settings() {
  const me = useMe();
  const { setMe, has, org } = usePortal();
  const go = useNavigate();
  const [v, setV] = useState<Me>(me);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Me>(k: K, x: Me[K]) => setV((o) => ({ ...o, [k]: x }));
  const text = (k: "name" | "headline" | "bio" | "company" | "designation" | "industry" | "city" | "country" | "phone") => ({ value: v[k], onChange: (e: { target: { value: string } }) => set(k, e.target.value) });
  const store = useAction((d: unknown) => api.patch<Me>("/me", d), { done: "Profile saved", then: setMe });
  const exportAll = useAction(() => api.get("/me/export"), { then: (d) => save("my-data.json", JSON.stringify(d, null, 2), "application/json") });
  const dirty = JSON.stringify(v) !== JSON.stringify(me);
  useTitle("Settings");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const keys = Object.keys(profileSchema.shape);
    const d = Object.fromEntries(Object.entries(v).filter(([k]) => keys.includes(k)));
    const r = profileSchema.safeParse(d);
    setErrors(Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join("."), i.message])));
    if (r.success) store.mutate(d);
    else requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid]")?.focus());
  };
  const audience = (k: "emailAudience" | "phoneAudience", label: string) => <Field label={label}>{(p) => <Select {...p} value={v[k]} onChange={(e) => set(k, e.target.value as Audience)}><option value="members">Every member</option><option value="connections">My connections</option><option value="private">Only me</option></Select>}</Field>;
  const openTo = (k: keyof Me["openTo"], label: string, hint?: string) => <Check label={label} hint={hint} checked={v.openTo[k]} onChange={(e) => set("openTo", { ...v.openTo, [k]: e.target.checked })} />;
  const Block = "grid gap-4 sm:grid-cols-2";
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" sub={`${me.email}. ${org.terms.unit} and ${org.terms.cohort.toLowerCase()} are set by administrators.`} />
      <form noValidate onSubmit={submit} className="space-y-5">
        <Card className="space-y-4"><h2 className="text-xl font-semibold">Profile</h2>
          <ImagePicker square label="Add a photo" value={v.avatar} onChange={(x) => set("avatar", x)} />
          <div className={Block}>
            <Field label="Name" error={errors.name}>{(p) => <Input {...p} {...text("name")} />}</Field><Field label="Headline" hint="One line about you" error={errors.headline}>{(p) => <Input {...p} {...text("headline")} maxLength={140} />}</Field>
            <Field label="Job title">{(p) => <Input {...p} {...text("designation")} />}</Field><Field label="Company">{(p) => <Input {...p} {...text("company")} />}</Field>
            <Field label="Industry">{(p) => <Input {...p} {...text("industry")} />}</Field><Field label="Phone">{(p) => <Input {...p} {...text("phone")} type="tel" autoComplete="tel" />}</Field>
            <Field label="City">{(p) => <Input {...p} {...text("city")} />}</Field><Field label="Country">{(p) => <Input {...p} {...text("country")} autoComplete="country-name" />}</Field>
            <Field label="About you" className="sm:col-span-2" error={errors.bio}>{(p) => <Textarea {...p} {...text("bio")} maxLength={2000} />}</Field>
            <Field label="Skills" className="sm:col-span-2" hint="People search by these">{(p) => <TagInput id={p.id} value={v.skills} onChange={(x) => set("skills", x)} />}</Field>
            {(["linkedin", "github", "website"] as const).map((k) => <Field key={k} label={{ linkedin: "LinkedIn", github: "GitHub", website: "Website" }[k]} error={errors[`links.${k}`]}>{(p) => <Input {...p} type="url" placeholder="https://" value={v.links[k]} onChange={(e) => set("links", { ...v.links, [k]: e.target.value })} />}</Field>)}
          </div>
        </Card>
        <Card className="scroll-mt-24 space-y-4" id="open-to"><h2 className="text-xl font-semibold">Open to</h2>
          <div className={Block}>{has("mentorship") && openTo("mentoring", "Mentoring", "You'll appear on the mentorship page")}{openTo("hiring", "Hiring")}{openTo("work", "New work")}{openTo("volunteering", "Volunteering")}</div>
          {v.openTo.mentoring && has("mentorship") && <div className={Block}><Field label="Topics you can help with">{(p) => <TagInput id={p.id} value={v.mentorTopics} onChange={(x) => set("mentorTopics", x)} />}</Field><Field label="How many mentees at once?" error={errors.mentorCapacity}>{(p) => <Input {...p} type="number" min={0} max={20} value={v.mentorCapacity} onChange={(e) => set("mentorCapacity", Number(e.target.value))} />}</Field></div>}
        </Card>
        <Card className="space-y-4"><h2 className="text-xl font-semibold">Who can see your contact details</h2><div className={Block}>{audience("emailAudience", "Email")}{audience("phoneAudience", "Phone")}</div><p className="text-sm text-muted-foreground">Administrators can always see your email. If you apply for a job, the person hiring sees it too.</p></Card>
        <div className="sticky bottom-20 z-10 flex items-center justify-end gap-3 rounded-lg border bg-card/95 p-3 backdrop-blur lg:bottom-4">{dirty && <span className="mr-auto pl-2 text-sm text-muted-foreground">You have unsaved changes</span>}{dirty && <Button look="ghost" onClick={() => { setV(me); setErrors({}); }}>Discard</Button>}<Button type="submit" busy={store.isPending} disabled={!dirty}>Save changes</Button></div>
      </form>
      <Card className="mt-10 divide-y [&>div]:flex [&>div]:flex-wrap [&>div]:items-center [&>div]:justify-between [&>div]:gap-3 [&>div]:py-4 first:[&>div]:pt-0 last:[&>div]:pb-0">
        <div><div><h2 className="font-semibold">Password</h2><p className="text-sm text-muted-foreground">Changing it signs you out on other devices.</p></div><PasswordDialog /></div>
        <div><div><h2 className="font-semibold">Your data</h2><p className="text-sm text-muted-foreground">Everything this portal holds about you, in one file.</p></div><Button look="outline" busy={exportAll.isPending} onClick={() => exportAll.mutate()}><Download />Download</Button></div>
        <div><div><h2 className="font-semibold">Delete account</h2><p className="text-sm text-muted-foreground">Removes your profile, posts, answers and messages for good.</p></div>
          <DeleteDialog onDone={() => { go("/"); setMe(null); }} /></div>
      </Card>
    </div>
  );
}
function PasswordDialog() {
  const [v, setV] = useState({ current: "", next: "" });
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const go = useAction(() => api.post("/me/password", v), { done: "Password changed", then: () => { setOpen(false); setV({ current: "", next: "" }); } });
  if (!open) return <Button look="outline" onClick={() => setOpen(true)}>Change password</Button>;
  return (
    <form className="w-full space-y-3" onSubmit={(e) => { e.preventDefault(); const r = passwordSchema.safeParse(v); setNote(r.error?.issues[0].message ?? ""); if (r.success) go.mutate(); }}>
      <Field label="Current password">{(p) => <Input {...p} autoFocus type="password" autoComplete="current-password" value={v.current} onChange={(e) => setV({ ...v, current: e.target.value })} />}</Field>
      <Field label="New password" hint="At least 10 characters" error={note}>{(p) => <Input {...p} type="password" autoComplete="new-password" value={v.next} onChange={(e) => setV({ ...v, next: e.target.value })} />}</Field>
      <div className="flex gap-2"><Button type="submit" busy={go.isPending}>Change password</Button><Button look="ghost" onClick={() => setOpen(false)}>Cancel</Button></div>
    </form>
  );
}
const DeleteDialog = ({ onDone }: { onDone: () => void }) => {
  const [password, setPassword] = useState("");
  const [open, setOpen] = useState(false);
  const go = useAction(() => api.post("/me/delete", { password }), { done: "Your account was deleted", then: onDone });
  if (!open) return <Button look="danger" onClick={() => setOpen(true)}>Delete account</Button>;
  return (
    <form className="w-full space-y-3" onSubmit={(e) => { e.preventDefault(); go.mutate(); }}>
      <Field label="Enter your password to confirm" hint="This can't be undone. Download your data first if you want a copy.">{(p) => <Input {...p} autoFocus type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
      <div className="flex gap-2"><Button type="submit" look="danger" busy={go.isPending} disabled={!password}>Delete my account</Button><Button look="ghost" onClick={() => setOpen(false)}>Cancel</Button></div>
    </form>
  );
};

import { motion } from "framer-motion";
import { Pencil, Plus } from "lucide-react";
import { campaignSchema, pledgeSchema } from "@shared/schemas";
import type { CampaignView } from "@shared/types";
import { FormDialog, type FormField } from "@/components/ui/form-dialog";
import { Avatar, Await, Badge, Button, Card, Empty, Img, PageHeader } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { count, day, money } from "@/lib/format";
import { useAction, useApi, usePortal, useTitle } from "@/lib/hooks";

const FIELDS: FormField[] = [
  { name: "title", label: "What is it for?" }, { name: "story", label: "Why it matters", type: "area" },
  { name: "goal", label: "Goal", type: "number", half: true }, { name: "endsAt", label: "Closes (optional)", type: "datetime", half: true },
  { name: "howToPay", label: "How to pay", type: "area", hint: "Bank details or a payment link. Shown after someone pledges." }, { name: "image", label: "Picture", type: "image" }, { name: "open", label: "Accepting pledges", type: "check" },
];
export default function Giving() {
  const { admin, org } = usePortal();
  const q = useApi<CampaignView[]>("/campaigns");
  const withdraw = useAction((id: string) => api.del(`/pledges/${id}`), { done: "Pledge withdrawn" });
  const cash = (n: number) => money(n, org.currency);
  useTitle("Giving");
  return (
    <>
      <PageHeader title="Giving" sub="Pledge an amount, then pay the organisation directly. No card details are handled here.">{admin && <FormDialog title="New campaign" fields={FIELDS} schema={campaignSchema} initial={{ open: true }} submit="Start campaign" done="Campaign started" onSubmit={(v) => api.post("/campaigns", v)}><Button><Plus />New campaign</Button></FormDialog>}</PageHeader>
      <Await q={q}>{(d) => d.length ? <div className="space-y-6">{d.map((c) => {
        const closed = !c.open || (!!c.endsAt && Date.parse(c.endsAt) < Date.now());
        const pct = (n: number) => Math.min(100, (n / c.goal) * 100);
        return (
          <Card key={c.id} className="grid gap-8 sm:p-7 lg:grid-cols-[1.5fr_1fr]">
            <div>
              {c.image && <Img id={c.image} className="mb-5 aspect-[21/9] w-full rounded-md" />}
              <div className="flex items-start justify-between gap-3"><h2 className="text-3xl font-bold">{c.title}</h2>{admin && <FormDialog title="Edit campaign" fields={FIELDS} schema={campaignSchema} initial={{ ...c }} submit="Save changes" onSubmit={(v) => api.put(`/campaigns/${c.id}`, v)}><Button look="ghost" size="icon" aria-label="Edit campaign"><Pencil /></Button></FormDialog>}</div>
              <p className="prose-text mt-3">{c.story}</p>
              {c.recent.length > 0 && <ul className="mt-6 space-y-3">{c.recent.slice(0, 4).map((r, i) => <li key={i} className="flex items-center gap-3">{r.person ? <Avatar person={r.person} size={34} /> : <span className="size-[34px] rounded-full bg-muted" />}<span className="min-w-0"><span className="font-semibold">{r.name}</span> pledged {cash(r.amount)}{r.message && <span className="block text-sm text-muted-foreground">“{r.message}”</span>}</span></li>)}</ul>}
            </div>
            <div className="space-y-4">
              <p><span className="font-display text-4xl font-bold">{cash(c.pledged)}</span><span className="block text-muted-foreground">pledged of {cash(c.goal)}</span></p>
              <div role="img" aria-label={`${cash(c.received)} received and ${cash(c.pledged)} pledged of ${cash(c.goal)}`} className="relative h-3 overflow-hidden rounded-full bg-muted">
                <motion.span className="absolute inset-y-0 left-0 rounded-full bg-primary/40" initial={{ width: 0 }} animate={{ width: `${pct(c.pledged)}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
                <motion.span className="absolute inset-y-0 left-0 rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${pct(c.received)}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
              </div>
              <p className="text-sm">{cash(c.received)} received so far from {count(c.supporters, "supporter")}{c.endsAt && !closed && <span className="text-muted-foreground">. Closes {day(c.endsAt)}</span>}</p>
              {closed ? <Badge>Closed</Badge> : <FormDialog title="Make a pledge" description="A pledge is a promise, not a payment. You can withdraw it until it's marked as received." submit="Pledge" done="Thank you. Payment details are on the campaign" schema={pledgeSchema} fields={[{ name: "amount", label: `Amount (${org.currency})`, type: "number" }, { name: "message", label: "Message (optional)" }, { name: "anonymous", label: "Hide my name from other members", hint: "Administrators can still see it", type: "check" }]} onSubmit={(v) => api.post(`/campaigns/${c.id}/pledges`, v)}><Button size="lg" className="w-full">Make a pledge</Button></FormDialog>}
              {c.myPledges.length > 0 && <div className="space-y-3 rounded-md bg-muted p-4">
                <h3 className="font-semibold">Your pledges</h3>
                {c.myPledges.map((p) => <div key={p.id} className="flex items-center justify-between gap-2"><span>{cash(p.amount)}, {p.status === "received" ? "received" : "not yet received"}</span>{p.status === "pledged" && <Button look="ghost" size="sm" onClick={() => withdraw.mutate(p.id)}>Withdraw</Button>}</div>)}
                {c.howToPay && <div className="border-t border-foreground/15 pt-3"><h4 className="text-sm font-semibold">How to pay</h4><p className="prose-text text-sm">{c.howToPay}</p></div>}
              </div>}
            </div>
          </Card>
        );
      })}</div> : <Empty title="No campaigns right now" body={admin ? "Start one when there's something specific to raise money for." : "You'll see scholarships and projects here when they open."} />}</Await>
    </>
  );
}

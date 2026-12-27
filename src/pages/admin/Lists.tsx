import { Copy, Download, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { inviteSchema } from "@shared/schemas";
import type { AuditView, Invite, Person, Pledge, ReportView } from "@shared/types";
import { FormDialog } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Card, Confirm, Empty, PersonRow } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { ago, count, day, money, save, toCsv } from "@/lib/format";
import { useAction, useApi, usePortal, useTitle } from "@/lib/hooks";

const WHAT = { posts: "Post", questions: "Question", jobs: "Job", groups: "Group", businesses: "Business", users: "Member" };
export function Reports() {
  const q = useApi<ReportView[]>("/admin/reports");
  const act = useAction((v: { id: string; how: "resolve" | "remove" }) => api.post(`/admin/reports/${v.id}/${v.how}`), { done: "Report closed" });
  useTitle("Reports");
  return <Await q={q}>{(d) => d.length ? <div className="space-y-4">{d.map((r) => (
    <Card key={r.id} className={r.status === "resolved" ? "opacity-70" : ""}>
      <div className="mb-3 flex items-center gap-2"><Badge>{WHAT[r.target]}</Badge>{r.status === "resolved" && <Badge tone="primary">Closed</Badge>}<span className="text-sm text-muted-foreground">Reported by {r.reporter.name}, {ago(r.createdAt)}</span></div>
      <p className="font-semibold">{r.reason}</p><blockquote className="mt-2 rounded-md bg-muted px-4 py-3">{r.excerpt}</blockquote>
      {r.status === "open" && <div className="mt-4 flex flex-wrap gap-2"><Button asChild look="outline" size="sm"><Link to={r.link}>View it</Link></Button><Button look="outline" size="sm" onClick={() => act.mutate({ id: r.id, how: "resolve" })}>Keep it and close</Button>{r.target !== "users" && <Confirm title="Remove this content?" body="It's deleted for everyone. This can't be undone." action="Remove" onConfirm={() => act.mutate({ id: r.id, how: "remove" })}><Button look="danger" size="sm">Remove content</Button></Confirm>}</div>}
    </Card>
  ))}</div> : <Empty title="Nothing to review" body="Reports from members appear here." />}</Await>;
}

export function Pledges() {
  const { org } = usePortal();
  const q = useApi<(Pledge & { person: Person; campaign: string })[]>("/admin/pledges");
  const flip = useAction((id: string) => api.post(`/admin/pledges/${id}/toggle`));
  useTitle("Pledges");
  return <Await q={q}>{(d) => d.length ? <>
    <div className="mb-4 flex items-center justify-between gap-3"><p className="text-muted-foreground">Mark a pledge received once the money has arrived. The supporter is thanked automatically.</p><Button look="outline" onClick={() => save("pledges.csv", toCsv([["Date", "Name", "Campaign", `Amount (${org.currency})`, "Status", "Hidden from members"], ...d.map((p) => [p.createdAt.slice(0, 10), p.person.name, p.campaign, p.amount, p.status, p.anonymous ? "Yes" : "No"])]), "text/csv")}><Download />Export</Button></div>
    <Card className="divide-y p-0">{d.map((p) => <div key={p.id} className="flex flex-wrap items-center gap-4 px-4 py-3.5"><div className="min-w-0 flex-1 basis-56"><PersonRow person={p.person} sub={`${p.campaign}, ${day(p.createdAt)}`} /></div>{p.anonymous && <Badge>Anonymous</Badge>}<span className="font-display text-lg font-bold tabular-nums">{money(p.amount, org.currency)}</span><Button size="sm" look={p.status === "received" ? "ghost" : "outline"} onClick={() => flip.mutate(p.id)}>{p.status === "received" ? "Undo received" : "Mark received"}</Button></div>)}</Card>
  </> : <Empty title="No pledges yet" body="They appear here as members support a campaign." />}</Await>;
}

export function Invites() {
  const q = useApi<Invite[]>("/admin/invites");
  const remove = useAction((id: string) => api.del(`/admin/invites/${id}`), { done: "Invite deleted" });
  useTitle("Invites");
  return <>
    <div className="mb-4 flex items-center justify-between gap-3"><p className="text-muted-foreground">Anyone who joins with an invite skips approval, so share codes with care.</p><FormDialog title="New invite" fields={[{ name: "label", label: "Who is it for?", placeholder: "Reunion guests" }, { name: "maxUses", label: "How many people can use it?", type: "number", half: true }, { name: "expiresAt", label: "Expires (optional)", type: "datetime", half: true }]} schema={inviteSchema} initial={{ maxUses: 50 }} submit="Create invite" onSubmit={(v) => api.post("/admin/invites", v)}><Button><Plus />New invite</Button></FormDialog></div>
    <Await q={q}>{(d) => d.length ? <Card className="divide-y p-0">{d.map((i) => <div key={i.id} className="flex flex-wrap items-center gap-4 px-4 py-3.5"><div className="flex-1 basis-48"><p className="font-semibold">{i.label}</p><p className="text-sm text-muted-foreground">Used {i.uses} of {count(i.maxUses, "time")}{i.expiresAt && `, expires ${day(i.expiresAt)}`}</p></div><code className="rounded bg-muted px-2.5 py-1 tracking-wider">{i.code}</code><Button look="outline" size="sm" onClick={() => void navigator.clipboard.writeText(`${location.origin}/register?invite=${i.code}`).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy. Share the code instead"))}><Copy />Copy link</Button><Confirm title="Delete this invite?" body="People who already joined keep their accounts." action="Delete" onConfirm={() => remove.mutate(i.id)}><Button look="ghost" size="sm" aria-label="Delete invite"><Trash2 /></Button></Confirm></div>)}</Card> : <Empty title="No invites yet" body="Create a code for a batch, a chapter or an event." />}</Await>
  </>;
}

export function AuditLog() {
  const q = useApi<AuditView[]>("/admin/audit");
  useTitle("Activity log");
  return <Await q={q}>{(d) => d.length ? <Card className="divide-y p-0">{d.map((a) => <div key={a.id} className="flex flex-wrap gap-x-4 px-4 py-3"><span className="basis-40 font-semibold">{a.actor.name}</span><span className="min-w-0 flex-1 basis-60 break-words">{a.action}<span className="block text-sm text-muted-foreground">{a.detail}</span></span><time className="text-sm text-muted-foreground" dateTime={a.createdAt}>{ago(a.createdAt)}</time></div>)}</Card> : <Empty title="Nothing logged yet" body="Changes by administrators and moderators are recorded here." />}</Await>;
}

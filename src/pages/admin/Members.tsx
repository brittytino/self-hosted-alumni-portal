import { useMemo, useState } from "react";
import { Download, KeyRound, MoreHorizontal, Trash2, Upload } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { adminUserSchema } from "@shared/schemas";
import type { AdminUser } from "@shared/types";
import { FormDialog } from "@/components/ui/form-dialog";
import { Avatar, Await, Badge, Button, Card, Confirm, Empty, Input, Select } from "@/components/ui/kit";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api";
import { cap, count, day, parseCsv, save, toCsv } from "@/lib/format";
import { useAction, useApi, useMe, usePortal, useTitle } from "@/lib/hooks";

const COLUMNS = ["name", "email", "memberId", "unit", "cohort", "kind", "company", "designation", "city", "country", "phone"] as const;
interface ImportResult { created: { name: string; email: string; link: string }[]; skipped: { email: string; reason: string }[] }

function Import() {
  const { org, mail } = usePortal();
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [step, setStep] = useState(0);
  const run = useAction(async () => {
    const all: ImportResult = { created: [], skipped: [] };
    // Kept even if a later batch fails, because these links can't be fetched again.
    try {
      for (let i = 0; i < rows.length; i += 200) {
        setStep(i);
        const part = await api.post<ImportResult>("/admin/import", { rows: rows.slice(i, i + 200) });
        all.created.push(...part.created); all.skipped.push(...part.skipped);
      }
    } finally { if (all.created.length || all.skipped.length) setResult({ ...all }); }
    return all;
  });
  const pick = async (f?: File) => {
    if (!f) return;
    const [head, ...body] = parseCsv(await f.text());
    const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z]/g, "");
    const alias: Record<string, string> = { fullname: "name", [norm(org.terms.unit)]: "unit", department: "unit", [norm(org.terms.cohort)]: "cohort", batch: "cohort", year: "cohort", yearofpassing: "cohort", [norm(org.terms.memberId)]: "memberId", memberid: "memberId", regno: "memberId", jobtitle: "designation" };
    const keys = (head ?? []).map((h) => alias[norm(h)] ?? norm(h));
    const missing = ["name", "email", "unit", "cohort"].filter((k) => !keys.includes(k));
    if (missing.length) return void toast.error(`The file needs these columns: ${missing.join(", ")}`);
    setRows(body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()] as const).filter(([k, x]) => (COLUMNS as readonly string[]).includes(k) && !(k === "kind" && !x)).map(([k, x]) => [k, k === "kind" ? x.toLowerCase() : x]))));
  };
  return (
    <Dialog onOpenChange={() => { setRows([]); setResult(null); }}>
      <DialogTrigger asChild><Button look="outline"><Upload />Import</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle className="text-2xl">Import members</DialogTitle><DialogDescription>Upload a CSV with name, email, {org.terms.unit.toLowerCase()} and {org.terms.cohort.toLowerCase()}. Only import people who agreed to it.</DialogDescription></DialogHeader>
        {result ? <div className="space-y-4">
          <p className="text-lg font-semibold">{count(result.created.length, "member")} added</p>
          {result.created.length > 0 && <><p>{mail ? "Each person was emailed a link to set a password. You can also download the links." : "This portal doesn't send email. Download the links and send each person theirs."} A link works once and expires in 30 days.</p><Button onClick={() => save("claim-links.csv", toCsv([["Name", "Email", "Link"], ...result.created.map((c) => [c.name, c.email, c.link])]), "text/csv")}><Download />Download links</Button></>}
          {result.skipped.length > 0 && <div><h3 className="font-semibold">{count(result.skipped.length, "row")} skipped</h3><ul className="mt-1 max-h-48 overflow-y-auto text-sm">{result.skipped.map((s, i) => <li key={i}>{s.email}: {s.reason}</li>)}</ul></div>}
        </div> : <div className="space-y-4">
          <input type="file" accept=".csv,text/csv" aria-label="CSV file" className="control h-auto file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1.5 file:font-semibold file:text-foreground" onChange={(e) => void pick(e.target.files?.[0])} />
          <Button look="ghost" size="sm" onClick={() => save("members-template.csv", toCsv([[...COLUMNS], ["Asha Example", "asha@example.org", "A123", org.units[0], 2020, "alumni", "", "", "", "", ""]]), "text/csv")}><Download />Download a template</Button>
          {rows.length > 0 && <div className="flex items-center justify-between gap-3 border-t pt-4"><span>{run.isPending ? `Importing, ${step} of ${rows.length} done` : `${count(rows.length, "row")} ready`}</span><Button busy={run.isPending} onClick={() => run.mutate()}>Import {count(rows.length, "member")}</Button></div>}
        </div>}
      </DialogContent>
    </Dialog>
  );
}

export default function Members() {
  const me = useMe();
  const { org } = usePortal();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const [find, setFind] = useState("");
  const [limit, setLimit] = useState(50);
  const [link, setLink] = useState<{ name: string; url: string } | null>(null);
  const q = useApi<AdminUser[]>("/admin/members");
  const patch = useAction((v: { id: string } & Partial<AdminUser>) => { const { id, ...d } = v; return api.patch(`/admin/members/${id}`, d); });
  const remove = useAction((id: string) => api.del(`/admin/members/${id}`), { done: "Member deleted" });
  const reset = useAction(async (u: AdminUser) => ({ name: u.name, url: (await api.post<{ link: string }>(`/admin/members/${u.id}/reset`)).link }), { then: setLink });
  const rows = useMemo(() => (q.data ?? []).filter((u) => (!status || u.status === status) && `${u.name} ${u.email} ${u.memberId} ${u.cohort}`.toLowerCase().includes(find.toLowerCase())), [q.data, status, find]);
  const fields = [
    { name: "name", label: "Name" }, { name: "email", label: "Email", type: "email" as const }, { name: "memberId", label: org.terms.memberId, half: true }, { name: "cohort", label: org.terms.cohort, type: "number" as const, half: true },
    { name: "unit", label: org.terms.unit, type: "select" as const, half: true, options: org.units }, { name: "kind", label: "Kind", type: "select" as const, half: true, options: ["alumni", "student", "staff"].map((value) => ({ value, label: cap(value) })) },
    { name: "role", label: "Role", type: "select" as const, half: true, hint: "Moderators publish events and news and review reports", options: ["member", "moderator", "admin"].map((value) => ({ value, label: cap(value) })) },
    { name: "status", label: "Status", type: "select" as const, half: true, hint: "Suspending signs them out", options: ["pending", "active", "suspended"].map((value) => ({ value, label: cap(value) })) },
  ];
  useTitle("Members");
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input type="search" aria-label="Find a member" placeholder="Name, email or ID" className="min-w-48 flex-1" value={find} onChange={(e) => setFind(e.target.value)} />
        <Select aria-label="Status" className="w-36" value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {}, { replace: true })}><option value="">Everyone</option><option value="pending">Pending</option><option value="active">Active</option><option value="suspended">Suspended</option></Select>
        <Import /><Button look="outline" onClick={() => save("members.csv", toCsv([[...COLUMNS, "role", "status", "joined"], ...rows.map((u) => [...COLUMNS.map((c) => u[c]), u.role, u.status, u.createdAt.slice(0, 10)])]), "text/csv")}><Download />Export</Button>
      </div>
      <Dialog open={!!link} onOpenChange={() => setLink(null)}><DialogContent><DialogHeader><DialogTitle>Password link for {link?.name}</DialogTitle><DialogDescription>Send this to them yourself. It works once and expires in 72 hours. Anyone who has it can set their password.</DialogDescription></DialogHeader><Input readOnly aria-label="Link" value={link?.url ?? ""} onFocus={(e) => e.target.select()} /><Button onClick={() => void navigator.clipboard.writeText(link!.url).then(() => toast.success("Copied"), () => toast.error("Select the link and copy it"))}>Copy link</Button></DialogContent></Dialog>
      <Await q={q}>{() => rows.length ? <Card className="divide-y p-0">{rows.slice(0, limit).map((u) => (
        <div key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5">
          <Avatar person={u} /><div className="min-w-0 flex-1 basis-52"><p className="font-semibold">{u.status === "active" ? <Link className="hover:underline" to={`/members/${u.id}`}>{u.name}</Link> : u.name}</p><p className="truncate text-sm text-muted-foreground">{u.email}</p></div>
          <p className="basis-40 text-sm md:w-44 md:basis-auto">{u.unit}<span className="block text-muted-foreground">{[u.cohort, u.memberId].filter(Boolean).join(", ")}</span></p>
          <div className="flex gap-1.5 md:w-28">{u.role !== "member" && <Badge tone="primary">{cap(u.role)}</Badge>}{u.status !== "active" ? <Badge tone={u.status === "pending" ? "marigold" : "danger"}>{cap(u.status)}</Badge> : !u.claimed && <Badge>Not claimed</Badge>}</div>
          <div className="ml-auto flex justify-end gap-1 md:w-52">
            {u.status === "pending" && <Button size="sm" onClick={() => patch.mutate({ id: u.id, status: "active" })}>Approve</Button>}
            <FormDialog title={`Edit ${u.name}`} description={`Joined ${day(u.createdAt)}${u.lastSeenAt ? `, last seen ${day(u.lastSeenAt)}` : ""}`} fields={fields} schema={adminUserSchema} initial={{ ...u }} submit="Save changes" done="Member updated" onSubmit={(d) => api.patch(`/admin/members/${u.id}`, d)}><Button look="ghost" size="sm">Edit</Button></FormDialog>
            {u.id !== me.id && <DropdownMenu><DropdownMenuTrigger asChild><Button look="ghost" size="sm" aria-label={`More for ${u.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => reset.mutate(u)}><KeyRound className="mr-2 size-4" />Create password link</DropdownMenuItem>
              <Confirm title={`Delete ${u.name}?`} body="This removes their profile, posts and messages for good. To keep the record and block access, suspend them." action="Delete member" onConfirm={() => remove.mutate(u.id)}><DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive"><Trash2 className="mr-2 size-4" />{u.status === "pending" ? "Reject and delete" : "Delete"}</DropdownMenuItem></Confirm>
            </DropdownMenuContent></DropdownMenu>}
          </div>
        </div>
      ))}{rows.length > limit && <div className="p-4 text-center"><Button look="outline" onClick={() => setLimit(limit + 100)}>Show more ({rows.length - limit} left)</Button></div>}</Card> : <Empty title="No one here" body={status === "pending" ? "Every request has been handled." : "Try a different search."} />}</Await>
    </>
  );
}

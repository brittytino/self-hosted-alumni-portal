import { useState } from "react";
import { Bookmark, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { jobSchema } from "@shared/schemas";
import type { JobView } from "@shared/types";
import { FormDialog, type FormField } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Card, Empty, Input, Item, List, PageHeader, Select, Tabs } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { ago, cap, count } from "@/lib/format";
import { useAction, useApi, useDebounced, useTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const TYPES = ["full-time", "part-time", "contract", "internship", "volunteer"], PLACES = ["on-site", "hybrid", "remote"];
const opts = (v: string[]) => v.map((value) => ({ value, label: cap(value) }));
export const JOB_FIELDS: FormField[] = [
  { name: "title", label: "Job title", half: true }, { name: "company", label: "Company", half: true },
  { name: "type", label: "Type", type: "select", options: opts(TYPES), half: true }, { name: "workplace", label: "Workplace", type: "select", options: opts(PLACES), half: true },
  { name: "location", label: "Location", half: true }, { name: "experience", label: "Experience", placeholder: "2 to 4 years", half: true },
  { name: "salary", label: "Pay (optional)", half: true, hint: "Listings with pay get more replies" }, { name: "closesAt", label: "Closes (optional)", type: "datetime", half: true },
  { name: "skills", label: "Skills", type: "tags" }, { name: "description", label: "Description", type: "area" },
  { name: "applyUrl", label: "External application link (optional)", type: "url", hint: "Leave empty to receive applications here" },
  { name: "open", label: "Accepting applications", type: "check" },
];
export const STATUS = { sent: "Applied", shortlisted: "Shortlisted", declined: "Not selected", hired: "Hired" };
type View = "open" | "saved" | "applied" | "mine";
export function SaveJob({ j }: { j: JobView }) {
  const save = useAction(() => api.post(`/jobs/${j.id}/save`));
  return <Button look="ghost" size="icon" aria-pressed={j.saved} aria-label={j.saved ? "Remove from saved" : "Save job"} onClick={() => save.mutate()}><Bookmark className={cn(j.saved && "fill-current text-primary")} /></Button>;
}
export default function Jobs() {
  const [view, setView] = useState<View>("open");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [workplace, setWorkplace] = useState("");
  const res = useApi<JobView[]>(`/jobs?${new URLSearchParams({ view, q: useDebounced(q), type, workplace })}`);
  useTitle("Jobs");
  return (
    <>
      <PageHeader title="Jobs" sub="Posted by members. Applications go straight to them."><FormDialog title="Post a job" fields={JOB_FIELDS} schema={jobSchema} initial={{ type: "full-time", workplace: "on-site", open: true }} submit="Post job" done="Job posted" onSubmit={(v) => api.post("/jobs", v)}><Button><Plus />Post a job</Button></FormDialog></PageHeader>
      <Tabs label="Jobs" value={view} onChange={setView} items={[{ id: "open", label: "Open" }, { id: "saved", label: "Saved" }, { id: "applied", label: "Applied" }, { id: "mine", label: "Posted by you" }]} />
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr]">
        <Input type="search" aria-label="Search jobs" placeholder="Title, company, skill" className="col-span-2 sm:col-span-1" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}><option value="">Any type</option>{opts(TYPES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
        <Select aria-label="Workplace" value={workplace} onChange={(e) => setWorkplace(e.target.value)}><option value="">Any workplace</option>{opts(PLACES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
      </div>
      <Await q={res}>{(d) => d.length ? <List key={view} className="space-y-4">{d.map((j) => (
        <Item key={j.id}><Card className="flex gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold"><Link to={`/jobs/${j.id}`} className="hover:underline">{j.title}</Link></h2>
            <p>{j.company}{j.location && <span className="text-muted-foreground">, {j.location}</span>}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{j.applied && <Badge tone="primary">{STATUS[j.applied]}</Badge>}{!j.open && <Badge tone="danger">Closed</Badge>}<Badge>{cap(j.type)}</Badge><Badge>{cap(j.workplace)}</Badge>{j.salary && <Badge tone="marigold">{j.salary}</Badge>}{j.skills.slice(0, 3).map((s) => <Badge key={s}>{s}</Badge>)}</div>
            <p className="mt-3 text-sm text-muted-foreground">{j.author.name} posted this {ago(j.createdAt)}{j.canEdit && j.applicants > 0 && `. ${count(j.applicants, "application")}`}</p>
          </div>
          <SaveJob j={j} />
        </Card></Item>
      ))}</List> : <Empty title={{ open: "No open jobs match", saved: "Nothing saved yet", applied: "You haven't applied to anything yet", mine: "You haven't posted a job" }[view]} body={view === "mine" ? "Hiring? Someone here may be right for it." : "Check back soon, or widen your search."} />}</Await>
    </>
  );
}

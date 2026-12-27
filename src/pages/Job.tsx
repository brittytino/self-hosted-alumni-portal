import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { applySchema, jobSchema } from "@shared/schemas";
import type { JobView } from "@shared/types";
import { MessageButton } from "@/components/MemberTile";
import { ReportButton } from "@/components/Report";
import { FormDialog } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Card, Confirm, PersonRow, Select } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { ago, cap, count, day } from "@/lib/format";
import { useAction, useApi, useMe, useTitle } from "@/lib/hooks";
import { JOB_FIELDS, STATUS, SaveJob } from "./Jobs";

export default function Job() {
  const { id } = useParams();
  const me = useMe();
  const go = useNavigate();
  const q = useApi<JobView>(`/jobs/${id}`);
  const remove = useAction(() => api.del(`/jobs/${id}`), { done: "Job deleted", then: () => go("/jobs") });
  const move = useAction((v: { uid: string; status: string }) => api.post(`/jobs/${id}/applications/${v.uid}`, { status: v.status }), { done: "Updated. The applicant was told" });
  useTitle(q.data?.title ?? "Job");
  return (
    <Await q={q}>{(j) => {
      const closed = !j.open || (!!j.closesAt && Date.parse(j.closesAt) < Date.now());
      const mine = j.author.id === me.id;
      return (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            <h1 className="text-4xl font-bold">{j.title}</h1>
            <p className="mt-2 text-xl">{j.company}{j.location && <span className="text-muted-foreground">, {j.location}</span>}</p>
            <div className="mt-4 flex flex-wrap gap-1.5"><Badge>{cap(j.type)}</Badge><Badge>{cap(j.workplace)}</Badge>{j.experience && <Badge>{j.experience}</Badge>}{j.salary && <Badge tone="marigold">{j.salary}</Badge>}{closed && <Badge tone="danger">Closed</Badge>}</div>
            <p className="prose-text mt-6">{j.description}</p>
            {j.skills.length > 0 && <div className="mt-6"><h2 className="mb-2 font-semibold">Skills</h2><div className="flex flex-wrap gap-1.5">{j.skills.map((s) => <Badge key={s}>{s}</Badge>)}</div></div>}
            {j.applications && (
              <section className="mt-10"><h2 className="mb-3 text-2xl font-semibold">{count(j.applications.length, "application")}</h2>
                <div className="space-y-3">{j.applications.map((a) => (
                  <Card key={a.userId}>
                    <PersonRow person={a.person} sub={`${a.person.unit} · ${a.person.cohort}, applied ${ago(a.at)}`} />
                    <p className="prose-text my-4">{a.note}</p>
                    <div className="flex flex-wrap items-center gap-2"><Select aria-label={`Status for ${a.person.name}`} className="w-40" value={a.status} onChange={(e) => move.mutate({ uid: a.userId, status: e.target.value })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><MessageButton id={a.userId} size="md" />{a.email && <a className="link ml-1 break-all" href={`mailto:${a.email}`}>{a.email}</a>}</div>
                  </Card>
                ))}</div>
              </section>
            )}
          </div>
          <Card className="space-y-4 lg:sticky lg:top-24">
            <div className="flex items-start justify-between"><PersonRow person={j.author} sub={`Posted ${ago(j.createdAt)}`} /><SaveJob j={j} /></div>
            {j.closesAt && !closed && <p className="text-muted-foreground">Closes {day(j.closesAt)}</p>}
            {j.applied ? <p className="rounded-md bg-primary/10 px-3 py-2.5 font-medium text-primary">{STATUS[j.applied]}</p> : !mine && !closed && (j.applyUrl
              ? <Button asChild size="lg" className="w-full"><a href={j.applyUrl} target="_blank" rel="noreferrer">Apply on their site<ExternalLink /></a></Button>
              : <FormDialog title={`Apply to ${j.company}`} description={`${j.author.name} will see your note, your profile and your email address.`} submit="Send application" done="Application sent" schema={applySchema} fields={[{ name: "note", label: "Why you?", type: "area", hint: "A few sentences is plenty. Link to your work if you have some." }]} onSubmit={(v) => api.post(`/jobs/${j.id}/apply`, v)}><Button size="lg" className="w-full">Apply</Button></FormDialog>)}
            {j.canEdit && <div className="flex gap-2">
              <FormDialog title="Edit job" fields={JOB_FIELDS} schema={jobSchema} initial={{ ...j }} submit="Save changes" done="Job updated" onSubmit={(v) => api.put(`/jobs/${j.id}`, v)}><Button look="outline" className="flex-1"><Pencil />Edit</Button></FormDialog>
              <Confirm title="Delete this job?" body="Applications to it are deleted too." action="Delete job" onConfirm={() => remove.mutate()}><Button look="danger" size="icon" aria-label="Delete job"><Trash2 /></Button></Confirm>
            </div>}
            {!mine && <div className="flex justify-between border-t pt-3"><MessageButton id={j.author.id} look="ghost" /><ReportButton target="jobs" id={j.id} /></div>}
          </Card>
        </div>
      );
    }}</Await>
  );
}

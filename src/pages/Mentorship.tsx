import { Link, useSearchParams } from "react-router-dom";
import { mentorshipSchema } from "@shared/schemas";
import type { MentorView, MentorshipView } from "@shared/types";
import { MessageButton, role } from "@/components/MemberTile";
import { FormDialog } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Card, Confirm, Empty, Item, List, PageHeader, PersonRow, Tabs } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { count, day } from "@/lib/format";
import { useAction, useApi, useMe, useTitle } from "@/lib/hooks";

const LABEL = { requested: "Waiting for a reply", active: "Active", declined: "Closed", completed: "Completed" };
export default function Mentorship() {
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "mine" ? "mine" : "find";
  const q = useApi<{ mentors: MentorView[]; mine: MentorshipView[] }>("/mentorship");
  const answer = useAction((v: { id: string; status: string }) => api.post(`/mentorship/${v.id}`, { status: v.status }));
  useTitle("Mentorship");
  return (
    <>
      <PageHeader title="Mentorship" sub="One conversation with the right person can save a year.">{!me.openTo.mentoring && <Button asChild look="outline"><Link to="/settings#open-to">Become a mentor</Link></Button>}</PageHeader>
      <Await q={q}>{(d) => <>
        <Tabs label="Mentorship" value={tab} onChange={(t) => setParams(t === "mine" ? { tab: t } : {}, { replace: true })} items={[{ id: "find", label: "Find a mentor" }, { id: "mine", label: "Yours", n: d.mine.filter((m) => m.status === "active" || m.status === "requested").length }]} />
        {tab === "find" ? (d.mentors.length ? <List className="grid gap-4 md:grid-cols-2">{d.mentors.map((m) => (
          <Item key={m.id}><Card className="flex h-full flex-col">
            <PersonRow person={m} size={52} sub={role(m) || m.unit} />
            <div className="my-4 flex flex-wrap gap-1.5">{m.mentorTopics.map((t) => <Badge key={t}>{t}</Badge>)}</div>
            <div className="mt-auto flex items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{m.openSlots ? `${count(m.openSlots, "place")} open` : "No places right now"}</span>
              {m.requested ? <Badge tone="primary">Requested</Badge> : <FormDialog title={`Ask ${m.name}`} description="Be specific. It makes saying yes much easier." submit="Send request" done="Request sent" initial={{ mentorId: m.id, topic: m.mentorTopics[0] ?? "" }} schema={mentorshipSchema.omit({ mentorId: true })}
                fields={[m.mentorTopics.length ? { name: "topic", label: "Topic", type: "select", options: m.mentorTopics } : { name: "topic", label: "Topic" }, { name: "goal", label: "What would you like to get out of it?", type: "area" }]} onSubmit={(v) => api.post("/mentorship", { ...v, mentorId: m.id })}><Button size="sm" disabled={!m.openSlots}>Ask</Button></FormDialog>}
            </div>
          </Card></Item>
        ))}</List> : <Empty title="No mentors yet" body="Be the first. Turn on mentoring in your profile." />)
          : (d.mine.length ? <List className="space-y-4">{d.mine.map((m) => {
            const other = m.role === "mentor" ? m.mentee : m.mentor;
            return (
              <Item key={m.id}><Card>
                <PersonRow person={other} size={48} sub={`${m.role === "mentor" ? "You're mentoring them" : "Your mentor"} since ${day(m.createdAt)}`}><Badge tone={m.status === "active" ? "primary" : m.status === "requested" ? "marigold" : "plain"}>{m.status === "requested" && m.role === "mentor" ? "Asking you" : LABEL[m.status]}</Badge></PersonRow>
                <h2 className="mt-4 font-semibold">{m.topic}</h2><p className="prose-text">{m.goal}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {m.status === "requested" && m.role === "mentor" && <><Button size="sm" onClick={() => answer.mutate({ id: m.id, status: "active" })}>Accept</Button><Button size="sm" look="outline" onClick={() => answer.mutate({ id: m.id, status: "declined" })}>Decline</Button></>}
                  {m.status === "requested" && m.role === "mentee" && <Button size="sm" look="outline" onClick={() => answer.mutate({ id: m.id, status: "declined" })}>Withdraw</Button>}
                  {m.status === "active" && <><MessageButton id={other.id} /><Confirm title="Mark this complete?" body="It stays in your history, and the mentor's place opens up for someone else." action="Mark complete" onConfirm={() => answer.mutate({ id: m.id, status: "completed" })}><Button size="sm" look="ghost">Mark complete</Button></Confirm></>}
                </div>
              </Card></Item>
            );
          })}</List> : <Empty title="No mentorships yet" body="Find someone who has done what you want to do."><Button onClick={() => setParams({})}>Find a mentor</Button></Empty>)}
      </>}</Await>
    </>
  );
}

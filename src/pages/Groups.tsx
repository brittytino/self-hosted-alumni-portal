import { Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { groupSchema } from "@shared/schemas";
import type { GroupView } from "@shared/types";
import { FormDialog, type FormField } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Card, Empty, Item, List, PageHeader, Stack } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { count } from "@/lib/format";
import { useAction, useApi, usePortal, useTitle } from "@/lib/hooks";

export const groupFields = (staff: boolean, cohort: string): FormField[] => [
  { name: "name", label: "Name" }, { name: "description", label: "What is it for?", type: "area" },
  { name: "type", label: "Kind", type: "select", options: [{ value: "interest", label: "Shared interest" }, { value: "cohort", label: cohort }, ...(staff ? [{ value: "chapter", label: "Chapter" }] : [])] },
];
export const kind = (t: GroupView["type"], cohort: string) => ({ chapter: "Chapter", interest: "Interest", cohort })[t];
export default function Groups() {
  const { staff, org } = usePortal();
  const go = useNavigate();
  const q = useApi<GroupView[]>("/groups");
  const join = useAction((id: string) => api.post(`/groups/${id}/join`));
  useTitle("Groups");
  return (
    <>
      <PageHeader title="Groups" sub="Chapters by city, and circles around a shared interest."><FormDialog title="Start a group" fields={groupFields(staff, org.terms.cohort)} schema={groupSchema} initial={{ type: "interest" }} submit="Start group" onSubmit={(v) => api.post<GroupView>("/groups", v)} then={(g) => go(`/groups/${g.id}`)}><Button><Plus />Start a group</Button></FormDialog></PageHeader>
      <Await q={q}>{(d) => d.length ? <List className="grid gap-4 md:grid-cols-2">{d.map((g) => (
        <Item key={g.id}><Card className="flex h-full flex-col">
          <Badge className="self-start">{kind(g.type, org.terms.cohort)}</Badge>
          <h2 className="mt-3 text-xl font-semibold"><Link className="hover:underline" to={`/groups/${g.id}`}>{g.name}</Link></h2><p className="mb-5 mt-1 text-muted-foreground">{g.description}</p>
          <div className="mt-auto flex items-center justify-between"><div className="flex items-center gap-3"><Stack people={g.people} /><span className="text-sm text-muted-foreground">{count(g.members, "member")}</span></div>{g.joined ? <Button asChild look="ghost" size="sm"><Link to={`/groups/${g.id}`}>Open</Link></Button> : <Button size="sm" look="outline" onClick={() => join.mutate(g.id)}>Join</Button>}</div>
        </Card></Item>
      ))}</List> : <Empty title="No groups yet" body="Start one for your city or something you care about." />}</Await>
    </>
  );
}

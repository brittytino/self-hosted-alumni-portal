import { Pencil, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { groupSchema } from "@shared/schemas";
import type { GroupView } from "@shared/types";
import { Composer, Feed } from "@/components/Feed";
import { ReportButton } from "@/components/Report";
import { FormDialog } from "@/components/ui/form-dialog";
import { Await, Button, Card, Confirm, PageHeader, PersonRow } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { count } from "@/lib/format";
import { useAction, useApi, usePortal, useTitle } from "@/lib/hooks";
import { groupFields } from "./Groups";

export default function Group() {
  const { id } = useParams();
  const { staff, org } = usePortal();
  const go = useNavigate();
  const q = useApi<GroupView>(`/groups/${id}`);
  const join = useAction(() => api.post(`/groups/${id}/join`));
  const remove = useAction(() => api.del(`/groups/${id}`), { done: "Group deleted", then: () => go("/groups") });
  useTitle(q.data?.name ?? "Group");
  return (
    <Await q={q}>{(g) => <>
      <PageHeader title={g.name} sub={g.description}>
        {g.canEdit && <><FormDialog title="Edit group" fields={groupFields(staff, org.terms.cohort)} schema={groupSchema} initial={{ ...g }} submit="Save changes" onSubmit={(v) => api.put(`/groups/${g.id}`, v)}><Button look="ghost"><Pencil />Edit</Button></FormDialog><Confirm title={`Delete ${g.name}?`} body="Every post in it is deleted too." action="Delete group" onConfirm={() => remove.mutate()}><Button look="ghost"><Trash2 />Delete</Button></Confirm></>}
        {!g.canEdit && <ReportButton target="groups" id={g.id} />}
        <Button look={g.joined ? "outline" : "primary"} busy={join.isPending} onClick={() => join.mutate()}>{g.joined ? "Leave group" : "Join group"}</Button>
      </PageHeader>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-4">{g.joined && <Composer groupId={g.id} prompt={`Write to ${g.name}`} />}<Feed query={`group=${g.id}`} empty={g.joined ? "Say hello to the group." : "Join the group to start the conversation."} /></div>
        <Card><h2 className="mb-3 text-lg font-semibold">{count(g.members, "member")}</h2><div className="space-y-3">{g.people.map((p) => <PersonRow key={p.id} person={p} size={36} sub={`${p.unit} · ${p.cohort}`} />)}</div></Card>
      </div>
    </>}</Await>
  );
}

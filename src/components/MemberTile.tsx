import { Check, Clock, MessageCircle, UserPlus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { ConnectionState, ConversationView, MemberCard } from "@shared/types";
import { api } from "@/lib/api";
import { useAction, usePortal } from "@/lib/hooks";
import { Avatar, Badge, Button, Card, Confirm } from "./ui/kit";

export function ConnectButton({ id, name, state, size = "sm" }: { id: string; name: string; state: ConnectionState; size?: "sm" | "md" }) {
  const add = useAction(() => api.post(`/connections/${id}`));
  const drop = useAction(() => api.del(`/connections/${id}`));
  if (state === "self") return null;
  if (state === "connected") return (
    <Confirm title={`Disconnect from ${name}?`} body="You'll stop seeing contact details you share only with connections." action="Disconnect" onConfirm={() => drop.mutate()}><Button look="ghost" size={size}><Check />Connected</Button></Confirm>
  );
  if (state === "outgoing") return <Button look="outline" size={size} busy={drop.isPending} onClick={() => drop.mutate()} title="Withdraw request"><Clock />Requested</Button>;
  return <Button look={state === "incoming" ? "primary" : "outline"} size={size} busy={add.isPending} onClick={() => add.mutate()}><UserPlus />{state === "incoming" ? "Accept" : "Connect"}</Button>;
}
export function MessageButton({ id, size = "sm", look = "outline" }: { id: string; size?: "sm" | "md"; look?: "outline" | "ghost" }) {
  const { has } = usePortal();
  const go = useNavigate();
  const open = useAction(() => api.post<ConversationView>(`/conversations/with/${id}`), { then: (c) => go(`/messages/${c.id}`) });
  return has("messages") ? <Button look={look} size={size} busy={open.isPending} onClick={() => open.mutate()}><MessageCircle />Message</Button> : null;
}
export const role = (m: { designation: string; company: string }) => [m.designation, m.company].filter(Boolean).join(" at ");
export const place = (m: { city: string; country: string }) => [m.city, m.country].filter(Boolean).join(", ");

export function MemberTile({ m }: { m: MemberCard }) {
  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-start gap-3">
        <Avatar person={m} size={52} />
        <div className="min-w-0"><h2 className="text-lg font-semibold leading-snug"><Link to={`/members/${m.id}`} className="hover:underline">{m.name}</Link></h2><p className="text-sm text-muted-foreground">{m.unit} · {m.cohort}</p></div>
      </div>
      <p className="mt-3 text-[0.95rem]">{role(m) || m.headline || (m.kind === "student" ? "Student" : "")}</p>
      <p className="text-sm text-muted-foreground">{place(m)}</p>
      <div className="mb-4 mt-3 flex flex-wrap gap-1.5">
        {m.openTo.mentoring && <Badge tone="primary">Mentors</Badge>}{m.openTo.hiring && <Badge tone="marigold">Hiring</Badge>}{m.openTo.work && <Badge tone="marigold">Looking for work</Badge>}
        {m.skills.slice(0, 2).map((s) => <Badge key={s}>{s}</Badge>)}
      </div>
      <div className="mt-auto"><ConnectButton id={m.id} name={m.name} state={m.connection} /></div>
    </Card>
  );
}

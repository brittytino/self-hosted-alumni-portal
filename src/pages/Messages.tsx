import { useEffect, useRef, useState } from "react";
import { ArrowLeft, SendHorizontal } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import type { ConversationView } from "@shared/types";
import { Avatar, Await, Button, Empty, PageHeader, Textarea } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { ago, day, time } from "@/lib/format";
import { useAction, useApi, useTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";

type Thread = ConversationView & { messages: { id: string; body: string; at: string; mine: boolean }[] };
export default function Messages() {
  const { id } = useParams();
  const list = useApi<ConversationView[]>("/conversations", { every: 10_000 });
  useTitle("Messages");
  return (
    <>
      <div className={cn(id && "max-lg:hidden")}><PageHeader title="Messages" /></div>
      <div className="grid overflow-hidden rounded-lg border bg-card lg:h-[calc(100dvh-13rem)] lg:grid-cols-[20rem_1fr]">
        <div className={cn("overflow-y-auto lg:border-r", id && "hidden lg:block")}>
          <Await q={list}>{(d) => d.length ? <ul>{d.map((c) => (
            <li key={c.id}><Link to={`/messages/${c.id}`} aria-current={c.id === id ? "page" : undefined} className={cn("flex gap-3 border-b px-4 py-3.5 transition-colors hover:bg-muted focus-visible:-outline-offset-2", c.id === id && "bg-primary/10")}>
              <Avatar person={c.person} size={44} /><span className="min-w-0 flex-1"><span className="flex justify-between gap-2"><span className={cn("truncate", c.unread ? "font-bold" : "font-semibold")}>{c.person.name}</span><span className="shrink-0 text-xs leading-6 text-muted-foreground">{ago(c.lastAt)}</span></span><span className={cn("line-clamp-1 text-sm", c.unread ? "font-semibold" : "text-muted-foreground")}>{c.lastBody}</span></span>
              {c.unread && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Unread</span></span>}
            </Link></li>
          ))}</ul> : <p className="px-6 py-12 text-center text-muted-foreground">No messages yet. Open someone's profile to write to them.</p>}</Await>
        </div>
        {id ? <Chat key={id} id={id} /> : <div className="hidden place-content-center p-8 lg:grid"><Empty title="Pick a conversation" body="Messages stay between the two of you. Administrators can't open them in the portal." /></div>}
      </div>
    </>
  );
}
function Chat({ id }: { id: string }) {
  const q = useApi<Thread>(`/conversations/${id}`, { every: 4000 });
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const send = useAction((body: string) => api.post(`/conversations/${id}`, { body }), { then: () => setText("") });
  const last = q.data?.messages.at(-1)?.id;
  useEffect(() => { end.current?.scrollTo({ top: end.current.scrollHeight }); }, [last]);
  const go = () => { if (text.trim() && !send.isPending) send.mutate(text); };
  return (
    <section aria-label="Conversation" className="flex min-h-0 flex-col max-lg:h-[calc(100dvh-13rem)]">
      <Await q={q}>{(d) => <>
        <header className="flex items-center gap-3 border-b px-4 py-3"><Button asChild look="ghost" size="icon" className="lg:hidden"><Link to="/messages" aria-label="All messages"><ArrowLeft /></Link></Button><Avatar person={d.person} /><div className="min-w-0"><Link to={`/members/${d.person.id}`} className="font-semibold hover:underline">{d.person.name}</Link><p className="truncate text-sm text-muted-foreground">{d.person.unit} · {d.person.cohort}</p></div></header>
        <div ref={end} role="log" aria-label="Messages" tabIndex={0} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-5 focus-visible:-outline-offset-2">
          {d.messages.map((m, i) => {
            const prev = d.messages[i - 1];
            return <div key={m.id}>
              {(!prev || day(prev.at) !== day(m.at)) && <p className="my-4 text-center text-sm text-muted-foreground">{day(m.at)}</p>}
              <div className={cn("flex", m.mine && "justify-end")}><div title={time(m.at)} className={cn("prose-text max-w-[80%] rounded-2xl px-4 py-2 leading-normal", m.mine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted")}><span className="sr-only">{m.mine ? "You" : d.person.name}: </span>{m.body}</div></div>
            </div>;
          })}
          {!d.messages.length && <p className="py-10 text-center text-muted-foreground">Say hello to {d.person.name}.</p>}
        </div>
        <form className="flex items-end gap-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); go(); }}>
          <Textarea aria-label="Message" rows={1} maxLength={4000} placeholder="Write a message" className="max-h-40 resize-none [field-sizing:content]" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } }} />
          <Button type="submit" size="icon" aria-label="Send" busy={send.isPending} disabled={!text.trim()}>{!send.isPending && <SendHorizontal />}</Button>
        </form>
      </>}</Await>
    </section>
  );
}
